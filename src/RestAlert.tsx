import React,{useEffect,useSyncExternalStore} from 'react';
import {StatusBar,Text,View} from 'react-native';
import Reanimated,{FadeInUp,FadeOutUp} from 'react-native-reanimated';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';
let shown=false;const listeners=new Set<()=>void>();
const set=(v:boolean)=>{shown=v;listeners.forEach(f=>f())};
export const showRestAlert=()=>set(true);
export const hideRestAlert=()=>set(false);
const subscribe=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f)}};
export function RestAlertHost(){
 const visible=useSyncExternalStore(subscribe,()=>shown),c=useColors(),{reduced}=useMotion();
 useEffect(()=>{if(!visible)return;const t=setTimeout(hideRestAlert,8000);return()=>clearTimeout(t)},[visible]);
 if(!visible)return null;
 return <Reanimated.View entering={reduced?undefined:FadeInUp.duration(240)} exiting={reduced?undefined:FadeOutUp.duration(160)} accessibilityLiveRegion="assertive"
  style={{position:'absolute',left:16,right:16,top:(StatusBar.currentHeight??44)+8,backgroundColor:c.card,borderColor:c.accent,borderWidth:1,borderRadius:22,padding:16,flexDirection:'row',alignItems:'center',gap:12,elevation:8}}>
  <View style={{flex:1,gap:3}}>
   <Text style={{color:c.accent,fontSize:17,fontWeight:'800'}}>REST COMPLETE</Text>
   <Text style={{color:c.text,fontSize:14}}>Your rest period is over.</Text>
   <Text style={{color:c.mute,fontSize:14}}>Time to get back to training!</Text>
  </View>
  <ScalePressable accessibilityRole="button" onPress={hideRestAlert} style={{minHeight:44,paddingHorizontal:18,borderRadius:22,backgroundColor:c.accent,alignItems:'center',justifyContent:'center'}}>
   <Text style={{color:c.ink,fontWeight:'700'}}>OK</Text>
  </ScalePressable>
 </Reanimated.View>;
}
