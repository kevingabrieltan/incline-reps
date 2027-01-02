import type {HistoryExercise,HistorySet,Workout} from './history';

export type Status='first'|'changed'|'up'|'same'|'down';
export type Row={set:HistorySet;previous?:HistorySet;delta:number|null};
export const weightText=(kg:number|null,unit:'kg'|'lb'='kg')=>kg==null?'—':`${Math.round(kg*(unit==='lb'?2.2046226218:1)*100)/100} ${unit==='lb'?'lbs':'kg'}`;
export const recordsOf=(id:string,history:Workout[])=>history.flatMap(w=>{const e=w.exercises.find(x=>x.exerciseId===id);return e?[{at:w.completedAt,exercise:e}]:[]}).sort((a,b)=>b.at-a.at);
/** The last performance strictly before a workout, so a workout is never compared with itself. */
export const previousBefore=(history:Workout[],at:number,id:string):HistoryExercise|undefined=>recordsOf(id,history).find(r=>r.at<at)?.exercise;
/** Sets are matched by number, and reps are only compared at the same weight. */
export function compare(current:HistoryExercise,previous?:HistoryExercise){
 const rows:Row[]=current.sets.map(set=>{
  const p=previous?.sets.find(s=>s.set===set.set);
  return {set,previous:p,delta:p&&p.weightKg===set.weightKg?set.reps-p.reps:null};
 });
 const same=rows.filter(r=>r.delta!=null),total=same.reduce((n,r)=>n+r.delta!,0);
 const status:Status=!previous?'first':!same.length?'changed':total>0?'up':total<0?'down':'same';
 return {rows,total,status};
}
export const signed=(n:number)=>`${n>0?'+':'−'}${Math.abs(n)} ${Math.abs(n)===1?'rep':'reps'}`;
export function statusText(status:Status,total:number){
 return status==='first'?'First record':status==='changed'?'Not directly comparable':status==='same'?'No change':signed(total);
}
/** "10 kg × 12, 10" — sets sharing a weight are grouped. */
export function setsText(e:HistoryExercise){
 const groups:{kg:number|null;reps:number[]}[]=[];
 for(const s of e.sets){const g=groups[groups.length-1];if(g&&g.kg===s.weightKg)g.reps.push(s.reps);else groups.push({kg:s.weightKg,reps:[s.reps]})}
 return groups.map(g=>(g.kg==null?'':weightText(g.kg,e.unit)+' × ')+g.reps.join(', ')+(g.kg==null?' reps':'')).join(' · ');
}
/** Change in the heaviest logged weight, in kg. Null if either workout has no weight. */
export function weightChange(current:HistoryExercise,previous?:HistoryExercise){
 const top=(e:HistoryExercise)=>Math.max(...e.sets.flatMap(s=>s.weightKg==null?[]:[s.weightKg]));
 if(!previous)return null;
 const d=top(current)-top(previous);
 return Number.isFinite(d)?d:null;
}
