import React,{createContext,useContext,useEffect,useMemo,useRef,useState,useCallback} from 'react';
import {AccessibilityInfo,AppState,Animated,Pressable,StyleProp,ViewStyle,PressableProps,View} from 'react-native';
import Reanimated,{Easing,useAnimatedStyle,useSharedValue,withTiming,withSpring,withDelay,cancelAnimation,FadeInDown,FadeOutUp} from 'react-native-reanimated';
import {useFocusEffect} from 'expo-router';
type Motion={reduced:boolean;active:boolean;ready:boolean};
const Context=createContext<Motion>({reduced:true,active:true,ready:false});
export function MotionProvider({children}:{children:React.ReactNode}){
 const [reduced,R]=useState(true),[ready,Q]=useState(false),[active,A]=useState(AppState.currentState==='active');
 useEffect(()=>{
  let live=true;
  AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live){R(v);Q(true)}}).catch(()=>{if(live)Q(true)});
  const r=AccessibilityInfo.addEventListener('reduceMotionChanged',R);
  const a=AppState.addEventListener('change',s=>A(s==='active'));
  return()=>{live=false;r.remove();a.remove()};
 },[]);
 const value=useMemo(()=>({reduced,active,ready}),[reduced,active,ready]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useMotion=()=>useContext(Context);
export function Entrance({children,delay=0,style}:{children:React.ReactNode;delay?:number;style?:StyleProp<ViewStyle>}){
 const {reduced,ready}=useMotion();const v=useSharedValue(0);
 useEffect(()=>{
  if(!ready)return;
  cancelAnimation(v);v.value=reduced?1:0;
  if(reduced)return;
  v.value=withDelay(delay,withTiming(1,{duration:260,easing:Easing.out(Easing.cubic)}));
  return()=>cancelAnimation(v);
 },[v,reduced,ready,delay]);
 const animatedStyle=useAnimatedStyle(()=>({opacity:v.value,transform:[{translateY:10*(1-v.value)}]}));
 return <Reanimated.View style={[style,animatedStyle]}>{children}</Reanimated.View>;
}
export function ScreenEntrance({children}:{children:React.ReactNode}){
 const {reduced,ready}=useMotion();const v=useSharedValue(0);
 useFocusEffect(useCallback(()=>{
  if(!ready)return;
  cancelAnimation(v);v.value=reduced?1:0;
  if(reduced)return;
  v.value=withTiming(1,{duration:240,easing:Easing.out(Easing.cubic)});
  return()=>cancelAnimation(v);
 },[v,reduced,ready]));
 const animatedStyle=useAnimatedStyle(()=>({opacity:v.value,transform:[{translateY:8*(1-v.value)}]}));
 return <Reanimated.View style={[{gap:16},animatedStyle]}>{children}</Reanimated.View>;
}
export function MotionDisclosure({expanded,children,style}:{expanded:boolean;children:React.ReactNode;style?:StyleProp<ViewStyle>}){
 const {reduced}=useMotion(),progress=useSharedValue(expanded?1:0),height=useSharedValue(0);
 const [mounted,M]=useState(expanded);
 useEffect(()=>{
  if(expanded){M(true);return}
  const timer=setTimeout(()=>M(false),reduced?0:260);
  return()=>clearTimeout(timer);
 },[expanded,reduced]);
 useEffect(()=>{progress.value=reduced?(expanded?1:0):withTiming(expanded?1:0,{duration:240,easing:Easing.inOut(Easing.cubic)});
  return()=>cancelAnimation(progress)},[expanded,reduced,progress]);
 const frame=useAnimatedStyle(()=>({height:height.value*progress.value}));
 const content=useAnimatedStyle(()=>({opacity:progress.value,transform:[{translateY:-6*(1-progress.value)}]}));
 return <Reanimated.View pointerEvents={expanded?'auto':'none'} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded?'auto':'no-hide-descendants'} style={[{overflow:'hidden'},style,frame]}>
  {(expanded||mounted)&&<Reanimated.View onLayout={e=>{height.value=e.nativeEvent.layout.height}} style={[{position:'absolute',top:0,left:0,right:0},content]}>{children}</Reanimated.View>}
 </Reanimated.View>;
}
/** Keep large panels off the per-frame layout path. */
export function ContentDisclosure({expanded,children,style}:{expanded:boolean;children:React.ReactNode;style?:StyleProp<ViewStyle>}){
 const {reduced}=useMotion();
 return <View style={style} pointerEvents={expanded?'auto':'none'} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded?'auto':'no-hide-descendants'}>
  {expanded&&<Reanimated.View entering={reduced?undefined:FadeInDown.duration(160)} exiting={reduced?undefined:FadeOutUp.duration(110)}>{children}</Reanimated.View>}
 </View>;
}
export function MotionChevron({expanded,color}:{expanded:boolean;color:string}){
 const {reduced}=useMotion(),rotation=useSharedValue(expanded?1:0);
 useEffect(()=>{rotation.value=reduced?(expanded?1:0):withSpring(expanded?1:0,{stiffness:320,damping:27,mass:0.75});
  return()=>cancelAnimation(rotation)},[expanded,reduced,rotation]);
 const animatedStyle=useAnimatedStyle(()=>({transform:[{rotate:(rotation.value*180)+'deg'}]}));
 return <Reanimated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{width:22,height:20,alignItems:'center',justifyContent:'center'},animatedStyle]}>
  <View style={{width:12,height:12,borderRightWidth:2.6,borderBottomWidth:2.6,borderColor:color,borderBottomRightRadius:2,transform:[{rotate:'45deg'}]}}/>
 </Reanimated.View>;
}
const AnimatedPressable=Reanimated.createAnimatedComponent(Pressable);
export function ScalePressable({children,style,onPressIn,onPressOut,...props}:PressableProps & {children:React.ReactNode;style?:StyleProp<ViewStyle>}){
 const {reduced}=useMotion();const scale=useSharedValue(1);
 const animatedStyle=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}));
 const animate=(toValue:number)=>{scale.value=reduced?1:withSpring(toValue,{stiffness:340,damping:27,mass:0.7})};
 useEffect(()=>()=>cancelAnimation(scale),[scale]);
 return <AnimatedPressable {...props} style={[style,animatedStyle]} onPressIn={e=>{animate(0.96);onPressIn?.(e)}} onPressOut={e=>{animate(1);onPressOut?.(e)}}>{children}</AnimatedPressable>;
}
export function SuccessPulse(){
 const {reduced,ready}=useMotion();const v=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(!ready)return;v.setValue(reduced?1:0);if(reduced)return;const a=Animated.spring(v,{toValue:1,stiffness:260,damping:13,mass:0.7,useNativeDriver:true});a.start();return()=>a.stop()},[v,reduced,ready]);
 return <Animated.View accessible={false} style={{width:28,height:28,borderRadius:14,backgroundColor:'#8298FF',alignItems:'center',justifyContent:'center',transform:[{scale:v}]}}>
  <View style={{width:10,height:5,borderLeftWidth:2,borderBottomWidth:2,borderColor:'white',transform:[{rotate:'-45deg'}]}}/>
 </Animated.View>;
}



export function AnimatedBar({fraction,color,track}:{fraction:number;color:string;track:string}){
 const {reduced,ready}=useMotion();const v=useSharedValue(0);
 const f=Math.max(0,Math.min(1,fraction));
 useEffect(()=>{
  if(!ready)return;
  v.value=reduced?f:withTiming(f,{duration:260,easing:Easing.out(Easing.cubic)});
  return()=>cancelAnimation(v);
 },[v,f,reduced,ready]);
 const fill=useAnimatedStyle(()=>({transform:[{scaleX:v.value}]}));
 return <View style={{height:8,backgroundColor:track,borderRadius:4,overflow:'hidden'}}>
  <Reanimated.View style={[{height:8,width:'100%',borderRadius:4,backgroundColor:color,transformOrigin:'left center'},fill]}/>
 </View>;
}



