import React,{useCallback,useEffect,useState} from 'react';
import {AppState,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSQLiteContext} from 'expo-sqlite';
import {IronLogLogo} from '../Brand';
import {Entrance,ScalePressable} from '../motion';
import {Page,useColors} from '../ui';
import {SimpleLog,SPLITS,parseSimpleLog,simpleKey} from '../simpleLog';
import {dateFromKey} from '../workoutCalendar';
import {Workout,historyKey,loadHistory} from '../history';
import {compare,recordsOf,setsText,statusText,weightChange,weightText} from '../progress';
import type {TodayWorkout} from '../useTodayWorkout';

function LastResult({id,history}:{id:string;history:Workout[]}){
 const c=useColors(),[latest,before]=recordsOf(id,history);
 if(!latest)return <Text style={{color:c.mute,fontSize:13}}>No completed workout yet</Text>;
 const {status,total}=compare(latest.exercise,before?.exercise);
 const weight=weightChange(latest.exercise,before?.exercise);
 return <View style={{gap:2,marginTop:3}}>
  <Text style={{color:c.text,fontSize:13,fontWeight:'600',fontVariant:['tabular-nums']}}>{setsText(latest.exercise)}</Text>
  {status==='changed'&&<Text style={{color:c.mute,fontSize:12}}>Before: {setsText(before.exercise)}</Text>}
  {!!weight&&<Text style={{color:weight>0?c.accent:c.danger,fontSize:12,fontWeight:'600'}}>{weight>0?'▲ +':'▼ −'}{weightText(Math.abs(weight),latest.exercise.unit)} top weight vs previous</Text>}
  {status!=='first'&&status!=='changed'&&!(status==='same'&&weight)&&<Text style={{color:status==='up'?c.accent:status==='down'?c.danger:c.mute,fontSize:12,fontWeight:'600'}}>{status==='up'?'▲ ':status==='down'?'▼ ':''}{statusText(status,total)}{status==='same'?'':' vs previous'}</Text>}
 </View>;
}
export function HomeDashboard({visible,todayWorkout,onOpenLog}:{visible:boolean;todayWorkout:TodayWorkout;onOpenLog:()=>void}){
 const db=useSQLiteContext(),c=useColors();
 const [log,setLog]=useState<SimpleLog|null>(null),[error,setError]=useState('');
 const [loaded,setLoaded]=useState(false),[history,setHistory]=useState<Workout[]>([]);
 const load=useCallback(async()=>{
  try{
   const row=await db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',simpleKey);
   setLog(row?parseSimpleLog(row.value):null);setHistory(await loadHistory(db));setError('');
  }catch(e){setError(e instanceof Error?e.message:'Could not read your workout.')}finally{setLoaded(true)}
 },[db]);
 useEffect(()=>{
  if(!visible)return;
  void load();
  const sub=AppState.addEventListener('change',state=>{if(state==='active')void load()});
  return()=>sub.remove();
 },[visible,load]);
 const plan=todayWorkout.plan,workout=plan?.kind==='workout'?plan:null;
 const split=workout?.split??null,day=workout?.day??null;
 const exercises=log&&split&&day?(log.splits[split].lists[day]??[]):[];
 const sets=exercises.reduce((n,e)=>n+e.sets.length,0);
 const entered=exercises.reduce((n,e)=>n+e.sets.filter(s=>s.weightKg!=null||s.reps!=null).length,0);
 const today=dateFromKey(todayWorkout.date).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
 return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:c.bg}}><Page>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
   <IronLogLogo size={44}/>
   <View style={{gap:2}}><Text style={{color:c.text,fontSize:34,fontWeight:'800',letterSpacing:-1.6}}>Home</Text>
    <Text style={{color:c.mute,fontSize:14}}>{today}</Text></View>
  </View>
  <Entrance>
   <View style={{backgroundColor:'#1B2033',borderRadius:26,padding:22,gap:14,overflow:'hidden',borderWidth:1,borderColor:'#353D60'}}>
    <View pointerEvents="none" style={{position:'absolute',right:-35,top:-38,width:145,height:145,borderRadius:80,backgroundColor:'#252E50'}}/>
    <View pointerEvents="none" style={{position:'absolute',right:-20,top:-24,width:113,height:113,borderRadius:60,backgroundColor:'#2D3861'}}/>
    <Text style={{color:'#A5B5FF',fontSize:12,fontWeight:'700',letterSpacing:1.5}}>TODAY’S WORKOUT</Text>
    <Text style={{color:'#FFFFFF',fontSize:30,fontWeight:'700',letterSpacing:-1}}>{day??(plan?.kind==='rest'?'Rest day':'No workout planned')}</Text>
    <Text style={{color:'#B7BDD0',fontSize:15}}>{split?SPLITS[split].label+(workout?.status==='done'?' · Done':workout?.status==='skipped'?' · Skipped':''):'Set your schedule in Calendar.'}</Text>
    <ScalePressable accessibilityRole="button" onPress={onOpenLog} style={{alignSelf:'flex-start',backgroundColor:c.accent,borderRadius:24,paddingHorizontal:19,minHeight:46,justifyContent:'center'}}>
     <Text style={{color:c.ink,fontWeight:'700',fontSize:16}}>{split?'Open workout log':'Open Log'}  →</Text>
    </ScalePressable>
   </View>
  </Entrance>
  {error!==''&&<View style={{gap:8}}><Text style={{color:c.danger}}>{error}</Text><ScalePressable onPress={()=>void load()} accessibilityRole="button"><Text style={{color:c.accent}}>Try again</Text></ScalePressable></View>}
  <Entrance delay={60}>
   <Text style={{color:c.text,fontSize:23,fontWeight:'700',letterSpacing:-0.6,marginBottom:10}}>Workout overview</Text>
   <View style={{flexDirection:'row',gap:9}}>
    {[{label:'Exercises',value:exercises.length},{label:'Sets listed',value:sets},{label:'Sets entered',value:entered}].map(item=><View key={item.label} style={{flex:1,minWidth:0,backgroundColor:c.card,borderColor:c.line,borderWidth:1,borderRadius:20,padding:13,gap:3}}>
     <Text style={{color:c.text,fontSize:29,fontWeight:'700',letterSpacing:-1,fontVariant:['tabular-nums']}}>{loaded&&!error?item.value:'—'}</Text>
     <Text style={{color:c.mute,fontSize:12,fontWeight:'500'}}>{item.label}</Text>
    </View>)}
   </View>
  </Entrance>
  <Entrance delay={110}>
   <View style={{backgroundColor:c.card,borderRadius:22,borderWidth:1,borderColor:c.line,padding:18,gap:12}}>
    <Text style={{color:c.text,fontSize:21,fontWeight:'700',letterSpacing:-0.5}}>Exercise list</Text>
    {exercises.length?exercises.map((e,i)=><ScalePressable key={e.id} accessibilityRole="button" onPress={onOpenLog}
     style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8,borderTopWidth:1,borderTopColor:c.line}}>
      <View style={{width:34,height:34,borderRadius:11,backgroundColor:c.glow,alignItems:'center',justifyContent:'center'}}><Text style={{color:c.accent,fontWeight:'700'}}>{i+1}</Text></View>
      <View style={{flex:1,gap:2}}><Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>{e.name}</Text><Text style={{color:c.mute,fontSize:13}}>{e.sets.length} sets · {e.tracking}</Text><LastResult id={historyKey(e,history)} history={history}/></View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:20,height:20,alignItems:'center',justifyContent:'center',transform:[{rotate:'-90deg'}]}}>
       <View style={{width:9,height:9,borderRightWidth:2.2,borderBottomWidth:2.2,borderColor:'#FFFFFF',borderBottomRightRadius:2,transform:[{rotate:'45deg'}]}}/>
      </View>
     </ScalePressable>):<Text style={{color:c.mute,fontSize:15}}>{loaded?'Your exercises will appear here when you add them in Log.':'Loading workout…'}</Text>}
   </View>
  </Entrance>
 </Page></SafeAreaView>;
}
