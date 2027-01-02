import type {SQLiteDatabase} from 'expo-sqlite';
import type {SimpleExercise,SimpleLog,SplitId} from './simpleLog';

export type HistorySet={set:number;weightKg:number|null;reps:number;rir:number};
export type HistoryExercise={exerciseId:string;name:string;order:number;unit?:'kg'|'lb';sets:HistorySet[]};
export type Workout={id:string;date:string;completedAt:number;durationSeconds:null;split:SplitId;day:string;exercises:HistoryExercise[]};
/** One settings row per finished workout: no schema change, and backups include it. */
export const historyPrefix='history:';
const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();

/** Stable history id. An unlinked exercise joins a history recorded under the same name. `history` is newest first. */
export function historyKey(e:{id:string;name:string;historyId?:string},history:Workout[]):string{
 if(e.historyId)return e.historyId;
 for(const w of history){const m=w.exercises.find(x=>same(x.name,e.name));if(m)return m.exerciseId}
 return e.id;
}
/** Id for a newly added exercise: reuse the one belonging to this exact name, unless this list already uses it. */
export function linkNew(name:string,id:string,log:SimpleLog,history:Workout[],current:SimpleExercise[]):string{
 const logged=Object.values(log.splits).flatMap(s=>Object.values(s.lists).flat()).find(e=>same(e.name,name));
 const found=historyKey({id:logged?logged.historyId??logged.id:id,name},history);
 return current.some(e=>historyKey(e,history)===found)?id:found;
}
export function previousFor(e:SimpleExercise,history:Workout[]):HistoryExercise|undefined{
 const key=historyKey(e,history);
 for(const w of history){const m=w.exercises.find(x=>x.exerciseId===key);if(m)return m}
}
/** Builds the record and the cleared log. Returns null if no set has reps. */
export function completeWorkout(log:SimpleLog,history:Workout[],id:string,now:number):{workout:Workout;log:SimpleLog}|null{
 const split=log.activeSplit;if(!split)return null;
 const {day,lists}=log.splits[split],list=lists[day]??[];
 const exercises=list.flatMap((e,order)=>{
  const sets=e.sets.flatMap((s,i)=>s.reps!=null&&s.reps>0?[{set:i+1,weightKg:s.weightKg,reps:s.reps,rir:s.rir??0}]:[]);
  return sets.length?[{exerciseId:historyKey(e,history),name:e.name,order:order+1,unit:e.unit,sets}]:[];
 });
 if(!exercises.length)return null;
 const d=new Date(now),two=(n:number)=>String(n).padStart(2,'0');
 const cleared=list.map(e=>({...e,historyId:historyKey(e,history),sets:e.sets.map(()=>({weightKg:null,reps:null,rir:0}))}));
 return {
  workout:{id,date:`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`,completedAt:now,durationSeconds:null,split,day,exercises},
  log:{...log,splits:{...log.splits,[split]:{...log.splits[split],lists:{...lists,[day]:cleared}}}},
 };
}
export async function loadHistory(db:SQLiteDatabase):Promise<Workout[]>{
 const rows=await db.getAllAsync<{value:string}>('SELECT value FROM settings WHERE key LIKE ?',historyPrefix+'%');
 return rows.flatMap(r=>{try{const w=JSON.parse(r.value) as Workout;return Array.isArray(w.exercises)?[w]:[]}catch{return []}})
  .sort((a,b)=>b.completedAt-a.completedAt);
}
/** A plain INSERT: an existing record can never be overwritten. */
export async function insertWorkout(db:SQLiteDatabase,w:Workout){
 await db.runAsync('INSERT INTO settings(key,value) VALUES(?,?)',historyPrefix+w.id,JSON.stringify(w));
}
