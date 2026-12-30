import {showDialog} from '../dialogs';
import {fromKg,toKg,num} from '../logic';
import React,{useCallback,useEffect,useState} from 'react';
import {router,useLocalSearchParams} from 'expo-router';
import {useSQLiteContext} from 'expo-sqlite';
import {Button,Card,Field,Label,Page,Row,confirm,perform} from '../ui';
import {useLoad} from '../hooks';
import {Exercise,Routine,getSetting} from '../db';
import {addRoutineExercise,move} from '../actions';
import {act} from './main';

const muscles=['Chest','Upper chest','Back','Lats','Traps','Front delts','Side delts','Rear delts','Biceps','Triceps','Forearms','Quadriceps','Hamstrings','Glutes','Calves','Abdominals','Other'];
const equipment=['Machine','Cable','Dumbbell','Barbell','Smith','Bodyweight','Bands','Other'];
const movement=['Horizontal push','Horizontal pull','Vertical push','Vertical pull','Squat','Hip hinge','Knee flexion','Knee extension','Shoulder abduction','Elbow flexion','Elbow extension','Other'];
function Choices({label,value,options,change}:{label:string;value:string;options:string[];change:(s:string)=>void}){
 return <ViewChoices label={label}>{options.map(o=><Button key={o} label={o} primary={value===o} onPress={()=>change(o)}/>)}</ViewChoices>;
}
function ViewChoices({label,children}:{label:string;children:React.ReactNode}){return <><Label muted>{label}</Label><Row>{children}</Row></>}
export function ExerciseEditor(){
 const db=useSQLiteContext();const {id}=useLocalSearchParams<{id:string}>();const fresh=id==='new';const [ready,setReady]=useState(fresh);
 const [name,N]=useState(''),[muscle,M]=useState('Other'),[gear,G]=useState('Other'),[category,C]=useState('Other'),[moveType,V]=useState('Other'),[tracking,T]=useState('Bilateral'),[load,L]=useState('External'),[secondary,S]=useState<string[]>([]),[description,D]=useState(''),[notes,Q]=useState(''),[customGroup,CG]=useState(''),[groups,GS]=useState(muscles);
 useEffect(()=>{void perform(async()=>{
  const g=await db.getAllAsync<{name:string}>('SELECT name FROM groups ORDER BY name');GS([...new Set([...muscles,...g.map(x=>x.name)])]);
  if(!fresh){const e=await db.getFirstAsync<Exercise>('SELECT * FROM exercises WHERE id=?',Number(id));if(!e)throw new Error('Exercise not found.');N(e.name);M(e.muscle);G(e.equipment);C(e.category);V(e.movement);T(e.tracking);L(e.load_type);S(JSON.parse(e.secondary));D(e.description);Q(e.notes);setReady(true);}
 });},[db,id,fresh]);
 const save=async(skip=false)=>{
  if(!name.trim())throw new Error('Enter an exercise name.');
  if(!skip){const similar=await db.getAllAsync<{name:string}>('SELECT name FROM exercises WHERE lower(trim(name)) LIKE ? AND id!=?','%'+name.trim().toLowerCase()+'%',fresh?-1:Number(id));
   if(similar.length){showDialog('Similar exercise exists',similar.slice(0,3).map(x=>x.name).join(', '),[{text:'Cancel'},{text:'Save anyway',onPress:()=>void perform(()=>save(true))}]);return;}}
  const params=[name.trim(),muscle,gear,category,moveType,tracking,load,JSON.stringify(secondary),description,notes];
  if(fresh)await db.runAsync('INSERT INTO exercises(name,muscle,equipment,category,movement,tracking,load_type,secondary,description,notes,custom) VALUES(?,?,?,?,?,?,?,?,?,?,1)',...params);
  else await db.runAsync('UPDATE exercises SET name=?,muscle=?,equipment=?,category=?,movement=?,tracking=?,load_type=?,secondary=?,description=?,notes=? WHERE id=?',...params,Number(id));
  router.back();
 };
 if(!ready)return <Page><Label>Loading exercise…</Label></Page>;
 return <Page><Label heading>{fresh?'Create custom exercise':'Exercise details'}</Label>
 {!fresh&&<><Button label="View exercise progress" onPress={()=>router.push('/analytics?exercise='+id)}/></>}
 <Field label="Exercise name" value={name} onChangeText={N}/>
 <Choices label="Primary muscle" value={muscle} options={groups} change={M}/>
 <Field label="Custom muscle group" value={customGroup} onChangeText={CG}/>
 <Button label="Add muscle group" disabled={!customGroup.trim()} onPress={act(async()=>{const n=customGroup.trim();await db.runAsync('INSERT OR IGNORE INTO groups(name) VALUES(?)',n);GS([...new Set([...groups,n])]);M(n);CG('')})}/>
 <Label muted>Secondary muscles (optional)</Label><Row>{groups.map(g=><Button key={g} label={g} primary={secondary.includes(g)} onPress={()=>S(secondary.includes(g)?secondary.filter(x=>x!==g):[...secondary,g])}/>)}</Row>
 <Choices label="Equipment" value={gear} options={equipment} change={G}/>
 <Choices label="Category" value={category} options={['Compound','Isolation','Other']} change={C}/>
 <Choices label="Movement" value={moveType} options={movement} change={V}/>
 <Choices label="Execution" value={tracking} options={['Bilateral','Unilateral','Isolateral']} change={T}/>
 <Choices label="Load tracking" value={load} options={['External','Bodyweight','Added weight','Assisted','Reps only']} change={L}/>
 <Field label="Description" multiline value={description} onChangeText={D}/><Field label="Technique notes" multiline value={notes} onChangeText={Q}/>
 <Button primary label="Save exercise" disabled={!name.trim()} onPress={act(()=>save())}/>
 {!fresh&&<Button danger label="Archive exercise" onPress={()=>confirm('Archive exercise','History will be preserved. Existing routines may still reference this exercise.',act(async()=>{await db.runAsync('UPDATE exercises SET archived=1 WHERE id=?',Number(id));router.back()}))}/>}</Page>
}
type Target={count:number;weights:(number|null)[];rir:number|null};
type RItem={id:number;name:string;group_key:string|null;targets:string};
function parseTarget(s:string):Target{
 try{
  const old=JSON.parse(s) as Partial<Target> & {weight?:number|null};
  const count=Math.max(1,Math.min(100,Math.floor(old.count||3)));
  const weights=Array.from({length:count},(_,i)=>old.weights?.[i]??old.weight??null);
  return {count,weights,rir:old.rir??null};
 }catch{return {count:3,weights:[null,null,null],rir:null}}
}
function TargetEditor({item,onSave}:{item:RItem;onSave:(target:string)=>void}){
 const db=useSQLiteContext();const [unit,U]=useState<'kg'|'lb'>('kg');
 const [v,V]=useState(()=>parseTarget(item.targets)),[weights,W]=useState<string[]|null>(null);
 useEffect(()=>{void perform(async()=>{
  const u=(await getSetting(db,'unit','kg'))==='lb'?'lb':'kg';U(u);
  W(v.weights.map(n=>n==null?'':String(Math.round(fromKg(n,u)*100)/100)));
 })},[db]);
 const resize=(n:number)=>{
  const count=Math.max(1,Math.min(100,n));V(old=>({...old,count}));
  W(old=>{const arr=old??[];return Array.from({length:count},(_,i)=>arr[i]??arr[arr.length-1]??'')});
 };
 const save=()=>{
  if(!weights)return;
  const parsed=weights.map(s=>s.trim()===''?null:num(s));
  if(weights.some((s,i)=>s.trim()!==''&&parsed[i]===null)){showDialog('Check weights','Enter a valid non-negative weight or leave it blank.');return}
  onSave(JSON.stringify({count:v.count,weights:parsed.map(n=>n==null?null:toKg(n,unit)),rir:v.rir}));
 };
 return <Card><Label heading>{item.name}</Label>
 <Label muted>Working sets</Label><Row>
 <Button label="−" disabled={!weights||v.count<=1} onPress={()=>resize(v.count-1)}/>
 <Label heading>{v.count}</Label>
 <Button label="+" disabled={!weights||v.count>=100} onPress={()=>resize(v.count+1)}/></Row>
 {weights?.map((w,i)=><Field key={i} label={`Set ${i+1} weight (${unit})`} placeholder="Optional" keyboardType="decimal-pad" value={w} onChangeText={s=>W(old=>old?.map((x,j)=>j===i?s:x)??null)}/>)}
 <Label muted>Target RIR · optional</Label><Row>{[null,0,1,2,3,4].map(n=><Button key={String(n)} label={n===null?'None':n===4?'4+':String(n)} primary={v.rir===n} onPress={()=>V(old=>({...old,rir:n}))}/>)}</Row>
 <Button primary label="Save" disabled={!weights} onPress={save}/></Card>;
}
export function RoutineEditor(){
 const db=useSQLiteContext();const id=Number(useLocalSearchParams<{id:string}>().id);
 const [name,N]=useState(''),[notes,Q]=useState(''),[days,D]=useState<number[]>([]),[q,S]=useState(''),[editing,E]=useState<number|null>(null);
 const {data,refresh}=useLoad(useCallback(async()=>{
  const r=await db.getFirstAsync<Routine>('SELECT * FROM routines WHERE id=?',id);
  const items=await db.getAllAsync<RItem>('SELECT r.*,e.name FROM routine_exercises r JOIN exercises e ON e.id=r.exercise_id WHERE routine_id=? ORDER BY position,id',id);
  const lib=await db.getAllAsync<Exercise>('SELECT * FROM exercises WHERE archived=0 AND name LIKE ? ORDER BY name LIMIT 30','%'+q+'%');
  return {r,items,lib};
 },[db,id,q]),{r:null as Routine|null,items:[] as RItem[],lib:[] as Exercise[]});
 useEffect(()=>{if(data.r){N(data.r.name);Q(data.r.notes);try{D(JSON.parse(data.r.days))}catch{D([])}}},[data.r?.id]);
 const save=act(async()=>{if(!name.trim())throw new Error('Name is required.');await db.runAsync('UPDATE routines SET name=?,notes=?,days=? WHERE id=?',name.trim(),notes,JSON.stringify(days),id);refresh()});
 return <Page><Label heading>Edit routine</Label><Field label="Name" value={name} onChangeText={N}/><Field label="Notes" value={notes} onChangeText={Q}/>
 <Label muted>Scheduled days</Label><Row>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=><Button key={d} label={d} primary={days.includes(i)} onPress={()=>D(days.includes(i)?days.filter(x=>x!==i):[...days,i])}/>)}</Row><Button primary label="Save routine details" onPress={save}/>
 <Label heading>Exercises</Label>
 {data.items.map((it,i)=><Card key={it.id}><Label>{i+1}. {it.name}</Label><Row>
 <Button label="↑" disabled={i===0} onPress={act(async()=>{await move(db,'routine_exercises',id,it.id,-1);refresh()})}/>
 <Button label="↓" disabled={i===data.items.length-1} onPress={act(async()=>{await move(db,'routine_exercises',id,it.id,1);refresh()})}/>
 <Button label="Targets" onPress={()=>E(editing===it.id?null:it.id)}/>
 <Button danger label="Remove" onPress={()=>confirm('Remove exercise','Remove it from this routine?',act(async()=>{await db.runAsync('DELETE FROM routine_exercises WHERE id=?',it.id);refresh()}) )}/></Row>
 {editing===it.id&&<TargetEditor key={it.id} item={it} onSave={t=>void perform(async()=>{await db.runAsync('UPDATE routine_exercises SET targets=? WHERE id=?',t,it.id);E(null);refresh()})}/>}</Card>)}
 <Field placeholder="Search exercises to add" value={q} onChangeText={S}/>
 {q.trim()&&data.lib.map(e=><Button key={e.id} label={'+ '+e.name} onPress={act(async()=>{await addRoutineExercise(db,id,e);S('');refresh()})}/>)}
 <Button label="+ Create custom exercise" onPress={()=>router.push('/exercise/new')}/></Page>
}








