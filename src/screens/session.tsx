import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import {useKeepAwake} from 'expo-keep-awake';
import {Exercise,Session,addExercise,allPast,getSetting,previous,setSetting} from '../db';
import {sessionEntries,deleteSession,move} from '../actions';
import {SetRow,SetKind,fromKg,toKg,num,prLabel,progression} from '../logic';
import {Button,Card,Field,Label,Page,Row,confirm,perform} from '../ui';
import {useLoad} from '../hooks';
import {act,repeatSession} from './main';
const kinds:SetKind[]=['Working','Warm-up','Back-off','Drop'];
type Item=Awaited<ReturnType<typeof sessionEntries>>[number];
type Unit='kg'|'lb';
function Awake(){useKeepAwake();return null}
type Timer={end:number;remaining:number;paused:boolean;notification?:string};
function RestTimer({seconds,notify,vibrate,visible,trigger}:{seconds:number;notify:boolean;vibrate:boolean;visible:boolean;trigger:number}){
 const db=useSQLiteContext();const [timer,T]=useState<Timer|null>(null),[now,N]=useState(Date.now());const last=useRef(0);
 useEffect(()=>{getSetting(db,'timer','').then(v=>{try{if(v)T(JSON.parse(v))}catch{}});const i=setInterval(()=>N(Date.now()),500);return()=>clearInterval(i)},[db]);
 const save=async(t:Timer|null)=>{T(t);await setSetting(db,'timer',t?JSON.stringify(t):'')};
 useEffect(()=>{if(timer&&!timer.paused&&timer.end<=now&&last.current!==timer.end){last.current=timer.end;if(vibrate)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});}},[now,timer,vibrate]);
 const cancel=async()=>{if(timer?.notification)await Notifications.cancelScheduledNotificationAsync(timer.notification)};
 const start=async(n:number)=>{
  await cancel();let notification:string|undefined;
  if(notify){const perm=await Notifications.requestPermissionsAsync();if(perm.granted)notification=await Notifications.scheduleNotificationAsync({content:{title:'Rest complete',body:'Your rest timer has finished.'},trigger:{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:n}});}
  last.current=0;N(Date.now());await save({end:Date.now()+n*1000,remaining:n,paused:false,notification});
 };
 useEffect(()=>{if(trigger>0)void perform(()=>start(seconds))},[trigger]);
 const left=timer?timer.paused?timer.remaining:Math.max(0,Math.ceil((timer.end-now)/1000)):0;
 if(!visible)return null;
 return <Card><Label heading>Rest timer</Label><Text style={{color:'#8BAE42',fontSize:32,fontVariant:['tabular-nums'],fontWeight:'700'}}>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</Text>
 <Row>{[60,90,120,180].map(n=><Button key={n} label={n+'s'} onPress={act(()=>start(n))}/>)}</Row>
 <Row><Button primary label={timer&&left>0?'Reset':'Start'} onPress={act(()=>start(seconds))}/>
 {timer&&left>0&&<Button label={timer.paused?'Resume':'Pause'} onPress={act(async()=>{if(timer.paused){await start(left)}else{await cancel();await save({end:0,remaining:left,paused:true})}})}/>}
 <Button label="Stop" onPress={act(async()=>{await cancel();await save(null)})}/></Row>
 <CustomTimer onStart={n=>void perform(()=>start(n))}/></Card>
}
function CustomTimer({onStart}:{onStart:(n:number)=>void}){const [v,V]=useState('');return <Row><Field label="Custom seconds" keyboardType="number-pad" value={v} onChangeText={V}/><Button label="Start" disabled={!Number(v)||Number(v)<1||Number(v)>86400} onPress={()=>onStart(Math.floor(Number(v)))}/></Row>}
function SetEditor({set,index,unit,entry,past,editable,onRefresh,onRest,increment}:{set:SetRow;index:number;unit:Unit;entry:Item;past:SetRow[];editable:boolean;onRefresh:()=>void;onRest:()=>void;increment:number}){
 const db=useSQLiteContext();const [w,W]=useState(set.weight==null?'':String(Math.round(fromKg(set.weight,unit)*100)/100)),[r,R]=useState(set.reps==null?'':String(set.reps));
 const [lw,LW]=useState(set.left_weight==null?'':String(Math.round(fromKg(set.left_weight,unit)*100)/100)),[rw,RW]=useState(set.right_weight==null?'':String(Math.round(fromKg(set.right_weight,unit)*100)/100));
 const [lr,LR]=useState(set.left_reps==null?'':String(set.left_reps)),[rr,RR]=useState(set.right_reps==null?'':String(set.right_reps));
 const queue=useRef<Promise<unknown>>(Promise.resolve());
 const write=(sql:string,...args:(string|number|null)[])=>{const p=queue.current.catch(()=>{}).then(()=>db.runAsync(sql,...args));queue.current=p;void p.catch(e=>Alert.alert('Save failed',String(e)));return p};
 const edit=(col:'weight'|'reps'|'left_weight'|'right_weight'|'left_reps'|'right_reps',t:string)=>{
  ({weight:W,reps:R,left_weight:LW,right_weight:RW,left_reps:LR,right_reps:RR}[col])(t);
  const n=num(t),v=n==null?null:col.includes('weight')?toKg(n,unit):Math.floor(n);
  void write(`UPDATE sets SET ${col}=?,done=0 WHERE id=?`,v,set.id);
 };
 const action=(fn:()=>Promise<void>)=>act(async()=>{await queue.current;await fn();onRefresh()});
 const pr=entry.side_mode||entry.load_type==='Assisted'?null:prLabel(set,past);
 const separate=!!entry.side_mode;
 const field=(label:string,val:string,col:Parameters<typeof edit>[0])=><View style={{flex:1,minWidth:65}}><Field label={label} value={val} editable={editable} keyboardType={col.includes('weight')?'decimal-pad':'number-pad'} onChangeText={t=>edit(col,t)} onEndEditing={()=>{void queue.current.then(onRefresh).catch(()=>{})}}/></View>;
 const done=action(async()=>{
  if(!set.done && (separate?!(Number(lr)>0&&Number(rr)>0):!(Number(r)>0)))throw new Error('Enter repetitions before completing the set.');
  if(separate&&!set.done)await db.runAsync('UPDATE sets SET done=1,reps=?,weight=NULL WHERE id=?',Math.min(Number(lr),Number(rr)),set.id); else await db.runAsync('UPDATE sets SET done=? WHERE id=?',set.done?0:1,set.id);if(!set.done)onRest();
 });
 return <Card><Row><Label heading>Set {index+1}</Label>{pr&&<Label>★ {pr}</Label>}</Row>
 {separate?<><Row>{field('L '+unit,lw,'left_weight')}{field('L reps',lr,'left_reps')}</Row><Row>{field('R '+unit,rw,'right_weight')}{field('R reps',rr,'right_reps')}</Row>
 {editable&&<Button label={'First: '+(set.first_side??'choose')} onPress={action(async()=>{await db.runAsync('UPDATE sets SET first_side=? WHERE id=?',set.first_side==='Left'?'Right':'Left',set.id)})}/>}</>:<Row>{entry.load_type!=='Bodyweight'&&entry.load_type!=='Reps only'&&field((entry.load_type==='Assisted'?'Assist ':'Load ')+unit,w,'weight')}{field('Reps',r,'reps')}</Row>}
 {editable&&<><Row>{entry.load_type!=='Bodyweight'&&entry.load_type!=='Reps only'&&!separate&&[-1,1].map(d=><Button key={d} label={(d<0?'−':'+')+increment} onPress={()=>edit('weight',String(Math.max(0,(num(w)??0)+d*increment)))}/>)}
 <Button label={set.type} onPress={action(async()=>{await db.runAsync('UPDATE sets SET type=? WHERE id=?',kinds[(kinds.indexOf(set.type)+1)%kinds.length],set.id)})}/>
 <Button label={'RIR '+(set.rir==null?'—':set.rir===4?'4+':set.rir)} onPress={action(async()=>{await db.runAsync('UPDATE sets SET rir=? WHERE id=?',set.rir==null?0:set.rir===4?null:set.rir+1,set.id)})}/></Row>
 <Row><Button primary={!!set.done} label={set.done?'✓ Completed':'Complete set'} onPress={done}/>
 <Button label="Copy" onPress={action(async()=>{await db.runAsync('INSERT INTO sets(se_id,weight,reps,rir,type,left_weight,right_weight,left_reps,right_reps,first_side) SELECT se_id,weight,reps,rir,type,left_weight,right_weight,left_reps,right_reps,first_side FROM sets WHERE id=?',set.id)})}/>
 <Button danger label="Remove" onPress={()=>confirm('Remove set','Delete this set?',action(async()=>{await db.runAsync('DELETE FROM sets WHERE id=?',set.id)}))}/></Row></>}
 </Card>
}
export function SessionScreen(){
 const db=useSQLiteContext();const id=Number(useLocalSearchParams<{id:string}>().id);
 const [editing,E]=useState(false),[locked,K]=useState(false),[q,Q]=useState(''),[replace,R]=useState<number|null>(null),[timerShown,TS]=useState(false),[autoStart,AS]=useState(0),[restSeconds,RS]=useState(120);
 const {data,refresh}=useLoad(useCallback(async()=>{
  const session=await db.getFirstAsync<Session>('SELECT * FROM sessions WHERE id=?',id);
  const entries=await sessionEntries(db,id);
  const info=await Promise.all(entries.map(async e=>({...e,past:await previous(db,e.exercise_id,id),all:await allPast(db,e.exercise_id,id)})));
  const unit=(await getSetting(db,'unit','kg')) as Unit;
  const rest=Number(await getSetting(db,'rest','120')),auto=await getSetting(db,'autoRest','0'),vibrate=await getSetting(db,'vibrate','0'),notify=await getSetting(db,'notify','0'),wake=await getSetting(db,'wake','0'),inc=Number(await getSetting(db,'increment',unit==='kg'?'2.5':'5'));
  return {session,entries:info,unit,rest,auto,vibrate,notify,wake,inc};
 },[db,id]),{session:null as Session|null,entries:[] as (Item & {past:SetRow[];all:SetRow[]})[],unit:'kg' as Unit,rest:120,auto:'0',vibrate:'0',notify:'0',wake:'0',inc:2.5});
 const [lib,B]=useState<Exercise[]>([]);
 useEffect(()=>{if(!q.trim()){B([]);return}let live=true;db.getAllAsync<Exercise>('SELECT * FROM exercises WHERE archived=0 AND name LIKE ? ORDER BY name LIMIT 30','%'+q+'%').then(x=>{if(live)B(x)}).catch(()=>{});return()=>{live=false}},[db,q]);
 const [profiles,P]=useState<{id:number;name:string}[]>([]);
 useEffect(()=>{db.getAllAsync<{id:number;name:string}>('SELECT * FROM profiles ORDER BY name').then(P).catch(()=>{});},[db]);
 const finished=!!data.session?.finished,editable=(!finished||editing)&&!locked;
 const change= (sql:string,...p:(string|number|null)[])=>act(async()=>{await db.runAsync(sql,...p);refresh()});
 const add=(ex:Exercise)=>act(async()=>{
  await db.withExclusiveTransactionAsync(async tx=>{
   let original:{position:number;group_key:string|null;targets:string}|null=null;let completed=0;
   if(replace!=null){
    original=await tx.getFirstAsync('SELECT position,group_key,targets FROM session_exercises WHERE id=?',replace);
    const count=await tx.getFirstAsync<{n:number}>('SELECT COUNT(*) n FROM sets WHERE se_id=? AND done=1',replace);completed=count?.n??0;
    if(!completed){await tx.runAsync('DELETE FROM sets WHERE se_id=?',replace);await tx.runAsync('DELETE FROM session_exercises WHERE id=?',replace);}
   }
   const next=await addExercise(tx,id,ex,original?.group_key??null,original?.targets??'{}');
   if(original){
    const pos=original.position+(completed?1:0);
    await tx.runAsync('UPDATE session_exercises SET position=position+1 WHERE session_id=? AND id!=? AND position>=?',id,next,pos);
    await tx.runAsync('UPDATE session_exercises SET position=? WHERE id=?',pos,next);
   }
  });Q('');R(null);refresh();
 });
 const finish=()=>confirm('Finish workout','Uncompleted sets will be removed. Your completed sets will be saved.',act(async()=>{
  await db.withExclusiveTransactionAsync(async tx=>{
   await tx.runAsync('DELETE FROM sets WHERE done=0 AND se_id IN (SELECT id FROM session_exercises WHERE session_id=?)',id);
   await tx.runAsync('DELETE FROM session_exercises WHERE session_id=? AND id NOT IN (SELECT se_id FROM sets)',id);
   await tx.runAsync('UPDATE sessions SET finished=? WHERE id=?',Date.now(),id);
  });const old=await getSetting(db,'timer','');try{const timer=JSON.parse(old) as Timer;if(timer.notification)await Notifications.cancelScheduledNotificationAsync(timer.notification)}catch{}await setSetting(db,'timer','');router.back();
 }));
 if(!data.session)return <Page><Label>Loading workout…</Label></Page>;
 return <Page>{!finished&&data.wake==='1'&&<Awake/>}
 <Label heading>{data.session.name}</Label>
 <Label muted>{finished?'Completed':'In progress'} · {new Date(data.session.started).toLocaleString()}</Label>
 <Row>{finished?<><Button label={editing?'Done editing':'Edit history'} onPress={()=>E(!editing)}/><Button label="Repeat" onPress={act(async()=>{router.replace('/session/'+await repeatSession(db,id))})}/></>:<Button label={locked?'Unlock logging':'Lock logging'} onPress={()=>K(!locked)}/>}
 <Button label={timerShown||autoStart>0?'Hide timer':'Rest timer'} onPress={()=>{if(timerShown||autoStart>0){TS(false);AS(0)}else TS(true)}}/></Row>
 <RestTimer seconds={autoStart?restSeconds:data.rest} notify={data.notify==='1'} vibrate={data.vibrate==='1'} visible={timerShown||autoStart>0} trigger={autoStart}/>
 {editable&&<>{profiles.length>0&&<Card><Label muted>Equipment profile</Label><Row><Button label="Default" primary={data.session.profile_id==null} onPress={change('UPDATE sessions SET profile_id=NULL WHERE id=?',id)}/>{profiles.map(p=><Button key={p.id} label={p.name} primary={data.session?.profile_id===p.id} onPress={change('UPDATE sessions SET profile_id=? WHERE id=?',p.id,id)}/>)}</Row></Card>}<Field label="Workout name" defaultValue={data.session.name} onEndEditing={e=>void perform(async()=>{await db.runAsync('UPDATE sessions SET name=? WHERE id=?',e.nativeEvent.text.trim()||'Workout',id)})}/>
 <Field label="Workout notes" defaultValue={data.session.notes} multiline onEndEditing={e=>void perform(async()=>{await db.runAsync('UPDATE sessions SET notes=? WHERE id=?',e.nativeEvent.text,id)})}/>
 <Button label={data.session.deload?'Deload ✓':'Mark as deload'} onPress={change('UPDATE sessions SET deload=? WHERE id=?',data.session.deload?0:1,id)}/></>}
 {data.entries.map((e,i)=>{
  let targets:{count?:number;min?:number;max?:number;rir?:number|null;increment?:number;rest?:number}={};try{targets=JSON.parse((e as Item & {targets?:string}).targets??'{}')}catch{}
  const members=e.group_key?data.entries.filter(x=>x.group_key===e.group_key):[];
  const first=members.length>1&&members[0].id===e.id;
  const rounds=members.length?Math.min(...members.map(x=>x.sets.filter(s=>s.done&&s.type==='Working').length)):0;
  const addRound=act(async()=>{
   await db.withExclusiveTransactionAsync(async tx=>{
    for(const m of members){
     const last=m.sets.at(-1);
     await tx.runAsync('INSERT INTO sets(se_id,weight,reps,rir,type,left_weight,right_weight,left_reps,right_reps,first_side) VALUES(?,?,?,?,?,?,?,?,?,?)',m.id,last?.weight??null,last?.reps??null,last?.rir??null,'Working',last?.left_weight??null,last?.right_weight??null,last?.left_reps??null,last?.right_reps??null,last?.first_side??null);
    }
   });refresh();
  });
  const suggested=targets.max&&targets.count&&progression(e.sets,targets.min??1,targets.max,targets.count,targets.rir,e.sets.filter(s=>s.type==='Working'&&s.done).map(s=>s.rir));
  return <Card key={e.id}><Label heading>{e.group_key?e.group_key+' · ':''}{e.name}</Label>{first&&<><Label muted>Group {e.group_key} · {rounds} complete rounds</Label>{editable&&<Button label="Add group round" onPress={addRound}/>}</>}
  <Label muted>Previous: {e.past.map(p=>`${p.weight==null?'BW':Math.round(fromKg(p.weight,data.unit)*100)/100+' '+data.unit} × ${p.reps??'–'}`).join(' · ')||'No previous session'}</Label>
  {!!suggested&&<Label>Target reached. Consider increasing the load next time.</Label>}
  {e.sets.map((set,j)=><SetEditor key={set.id+':'+data.unit} set={set} index={j} unit={data.unit} entry={e} past={e.all} editable={editable} onRefresh={refresh} increment={data.inc} onRest={()=>{if(data.auto==='1'){const n=e.sets.filter(s=>s.done&&s.type==='Working').length+1;const complete=members.length<2||members.filter(m=>m.id!==e.id).every(m=>m.sets.filter(s=>s.done&&s.type==='Working').length>=n);if(complete){RS(targets.rest??data.rest);AS(Date.now())}}}}/>)}
  {editable&&<>{e.tracking!=='Bilateral'&&<Button label={e.side_mode?'Use combined tracking':'Track sides separately'} onPress={change('UPDATE session_exercises SET side_mode=? WHERE id=?',e.side_mode?0:1,e.id)}/>}<Row><Button label="+ Set" onPress={change('INSERT INTO sets(se_id,weight,reps,rir,type) SELECT ?,weight,reps,rir,type FROM sets WHERE se_id=? ORDER BY id DESC LIMIT 1',e.id,e.id)}/>
  {!e.sets.length&&<Button label="Add first set" onPress={change('INSERT INTO sets(se_id) VALUES(?)',e.id)}/>}
  <Button label="↑" disabled={i===0} onPress={act(async()=>{await move(db,'session_exercises',id,e.id,-1);refresh()})}/>
  <Button label="↓" disabled={i===data.entries.length-1} onPress={act(async()=>{await move(db,'session_exercises',id,e.id,1);refresh()})}/></Row>
  <Field label="Exercise notes" defaultValue={e.notes} onEndEditing={ev=>void perform(async()=>{await db.runAsync('UPDATE session_exercises SET notes=? WHERE id=?',ev.nativeEvent.text,e.id)})}/>
  <Field label="Group label" defaultValue={e.group_key??''} onEndEditing={ev=>void perform(async()=>{await db.runAsync('UPDATE session_exercises SET group_key=? WHERE id=?',ev.nativeEvent.text.trim()||null,e.id);refresh()})}/>
  <Row><Button label="Substitute" onPress={()=>{R(e.id);Q('')}}/><Button danger label="Remove exercise" onPress={()=>confirm('Remove exercise','Remove this exercise and its sets?',act(async()=>{await db.withExclusiveTransactionAsync(async tx=>{await tx.runAsync('DELETE FROM sets WHERE se_id=?',e.id);await tx.runAsync('DELETE FROM session_exercises WHERE id=?',e.id)});refresh()}))}/></Row></>}
  </Card>
 })}
 {editable&&<Card><Label heading>{replace?'Choose replacement':'Add exercise'}</Label><Field placeholder="Search library" value={q} onChangeText={Q}/>
 {lib.map(e=><Button key={e.id} label={e.name+' · '+e.muscle} onPress={add(e)}/>)}
 <Button label="+ Create custom exercise" onPress={()=>router.push('/exercise/new')}/>
 {replace&&<Button label="Cancel substitution" onPress={()=>{R(null);Q('')}}/>}</Card>}
 {!finished&&!locked&&<Button primary label="Finish workout" onPress={finish}/>}
 {!locked&&<Button danger label={finished?'Delete workout':'Discard workout'} onPress={()=>confirm('Delete workout','This permanently removes the workout.',act(async()=>{await deleteSession(db,id);router.back()}))}/>}
 </Page>
}













