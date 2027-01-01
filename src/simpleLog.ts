import type {SQLiteDatabase} from 'expo-sqlite';
export type Unit='kg'|'lb';
export type Tracking='Bilateral'|'Unilateral';
export type SimpleSet={weightKg:number|null;reps:number|null;rir?:number};
export type SimpleExercise={id:string;name:string;tracking:Tracking;unit:Unit;sets:SimpleSet[];targetRir?:number|null;historyId?:string};
export const SPLITS={
 ppl:{label:'Push / Pull / Legs',days:['Push','Pull','Legs']},
 upperLower:{label:'Upper / Lower',days:['Upper','Lower']},
 anteriorPosterior:{label:'Anterior / Posterior',days:['Anterior','Posterior']},
 torsoLimbs:{label:'Torso / Limbs',days:['Torso','Limbs']},
 fullBody:{label:'Full body',days:['Full body']},
 bodyPart:{label:'Body part split',days:['Chest','Back','Shoulders','Arms','Legs']},
 custom:{label:'Custom',days:['Workout']}
} as const;
export type SplitId=keyof typeof SPLITS;
export const splitIds=Object.keys(SPLITS) as SplitId[];
export type SplitLog={day:string;days?:string[];lists:Record<string,SimpleExercise[]>};
export type SimpleLog={version:2;activeSplit:SplitId|null;splits:Record<SplitId,SplitLog>};
export const simpleKey='simpleLogV1';
export const newId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
export const emptySet=():SimpleSet=>({weightKg:null,reps:null,rir:0});
export function resizeSets(sets:SimpleSet[],count:number):SimpleSet[]{
 const n=Math.max(1,Math.min(100,Math.floor(count)));
 return Array.from({length:n},(_,i)=>sets[i]??emptySet());
}
export function newLog():SimpleLog{
 return {version:2,activeSplit:null,splits:Object.fromEntries(splitIds.map(id=>[id,{day:SPLITS[id].days[0],lists:{}}])) as Record<SplitId,SplitLog>};
}
export function daysFor(log:SimpleLog,id:SplitId):readonly string[]{
 return id==='custom'?(log.splits.custom.days??SPLITS.custom.days):SPLITS[id].days;
}
/** Keep each workout's exercise list when its name changes. */
export function editCustomDays(log:SimpleLog,names:string[],origins?:Array<string|null>):SimpleLog{
 const days=names.map(n=>n.trim());
 if(!days.length||days.some(n=>!n||n.length>40||n in Object.prototype)||new Set(days.map(n=>n.toLowerCase())).size!==days.length)throw new Error('Use unique workout names of up to 40 characters.');
 const old=log.splits.custom,previous=daysFor(log,'custom');
 const source=origins??days.map((_,i)=>previous[i]??null);
 const used=source.filter((n):n is string=>n!==null);
 if(source.length!==days.length||used.some(n=>!previous.includes(n))||new Set(used).size!==used.length)throw new Error('Invalid workout names.');
 const lists:Record<string,SimpleExercise[]>={};
 source.forEach((name,i)=>{if(name&&old.lists[name])lists[days[i]]=old.lists[name]});
 const day=days[source.indexOf(old.day)]??days[0];
 return {...log,splits:{...log.splits,custom:{day,days,lists}}};
}
export function currentExercises(log:SimpleLog):SimpleExercise[]{
 if(!log.activeSplit)return [];
 const split=log.splits[log.activeSplit];return split.lists[split.day]??[];
}
export function withExercises(log:SimpleLog,change:(entries:SimpleExercise[])=>SimpleExercise[]):SimpleLog{
 if(!log.activeSplit)return log;
 const id=log.activeSplit,split=log.splits[id];
 return {...log,splits:{...log.splits,[id]:{...split,lists:{...split.lists,[split.day]:change(split.lists[split.day]??[])}}}};
}
function validateEntries(entries:unknown,defaultUnit:Unit):SimpleExercise[]{
 if(!Array.isArray(entries))throw new Error('The exercise list could not be read.');
 return entries.map(e=>{
  if(!e||typeof e.id!=='string'||typeof e.name!=='string'||!['Bilateral','Unilateral'].includes(e.tracking)||!Array.isArray(e.sets)||!e.sets.length||e.sets.length>100)throw new Error('The exercise list could not be read.');
  const unit=e.unit??defaultUnit;if(!['kg','lb'].includes(unit))throw new Error('Invalid weight unit.');
  if(e.targetRir!=null&&(!Number.isInteger(e.targetRir)||e.targetRir<0||e.targetRir>10))throw new Error('Invalid target RIR.');
  for(const s of e.sets)if(!s||(s.weightKg!=null&&(!Number.isFinite(s.weightKg)||s.weightKg<0))||(s.reps!=null&&(!Number.isInteger(s.reps)||s.reps<0))||(s.rir!=null&&(!Number.isInteger(s.rir)||s.rir<0||s.rir>10)))throw new Error('The exercise list contains invalid sets.');
  // Older logs stored one RIR per exercise: copy it onto sets that have none.
  return {...e,unit,targetRir:e.targetRir??0,sets:e.sets.map((s:SimpleSet)=>({...s,rir:s.rir??e.targetRir??0}))} as SimpleExercise;
 });
}
export function parseSimpleLog(raw:string):SimpleLog{
 const v=JSON.parse(raw);
 if(v?.version===1&&['kg','lb'].includes(v.unit)){
  const entries=validateEntries(v.exercises,v.unit),log=newLog();
  if(entries.length){log.activeSplit='custom';log.splits.custom.lists.Workout=entries}
  return log;
 }
 if(v?.version!==2||(v.activeSplit!==null&&!splitIds.includes(v.activeSplit)))throw new Error('The exercise list could not be read.');
 for(const id of splitIds){
  if(!v.splits?.[id]&&(id==='anteriorPosterior'||id==='torsoLimbs')){
   if(!v.splits)throw new Error('The split could not be read.');
   v.splits[id]={day:SPLITS[id].days[0],lists:{}};
  }
  const split=v.splits?.[id];
  if(id==='custom'&&split?.days!==undefined&&(!Array.isArray(split.days)||!split.days.length||split.days.some((n:unknown)=>typeof n!=='string'||!n.trim()||n.length>40||n in Object.prototype)||new Set(split.days.map((n:string)=>n.toLowerCase())).size!==split.days.length))throw new Error('Invalid custom workouts.');
  const days:readonly string[]=id==='custom'?(split?.days??SPLITS.custom.days):SPLITS[id].days;
  if(!split||!days.includes(split.day)||!split.lists||typeof split.lists!=='object')throw new Error('The split could not be read.');
  for(const [day,entries] of Object.entries(split.lists)){
   if(!days.includes(day))throw new Error('Invalid training day.');
   split.lists[day]=validateEntries(entries,'kg');
  }
 }
 return v as SimpleLog;
}
export async function saveSimpleLog(db:SQLiteDatabase,log:SimpleLog){
 await db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',simpleKey,JSON.stringify(log));
}
export async function loadSimpleLog(db:SQLiteDatabase):Promise<SimpleLog>{
 const saved=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',simpleKey);
 if(saved){const log=parseSimpleLog(saved.value);if(JSON.parse(saved.value).version===1)await saveSimpleLog(db,log);return log}
 const unit=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?','unit');
 const log=newLog();
 const session=await db.getFirstAsync<{id:number}>(`SELECT s.id FROM sessions s
  WHERE EXISTS(SELECT 1 FROM session_exercises e WHERE e.session_id=s.id)
  ORDER BY CASE WHEN s.finished IS NULL THEN 0 ELSE 1 END,s.started DESC LIMIT 1`);
 if(session){
  const entries=await db.getAllAsync<{id:number;name:string;tracking:string}>('SELECT id,name,tracking FROM session_exercises WHERE session_id=? ORDER BY position,id',session.id);
  log.activeSplit='custom';const list:SimpleExercise[]=[];
  for(const e of entries){
   const rows=await db.getAllAsync<{weight:number|null;reps:number|null;left_weight:number|null;left_reps:number|null}>(
    "SELECT weight,reps,left_weight,left_reps FROM sets WHERE se_id=? AND type='Working' ORDER BY id",e.id);
   list.push({id:newId(),name:e.name,tracking:e.tracking==='Bilateral'?'Bilateral':'Unilateral',unit:unit?.value==='lb'?'lb':'kg',
    sets:rows.length?rows.slice(0,100).map(s=>({weightKg:s.weight??s.left_weight,reps:s.reps??s.left_reps})):[emptySet()]});
  }
  log.splits.custom.lists.Workout=list;
 }
 await saveSimpleLog(db,log);return log;
}




