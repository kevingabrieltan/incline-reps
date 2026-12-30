import React,{useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import Reanimated,{useAnimatedStyle,useSharedValue,withSpring,cancelAnimation} from 'react-native-reanimated';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';
import {TabIcon} from './TabIcon';
type MainTab='Home'|'Log'|'Calendar'|'Timer';
const tabs:MainTab[]=['Home','Log','Calendar','Timer'];
export function MainTabs({home,log,calendar,timer,tab,onTab}:{home:React.ReactNode;log:React.ReactNode;calendar:React.ReactNode;timer:React.ReactNode;tab:MainTab;onTab:(tab:MainTab)=>void}){
 const c=useColors(),{reduced}=useMotion();
 const [width,W]=useState(0),position=useSharedValue(tabs.indexOf(tab));
 const visited=useRef(new Set<MainTab>(['Home','Timer']));visited.current.add(tab);
 useEffect(()=>{
  if(reduced){position.value=tabs.indexOf(tab);return}
  position.value=withSpring(tabs.indexOf(tab),{stiffness:320,damping:28,mass:0.75});
  return()=>cancelAnimation(position);
 },[tab,reduced,position]);
 const indicator=useAnimatedStyle(()=>({transform:[{translateX:position.value*(width-8)/tabs.length}]}));
 return <View style={{flex:1,backgroundColor:c.bg}}>
  <View style={{flex:1}}>
   <View style={{flex:1,display:tab==='Home'?'flex':'none'}} accessibilityElementsHidden={tab!=='Home'} importantForAccessibility={tab==='Home'?'auto':'no-hide-descendants'}>{home}</View>
   <View style={{flex:1,display:tab==='Log'?'flex':'none'}} accessibilityElementsHidden={tab!=='Log'} importantForAccessibility={tab==='Log'?'auto':'no-hide-descendants'}>{visited.current.has('Log')&&log}</View>
   <View style={{flex:1,display:tab==='Calendar'?'flex':'none'}} accessibilityElementsHidden={tab!=='Calendar'} importantForAccessibility={tab==='Calendar'?'auto':'no-hide-descendants'}>{visited.current.has('Calendar')&&calendar}</View>
   <View style={{flex:1,display:tab==='Timer'?'flex':'none'}} accessibilityElementsHidden={tab!=='Timer'} importantForAccessibility={tab==='Timer'?'auto':'no-hide-descendants'}>{visited.current.has('Timer')&&timer}</View>
  </View>
  <SafeAreaView edges={['bottom']} style={{backgroundColor:c.card,borderTopWidth:1,borderTopColor:c.line,borderTopLeftRadius:22,borderTopRightRadius:22}}>
   <View style={{paddingHorizontal:20,paddingTop:8,paddingBottom:8}}>
    <View onLayout={e=>W(e.nativeEvent.layout.width)} style={{flexDirection:'row',padding:4,borderRadius:17,backgroundColor:c.bg}}>
     {width>8&&<Reanimated.View pointerEvents="none" style={[{position:'absolute',left:4,top:4,bottom:4,width:(width-8)/tabs.length,borderRadius:13,backgroundColor:c.glow},indicator]}/>}
     {tabs.map(item=><ScalePressable key={item} accessibilityRole="tab" accessibilityState={{selected:tab===item}} onPress={()=>onTab(item)}
      style={{flex:1,minHeight:54,borderRadius:13,alignItems:'center',justifyContent:'center',gap:2}}>
      <TabIcon name={item} focused={tab===item} color={tab===item?c.accent:c.mute}/>
      <Text style={{fontSize:12,fontWeight:'700',color:tab===item?c.accent:c.mute}}>{item}</Text>
     </ScalePressable>)}
    </View>
   </View>
  </SafeAreaView>
 </View>;
}

