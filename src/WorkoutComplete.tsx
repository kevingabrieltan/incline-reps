import React,{useEffect} from 'react';
import {Modal,ScrollView,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Reanimated,{Easing,useAnimatedStyle,useSharedValue,withDelay,withSpring,withTiming} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';
import type {HistoryExercise,Workout} from './history';
import {Status,compare,previousBefore,statusText,weightText} from './progress';
import {dateFromKey} from './workoutCalendar';

const DOTS=10;
function Dot({i,color}:{i:number;color:string}){
 const p=useSharedValue(0),angle=i/DOTS*Math.PI*2,far=i%2?54:68;
 useEffect(()=>{p.value=withDelay(180,withTiming(1,{duration:700,easing:Easing.out(Easing.cubic)}))},[p]);
 const style=useAnimatedStyle(()=>({opacity:p.value===0?0:1-p.value,transform:[{translateX:Math.cos(angle)*far*p.value},{translateY:Math.sin(angle)*far*p.value}]}));
 return <Reanimated.View style={[{position:'absolute',width:i%2?6:8,height:i%2?6:8,borderRadius:4,backgroundColor:color},style]}/>;
}
const tone=(c:ReturnType<typeof useColors>,s:Status)=>s==='up'?c.accent:s==='down'?c.danger:c.mute;
function Cell({children,color,flex=1}:{children:React.ReactNode;color:string;flex?:number}){
 return <Text style={{flex,color,fontSize:14,fontVariant:['tabular-nums']}}>{children}</Text>;
}
function ExerciseSummary({e,previous}:{e:HistoryExercise;previous?:HistoryExercise}){
 const c=useColors(),{rows,status,total}=compare(e,previous);
 return <View style={{backgroundColor:c.card,borderRadius:22,borderWidth:1,borderColor:c.line,padding:16,gap:8}}>
  <Text style={{color:c.text,fontSize:18,fontWeight:'700'}}>{e.name}</Text>
  <Text style={{color:tone(c,status),fontSize:13,fontWeight:'600'}}>{status==='first'?'First recorded performance':statusText(status,total)}</Text>
  <View style={{flexDirection:'row',gap:6}}><Cell color={c.mute} flex={0.6}>Set</Cell><Cell color={c.mute} flex={1.4}>Weight</Cell><Cell color={c.mute}>Reps</Cell><Cell color={c.mute} flex={0.6}>RIR</Cell><Cell color={c.mute} flex={1.2}>Change</Cell></View>
  {rows.map(({set,previous:p,delta})=><View key={set.set} style={{gap:2,borderTopWidth:1,borderTopColor:c.line,paddingTop:7}}>
   <View style={{flexDirection:'row',gap:6}}>
    <Cell color={c.mute} flex={0.6}>{set.set}</Cell><Cell color={c.text} flex={1.4}>{weightText(set.weightKg,e.unit)}</Cell><Cell color={c.text}>{set.reps}</Cell><Cell color={c.text} flex={0.6}>{set.rir}</Cell>
    <Cell color={delta?delta>0?c.accent:c.danger:c.mute} flex={1.2}>{delta==null?'—':delta===0?'Same':(delta>0?'+':'−')+Math.abs(delta)}</Cell>
   </View>
   {p&&delta==null&&<Text style={{color:c.mute,fontSize:12}}>Previous: {weightText(p.weightKg,e.unit)} × {p.reps}</Text>}
  </View>)}
 </View>;
}
function Panel({workout,history,onClose,onHome}:{workout:Workout;history:Workout[];onClose:()=>void;onHome:()=>void}){
 const c=useColors(),{reduced}=useMotion(),insets=useSafeAreaInsets();
 const card=useSharedValue(reduced?1:0),mark=useSharedValue(reduced?1:0);
 useEffect(()=>{
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
  if(reduced){card.value=1;mark.value=1;return}
  card.value=withTiming(1,{duration:240,easing:Easing.out(Easing.cubic)});
  mark.value=withDelay(120,withSpring(1,{damping:11,stiffness:180}));
 },[reduced,card,mark]);
 const panel=useAnimatedStyle(()=>({opacity:card.value,transform:[{translateY:14*(1-card.value)}]}));
 const pop=useAnimatedStyle(()=>({transform:[{scale:mark.value}]}));
 const results=workout.exercises.map(e=>{const previous=previousBefore(history,workout.completedAt,e.exerciseId);return {e,previous,status:compare(e,previous).status}});
 const count=(...s:Status[])=>results.filter(r=>s.includes(r.status)).length;
 const sets=workout.exercises.reduce((n,e)=>n+e.sets.length,0);
 const tiles=(items:{label:string;value:number}[])=><View style={{flexDirection:'row',gap:8}}>{items.map(s=><View key={s.label} style={{flex:1,alignItems:'center',paddingVertical:12,borderRadius:18,backgroundColor:c.fill}}>
  <Text style={{fontSize:23,fontWeight:'700',color:c.accent,fontVariant:['tabular-nums']}}>{s.value}</Text>
  <Text style={{fontSize:12,color:c.mute}}>{s.label}</Text>
 </View>)}</View>;
 return <View style={{flex:1,backgroundColor:c.bg,paddingTop:insets.top,paddingBottom:insets.bottom+12}}>
  <Reanimated.View accessibilityViewIsModal style={[{flex:1},panel]}>
   <ScrollView contentContainerStyle={{padding:18,gap:14}}>
    <View style={{height:104,alignItems:'center',justifyContent:'center'}}>
     {!reduced&&Array.from({length:DOTS},(_,i)=><Dot key={i} i={i} color={i%3?c.accent:c.secondary}/>)}
     <Reanimated.View style={[{width:72,height:72,borderRadius:36,backgroundColor:c.accent,alignItems:'center',justifyContent:'center'},pop]}>
      <View style={{width:17,height:32,borderRightWidth:5,borderBottomWidth:5,borderColor:c.ink,transform:[{rotate:'45deg'},{translateX:-3},{translateY:-2}]}}/>
     </Reanimated.View>
    </View>
    <View style={{gap:4}}>
     <Text style={{textAlign:'center',fontSize:26,fontWeight:'700',letterSpacing:-0.7,color:c.text}}>Workout complete!</Text>
     <Text style={{textAlign:'center',fontSize:14,color:c.mute}}>{workout.day} · {dateFromKey(workout.date).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Text>
    </View>
    {tiles([{label:'Exercises',value:workout.exercises.length},{label:'Sets logged',value:sets}])}
    <Text style={{color:c.text,fontSize:21,fontWeight:'700'}}>Overall progress</Text>
    {tiles([{label:'Improved',value:count('up')},{label:'Same',value:count('same')},{label:'Down',value:count('down')},{label:'No compare',value:count('first','changed')}])}
    {results.map(r=><ExerciseSummary key={r.e.order} e={r.e} previous={r.previous}/>)}
   </ScrollView>
  </Reanimated.View>
  <View style={{paddingHorizontal:18,paddingTop:10,gap:4}}>
   <ScalePressable accessibilityRole="button" onPress={onHome} style={{minHeight:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:c.accent}}>
    <Text style={{fontSize:16,fontWeight:'600',color:c.ink}}>Back to Home</Text>
   </ScalePressable>
   <ScalePressable accessibilityRole="button" onPress={onClose} style={{minHeight:44,alignItems:'center',justifyContent:'center'}}>
    <Text style={{fontSize:15,color:c.mute}}>Stay on Log</Text>
   </ScalePressable>
  </View>
 </View>;
}
export function WorkoutComplete({workout,history,onClose,onHome}:{workout:Workout|null;history:Workout[];onClose:()=>void;onHome:()=>void}){
 return <Modal transparent visible={!!workout} animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
  {workout&&<Panel workout={workout} history={history} onClose={onClose} onHome={onHome}/>}
 </Modal>;
}
