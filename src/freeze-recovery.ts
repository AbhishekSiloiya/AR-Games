/** Used only after sustained loss of every body or an explicit manual pause. */
export function freezeRecovery(){
 let framedSince:number|null=null;
 const state={active:false,countdown:0,start(_now:number){state.active=true;framedSince=null;},update(valid:boolean,_steady:boolean,now:number){
  if(!state.active)return false;
  if(!valid){framedSince=null;return false;}
  framedSince??=now;if(now-framedSince<350)return false;
  state.active=false;framedSince=null;return true;
 }};
 return state;
}
