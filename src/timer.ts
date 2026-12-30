export type TimerState={duration:number;remaining:number;endsAt:number|null;notificationId:string|null;alerts:boolean;alertsOff?:boolean};
export const initialTimer:TimerState={duration:90,remaining:90,endsAt:null,notificationId:null,alerts:true};
export function remainingSeconds(timer:TimerState,now=Date.now()){
 return timer.endsAt===null?timer.remaining:Math.max(0,Math.ceil((timer.endsAt-now)/1000));
}
export function parseTimer(raw:string):TimerState{
 const t=JSON.parse(raw);
 if(!Number.isInteger(t.duration)||t.duration<1||t.duration>3600||!Number.isInteger(t.remaining)||t.remaining<0||t.remaining>3600||
  (t.endsAt!==null&&(!Number.isFinite(t.endsAt)||t.endsAt<0)))throw new Error('Invalid timer');
 return {...t,notificationId:typeof t.notificationId==='string'?t.notificationId:null,alerts:t.alertsOff!==true};
}
