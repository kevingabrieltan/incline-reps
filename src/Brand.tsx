import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,Image,Pressable,Text,View} from 'react-native';
import {useMotion} from './motion';
import {useColors} from './ui';
const logo=require('../assets/icon.png');
export function IronLogLogo({size=44}:{size?:number}){
 const c=useColors();
 return <Image source={logo} accessibilityLabel="Incline Reps logo" resizeMode="cover"
  style={{width:size,height:size,borderRadius:size*0.28,borderWidth:1,borderColor:c.line}}/>;
}
/** An unframed barbell mark for the opening animation. */
function IntroMark({progress}:{progress:Animated.Value}){
 const c=useColors();
 const left=progress.interpolate({inputRange:[0,1],outputRange:[-15,0]});
 const right=progress.interpolate({inputRange:[0,1],outputRange:[15,0]});
 const plate=(side:'left'|'right')=><Animated.View style={{
  position:'absolute',top:7,[side]:0,width:30,height:50,
  opacity:progress,transform:[{translateX:side==='left'?left:right}]
 }}>
  <View style={{position:'absolute',[side]:0,top:10,width:8,height:30,borderRadius:2,backgroundColor:c.accent}}/>
  <View style={{position:'absolute',[side]:11,top:0,width:15,height:50,borderRadius:3,backgroundColor:c.text}}/>
 </Animated.View>;
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:112,height:64}}>
  <Animated.View style={{position:'absolute',left:13,right:13,top:29,height:6,borderRadius:3,backgroundColor:c.accent,
   opacity:progress,transform:[{scaleX:progress.interpolate({inputRange:[0,1],outputRange:[0.45,1]})}]}}/>
  {plate('left')}{plate('right')}
 </View>;
}
/** Short launch animation. It can be dismissed by tapping anywhere. */
export function LaunchIntro(){
 const c=useColors(),{ready,reduced}=useMotion();
 const [visible,V]=useState(true);
 const opacity=useRef(new Animated.Value(1)).current,mark=useRef(new Animated.Value(0)).current;
 const title=useRef(new Animated.Value(0)).current,line=useRef(new Animated.Value(0)).current;
 const animation=useRef<Animated.CompositeAnimation|null>(null);
 const dismiss=()=>{animation.current?.stop();V(false)};
 useEffect(()=>{
  if(!ready)return;
  if(reduced){V(false);return}
  const a=Animated.sequence([
   Animated.parallel([
    Animated.timing(mark,{toValue:1,duration:480,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
    Animated.sequence([Animated.delay(140),Animated.timing(title,{toValue:1,duration:360,easing:Easing.out(Easing.cubic),useNativeDriver:true})]),
    Animated.sequence([Animated.delay(250),Animated.timing(line,{toValue:1,duration:380,easing:Easing.out(Easing.cubic),useNativeDriver:true})])
   ]),
   Animated.delay(180),
   Animated.timing(opacity,{toValue:0,duration:240,easing:Easing.inOut(Easing.quad),useNativeDriver:true})
  ]);
  animation.current=a;a.start(({finished})=>{if(finished)V(false)});
  return()=>a.stop();
 },[ready,reduced,mark,title,line,opacity]);
 if(!visible)return null;
 return <Animated.View style={{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:100,elevation:20,backgroundColor:c.bg,opacity}}>
  <Pressable accessibilityLabel="Skip opening animation" onPress={dismiss} style={{flex:1,alignItems:'center',justifyContent:'center'}}>
   <IntroMark progress={mark}/>
   <Animated.View style={{marginTop:18,alignItems:'center',gap:12,opacity:title,
    transform:[{translateY:title.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}}>
    <Text style={{fontSize:38,fontWeight:'800',letterSpacing:-1.8,color:c.text}}>Incline Reps</Text>
    <Text style={{fontSize:15,fontWeight:'600',letterSpacing:0.4,color:c.mute,marginTop:-6}}>by Kevin Tan</Text>
    <Animated.View style={{height:3,width:44,borderRadius:2,backgroundColor:c.accent,
     opacity:line,transform:[{scaleX:line}]}}/>
   </Animated.View>
  </Pressable>
 </Animated.View>;
}
