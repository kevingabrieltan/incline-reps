import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Animated,Easing,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSQLiteContext} from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import {AnimatedBox} from '../AnimatedBox';
import {AnimatedBar,Entrance,ScalePressable,useMotion} from '../motion';
import {Button,Card,Page,useColors} from '../ui';
import {hideRestAlert,showRestAlert} from '../RestAlert';
import {TimerState,initialTimer,parseTimer,remainingSeconds} from '../timer';
const key='restTimerV1',alertId='rest-timer',channel='rest-timer-v2';
const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
async function cancelAlert(id:string|null){
 // The fixed id also catches an alert whose id was never saved. Older saved ids are cancelled too.
 for(const i of new Set([alertId,id??alertId])){
  try{await Notifications.cancelScheduledNotificationAsync(i)}catch{}
  try{await Notifications.dismissNotificationAsync(i)}catch{}
 }
}
async function allowAlerts(){
 await Notifications.setNotificationChannelAsync(channel,{name:'Rest timer',importance:Notifications.AndroidImportance.MAX,sound:'default',enableVibrate:true,vibrationPattern:[0,300,150,300]});
 return (await Notifications.requestPermissionsAsync()).granted;
}
async function scheduleAlert(end:number){
 return Notifications.scheduleNotificationAsync({
  identifier:alertId,
  content:{title:'Rest Timer Finished',body:'Your rest period is over. Time to get back to training!',sound:'default',data:{type:'rest'}},
  trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(end),channelId:channel}
 });
}
const DialTicks=React.memo(function DialTicks({size,arc,track,accent}:{size:number;arc:Animated.Value;track:string;accent:string}){
 const count=80,radius=size/2-10;
 return <>
  {Array.from({length:count},(_,i)=>{
   const angle=i*2*Math.PI/count-Math.PI/2,threshold=(i+0.5)/count;
   const tick={position:'absolute' as const,left:size/2+radius*Math.cos(angle)-1.6,top:size/2+radius*Math.sin(angle)-5,
    width:3.2,height:10,borderRadius:2,transform:[{rotate:(i*360/count)+'deg'}]};
   return <React.Fragment key={i}>
    <View style={{...tick,backgroundColor:track}}/>
    <Animated.View style={{...tick,backgroundColor:accent,opacity:arc.interpolate({
     inputRange:[Math.max(0,threshold-1/count),Math.min(1,threshold+1/count)],outputRange:[0,1],extrapolate:'clamp'
    })}}/>
   </React.Fragment>;
  })}
 </>;
});
function Dial({remaining,duration,progress}:{remaining:number;duration:number;progress:number}){
 const c=useColors(),{width}=useWindowDimensions(),{reduced}=useMotion();
 const size=Math.min(300,Math.max(160,width-96)),radius=size/2-10;
 const fraction=Math.min(1,Math.max(0,progress));
 const arc=useRef(new Animated.Value(fraction)).current,last=useRef(fraction);
 useEffect(()=>{
  const distance=Math.abs(last.current-fraction);last.current=fraction;
  arc.stopAnimation();
  if(reduced||distance>0.08){arc.setValue(fraction);return}
  const a=Animated.timing(arc,{toValue:fraction,duration:Math.min(1000,Math.max(180,distance*duration*1000)),easing:Easing.linear,useNativeDriver:true,isInteraction:false});
  a.start();return()=>a.stop();
 },[arc,fraction,duration,reduced]);

 return <View style={{width:size,height:size,alignSelf:'center',alignItems:'center',justifyContent:'center'}}>
  <View pointerEvents="none" style={{position:'absolute',width:size-35,height:size-35,borderRadius:size/2,backgroundColor:c.card,
   borderWidth:1,borderColor:c.line,shadowColor:c.secondary,shadowOpacity:0.18,shadowRadius:16,elevation:3}}/>
  <DialTicks size={size} arc={arc} track={c.line} accent={c.accent}/>
  <Text accessibilityLabel={clock(remaining)+' remaining'} style={{color:c.text,fontSize:Math.min(60,size/5),fontWeight:'700',letterSpacing:-2.5,fontVariant:['tabular-nums']}}>{clock(remaining)}</Text>
  <Text style={{color:c.mute,fontSize:15,fontWeight:'500'}}>{remaining===0?'Rest complete':'Rest time'}</Text>
 </View>;
}
export function TimerScreen({visible=true}:{visible?:boolean}){
 const db=useSQLiteContext(),c=useColors(),{active}=useMotion();
 const [timer,T]=useState<TimerState>(initialTimer),ref=useRef<TimerState>(initialTimer);
 const [ready,R]=useState(false),[now,N]=useState(Date.now()),[busy,B]=useState(false),lock=useRef(false);
 const [message,M]=useState('');
 const writes=useRef<Promise<unknown>>(Promise.resolve());
 const commit=useCallback((next:TimerState)=>{
  ref.current=next;T(next);
  writes.current=writes.current.catch(()=>{}).then(()=>db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',key,JSON.stringify(next)))
   .catch(()=>M('Could not save the timer settings.'));
 },[db]);
 useEffect(()=>{
  let live=true;
  void db.getFirstAsync<{value:string}>('SELECT value FROM settings WHERE key=?',key).then(row=>{
   if(!live)return;
   if(row){
    try{
     let next=parseTimer(row.value);
     if(next.endsAt!==null&&remainingSeconds(next)===0)next={...next,remaining:0,endsAt:null,notificationId:null};
     ref.current=next;T(next);
    }catch{}
   }
   R(true);
  }).catch(()=>{if(live)R(true)});
  return()=>{live=false};
 },[db]);
 useEffect(()=>{
  if(!active||!ready)return;
  const tick=()=>{
   const time=Date.now();if(ref.current.endsAt!==null)N(time);
   const t=ref.current;
   if(t.endsAt!==null&&remainingSeconds(t,time)===0){
    const late=time-t.endsAt;
    commit({...t,remaining:0,endsAt:null,notificationId:null});
    if(late<600000)showRestAlert();
    if(late<3000)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
   }
  };
  tick();
  const end=ref.current.endsAt;
  if(end===null)return;
  if(!visible){const timeout=setTimeout(tick,Math.max(0,end-Date.now())+30);return()=>clearTimeout(timeout)}
  const interval=setInterval(tick,250);return()=>clearInterval(interval);
 },[active,ready,commit,visible,timer.endsAt]);
 const run=async(fn:()=>Promise<void>)=>{
  if(lock.current||!ready)return;lock.current=true;B(true);
  try{await fn()}catch(e){M(e instanceof Error?e.message:'Timer action failed.')}finally{lock.current=false;B(false)}
 };
 const start=()=>void run(async()=>{
  const t=ref.current;if(t.endsAt!==null)return;
  const remaining=t.remaining>0?t.remaining:t.duration,end=Date.now()+remaining*1000;
  let notificationId:string|null=null,alerts=t.alerts;
  hideRestAlert();await cancelAlert(t.notificationId);
  if(alerts){
   try{
    if(await allowAlerts())notificationId=await scheduleAlert(end);
    else M('Allow notifications in your phone settings to receive rest alerts.');
   }catch{M('Could not schedule the alert. Check notification permissions.')}
  }
  N(Date.now());commit({...t,remaining,endsAt:end,notificationId,alerts});
 });
 const pause=()=>void run(async()=>{
  hideRestAlert();
  const t=ref.current,remaining=remainingSeconds(t);await cancelAlert(t.notificationId);
  commit({...t,remaining,endsAt:null,notificationId:null});
 });
 const reset=()=>void run(async()=>{
  hideRestAlert();
  const t=ref.current;await cancelAlert(t.notificationId);
  commit({...t,remaining:t.duration,endsAt:null,notificationId:null});
 });
 const duration=(seconds:number)=>void run(async()=>{
  hideRestAlert();
  const t=ref.current;await cancelAlert(t.notificationId);
  const n=Math.max(15,Math.min(3600,seconds));
  commit({...t,duration:n,remaining:n,endsAt:null,notificationId:null});
 });
 const toggleAlerts=()=>void run(async()=>{
  const t=ref.current;
  if(t.alerts){await cancelAlert(t.notificationId);commit({...t,alerts:false,alertsOff:true,notificationId:null});return}
  if(!await allowAlerts()){M('Allow notifications in your phone settings to receive rest alerts.');return}
  let id:string|null=null;
  if(t.endsAt!==null&&t.endsAt>Date.now())id=await scheduleAlert(t.endsAt);
  commit({...t,alerts:true,alertsOff:false,notificationId:id});
 });
 const remaining=remainingSeconds(timer,now),running=timer.endsAt!==null;
 return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:c.bg}}><Page>
  <Text style={{fontSize:38,fontWeight:'800',letterSpacing:-1.8,color:c.text}}>Timer</Text>
  <Entrance><Card>
   <Dial remaining={remaining} duration={timer.duration} progress={timer.endsAt===null?timer.remaining/timer.duration:(timer.endsAt-now)/(timer.duration*1000)}/>
   <AnimatedBar fraction={remaining/timer.duration} color={c.accent} track={c.fill}/>
   <View style={{flexDirection:'row',gap:10}}>
    <View style={{flex:1}}><Button primary label={running?'Pause':remaining===0?'Start again':remaining===timer.duration?'Start':'Resume'} disabled={!ready||busy} onPress={running?pause:start}/></View>
    <View style={{flex:1}}><Button label="Reset" disabled={!ready||busy} onPress={reset}/></View>
   </View>
  </Card></Entrance>
  <Entrance delay={60}><Card>
   <Text style={{color:c.text,fontSize:20,fontWeight:'700'}}>Rest duration</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {[60,90,120,180,300].map(n=><ScalePressable key={n} accessibilityRole="button" accessibilityState={{selected:timer.duration===n}} disabled={busy||!ready} onPress={()=>duration(n)}
     style={{flexGrow:1,flexBasis:48,minHeight:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:timer.duration===n?c.accent:c.fill}}>
     <Text style={{fontWeight:'600',color:timer.duration===n?c.ink:c.text}}>{n<120?n+'s':n/60+'m'}</Text>
    </ScalePressable>)}
   </View>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
    <Button label="− 15s" disabled={busy||!ready||timer.duration<=15} onPress={()=>duration(timer.duration-15)}/>
    <Text style={{color:c.text,fontSize:18,fontWeight:'700',fontVariant:['tabular-nums']}}>{clock(timer.duration)}</Text>
    <Button label="+ 15s" disabled={busy||!ready||timer.duration>=3600} onPress={()=>duration(timer.duration+15)}/>
   </View>
  </Card></Entrance>
  <ScalePressable accessibilityRole="button" onPress={toggleAlerts} disabled={busy||!ready}
   style={{backgroundColor:c.card,borderColor:c.line,borderWidth:1,borderRadius:18,padding:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
   <Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>Background alerts</Text>
   <Text style={{color:timer.alerts?c.accent:c.mute,fontWeight:'600'}}>{timer.alerts?'On':'Off'}</Text>
  </ScalePressable>
  <AnimatedBox visible={!!message} title="Timer" message={message} onClose={()=>M('')} actions={[{label:'OK'}]}/>
 </Page></SafeAreaView>;
}



