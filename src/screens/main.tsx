import {View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {DashboardHeader,DashboardHero,DashboardLink,MetricTile,WeekStrip} from './dashboardVisuals';
import {Entrance} from '../motion';
import {ActivitySummary} from './activity';
import React,{useCallback,useState} from 'react';
import {useSQLiteContext} from 'expo-sqlite';
import {router} from 'expo-router';
import {Button,Card,Field,Label,Page,Row,date,confirm,perform,useColors} from '../ui';
import {useLoad} from '../hooks';
import {Exercise,Routine,Session,startSession} from '../db';
import {cloneRoutine,deleteRoutine} from '../actions';
export const act=(fn:()=>Promise<void>)=>()=>{void perform(fn)};
function currentWeek(rows:{started:number}[]){
 const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-((start.getDay()+6)%7));
 return Array.from({length:7},(_,i)=>{
  const d=new Date(start);d.setDate(d.getDate()+i);const end=new Date(d);end.setDate(end.getDate()+1);
  return {label:d.toLocaleDateString(undefined,{weekday:'short'}).slice(0,2),count:rows.filter(r=>r.started>=d.getTime()&&r.started<end.getTime()).length,today:d.toDateString()===new Date().toDateString()};
 });
}
export function Home(){
 const db=useSQLiteContext();const c=useColors();
 const {data,refresh}=useLoad(useCallback(async()=>{
  const active=await db.getFirstAsync<Session>('SELECT * FROM sessions WHERE finished IS NULL');
  const last=await db.getFirstAsync<Session>('SELECT * FROM sessions WHERE finished IS NOT NULL ORDER BY finished DESC LIMIT 1');
  const stats=await db.getFirstAsync<{total:number;week:number}>('SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN started>=? THEN 1 ELSE 0 END),0) week FROM sessions WHERE finished IS NOT NULL',Date.now()-7*86400000);
  const routines=await db.getAllAsync<Routine>('SELECT * FROM routines ORDER BY name');
  const since=new Date();since.setHours(0,0,0,0);since.setDate(since.getDate()-((since.getDay()+6)%7));
  const recent=await db.getAllAsync<{started:number}>('SELECT started FROM sessions WHERE finished IS NOT NULL AND started>=? AND started<?',since.getTime(),since.getTime()+8*86400000);
  return {active,last,stats,routines,week:currentWeek(recent)};
 },[db]),{active:null as Session|null,last:null as Session|null,stats:null as {total:number;week:number}|null,routines:[] as Routine[],week:currentWeek([])});
 const start=(name?:string,id?:number)=>act(async()=>{router.push('/session/'+await startSession(db,name,id));refresh()});
 const day=new Date().getDay();
 const scheduled=data.routines.filter(r=>{try{return (JSON.parse(r.days) as number[]).includes(day)}catch{return false}});
 const next=scheduled[0];
 const startMain=data.active?()=>router.push('/session/'+data.active!.id):start(next?.name,next?.id);
 return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:c.bg}}><Page>
 <DashboardHeader onSettings={()=>router.push('/settings')}/>
 <Entrance><DashboardHero active={!!data.active} scheduled={next?.name} onStart={startMain}/></Entrance>
 {!data.active&&next&&<Button label="Start an empty workout" onPress={start()}/>}
 {scheduled.slice(1).map(r=><Button key={r.id} label={'Start '+r.name} onPress={start(r.name,r.id)}/>)}
 <Entrance delay={70}><WeekStrip days={data.week}/></Entrance>
 <View style={{flexDirection:'row',gap:12}}>
  <MetricTile value={data.stats?.total??0} label="Workouts logged" delay={90}/>
  <MetricTile value={data.stats?.week??0} label="Last 7 days" delay={140}/>
 </View>
 {data.last&&<Entrance delay={140}><DashboardLink title={data.last.name} subtitle={'Last workout · '+date(data.last.started)} onPress={()=>router.push('/session/'+data.last!.id)}/>
 <View style={{marginTop:8}}><Button label="Repeat last workout" onPress={act(async()=>{router.push('/session/'+await repeatSession(db,data.last!.id))})}/></View></Entrance>}
 <ActivitySummary/>
 <DashboardLink title="Progress & records" subtitle="Explore your training trends" onPress={()=>router.push('/analytics')}/>
 <DashboardLink title="Training tools" subtitle="Plate calculator and bodyweight" onPress={()=>router.push('/tools')}/>
 </Page></SafeAreaView>;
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







