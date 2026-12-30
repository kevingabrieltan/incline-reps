import React,{useEffect,useRef,useState} from 'react';
import {Animated,AppState,Easing,Platform,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';

function UpdateMark(){
 const c=useColors();
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:44,height:44,borderRadius:15,backgroundColor:c.glow,alignItems:'center',justifyContent:'center'}}>
  <View style={{width:22,height:24,alignItems:'center',justifyContent:'center'}}>
   <View style={{position:'absolute',top:2,width:2.5,height:12,borderRadius:2,backgroundColor:c.accent}}/>
   <View style={{position:'absolute',top:8,width:9,height:9,borderRightWidth:2.5,borderBottomWidth:2.5,borderColor:c.accent,transform:[{rotate:'45deg'}]}}/>
   <View style={{position:'absolute',bottom:2,width:20,height:3,borderRadius:2,backgroundColor:c.accent}}/>
  </View>
 </View>;
}

function UpdateNotice({onLater}:{onLater:()=>void}){
 const c=useColors(),insets=useSafeAreaInsets(),{reduced}=useMotion();
 const progress=useRef(new Animated.Value(reduced?1:0)).current;
 const [busy,B]=useState(false),[error,E]=useState('');
 useEffect(()=>{
  if(reduced){progress.setValue(1);return}
  const a=Animated.timing(progress,{toValue:1,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true});
  a.start();return()=>a.stop();
 },[progress,reduced]);
 const later=()=>{
  if(busy)return;
  if(reduced){onLater();return}
  Animated.timing(progress,{toValue:0,duration:180,easing:Easing.in(Easing.quad),useNativeDriver:true}).start(({finished})=>{if(finished)onLater()});
 };
 const install=async()=>{
  if(busy)return;B(true);E('');
  try{await Updates.reloadAsync()}
  catch{B(false);E('Could not restart. Please try again.')}
 };
 return <View pointerEvents="box-none" style={{position:'absolute',top:insets.top+8,left:14,right:14,zIndex:90,elevation:12}}>
  <Animated.View accessibilityLiveRegion="polite" style={{backgroundColor:c.card,borderRadius:24,borderWidth:1,borderColor:c.line,padding:16,gap:14,
   shadowColor:'#000',shadowOpacity:0.28,shadowRadius:16,shadowOffset:{width:0,height:6},
   opacity:progress,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[-18,0]})},{scale:progress.interpolate({inputRange:[0,1],outputRange:[0.97,1]})}]}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
    <UpdateMark/>
    <View style={{flex:1,gap:3}}>
     <Text style={{color:c.text,fontSize:19,fontWeight:'700',letterSpacing:-0.5}}>Update available</Text>
     <Text style={{color:c.mute,fontSize:14,lineHeight:20}}>A new version of Incline Reps is ready.</Text>
    </View>
   </View>
   {!!error&&<Text style={{color:c.danger,fontSize:13}}>{error}</Text>}
   <View style={{flexDirection:'row',gap:10}}>
    <ScalePressable accessibilityRole="button" disabled={busy} onPress={()=>void install()} style={{flex:1,minHeight:44,borderRadius:22,backgroundColor:c.accent,alignItems:'center',justifyContent:'center',opacity:busy?0.7:1}}>
     <Text style={{color:c.ink,fontSize:15,fontWeight:'700'}}>{busy?'Restarting…':'Update now'}</Text>
    </ScalePressable>
    <ScalePressable accessibilityRole="button" disabled={busy} onPress={later} style={{minHeight:44,paddingHorizontal:20,borderRadius:22,backgroundColor:c.fill,alignItems:'center',justifyContent:'center'}}>
     <Text style={{color:c.text,fontSize:15,fontWeight:'600'}}>Later</Text>
    </ScalePressable>
   </View>
  </Animated.View>
 </View>;
}

/** Downloads in the background and offers an explicit restart when an update is ready. */
export function UpdateListener(){
 const {isUpdatePending,downloadedUpdate,isStartupProcedureRunning}=Updates.useUpdates();
 const {active}=useMotion();
 const [dismissed,D]=useState<string|null>(null),[ready,R]=useState(false);
 const id=downloadedUpdate?.updateId??downloadedUpdate?.createdAt?.toISOString()??'pending';
 useEffect(()=>{
  if(__DEV__||Platform.OS==='web'||!Updates.isEnabled)return;
  let busy=false,lastCheck=0,downloaded=false,live=true;
  const check=async()=>{
   if(busy||downloaded||Date.now()-lastCheck<60_000)return;
   busy=true;lastCheck=Date.now();
   try{
    const result=await Updates.checkForUpdateAsync();
    if(result.isAvailable){
     const fetched=await Updates.fetchUpdateAsync();
     if(fetched.isNew)downloaded=true;
    }
   }catch{
    // Retry on a later foreground check when the network is available.
   }finally{busy=false}
  };
  if(AppState.currentState==='active')void check();
  const sub=AppState.addEventListener('change',state=>{if(live&&state==='active')void check()});
  const interval=setInterval(()=>{if(AppState.currentState==='active')void check()},300_000);
  return()=>{live=false;sub.remove();clearInterval(interval)};
 },[]);
 useEffect(()=>{
  if(!active||isStartupProcedureRunning||!isUpdatePending){R(false);return}
  const timer=setTimeout(()=>R(true),1400);return()=>clearTimeout(timer);
 },[active,isStartupProcedureRunning,isUpdatePending,id]);
 if(__DEV__||Platform.OS==='web'||!Updates.isEnabled||!active||!ready||!isUpdatePending||dismissed===id)return null;
 return <UpdateNotice key={id} onLater={()=>D(id)}/>;
}
