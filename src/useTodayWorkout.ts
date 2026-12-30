import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useSQLiteContext} from 'expo-sqlite';
import {calendarKey,weeklyScheduleKey,dateKey,effectivePlan,parseCalendar,parseWeeklySchedule,type WorkoutPlan} from './workoutCalendar';

export type TodayWorkout={date:string;plan:WorkoutPlan|undefined};

/** Read the same effective plan used by the calendar, including date overrides. */
export function useTodayWorkout(){
 const db=useSQLiteContext(),revision=useRef(0);
 const [today,setToday]=useState<TodayWorkout>(()=>({date:dateKey(new Date()),plan:undefined}));
 const refresh=useCallback(async()=>{
  const id=++revision.current,date=dateKey(new Date());
  try{
   const [calendar,weekly]=await Promise.all([
    db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',calendarKey),
    db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',weeklyScheduleKey)
   ]);
   const plan=effectivePlan(date,calendar?parseCalendar(calendar.value):{},weekly?parseWeeklySchedule(weekly.value):{split:null,assignments:{}});
   if(id===revision.current)setToday(old=>old.date===date&&JSON.stringify(old.plan)===JSON.stringify(plan)?old:{date,plan});
  }catch{
   if(id===revision.current)setToday(old=>old.date===date?old:{date,plan:undefined});
  }
 },[db]);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>;
  const schedule=()=>{
   clearTimeout(timer);
   const now=new Date(),midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,0,50);
   timer=setTimeout(()=>{void refresh();schedule()},Math.max(1000,midnight.getTime()-now.getTime()));
  };
  schedule();
  const sub=AppState.addEventListener('change',state=>{if(state==='active'){void refresh();schedule()}});
  return()=>{clearTimeout(timer);sub.remove();revision.current++};
 },[refresh]);
 return {today,refresh};
}
