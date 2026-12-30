import React,{useEffect,useRef,useSyncExternalStore} from 'react';
import {Animated,Easing,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';
let shown=false;const listeners=new Set<()=>void>();
const set=(v:boolean)=>{shown=v;listeners.forEach(f=>f())};
export const showRestAlert=()=>set(true);
export const hideRestAlert=()=>set(false);
const subscribe=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f)}};
function RestMark(){
 const c=useColors();
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:44,height:44,borderRadius:15,backgroundColor:c.glow,alignItems:'center',justifyContent:'center'}}>
  <View style={{width:11,height:20,borderRightWidth:3,borderBottomWidth:3,borderColor:c.accent,transform:[{rotate:'45deg'},{translateX:-2},{translateY:-1}]}}/>
 </View>;
}
function RestNotice(){
 const c=useColors(),insets=useSafeAreaInsets(),{reduced}=useMotion();
 const progress=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{
  if(reduced){progress.setValue(1);return}
  const a=Animated.timing(progress,{toValue:1,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true});
  a.start();return()=>a.stop();
 },[progress,reduced]);
 const close=()=>{
  if(reduced){hideRestAlert();return}
  Animated.timing(progress,{toValue:0,duration:180,easing:Easing.in(Easing.quad),useNativeDriver:true}).start(({finished})=>{if(finished)hideRestAlert()});
 };
 useEffect(()=>{const t=setTimeout(close,8000);return()=>clearTimeout(t)},[]);
 return <View pointerEvents="box-none" style={{position:'absolute',top:insets.top+8,left:14,right:14,zIndex:91,elevation:12}}>
  <Animated.View accessibilityLiveRegion="assertive" style={{backgroundColor:c.card,borderRadius:24,borderWidth:1,borderColor:c.line,padding:16,gap:14,
   shadowColor:'#000',shadowOpacity:0.28,shadowRadius:16,shadowOffset:{width:0,height:6},
   opacity:progress,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[-18,0]})},{scale:progress.interpolate({inputRange:[0,1],outputRange:[0.97,1]})}]}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
    <RestMark/>
    <View style={{flex:1,gap:3}}>
     <Text style={{color:c.text,fontSize:19,fontWeight:'700',letterSpacing:-0.5}}>Rest complete</Text>
     <Text style={{color:c.mute,fontSize:14,lineHeight:20}}>Your rest period is over. Time to get back to training!</Text>
    </View>
   </View>  
   <ScalePressable accessibilityRole="button" onPress={close} style={{minHeight:44,borderRadius:22,backgroundColor:c.accent,alignItems:'center',justifyContent:'center'}}>
    <Text style={{color:c.ink,fontSize:15,fontWeight:'700'}}>OK</Text>
   </ScalePressable>
  </Animated.View>
 </View>;
}
export function RestAlertHost(){
 return useSyncExternalStore(subscribe,()=>shown)?<RestNotice/>:null;
}
