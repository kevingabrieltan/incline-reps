import React,{useEffect,useRef} from 'react';
import {Modal,Pressable,Text,View} from 'react-native';
import Reanimated,{Easing,useAnimatedStyle,useSharedValue,withTiming,cancelAnimation,runOnJS} from 'react-native-reanimated';
import {ScalePressable,useMotion} from './motion';
import {useColors} from './ui';
export type BoxAction={label:string;onPress?:()=>void;destructive?:boolean};
export function AnimatedBox({visible,title,message,actions,onClose,children}:{visible:boolean;title:string;message?:string;actions?:BoxAction[];onClose:()=>void;children?:React.ReactNode}){
 const c=useColors(),{reduced}=useMotion();
 const progress=useSharedValue(0);
 useEffect(()=>{
  if(!visible){progress.value=0;return}
  progress.value=reduced?1:0;
  if(reduced)return;
  progress.value=withTiming(1,{duration:240,easing:Easing.out(Easing.cubic)});
  return()=>cancelAnimation(progress);
 },[visible,reduced,progress]);
 const backdrop=useAnimatedStyle(()=>({opacity:progress.value}));
 const panel=useAnimatedStyle(()=>({opacity:progress.value,transform:[{scale:0.94+0.06*progress.value},{translateY:14*(1-progress.value)}]}));
 const closing=useRef(false);
 const dismiss=(action?:()=>void)=>{
  if(closing.current)return;
  closing.current=true;
  const finish=()=>{closing.current=false;onClose();action?.()};
  if(reduced){finish();return}
  progress.value=withTiming(0,{duration:160,easing:Easing.in(Easing.quad)},finished=>{if(finished)runOnJS(finish)()});
 };
 return <Modal transparent visible={visible} animationType="none" onRequestClose={()=>dismiss()} statusBarTranslucent>
  <View style={{flex:1,justifyContent:'center',padding:24}}>
   <Reanimated.View style={[{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'rgba(0,0,0,0.68)'},backdrop]}>
    <Pressable accessibilityLabel="Dismiss dialog" onPress={()=>dismiss()} style={{flex:1}}/>
   </Reanimated.View>
   <Reanimated.View accessibilityViewIsModal style={[{backgroundColor:c.card,borderRadius:26,borderWidth:1,borderColor:c.line,padding:22,gap:16,shadowColor:c.secondary,shadowOpacity:0.12,shadowRadius:18,elevation:5},panel]}>
    <Text style={{fontSize:23,fontWeight:'700',letterSpacing:-0.7,color:c.text}}>{title}</Text>
    {message&&<Text style={{fontSize:15,lineHeight:22,color:c.mute}}>{message}</Text>}
    {children}
    {actions?.map((a,i)=><ScalePressable key={a.label} accessibilityRole="button" onPress={()=>dismiss(a.onPress)}
     style={{minHeight:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:i===0&&!a.destructive?c.accent:c.fill}}>
     <Text style={{fontSize:16,fontWeight:'600',color:a.destructive?c.danger:i===0?c.ink:c.text}}>{a.label}</Text>
    </ScalePressable>)}
   </Reanimated.View>
  </View>
 </Modal>;
}


