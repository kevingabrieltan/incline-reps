import React,{useCallback,useEffect,useRef,useState} from 'react';
import {MainTabs} from '../../src/MainTabs';
import {SimpleLogScreen} from '../../src/screens/simpleLog';
import {TimerScreen} from '../../src/screens/timer';
import {HomeDashboard} from '../../src/screens/homeDashboard';
import {CalendarScreen,type WorkoutRequest} from '../../src/screens/workoutCalendar';
import type {SplitId} from '../../src/simpleLog';
import {useTodayWorkout} from '../../src/useTodayWorkout';
export default function Home(){
 const [tab,T]=useState<'Home'|'Log'|'Calendar'|'Timer'>('Home');
 const [request,R]=useState<WorkoutRequest|null>(null),sequence=useRef(0);
 const {today,refresh}=useTodayWorkout();
 const lastAssignment=useRef<string|null>(null),autoRequest=useRef<number|null>(null);
 useEffect(()=>{void refresh()},[tab,refresh]);
 useEffect(()=>{
  const plan=today.plan;
  const key=JSON.stringify([today.date,plan?.kind==='workout'&&plan.status!=='skipped'?[plan.split,plan.day]:null]);
  if(lastAssignment.current===key)return;
  lastAssignment.current=key;
  if(plan?.kind==='workout'&&plan.status!=='skipped'){
   const id=++sequence.current;autoRequest.current=id;R({split:plan.split,day:plan.day,id});
  }else{
   const previous=autoRequest.current;autoRequest.current=null;
   R(old=>old?.id===previous?null:old);
  }
 },[today]);
 const openWorkout=useCallback((split:SplitId,day:string)=>{R({split,day,id:++sequence.current});T('Log')},[]);
 const openToday=()=>{const plan=today.plan;if(plan?.kind==='workout')openWorkout(plan.split,plan.day);else T('Log')};
 return <MainTabs tab={tab} onTab={T} home={<HomeDashboard visible={tab==='Home'} todayWorkout={today} onOpenLog={openToday}/>}
  calendar={<CalendarScreen visible={tab==='Calendar'} onOpenWorkout={openWorkout} onScheduleChange={()=>void refresh()}/>}
  log={<SimpleLogScreen workoutRequest={request} onHome={()=>T('Home')}/>} timer={<TimerScreen visible={tab==='Timer'}/>}/>;
}
