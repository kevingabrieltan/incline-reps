export type DialogButton={text:string;style?:'default'|'cancel'|'destructive';onPress?:()=>void};
export type Dialog={title:string;message?:string;buttons:DialogButton[]};
let current:Dialog|null=null;
const listeners=new Set<()=>void>();
export const subscribeDialog=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}};
export const getDialog=()=>current;
function publish(next:Dialog|null){current=next;listeners.forEach(fn=>fn())}
export function showDialog(title:string,message?:string,buttons?:DialogButton[]){
 const next={title,message,buttons:buttons?.length?buttons:[{text:'OK'}]};
 if(!current)publish(next);
 else pending.push(next);
}
const pending:Dialog[]=[];
export function closeDialog(){
 // Defer queued dialogs until the current modal has closed.
 publish(null);
 if(pending.length){const next=pending.shift()!;setTimeout(()=>{if(!current)publish(next);else pending.unshift(next)},200)}
}
