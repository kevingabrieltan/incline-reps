import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Pressable,ScrollView,Text,View} from 'react-native';
import {useSQLiteContext} from 'expo-sqlite';
import {SafeAreaView} from 'react-native-safe-area-context';
import {AnimatedBox} from '../AnimatedBox';
import {Button,Card,Page,useColors} from '../ui';
import {ScalePressable,ContentDisclosure,MotionChevron} from '../motion';
import {daysFor,SPLITS,splitIds,parseSimpleLog,simpleKey,type SimpleLog,type SplitId} from '../simpleLog';
import {calendarKey,weeklyScheduleKey,dateFromKey,dateKey,fillWeekFromPrevious,monthCells,parseCalendar,parseWeeklySchedule,shiftMonth,weekStart,weekdaysMondayFirst,toggleScheduleDay,effectivePlan,scheduledPlan,type WeeklySchedule,type WorkoutCalendar as Calendar,type WorkoutPlan} from '../workoutCalendar';

export type WorkoutRequest={split:SplitId;day:string;id:number};
export function CalendarScreen({visible,onOpenWorkout,onScheduleChange}:{visible:boolean;onOpenWorkout:(split:SplitId,day:string)=>void;onScheduleChange?:()=>void}){
 const db=useSQLiteContext(),c=useColors();
 const [log,L]=useState<SimpleLog|null>(null),[error,E]=useState('');
 const load=useCallback(async()=>{
  try{const row=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',simpleKey);L(row?parseSimpleLog(row.value):null);E('')}
  catch(e){E(e instanceof Error?e.message:'Could not load workout days.')}
 },[db]);
 useEffect(()=>{
  if(!visible)return;void load();
  const sub=AppState.addEventListener('change',s=>{if(s==='active')void load()});return()=>sub.remove();
 },[visible,load]);
 return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:c.bg}}><Page>
  <Text style={{color:c.text,fontSize:34,fontWeight:'800',letterSpacing:-1.6}}>Calendar</Text>
  {!!error&&<Text style={{color:c.danger}}>{error}</Text>}
  <WorkoutCalendarCard log={log} visible={visible} onOpenWorkout={onOpenWorkout} onScheduleChange={onScheduleChange}/>
 </Page></SafeAreaView>;
}
const weekdays=['M','T','W','T','F','S','S'];
const statusColors={planned:'#8298FF',done:'#34C78B',skipped:'#FFAE57'};
function monthTitle(key:string){return dateFromKey(key).toLocaleDateString(undefined,{month:'long',year:'numeric'})}
function fullDate(key:string){return dateFromKey(key).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}
function MonthGrid({month,selected,today,plans,onMonth,onSelect}:{month:string;selected:string;today:string;plans:Record<string,WorkoutPlan>;onMonth:(m:string)=>void;onSelect:(d:string)=>void}){
 const c=useColors(),cells=monthCells(month);
 return <View style={{gap:10}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <ScalePressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={()=>onMonth(shiftMonth(month,-1))} style={{width:38,height:38,alignItems:'center',justifyContent:'center',backgroundColor:c.fill,borderRadius:13}}><Text style={{color:c.text,fontSize:23}}>‹</Text></ScalePressable>
   <Text style={{color:c.text,fontSize:18,fontWeight:'700',letterSpacing:-0.5}}>{monthTitle(month)}</Text>
   <ScalePressable accessibilityRole="button" accessibilityLabel="Next month" onPress={()=>onMonth(shiftMonth(month,1))} style={{width:38,height:38,alignItems:'center',justifyContent:'center',backgroundColor:c.fill,borderRadius:13}}><Text style={{color:c.text,fontSize:23}}>›</Text></ScalePressable>
  </View>
  <View style={{flexDirection:'row'}}>{weekdays.map((w,i)=><Text key={i} style={{flex:1,textAlign:'center',color:c.mute,fontSize:12,fontWeight:'600'}}>{w}</Text>)}</View>
  {Array.from({length:cells.length/7},(_,row)=><View key={row} style={{flexDirection:'row'}}>
   {cells.slice(row*7,row*7+7).map(key=>{
    const plan=plans[key],outside=key.slice(0,7)!==month.slice(0,7),active=key===selected,isToday=key===today;
    return <Pressable key={key} accessibilityRole="button" accessibilityLabel={fullDate(key)+(isToday?', today':'')+(plan?plan.kind==='rest'?', rest day':', '+plan.day+', '+plan.status:'')} accessibilityState={{selected:active}}
     android_ripple={{color:c.glow,borderless:false}} onPress={()=>onSelect(key)} style={({pressed})=>({flex:1,minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:13,borderWidth:1,borderColor:active||isToday?c.accent:'transparent',backgroundColor:active?c.glow:'transparent',opacity:pressed?0.7:outside?0.5:1})}>
     <Text style={{fontSize:15,fontWeight:active||isToday?'800':'600',color:active||isToday?c.accent:c.text}}>{dateFromKey(key).getDate()}</Text>
     <View style={{height:6,justifyContent:'center'}}>{plan&&<View style={{width:6,height:6,borderRadius:3,backgroundColor:plan.kind==='rest'?c.mute:statusColors[plan.status]}}/>}</View>
    </Pressable>;
   })}
  </View>)}
 </View>;
}
type Edit={date:string;plan:WorkoutPlan};
const weekdayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function PlannerArrow({expanded}:{expanded:boolean}){
 const c=useColors();
 return <View style={{width:36,height:36,borderRadius:13,backgroundColor:c.fill,alignItems:'center',justifyContent:'center'}}>
  <MotionChevron expanded={expanded} color={c.text}/>
 </View>;
}
function WeeklyPlanner({log,schedule,disabled,onChange}:{log:SimpleLog|null;schedule:WeeklySchedule;disabled:boolean;onChange:(s:WeeklySchedule)=>void}){
 const c=useColors(),[expanded,T]=useState(false),[splitOpen,U]=useState(false);
 const split=schedule.split;
 const days=split?(log?daysFor(log,split):SPLITS[split].days):[];
 const count=split?Object.values(schedule.assignments[split]??{}).reduce((n,d)=>n+d.length,0):0;
 return <View style={{backgroundColor:c.secondaryBg,borderRadius:20,borderWidth:1,borderColor:c.line,overflow:'hidden'}}>
  <ScalePressable accessibilityRole="button" accessibilityLabel="Weekly training plan" accessibilityState={{expanded}} onPress={()=>{T(v=>!v);if(expanded)U(false)}}
   style={{padding:15,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}>
   <View style={{flex:1,gap:4}}>
    <Text style={{color:c.mute,fontSize:12,fontWeight:'700',letterSpacing:0.7}}>WEEKLY TRAINING PLAN</Text>
    <Text style={{color:c.text,fontSize:19,fontWeight:'700',letterSpacing:-0.5}}>{split?SPLITS[split].label:'Set up your week'}</Text>
    {split&&<Text style={{color:c.mute,fontSize:13}}>{count} {count===1?'workout day':'workout days'} per week</Text>}
   </View>
   <PlannerArrow expanded={expanded}/>
  </ScalePressable>
  <ContentDisclosure expanded={expanded}><View style={{paddingHorizontal:15,paddingBottom:15,gap:12}}>
   <View style={{height:1,backgroundColor:c.line}}/>
   <ScalePressable accessibilityRole="button" accessibilityLabel="Choose training split" accessibilityState={{expanded:splitOpen,disabled}} disabled={disabled} onPress={()=>U(v=>!v)}
    style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:12,borderRadius:15,backgroundColor:c.fill}}>
    <View style={{gap:3,flex:1}}><Text style={{color:c.mute,fontSize:12,fontWeight:'600'}}>Training split</Text>
     <Text style={{color:c.text,fontSize:16,fontWeight:'700'}}>{split?SPLITS[split].label:'Select a split'}</Text></View>
    <PlannerArrow expanded={splitOpen}/>
   </ScalePressable>
   <ContentDisclosure expanded={splitOpen&&expanded}><View style={{gap:6}}>
    {splitIds.map(id=><ScalePressable key={id} accessibilityRole="button" accessibilityState={{selected:split===id,disabled}} disabled={disabled}
     onPress={()=>{onChange({...schedule,split:id,startDate:schedule.startDate??weekStart(dateKey(new Date()))});U(false)}}
     style={{minHeight:44,paddingHorizontal:13,borderRadius:12,justifyContent:'center',backgroundColor:split===id?c.glow:c.card,borderWidth:1,borderColor:split===id?c.accent:c.line}}>
     <Text style={{color:split===id?c.accent:c.text,fontWeight:'600'}}>{SPLITS[id].label}</Text>
    </ScalePressable>)}
    {split&&<ScalePressable accessibilityRole="button" disabled={disabled} onPress={()=>{onChange({...schedule,split:null});U(false)}} style={{padding:12}}>
     <Text style={{color:c.mute,fontWeight:'600'}}>Turn off weekly plan</Text></ScalePressable>}
   </View></ContentDisclosure>
   {split&&<Text style={{color:c.mute,fontSize:13,lineHeight:19}}>Choose the weekdays for each workout.</Text>}
   {split&&days.map(day=><View key={day} style={{gap:9,padding:12,borderRadius:16,backgroundColor:c.card,borderWidth:1,borderColor:c.line}}>
    <Text style={{color:c.text,fontWeight:'700',fontSize:16}}>{day}</Text>
    <View style={{flexDirection:'row',gap:4}}>{weekdaysMondayFirst.map(n=>{
     const active=schedule.assignments[split]?.[day]?.includes(n)??false;
     return <ScalePressable key={n} accessibilityRole="button" accessibilityLabel={day+', '+weekdayNames[n]} accessibilityState={{selected:active,disabled}} disabled={disabled}
      onPress={()=>onChange(toggleScheduleDay(schedule,split,day,n))}
      style={{flex:1,minHeight:36,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:active?c.accent:c.fill}}>
      <Text style={{fontSize:12,fontWeight:'700',color:active?c.ink:c.text}}>{weekdayNames[n].slice(0,3)}</Text>
     </ScalePressable>;
    })}</View>
   </View>)}
   {split&&<Text style={{color:c.mute,fontSize:12,lineHeight:18}}>Repeats weekly. Tap a date on the calendar to change it. Each weekday can have one workout.</Text>}
   {split==='custom'&&<Text style={{color:c.mute,fontSize:12}}>Edit your custom workout names and list in Log.</Text>}
  </View></ContentDisclosure>
 </View>;
}
export function WorkoutCalendarCard({log,visible,onOpenWorkout,onScheduleChange}:{log:SimpleLog|null;visible:boolean;onOpenWorkout:(split:SplitId,day:string)=>void;onScheduleChange?:()=>void}){
 const db=useSQLiteContext(),c=useColors();
 const [today,Y]=useState(()=>dateKey(new Date())),todayRef=useRef(today);
 const [plans,P]=useState<Calendar>({}),[month,M]=useState(today),[selected,S]=useState(today);
 const [schedule,H]=useState<WeeklySchedule>({split:null,assignments:{}});
 const scheduleRef=useRef(schedule);
 const [edit,E]=useState<Edit|null>(null);
 const [error,X]=useState(''),[busy,B]=useState(false),[loaded,L]=useState(false),[confirmClear,Q]=useState(false);
 const writes=useRef<Promise<unknown>>(Promise.resolve());
 useEffect(()=>{
  if(!visible)return;
  let timer:ReturnType<typeof setTimeout>;
  const refresh=(select:boolean)=>{
   const now=new Date(),key=dateKey(now),changed=todayRef.current!==key;
   todayRef.current=key;Y(key);
   if(select||changed){M(key);S(key)}
   clearTimeout(timer);
   const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,0,50);
   timer=setTimeout(()=>refresh(false),Math.max(1000,midnight.getTime()-now.getTime()));
  };
  refresh(true);
  const sub=AppState.addEventListener('change',state=>{if(state==='active')refresh(false)});
  return()=>{clearTimeout(timer);sub.remove()};
 },[visible]);
 const load=useCallback(async()=>{
  try{await writes.current.catch(()=>{});const row=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',calendarKey);
   const weekly=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',weeklyScheduleKey);
   const next=weekly?parseWeeklySchedule(weekly.value):{split:null,assignments:{}} as WeeklySchedule;
   scheduleRef.current=next;H(next);P(row?parseCalendar(row.value):{});X('');L(true);
  }catch(e){X(e instanceof Error?e.message:'Could not load the calendar.');L(false)}
 },[db]);
 useEffect(()=>{
  if(!visible)return;void load();
  const sub=AppState.addEventListener('change',s=>{if(s==='active')void load()});return()=>sub.remove();
 },[visible,load]);
 const save=async(next:Calendar)=>{
  B(true);X('');
  try{
   const write=writes.current.catch(()=>{}).then(()=>db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',calendarKey,JSON.stringify(next)));
   writes.current=write;await write;P(next);onScheduleChange?.();return true;
  }catch{X('Could not save the calendar. Please try again.');return false}finally{B(false)}
 };
 const saveSchedule=(next:WeeklySchedule)=>{
  scheduleRef.current=next;H(next);X('');
  const write=writes.current.catch(()=>{}).then(()=>db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',weeklyScheduleKey,JSON.stringify(next)));
  writes.current=write;
  void write.then(()=>onScheduleChange?.()).catch(()=>{});
  void write.catch(async()=>{if(scheduleRef.current===next){await load();X('Could not save the weekly plan. Please try again.')}});
 };
 const open=(date:string)=>{
  S(date);M(date);const split=log?.activeSplit??'upperLower';
  E({date,plan:effectivePlan(date,plans,schedule)??{kind:'workout',split,day:log?.splits[split].day??SPLITS[split].days[0],status:'planned'}});
  Q(false);X('');
 };
 const close=()=>{if(busy)return;E(null);Q(false);X('')};
 const setPlan=(plan:WorkoutPlan)=>{if(edit)E({...edit,plan});Q(false);X('')};
 const available=(split:SplitId):readonly string[]=>log?daysFor(log,split):SPLITS[split].days;
 const commit=async(openLog=false)=>{
  if(!edit||busy)return;
  const {date,plan}=edit;
  if(plan.kind==='workout'&&!available(plan.split).includes(plan.day)){X('Choose an available workout day first.');return}
  try{
   const next={...plans,[date]:plan};
   if(!await save(next))return;
   E(null);
   if(openLog&&plan.kind==='workout')onOpenWorkout(plan.split,plan.day);
  }catch(e){X(e instanceof Error?e.message:'Could not move the workout.')}
 };
 const clear=async()=>{
  if(!edit)return;const next={...plans};if(scheduledPlan(edit.date,schedule))next[edit.date]={kind:'empty'};else delete next[edit.date];
  if(await save(next)){E(null);Q(false)}
 };
 const restoreWeekly=async()=>{
  if(!edit)return;const next={...plans};delete next[edit.date];
  if(await save(next)){E(null);Q(false)}
 };
 const fill=async()=>{
  const next=fillWeekFromPrevious(plans,selected,schedule);
  if(Object.keys(next).length===Object.keys(plans).length){X('No empty days to fill from the previous week.');return}
  await save(next);
 };
 const selectMonth=(m:string)=>{M(m);S(m);X('')};
 const selectedPlan=effectivePlan(selected,plans,schedule),week=weekStart(selected);
 const displayPlans:Record<string,WorkoutPlan>={};
 for(const key of monthCells(month)){const plan=effectivePlan(key,plans,schedule);if(plan)displayPlans[key]=plan}
 return <Card>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Text style={{color:c.text,fontSize:23,fontWeight:'700',letterSpacing:-0.7}}>Workout calendar</Text>
   <ScalePressable accessibilityRole="button" onPress={()=>{M(today);S(today);X('')}} style={{paddingHorizontal:13,paddingVertical:7,borderRadius:18,backgroundColor:c.glow}}><Text style={{color:c.accent,fontWeight:'700',fontSize:13}}>Today</Text></ScalePressable>
  </View>
  <WeeklyPlanner log={log} schedule={schedule} disabled={!loaded||busy} onChange={saveSchedule}/>
  <MonthGrid month={month} selected={selected} today={today} plans={displayPlans} onMonth={selectMonth} onSelect={open}/>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:14}}>
   {(['planned','done','skipped'] as const).map(status=><View key={status} style={{flexDirection:'row',alignItems:'center',gap:6}}>
    <View style={{width:9,height:9,borderRadius:5,backgroundColor:statusColors[status]}}/>
    <Text style={{color:c.mute,fontSize:13,fontWeight:'600'}}>{status[0].toUpperCase()+status.slice(1)}</Text>
   </View>)}
  </View>
  <Text style={{color:c.mute,fontSize:13}}>Tap a date to edit its workout or rest day.</Text>
  {selectedPlan&&<View style={{padding:13,borderRadius:15,backgroundColor:c.secondaryBg,borderWidth:1,borderColor:c.line,gap:3}}>
   <Text style={{color:c.mute,fontSize:12,fontWeight:'600'}}>{fullDate(selected)}</Text>
   <Text style={{color:c.text,fontSize:16,fontWeight:'700'}}>{selectedPlan.kind==='rest'?'Rest day':selectedPlan.day+' · '+selectedPlan.status}</Text>
  </View>}
  <Button label={'Fill week '+fullDate(week)+' from previous week'} disabled={!loaded||busy} onPress={()=>void fill()}/>
  {!!error&&!edit&&<Text style={{color:c.danger}}>{error}</Text>}
  <AnimatedBox visible={!!edit} title={edit?fullDate(edit.date):'Workout calendar'} onClose={close}>
   {edit&&<ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:430}} contentContainerStyle={{gap:14,paddingBottom:4}}>
    {<>
     <View style={{flexDirection:'row',gap:8}}>
      <Button label="Workout" primary={edit.plan.kind==='workout'} onPress={()=>{const split=log?.activeSplit??'upperLower';setPlan({kind:'workout',split,day:log?.splits[split].day??SPLITS[split].days[0],status:'planned'})}}/>
      <Button label="Rest day" primary={edit.plan.kind==='rest'} onPress={()=>setPlan({kind:'rest'})}/>
     </View>
     {edit.plan.kind==='workout'&&<>
      <Text style={{color:c.mute,fontWeight:'600'}}>Training split</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{splitIds.map(split=><Button key={split} label={SPLITS[split].label} primary={edit.plan.kind==='workout'&&edit.plan.split===split}
       onPress={()=>setPlan({kind:'workout',split,day:available(split)[0],status:edit.plan.kind==='workout'?edit.plan.status:'planned'})}/>)}</View>
      <Text style={{color:c.mute,fontWeight:'600'}}>Workout day</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{available(edit.plan.split).map(day=><Button key={day} label={day} primary={edit.plan.kind==='workout'&&edit.plan.day===day}
       onPress={()=>{if(edit.plan.kind==='workout')setPlan({...edit.plan,day})}}/>)}</View>
      <Text style={{color:c.mute,fontWeight:'600'}}>Status</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['planned','done','skipped'] as const).map(status=><ScalePressable key={status} accessibilityRole="button"
       accessibilityState={{selected:edit.plan.kind==='workout'&&edit.plan.status===status}}
       onPress={()=>{if(edit.plan.kind==='workout')setPlan({...edit.plan,status})}}
       style={{paddingHorizontal:16,minHeight:44,borderRadius:22,justifyContent:'center',borderWidth:1,borderColor:statusColors[status],backgroundColor:edit.plan.kind==='workout'&&edit.plan.status===status?statusColors[status]:c.fill}}>
       <Text style={{color:edit.plan.kind==='workout'&&edit.plan.status===status?'#101018':statusColors[status],fontWeight:'700'}}>{status[0].toUpperCase()+status.slice(1)}</Text>
      </ScalePressable>)}</View>
     </>}
     <Button primary label="Save day" disabled={busy} onPress={()=>void commit()}/>
     {edit.plan.kind==='workout'&&<Button label="Save and open workout" disabled={busy} onPress={()=>void commit(true)}/>}
     {plans[edit.date]&&scheduledPlan(edit.date,schedule)&&<Button label="Use weekly plan" disabled={busy} onPress={()=>void restoreWeekly()}/>}
     {(plans[edit.date]?.kind!=='empty'&&(plans[edit.date]||scheduledPlan(edit.date,schedule)))&&<>
      {confirmClear?<><Text style={{color:c.mute}}>Remove this date’s plan?</Text><Button danger label="Confirm remove" disabled={busy} onPress={()=>void clear()}/><Button label="Cancel" onPress={()=>Q(false)}/></>:
       <Button danger label="Remove plan" onPress={()=>Q(true)}/>}</>}
    </>}
    {!!error&&<Text style={{color:c.danger}}>{error}</Text>}
   </ScrollView>}
  </AnimatedBox>
 </Card>;
}
