import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,GestureResponderEvent,PanResponder,ScrollView,ScrollViewProps,Text,View} from 'react-native';
import * as Haptics from 'expo-haptics';
import {useMotion} from './motion';
import {useColors} from './ui';
import {destinationFor,RowMeasure} from './reorder';

export function useReorderScroll(){
 const scrollRef=useRef<React.ComponentRef<typeof ScrollView>>(null),offset=useRef(0),content=useRef(0),bounds=useRef({top:0,height:0});
 const [dragging,D]=useState(false);
 const begin=useCallback(()=>{
  D(true);
  scrollRef.current?.measureInWindow((_x,y,_w,h)=>{bounds.current={top:y,height:h}});
 },[]);
 const end=useCallback(()=>D(false),[]);
 const scrollBy=useCallback((amount:number)=>{
  const max=Math.max(0,content.current-bounds.current.height);
  const next=Math.max(0,Math.min(max,offset.current+amount));
  if(next!==offset.current){offset.current=next;scrollRef.current?.scrollTo({y:next,animated:false})}
 },[]);
 const pageProps=useMemo<ScrollViewProps & {ref:React.RefObject<React.ComponentRef<typeof ScrollView>|null>}>(()=>({
  ref:scrollRef,scrollEnabled:!dragging,scrollEventThrottle:dragging?16:100,
  onScroll:e=>{offset.current=e.nativeEvent.contentOffset.y},
  onScrollEndDrag:e=>{offset.current=e.nativeEvent.contentOffset.y},
  onMomentumScrollEnd:e=>{offset.current=e.nativeEvent.contentOffset.y},
  onContentSizeChange:(_w,h)=>{content.current=h}
 }),[dragging]);
 return {pageProps,offset,bounds,begin,end,scrollBy};
}
type ScrollControl=ReturnType<typeof useReorderScroll>;
type Item={id:string};
type Drag={from:number;to:number;height:number};
type HandleProps={panHandlers:ReturnType<typeof PanResponder.create>['panHandlers'];moveUp:()=>void;moveDown:()=>void;canUp:boolean;canDown:boolean;label:string};
function Handle({panHandlers,moveUp,moveDown,canUp,canDown,label}:HandleProps){
 const c=useColors();
 return <View {...panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={'Reorder '+label}
  accessibilityHint="Drag to reorder, or use accessibility actions."
  accessibilityActions={[...(canUp?[{name:'increment',label:'Move up'}]:[]),...(canDown?[{name:'decrement',label:'Move down'}]:[])]}
  onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='increment')moveUp();if(e.nativeEvent.actionName==='decrement')moveDown()}}
  style={{width:42,height:42,borderRadius:14,backgroundColor:c.fill,alignItems:'center',justifyContent:'center',gap:3}}>
  {[0,1,2].map(i=><View key={i} style={{flexDirection:'row',gap:4}}>
   {[0,1].map(j=><View key={j} style={{width:3.5,height:3.5,borderRadius:2,backgroundColor:c.mute}}/>)}
  </View>)}
 </View>;
}
function DraggableRow<T extends Item>({item,index,total,drag,dragY,onLayout,start,move,finish,moveTo,renderItem}:{item:T;index:number;total:number;drag:Drag|null;dragY:Animated.Value;onLayout:(m:RowMeasure)=>void;start:(i:number)=>void;move:(dy:number,y:number)=>void;finish:(cancel:boolean)=>void;moveTo:(i:number,j:number)=>void;renderItem:(item:T,handle:React.ReactNode)=>React.ReactNode}){
 const {reduced}=useMotion(),shift=useRef(new Animated.Value(0)).current;
 const latest=useRef({index,start,move,finish});latest.current={index,start,move,finish};
 const responder=useRef(PanResponder.create({
  onStartShouldSetPanResponder:()=>true,
  onMoveShouldSetPanResponder:()=>true,
  onPanResponderGrant:()=>latest.current.start(latest.current.index),
  onPanResponderMove:(_e,g)=>latest.current.move(g.dy,g.moveY),
  onPanResponderRelease:()=>latest.current.finish(false),
  onPanResponderTerminate:()=>latest.current.finish(true),
  onPanResponderTerminationRequest:()=>false
 })).current;
 const active=drag?.from===index;
 const target=drag?(drag.from<index&&index<=drag.to?-(drag.height+16):drag.to<=index&&index<drag.from?drag.height+16:0):0;
 useEffect(()=>{
  shift.stopAnimation();
  if(reduced||!drag){shift.setValue(target);return}
  const a=Animated.timing(shift,{toValue:target,duration:140,useNativeDriver:false,isInteraction:false});a.start();return()=>a.stop();
 },[target,!!drag,reduced,shift]);
 return <Animated.View onLayout={e=>onLayout({y:e.nativeEvent.layout.y,height:e.nativeEvent.layout.height})}
  style={{zIndex:active?20:0,elevation:active?8:0,transform:[{translateY:!drag?0:active?dragY:shift}],opacity:active?0.96:1}}>
   {renderItem(item,<Handle panHandlers={responder.panHandlers} label={'exercise '+(index+1)} canUp={index>0} canDown={index<total-1}
    moveUp={()=>moveTo(index,index-1)} moveDown={()=>moveTo(index,index+1)}/>)}
 </Animated.View>;
}
export function ReorderList<T extends Item>({items,scroll,onMove,renderItem}:{items:T[];scroll:ScrollControl;onMove:(from:number,to:number)=>void;renderItem:(item:T,handle:React.ReactNode)=>React.ReactNode}){
 const [drag,D]=useState<Drag|null>(null),dragRef=useRef<Drag|null>(null);
 const measures=useRef<RowMeasure[]>([]),dragY=useRef(new Animated.Value(0)).current;
 const initialOffset=useRef(0),dy=useRef(0),pointer=useRef(0),timer=useRef<ReturnType<typeof setInterval>|null>(null);
 const settle=useRef(false),settleTimer=useRef<ReturnType<typeof setTimeout>|null>(null),{reduced}=useMotion();
 const itemsRef=useRef(items);itemsRef.current=items;
 const stopTimer=()=>{if(timer.current){clearInterval(timer.current);timer.current=null}};
 useEffect(()=>()=>{if(timer.current)clearInterval(timer.current);if(settleTimer.current)clearTimeout(settleTimer.current)},[]);
 const update=()=>{
  const d=dragRef.current;if(!d)return;
  const delta=dy.current+scroll.offset.current-initialOffset.current;
  dragY.setValue(delta);
  const to=destinationFor(measures.current.slice(0,itemsRef.current.length),d.from,delta);
  if(to!==d.to){const next={...d,to};dragRef.current=next;D(next);void Haptics.selectionAsync().catch(()=>{})}
 };
 const start=(index:number)=>{
  const m=measures.current[index];if(!m||settle.current)return;
  const d={from:index,to:index,height:m.height};dragRef.current=d;D(d);
  initialOffset.current=scroll.offset.current;dy.current=0;pointer.current=0;dragY.setValue(0);scroll.begin();
  void Haptics.selectionAsync().catch(()=>{});
  stopTimer();timer.current=setInterval(()=>{
   const {top,height}=scroll.bounds.current;if(!height||!pointer.current)return;
   const edge=75,y=pointer.current-top;
   const amount=y<edge?-Math.min(12,(edge-y)/5):y>height-edge?Math.min(12,(y-height+edge)/5):0;
   if(amount){scroll.scrollBy(amount);update()}
  },16);
 };
 const move=(distance:number,y:number)=>{dy.current=distance;pointer.current=y;update()};
 const finish=(cancel:boolean)=>{
  stopTimer();const d=dragRef.current;if(!d)return;dragRef.current=null;
  const to=cancel?d.from:d.to,a=measures.current[d.from],z=measures.current[to];
  const rest=!a||!z?0:to>d.from?z.y+z.height-a.y-a.height:z.y-a.y;
  const commit=()=>{settle.current=false;D(null);scroll.end();if(to!==d.from)onMove(d.from,to)};
  if(reduced){commit();return}
  settle.current=true;
  // The short wait lets React catch up with the final animated position before reordering.
  Animated.timing(dragY,{toValue:rest,duration:160,easing:Easing.out(Easing.cubic),useNativeDriver:false,isInteraction:false})
   .start(()=>{settleTimer.current=setTimeout(commit,80)});
 };
 return <View style={{gap:16}}>{items.map((item,index)=><DraggableRow key={item.id} item={item} index={index} total={items.length}
  drag={drag} dragY={dragY} onLayout={m=>{measures.current[index]=m}} start={start} move={move} finish={finish}
  moveTo={(from,to)=>{if(to>=0&&to<itemsRef.current.length)onMove(from,to)}}
  renderItem={(value,handle)=>renderItem(value,handle)}/>)}</View>;
}



