import React,{useEffect} from 'react';
import {Modal,Text,View} from 'react-native';
import Reanimated,{Easing,useAnimatedStyle,useSharedValue,withDelay,withSpring,withTiming} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';
import type {Workout} from './history';

const DOTS=10;
function Dot({i,color}:{i:number;color:string}){
 const p=useSharedValue(0),angle=i/DOTS*Math.PI*2,far=i%2?54:68;
 useEffect(()=>{p.value=withDelay(180,withTiming(1,{duration:700,easing:Easing.out(Easing.cubic)}))},[p]);
 const style=useAnimatedStyle(()=>({opacity:p.value===0?0:1-p.value,transform:[{translateX:Math.cos(angle)*far*p.value},{translateY:Math.sin(angle)*far*p.value}]}));
 return <Reanimated.View style={[{position:'absolute',width:i%2?6:8,height:i%2?6:8,borderRadius:4,backgroundColor:color},style]}/>;
}
function Panel({workout,onClose}:{workout:Workout;onClose:()=>void}){
 const c=useColors(),{reduced}=useMotion();
 const card=useSharedValue(reduced?1:0),mark=useSharedValue(reduced?1:0);
 useEffect(()=>{
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
  if(reduced){card.value=1;mark.value=1;return}
  card.value=withTiming(1,{duration:240,easing:Easing.out(Easing.cubic)});
  mark.value=withDelay(120,withSpring(1,{damping:11,stiffness:180}));
 },[reduced,card,mark]);
 const panel=useAnimatedStyle(()=>({opacity:card.value,transform:[{scale:0.94+0.06*card.value},{translateY:14*(1-card.value)}]}));
 const pop=useAnimatedStyle(()=>({transform:[{scale:mark.value}]}));
 const sets=workout.exercises.reduce((n,e)=>n+e.sets.length,0);
 const stats=[{label:workout.exercises.length===1?'Exercise':'Exercises',value:workout.exercises.length},{label:sets===1?'Set':'Sets',value:sets}];
 return <View style={{flex:1,justifyContent:'center',padding:24,backgroundColor:'rgba(0,0,0,0.68)'}}>
  <Reanimated.View accessibilityViewIsModal style={[{backgroundColor:c.card,borderRadius:26,borderWidth:1,borderColor:c.line,padding:22,gap:16,alignItems:'stretch'},panel]}>
   <View style={{height:104,alignItems:'center',justifyContent:'center'}}>
    {!reduced&&Array.from({length:DOTS},(_,i)=><Dot key={i} i={i} color={i%3?c.accent:c.secondary}/>)}
    <Reanimated.View style={[{width:72,height:72,borderRadius:36,backgroundColor:c.accent,alignItems:'center',justifyContent:'center'},pop]}>
     <View style={{width:17,height:32,borderRightWidth:5,borderBottomWidth:5,borderColor:c.ink,transform:[{rotate:'45deg'},{translateX:-3},{translateY:-2}]}}/>
    </Reanimated.View>
   </View>
   <View style={{gap:6}}>
    <Text style={{textAlign:'center',fontSize:23,fontWeight:'700',letterSpacing:-0.7,color:c.text}}>Workout complete!</Text>
    <Text style={{textAlign:'center',fontSize:15,lineHeight:22,color:c.mute}}>{workout.day} is in the books. Nice work!</Text>
   </View>
   <View style={{flexDirection:'row',gap:9}}>
    {stats.map(s=><View key={s.label} style={{flex:1,alignItems:'center',paddingVertical:12,borderRadius:18,backgroundColor:c.fill}}>
     <Text style={{fontSize:23,fontWeight:'700',color:c.accent,fontVariant:['tabular-nums']}}>{s.value}</Text>
     <Text style={{fontSize:13,color:c.mute}}>{s.label}</Text>
    </View>)}
   </View>
   <ScalePressable accessibilityRole="button" onPress={onClose} style={{minHeight:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:c.accent}}>
    <Text style={{fontSize:16,fontWeight:'600',color:c.ink}}>Done</Text>
   </ScalePressable>
  </Reanimated.View>
 </View>;
}
export function WorkoutComplete({workout,onClose}:{workout:Workout|null;onClose:()=>void}){
 return <Modal transparent visible={!!workout} animationType="none" statusBarTranslucent onRequestClose={onClose}>
  {workout&&<Panel workout={workout} onClose={onClose}/>}
 </Modal>;
}
