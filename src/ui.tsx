import React,{createContext,useContext,useMemo,useState} from 'react';
import {Text,StyleSheet,View,TextInput,ScrollView,TextInputProps,ScrollViewProps,useColorScheme} from 'react-native';
import {ScalePressable,ScreenEntrance} from './motion';
import {showDialog} from './dialogs';
type Colors={bg:string;secondaryBg:string;card:string;text:string;mute:string;subtle:string;accent:string;secondary:string;highlight:string;glow:string;ink:string;line:string;danger:string;fill:string};
const dark:Colors={bg:'#0A0A0C',secondaryBg:'#111114',card:'#1C1C20',text:'#FFFFFF',mute:'#A1A1AA',subtle:'#71717A',accent:'#8298FF',secondary:'#647FFF',highlight:'#A5B5FF',glow:'rgba(130,152,255,0.15)',ink:'#101018',line:'#303036',danger:'#FF838B',fill:'#25252A'};
const light:Colors={bg:'#F3F5FA',secondaryBg:'#EBEEF5',card:'#FFFFFF',text:'#18233A',mute:'#64718A',subtle:'#64718A',accent:'#365FD9',secondary:'#294FC4',highlight:'#5276E1',glow:'rgba(54,95,217,0.15)',ink:'#FFFFFF',line:'#DCE3F0',danger:'#B42335',fill:'#E7ECF7'};
const Context=createContext(light);
export function Theme({mode,children}:{mode:string;children:React.ReactNode}){
 const system=useColorScheme();const c=useMemo(()=>mode==='light'||(mode==='system'&&system==='light')?light:dark,[mode,system]);
 return <Context.Provider value={c}>{children}</Context.Provider>;
}
export const useColors=()=>useContext(Context);
export function Page({children,scrollProps}:{children:React.ReactNode;scrollProps?:ScrollViewProps & {ref?:React.Ref<React.ComponentRef<typeof ScrollView>>}}){
 const c=useColors();return <ScrollView style={{flex:1,backgroundColor:c.bg}} contentContainerStyle={{paddingHorizontal:20,paddingTop:18,paddingBottom:36}} keyboardShouldPersistTaps="handled" {...scrollProps}><ScreenEntrance>{children}</ScreenEntrance></ScrollView>;
}
export function Label({children,muted=false,heading=false}:{children:React.ReactNode;muted?:boolean;heading?:boolean}){
 const c=useColors();return <Text style={{color:muted?c.mute:c.text,fontSize:heading?26:16,fontWeight:heading?'700':'400',letterSpacing:heading?-0.9:0,lineHeight:heading?32:23}}>{children}</Text>;
}
export function Card({children,selected=false}:{children:React.ReactNode;selected?:boolean}){
 const c=useColors();return <View style={{backgroundColor:c.card,borderRadius:24,padding:20,gap:14,borderWidth:1,borderColor:selected?c.accent:c.line}}>{children}</View>;
}
export function Row({children}:{children:React.ReactNode}){return <View style={styles.row}>{children}</View>}
export function Button({label,onPress,primary=false,disabled=false,danger=false}:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean;danger?:boolean}){
 const c=useColors();return <ScalePressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={{minHeight:48,paddingHorizontal:18,paddingVertical:10,borderRadius:28,justifyContent:'center',alignItems:'center',opacity:disabled?0.45:1,backgroundColor:primary?c.accent:c.fill}}>
  <Text style={{fontWeight:'600',fontSize:16,color:danger?c.danger:primary?c.ink:c.text}}>{label}</Text>
 </ScalePressable>;
}
export function Field(props:TextInputProps & {label?:string}){
 const c=useColors();const {label,onFocus,onBlur,...rest}=props;const [focus,F]=useState(false);
 return <View style={{gap:6,flexShrink:1}}>{label&&<Label muted>{label}</Label>}<TextInput {...rest}
  onFocus={e=>{F(true);onFocus?.(e)}} onBlur={e=>{F(false);onBlur?.(e)}}
  accessibilityLabel={props.accessibilityLabel??label} placeholderTextColor={c.mute}
  style={[{color:c.text,backgroundColor:c.secondaryBg,borderColor:focus?c.accent:c.line,borderWidth:focus?1.5:1,borderRadius:16,minHeight:48,paddingHorizontal:13,fontSize:16},rest.style]} /></View>;
}
export const styles=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}});
export const confirm=(title:string,message:string,action:()=>void)=>showDialog(title,message,[{text:'Cancel',style:'cancel'},{text:'Confirm',style:'destructive',onPress:action}]);
export async function perform(fn:()=>Promise<void>){try{await fn()}catch(e){showDialog('Could not complete action',e instanceof Error?e.message:String(e))}}
export function date(n:number){return new Date(n).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}
export const round=(n:number)=>Math.round(n*100)/100;
export const ThemeControl=createContext<(mode:string)=>void>(()=>{});
export const useThemeControl=()=>useContext(ThemeControl);






