import {ActivitySummary} from './activity';
import React,{useCallback,useState} from 'react';
import {useSQLiteContext} from 'expo-sqlite';
import {router} from 'expo-router';
import {Button,Card,Field,Label,Page,Row,date,confirm,perform} from '../ui';
import {useLoad} from '../hooks';
import {Exercise,Routine,Session,startSession} from '../db';
import {cloneRoutine,deleteRoutine} from '../actions';
export const act=(fn:()=>Promise<void>)=>()=>{void perform(fn)};
export function Home(){
 const db=useSQLiteContext();
 const {data,refresh}=useLoad(useCallback(async()=>{
  const active=await db.getFirstAsync<Session>('SELECT * FROM sessions WHERE finished IS NULL');
  const last=await db.getFirstAsync<Session>('SELECT * FROM sessions WHERE finished IS NOT NULL ORDER BY finished DESC LIMIT 1');
  const stats=await db.getFirstAsync<{total:number;week:number}>('SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN started>=? THEN 1 ELSE 0 END),0) week FROM sessions WHERE finished IS NOT NULL',Date.now()-7*86400000);
  const routines=await db.getAllAsync<Routine>('SELECT * FROM routines ORDER BY name');
  return {active,last,stats,routines};
 },[db]),{active:null as Session|null,last:null as Session|null,stats:null as {total:number;week:number}|null,routines:[] as Routine[]});
 const start=(name?:string,id?:number)=>act(async()=>{router.push('/session/'+await startSession(db,name,id));refresh()});
 const day=new Date().getDay();
 const scheduled=data.routines.filter(r=>{try{return (JSON.parse(r.days) as number[]).includes(day)}catch{return false}});
 return <Page><Label heading>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Label>
 <Card><Label muted>TRAINING LOG</Label><Button primary label={data.active?'Resume workout':'Start empty workout'} onPress={data.active?()=>router.push('/session/'+data.active!.id):start()}/>
 {scheduled.map(r=><Button key={r.id} label={'Start '+r.name} onPress={start(r.name,r.id)}/>)}
 {data.last&&<Button label="Repeat last workout" onPress={act(async()=>{router.push('/session/'+await repeatSession(db,data.last!.id))})}/>}</Card>
 <Card><Label heading>Activity</Label><Row><Label>{data.stats?.total??0} completed</Label><Label muted>·</Label><Label>{data.stats?.week??0} in 7 days</Label></Row>
 {data.last?<><Label muted>Last workout · {date(data.last.started)}</Label><Button label={data.last.name} onPress={()=>router.push('/session/'+data.last!.id)}/></>:<Label muted>Your completed workouts will appear here.</Label>}</Card>
 <ActivitySummary/>
 <Button label="Progress & personal records" onPress={()=>router.push('/analytics')}/>
 <Button label="Training tools" onPress={()=>router.push('/tools')}/>
 <Button label="Settings & backups" onPress={()=>router.push('/settings')}/></Page>
}
import type {SQLiteDatabase} from 'expo-sqlite';
export async function repeatSession(db:SQLiteDatabase,id:number){
 let next=0;await db.withExclusiveTransactionAsync(async tx=>{
  const active=await tx.getFirstAsync<{id:number}>('SELECT id FROM sessions WHERE finished IS NULL');if(active){next=active.id;return}
  const src=await tx.getFirstAsync<Session>('SELECT * FROM sessions WHERE id=?',id);if(!src)throw new Error('Workout not found.');
  next=(await tx.runAsync('INSERT INTO sessions(started,name,profile_id) VALUES(?,?,?)',Date.now(),src.name,src.profile_id)).lastInsertRowId;
  const entries=await tx.getAllAsync<{id:number}>('SELECT id FROM session_exercises WHERE session_id=? ORDER BY position,id',id);
  for(const e of entries){
   const se=(await tx.runAsync('INSERT INTO session_exercises(session_id,exercise_id,name,position,group_key,notes,tracking,load_type,muscle,targets,side_mode) SELECT ?,exercise_id,name,position,group_key,notes,tracking,load_type,muscle,targets,side_mode FROM session_exercises WHERE id=?',next,e.id)).lastInsertRowId;
   await tx.runAsync('INSERT INTO sets(se_id,weight,reps,rir,type,left_weight,right_weight,left_reps,right_reps,first_side) SELECT ?,weight,reps,rir,type,left_weight,right_weight,left_reps,right_reps,first_side FROM sets WHERE se_id=? AND done=1',se,e.id);
  }
 });return next;
}
export function Workouts(){
 const db=useSQLiteContext();const [name,setName]=useState('');
 const {data,refresh}=useLoad(useCallback(()=>db.getAllAsync<Routine>('SELECT * FROM routines ORDER BY name'),[db]),[] as Routine[]);
 return <Page><Label heading>Workout routines</Label><Card><Field label="New routine name" value={name} onChangeText={setName}/>
 <Button primary label="Create routine" disabled={!name.trim()} onPress={act(async()=>{const r=await db.runAsync('INSERT INTO routines(name) VALUES(?)',name.trim());setName('');refresh();router.push('/routine/'+r.lastInsertRowId)})}/></Card>
 {data.length===0&&<Label muted>Create a routine for your next training day.</Label>}
 {data.map(r=><Card key={r.id}><Label heading>{r.name}</Label><Label muted>{r.notes||'Custom routine'}</Label><Row>
 <Button primary label="Start" onPress={act(async()=>{router.push('/session/'+await startSession(db,r.name,r.id))})}/>
 <Button label="Edit" onPress={()=>router.push('/routine/'+r.id)}/>
 <Button label="Copy" onPress={act(async()=>{await cloneRoutine(db,r.id);refresh()})}/>
 <Button danger label="Delete" onPress={()=>confirm('Delete routine','Completed workouts will be preserved.',act(async()=>{await deleteRoutine(db,r.id);refresh()}))}/></Row></Card>)}</Page>
}
export function History(){
 const db=useSQLiteContext();const [limit,setLimit]=useState(30);
 const {data}=useLoad(useCallback(()=>db.getAllAsync<Session & {exercises:number;sets:number}>(`SELECT s.*,(SELECT COUNT(*) FROM session_exercises e WHERE e.session_id=s.id) exercises,(SELECT COUNT(*) FROM sets w JOIN session_exercises e ON e.id=w.se_id WHERE e.session_id=s.id AND w.done=1 AND w.type='Working') sets FROM sessions s WHERE finished IS NOT NULL ORDER BY started DESC LIMIT ?`,limit),[db,limit]),[] as (Session & {exercises:number;sets:number})[]);
 return <Page><Label heading>Workout history</Label><Button label="View analytics" onPress={()=>router.push('/analytics')}/>
 {!data.length&&<Label muted>No completed workouts yet.</Label>}
 {data.map(r=><Card key={r.id}><Label heading>{r.name}</Label><Label muted>{date(r.started)} · {Math.max(0,Math.round((r.finished!-r.started)/60000))} min</Label><Label>{r.exercises} exercises · {r.sets} working sets {r.deload?'· Deload':''}</Label>
 <Button label="Open workout" onPress={()=>router.push('/session/'+r.id)}/></Card>)}
 {data.length>=limit&&<Button label="Load more" onPress={()=>setLimit(n=>n+30)}/>}</Page>
}
export function Library(){
 const db=useSQLiteContext();const [q,setQ]=useState(''),[muscle,setMuscle]=useState(''),[equipment,setEquipment]=useState(''),[category,setCategory]=useState(''),[favorites,setFavorites]=useState(false),[limit,setLimit]=useState(50);
 const {data,refresh}=useLoad(useCallback(()=>db.getAllAsync<Exercise>(`SELECT * FROM exercises WHERE archived=0 AND name LIKE ? AND (?='' OR muscle=?) AND (?='' OR equipment=?) AND (?=0 OR favorite=1) AND (?='' OR category=?) ORDER BY name LIMIT ?`,'%'+q+'%',muscle,muscle,equipment,equipment,favorites?1:0,category,category,limit),[db,q,muscle,equipment,favorites,category,limit]),[] as Exercise[]);
 return <Page><Label heading>Exercise library</Label><Field placeholder="Search exercises" value={q} onChangeText={setQ}/>
 <Row><Button primary label="+ Custom exercise" onPress={()=>router.push('/exercise/new')}/><Button label={favorites?'All exercises':'Favorites'} onPress={()=>setFavorites(!favorites)}/></Row>
 <Field label="Filter by muscle (optional)" value={muscle} onChangeText={setMuscle} placeholder="e.g. Chest"/>
 <Field label="Filter by equipment (optional)" value={equipment} onChangeText={setEquipment} placeholder="e.g. Cable"/>
 <Row>{['','Compound','Isolation','Other'].map(t=><Button key={t} label={t||'All categories'} primary={category===t} onPress={()=>setCategory(t)}/>)}</Row>
 {(muscle||equipment||category)&&<Button label="Clear filters" onPress={()=>{setMuscle('');setEquipment('');setCategory('')}}/>}
 {!data.length&&<Label muted>No matching exercises. Create a custom exercise above.</Label>}
 {data.map(e=><Card key={e.id}><Label heading>{e.name}</Label><Label muted>{e.muscle} · {e.equipment} · {e.category}</Label><Row>
 <Button label="Details" onPress={()=>router.push('/exercise/'+e.id)}/>
 <Button label={e.favorite?'★ Favorite':'☆ Favorite'} onPress={act(async()=>{await db.runAsync('UPDATE exercises SET favorite=? WHERE id=?',e.favorite?0:1,e.id);refresh()})}/></Row></Card>)}
 {data.length>=limit&&<Button label="Load more" onPress={()=>setLimit(n=>n+50)}/>}</Page>
}





