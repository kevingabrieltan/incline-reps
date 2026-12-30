import React,{useEffect} from 'react';
import {useMotion} from './motion';
import {View} from 'react-native';
import Reanimated,{useSharedValue,useAnimatedStyle,withSpring,cancelAnimation} from 'react-native-reanimated';
export function TabIcon({name,color,focused}:{name:string;color:string;focused:boolean}){
 const {reduced,ready}=useMotion();const scale=useSharedValue(focused?1:0.92);
 useEffect(()=>{if(!ready)return;const target=focused?1.12:0.94;scale.value=reduced?target:withSpring(target,{stiffness:300,damping:23,mass:0.7});return()=>cancelAnimation(scale)},[focused,reduced,ready,scale]);
 const animatedStyle=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}));
 const line={backgroundColor:color,borderRadius:2};
 const outline={borderColor:color,borderWidth:1.8};
 return <Reanimated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{width:24,height:24,alignItems:'center',justifyContent:'center'},animatedStyle]}>
 {name==='Log'&&<>
  <View style={{...outline,width:17,height:20,borderRadius:4,justifyContent:'center',paddingHorizontal:3,gap:3}}>
   {[0,1,2].map(i=><View key={i} style={{...line,height:1.6,width:i===2?'65%':'100%'}}/>)}
  </View>
 </>}
 {name==='Timer'&&<>
  <View style={{...line,position:'absolute',top:0,width:8,height:2}}/>
  <View style={{...outline,width:19,height:19,borderRadius:10,marginTop:3}}>
   <View style={{...line,position:'absolute',width:1.8,height:6,left:7,top:2}}/>
   <View style={{...line,position:'absolute',width:5,height:1.8,left:7,top:7,transform:[{rotate:'25deg'}]}}/>
  </View>
 </>}
 {name==='Calendar'&&<View style={{...outline,width:20,height:19,borderRadius:4,marginTop:2}}>
  <View style={{...line,position:'absolute',left:0,right:0,top:4,height:1.8}}/>
  {[0,1].map(i=><View key={i} style={{...line,position:'absolute',top:-4,left:3+i*8,width:2,height:5}}/>)}
  {[0,1,2].map(i=><View key={i} style={{...line,position:'absolute',top:9,left:3+i*4.5,width:2,height:2}}/>)}
 </View>}
 {(name==='index'||name==='Home')&&<>
  <View style={{...line,position:'absolute',width:13,height:2,left:1,top:7,transform:[{rotate:'-43deg'}]}}/>
  <View style={{...line,position:'absolute',width:13,height:2,right:1,top:7,transform:[{rotate:'43deg'}]}}/>
  <View style={{...outline,position:'absolute',top:10,left:5,width:14,height:12,borderTopWidth:0,borderBottomLeftRadius:3,borderBottomRightRadius:3}}/>
  <View style={{...line,position:'absolute',bottom:3,width:3,height:6}}/>
 </>}
 {name==='workouts'&&<View style={{...outline,width:17,height:20,borderRadius:4,justifyContent:'center',gap:3,paddingHorizontal:3}}>
  {[0,1,2].map(n=><View key={n} style={{...line,height:1.5}}/>)}</View>}
 {name==='history'&&<View style={{...outline,width:20,height:20,borderRadius:12}}>
  <View style={{...line,position:'absolute',width:1.8,height:6,left:7.5,top:3}}/>
  <View style={{...line,position:'absolute',width:6,height:1.8,left:8,top:9,transform:[{rotate:'25deg'}]}}/></View>}
 {name==='exercises'&&<View style={{width:19,height:19,flexDirection:'row',flexWrap:'wrap',gap:3}}>
  {[0,1,2,3].map(n=><View key={n} style={{...outline,width:8,height:8,borderRadius:2}}/>)}</View>}
 </Reanimated.View>
}







