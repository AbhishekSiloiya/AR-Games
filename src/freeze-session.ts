import type {FreezeRound} from './freeze-rules.ts';
export const FREEZE_RULES='freeze-flow-coins-v2';
type BaseFacts={coins:number;danceAwards:number;cleanHolds:number;iceCold:boolean};
export type FreezeFacts=BaseFacts&({v:1}|{v:2;freezeCoins:number});
export type FreezeResult={rules:typeof FREEZE_RULES;players:FreezeFacts[];groupCoins:number;cycles:5};
export type RoundDetails={freeze?:FreezeResult};
export function scoreVariant(game:string,mode:string,team:boolean,count:number){return game==='freeze'?FREEZE_RULES+(count===2?'+coop':''):[mode,team?'team':''].filter(Boolean).join('+');}
export function validFreezeFacts(value:unknown):FreezeFacts|undefined{
 if(!value||typeof value!=='object')return;
 const q=value as {v?:unknown;coins?:unknown;danceAwards?:unknown;cleanHolds?:unknown;freezeCoins?:unknown;iceCold?:unknown};
 const integer=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max;
 if(!integer(q.coins,15)||!integer(q.danceAwards,5)||!integer(q.cleanHolds,5)||q.iceCold!==(q.cleanHolds>=3))return;
 const base={coins:q.coins,danceAwards:q.danceAwards,cleanHolds:q.cleanHolds,iceCold:q.cleanHolds>=3};
 if(q.v===1&&q.coins===q.danceAwards+2*q.cleanHolds)return {v:1,...base};
 if(q.v===2&&integer(q.freezeCoins,10)&&q.coins===q.danceAwards+q.freezeCoins&&q.freezeCoins>=2*q.cleanHolds&&q.freezeCoins<=q.cleanHolds+5)return {v:2,...base,freezeCoins:q.freezeCoins};
}
export function freezeResult(state:FreezeRound):FreezeResult{return {rules:FREEZE_RULES,players:state.seats.map(s=>({v:2,coins:s.coins,danceAwards:s.danceAwards,freezeCoins:s.freezeCoins,cleanHolds:s.cleanHolds,iceCold:s.iceCold})),groupCoins:state.seats.reduce((a,s)=>a+s.coins,0),cycles:5};}
