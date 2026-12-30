import {useFocusEffect} from 'expo-router';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Animated,Text,View} from 'react-native';
import {ScalePressable,Entrance,useMotion} from '../motion';
import {useColors,Label,Card} from '../ui';
type Day={label:string;count:number;today:boolean};
function HeroArt(){
 const {reduced,active,ready}=useMotion();const spin=useRef(new Animated.Value(0)).current;
 useFocusEffect(useCallback(()=>{
  spin.stopAnimation();if(!ready||reduced||!active)return;
  const loop=Animated.loop(Animated.timing(spin,{toValue:1,duration:18000,useNativeDriver:true,isInteraction:false}));
  loop.start();return()=>loop.stop();
 },[spin,reduced,active,ready]));
 const rotate=spin.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
 return <View pointerEvents="none" style={{position:'absolute',right:-26,top:16,width:166,height:166,alignItems:'center',justifyContent:'center'}}>
  {[150,120,88,56].map((size,i)=><View key={size} style={{position:'absolute',width:size,height:size,borderRadius:size/2,borderWidth:1,borderColor:'rgba(190,210,255,'+(0.22+i*0.07)+')'}}/>)}
  <Animated.View style={{position:'absolute',width:150,height:150,borderRadius:75,transform:[{rotate}]}}>
   <View style={{position:'absolute',top:-3,left:70,width:10,height:10,borderRadius:5,backgroundColor:'#A5B5FF'}}/>
   <View style={{position:'absolute',bottom:8,right:22,width:6,height:6,borderRadius:3,backgroundColor:'#8298FF'}}/>
  </Animated.View>
  <View style={{width:23,height:23,borderRadius:12,backgroundColor:'rgba(159,191,255,0.30)'}}/>
 </View>;
}
function SettingsGlyph({color}:{color:string}){
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:24,height:24,alignItems:'center',justifyContent:'center'}}>
  {Array.from({length:8},(_,i)=>{const angle=i*Math.PI/4;return <View key={i} style={{position:'absolute',width:2.5,height:5,borderRadius:2,backgroundColor:color,left:10.75+9*Math.sin(angle),top:9.5-9*Math.cos(angle),transform:[{rotate:(i*45)+'deg'}]}}/>})}
  <View style={{width:15,height:15,borderRadius:8,borderWidth:2,borderColor:color}}/>
 </View>;
}
export function DashboardHeader({onSettings}:{onSettings:()=>void}){
 const c=useColors();
 return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
 <View style={{gap:3}}><Text style={{color:c.text,fontSize:32,fontWeight:'800',letterSpacing:-1.5}}>Incline Reps</Text>
   <Text style={{color:c.mute,fontSize:15}}>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Text></View>
  <ScalePressable accessibilityRole="button" accessibilityLabel="Settings" onPress={onSettings} style={{width:44,height:44,borderRadius:22,backgroundColor:c.card,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}>
   <SettingsGlyph color={c.text}/>
  </ScalePressable>
 </View>;
}
export function DashboardHero({active,scheduled,onStart}:{active:boolean;scheduled?:string;onStart:()=>void}){
 const c=useColors();
 const left=[28,28,32],right=[37,42,60];
 return <View style={{borderRadius:28,minHeight:213,overflow:'hidden',backgroundColor:c.fill,padding:22,justifyContent:'space-between'}}>
  <View pointerEvents="none" style={{position:'absolute',inset:0,flexDirection:'row'}}>
   {Array.from({length:48},(_,i)=>{
    const f=i/47;const rgb=left.map((v,j)=>Math.round(v+(right[j]-v)*f));
    return <View key={i} style={{flex:1,backgroundColor:'rgb('+rgb.join(',')+')'}}/>;
   })}
  </View>
  <HeroArt/>
  <View style={{maxWidth:'72%',gap:6}}>
   <Text style={{fontSize:11,fontWeight:'700',letterSpacing:2,color:c.highlight}}>TRAINING</Text>
   <Text style={{fontSize:30,lineHeight:34,fontWeight:'700',letterSpacing:-1.1,color:'#FFFFFF'}}>{active?'Session in progress':scheduled||'Ready to train?'}</Text>
  </View>
  <ScalePressable accessibilityRole="button" onPress={onStart} style={{alignSelf:'flex-start',backgroundColor:c.accent,paddingHorizontal:20,paddingVertical:12,borderRadius:24,marginTop:22,flexDirection:'row',alignItems:'center',gap:9}}>
   <Text style={{fontSize:16,fontWeight:'700',color:c.ink}}>{active?'Resume workout':'Start workout'}</Text>
   <Text style={{fontSize:19,fontWeight:'600',color:c.ink}}>→</Text>
  </ScalePressable>
 </View>;
}
function Count({value}:{value:number}){
 const {reduced,ready}=useMotion();const v=useRef(new Animated.Value(0)).current;const [n,N]=useState(value);
 useEffect(()=>{
  if(!ready)return;
  if(reduced){N(value);return}
  const id=v.addListener(e=>N(Math.round(e.value)));v.setValue(0);
  const a=Animated.timing(v,{toValue:value,duration:600,useNativeDriver:false,isInteraction:false});a.start();
  return()=>{a.stop();v.removeListener(id)};
 },[value,reduced,ready,v]);
 const c=useColors();return <Text style={{fontSize:34,fontWeight:'700',letterSpacing:-1.5,color:c.text,fontVariant:['tabular-nums']}}>{n}</Text>;
}
export function MetricTile({value,label,delay}:{value:number;label:string;delay:number}){
 const c=useColors();return <Entrance delay={delay} style={{flex:1}}>
  <View style={{backgroundColor:c.card,borderRadius:22,padding:17,gap:2,borderWidth:1,borderColor:c.line}}>
   <Count value={value}/><Text style={{color:c.mute,fontSize:14,fontWeight:'500'}}>{label}</Text>
  </View>
 </Entrance>;
}
export function WeekStrip({days}:{days:Day[]}){
 const c=useColors();const max=Math.max(1,...days.map(d=>d.count));
 return <Card><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
  <Label heading>This week</Label><Label muted>{days.reduce((n,d)=>n+d.count,0)} sessions</Label></View>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',gap:6}}>
  {days.map((d,i)=><Entrance key={i} delay={i*35} style={{flex:1,alignItems:'center',gap:8}}>
   <View style={{height:56,width:'100%',alignItems:'center',justifyContent:'flex-end'}}>
    <View style={{height:d.count?Math.max(22,52*d.count/max):9,width:20,borderRadius:10,backgroundColor:d.count?c.accent:c.line}}/>
   </View>
   <Text style={{fontSize:12,fontWeight:d.today?'700':'500',color:d.today?c.accent:c.mute}}>{d.label}</Text>
  </Entrance>)}
  </View>
 </Card>;
}
export function DashboardLink({title,subtitle,onPress}:{title:string;subtitle?:string;onPress:()=>void}){
 const c=useColors();return <ScalePressable accessibilityRole="button" onPress={onPress} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:c.card,borderRadius:18,padding:16,borderWidth:1,borderColor:c.line}}>
  <View style={{flex:1,gap:3}}><Text style={{color:c.text,fontSize:17,fontWeight:'600'}}>{title}</Text>{subtitle&&<Text style={{color:c.mute,fontSize:14}}>{subtitle}</Text>}</View>
  <Text style={{color:c.accent,fontSize:22,fontWeight:'500'}}>›</Text>
 </ScalePressable>;
}







