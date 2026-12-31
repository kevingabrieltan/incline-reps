import {useCallback,useEffect,useRef,useState} from 'react';
import {Keyboard,ScrollView,TextInput} from 'react-native';

/** Tracks the keyboard and scrolls the focused input into the visible part of a ScrollView. */
export function useKeyboardReveal(scrollRef:React.RefObject<React.ComponentRef<typeof ScrollView>|null>,offset:React.RefObject<number>){
 const [open,O]=useState(false),frame=useRef(0);
 const reveal=useCallback(()=>{
  cancelAnimationFrame(frame.current);
  frame.current=requestAnimationFrame(()=>{
   const input=TextInput.State.currentlyFocusedInput(),scroll=scrollRef.current;
   if(!input||!scroll||!Keyboard.isVisible())return;
   scroll.getNativeScrollRef()?.measureInWindow((_x,top,_w,height)=>{
    if(!height)return;
    input.measureInWindow((_a,y,_b,inputHeight)=>{
     const space=16,below=y+inputHeight+space-(top+height),above=top+space-y;
     // Never push the top of the input out of view to show its bottom.
     const move=above>0?-above:below>0?Math.min(below,-above):0;
     if(move)scroll.scrollTo({y:Math.max(0,offset.current+move),animated:true});
    });
   });
  });
 },[scrollRef,offset]);
 useEffect(()=>{
  const show=Keyboard.addListener('keyboardDidShow',()=>{O(true);reveal()});
  const hide=Keyboard.addListener('keyboardDidHide',()=>O(false));
  return()=>{show.remove();hide.remove();cancelAnimationFrame(frame.current)};
 },[reveal]);
 return {open,reveal};
}
