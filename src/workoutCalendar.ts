import {splitIds,type SplitId} from './simpleLog.ts';

export const calendarKey='workoutCalendarV1';
export const weeklyScheduleKey='workoutWeeklyScheduleV1';
export type WorkoutPlan={kind:'workout';split:SplitId;day:string;status:'planned'|'done'|'skipped'}|{kind:'rest'};
export type WorkoutCalendar=Record<string,WorkoutPlan|{kind:'empty'}>;
export type WeeklySchedule={split:SplitId|null;startDate?:string;assignments:Partial<Record<SplitId,Record<string,number[]>>>};
export const weekdaysMondayFirst=[1,2,3,4,5,6,0] as const;
export function parseWeeklySchedule(raw:string):WeeklySchedule{
 const v=JSON.parse(raw);
 if(!v||typeof v!=='object'||(v.split!==null&&!splitIds.includes(v.split))||!v.assignments||typeof v.assignments!=='object'||Array.isArray(v.assignments))throw new Error('Invalid weekly schedule.');
 const assignments:WeeklySchedule['assignments']={};
 for(const [split,rows] of Object.entries(v.assignments)){
  if(!splitIds.includes(split as SplitId)||!rows||typeof rows!=='object'||Array.isArray(rows))throw new Error('Invalid weekly schedule.');
  const used=new Set<number>(),result:Record<string,number[]>={};
  for(const [day,values] of Object.entries(rows)){
   if(!day.trim()||day in Object.prototype||!Array.isArray(values)||values.some(n=>!Number.isInteger(n)||n<0||n>6||used.has(n)))throw new Error('Invalid weekly schedule.');
   for(const n of values){if(used.has(n))throw new Error('Invalid weekly schedule.');used.add(n)}
   result[day]=values;
  }
  assignments[split as SplitId]=result;
 }
 if(v.startDate!==undefined&&(typeof v.startDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.startDate)||dateKey(dateFromKey(v.startDate))!==v.startDate))throw new Error('Invalid schedule start date.');
 return {split:v.split,...(v.startDate?{startDate:v.startDate}:{}),assignments};
}
/** Each weekday can belong to one workout in a split. */
export function toggleScheduleDay(schedule:WeeklySchedule,split:SplitId,day:string,weekday:number):WeeklySchedule{
 if(!Number.isInteger(weekday)||weekday<0||weekday>6||!day.trim()||day in Object.prototype)return schedule;
 const old=schedule.assignments[split]??{},wasSelected=old[day]?.includes(weekday)??false;
 const rows:Record<string,number[]>={};
 for(const [name,days] of Object.entries(old))rows[name]=days.filter(n=>n!==weekday);
 if(!wasSelected)rows[day]=[...(rows[day]??[]),weekday];
 return {...schedule,assignments:{...schedule.assignments,[split]:rows}};
}
export function scheduledPlan(key:string,schedule:WeeklySchedule):WorkoutPlan|undefined{
 if(!schedule.split||(schedule.startDate&&key<schedule.startDate))return undefined;
 const weekday=dateFromKey(key).getDay();
 const entry=Object.entries(schedule.assignments[schedule.split]??{}).find(([,days])=>days.includes(weekday));
 return entry?{kind:'workout',split:schedule.split,day:entry[0],status:'planned'}:undefined;
}
export function effectivePlan(key:string,calendar:WorkoutCalendar,schedule:WeeklySchedule):WorkoutPlan|undefined{
 const override=calendar[key];
 return override?(override.kind==='empty'?undefined:override):scheduledPlan(key,schedule);
}
export function renameCustomSchedule(schedule:WeeklySchedule,names:string[],origins:Array<string|null>):WeeklySchedule{
 const old=schedule.assignments.custom;
 if(!old)return schedule;
 const rows:Record<string,number[]>={};
 origins.forEach((origin,i)=>{if(origin&&old[origin]&&names[i])rows[names[i]]=old[origin]});
 return {...schedule,assignments:{...schedule.assignments,custom:rows}};
}
export function renameCustomCalendar(calendar:WorkoutCalendar,names:string[],origins:Array<string|null>):WorkoutCalendar{
 const renames=new Map(origins.flatMap((origin,i)=>origin&&names[i]?[[origin,names[i]] as const]:[]));
 const next={...calendar};
 for(const [date,plan] of Object.entries(calendar)){
  if(plan.kind==='workout'&&plan.split==='custom'&&renames.has(plan.day))next[date]={...plan,day:renames.get(plan.day)!};
 }
 return next;
}
export function dateKey(d:Date){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function dateFromKey(key:string){
 const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,12);
}
export function addDays(key:string,n:number){const d=dateFromKey(key);d.setDate(d.getDate()+n);return dateKey(d)}
export function weekStart(key:string){const d=dateFromKey(key);return addDays(key,-((d.getDay()+6)%7))}
export function monthCells(month:string){
 const d=dateFromKey(month);const first=dateKey(new Date(d.getFullYear(),d.getMonth(),1,12));
 const start=weekStart(first),last=new Date(d.getFullYear(),d.getMonth()+1,0,12).getDate();
 const count=Math.ceil((((dateFromKey(first).getDay()+6)%7)+last)/7)*7;
 return Array.from({length:count},(_,i)=>addDays(start,i));
}
export function shiftMonth(key:string,n:number){const d=dateFromKey(key);return dateKey(new Date(d.getFullYear(),d.getMonth()+n,1,12))}
export function parseCalendar(raw:string):WorkoutCalendar{
 const input:unknown=JSON.parse(raw);
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid workout calendar.');
 const result:WorkoutCalendar={};
 for(const [key,value] of Object.entries(input)){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||dateKey(dateFromKey(key))!==key||!value||typeof value!=='object')throw new Error('Invalid calendar date.');
  if(value.kind==='rest'||value.kind==='empty'){result[key]={kind:value.kind};continue}
  if(value.kind!=='workout'||!splitIds.includes(value.split)||typeof value.day!=='string'||!value.day.trim()||!['planned','done','skipped'].includes(value.status))throw new Error('Invalid calendar workout.');
  result[key]={kind:'workout',split:value.split,day:value.day,status:value.status};
 }
 return result;
}
/** Copy the previous week's plan into empty dates only. Completed/skipped workouts become planned. */
export function fillWeekFromPrevious(calendar:WorkoutCalendar,selected:string,schedule:WeeklySchedule={split:null,assignments:{}}):WorkoutCalendar{
 const start=weekStart(selected),next={...calendar};
 for(let i=0;i<7;i++){
  const source=effectivePlan(addDays(start,i-7),calendar,schedule),target=addDays(start,i);
  if(source&&!next[target]&&!effectivePlan(target,calendar,schedule))next[target]=source.kind==='rest'?{kind:'rest'}:{...source,status:'planned'};
 }
 return next;
}
