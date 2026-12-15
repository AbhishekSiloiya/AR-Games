import type {Session} from './stats.ts';

export type ShapeUpDifficulty='chill'|'sport'|'pro';
export type ShapeUpSettings={difficulty:ShapeUpDifficulty;duelSpeedRace:boolean};
export type ShapeUpTuning={timeScale:number;armTolDeg:number;legTolDeg:number;lockHold:number;minQuality:number;showGuides:boolean;label:string};

const KEY='moon.shapeup.settings.v1';

const TUNING:Record<ShapeUpDifficulty,ShapeUpTuning>={
 chill:{timeScale:1.25,armTolDeg:44,legTolDeg:48,lockHold:.35,minQuality:72,showGuides:true,label:'Relaxed timer & forgiving match · outline guides on'},
 sport:{timeScale:1.0,armTolDeg:35,legTolDeg:40,lockHold:.45,minQuality:80,showGuides:true,label:'Balanced arcade pace · outline guides on'},
 pro:{timeScale:.82,armTolDeg:25,legTolDeg:30,lockHold:.5,minQuality:86,showGuides:false,label:'Fast clock & tight angles · read Reference & Coach only'},
};

export function normalizeShapeUp(value:Partial<ShapeUpSettings>|null|undefined):ShapeUpSettings{
 const d=value?.difficulty;
 return {
  difficulty:d==='chill'||d==='pro'?d:'sport',
  duelSpeedRace:value?.duelSpeedRace!==false,
 };
}

export function shapeUpSettings():ShapeUpSettings{
 try{return normalizeShapeUp(JSON.parse(localStorage.getItem(KEY)??'{}'));}catch{return normalizeShapeUp({});}
}

export function saveShapeUpSettings(s:Partial<ShapeUpSettings>){
 const next=normalizeShapeUp({...shapeUpSettings(),...s});
 try{localStorage.setItem(KEY,JSON.stringify(next));}catch{/* session choice still applies */}
 return next;
}

export const shapeUpRules=(difficulty:ShapeUpDifficulty):ShapeUpTuning=>TUNING[difficulty];

export function shapeUpVariant(s:ShapeUpSettings){
 return s.difficulty==='sport'&&s.duelSpeedRace?'':`shape:${s.difficulty}:${s.duelSpeedRace?1:0}`;
}

export function shapeUpFromVariant(variant:string):ShapeUpSettings{
 const m=/^shape:(chill|sport|pro):([01])$/.exec(variant);
 return m?normalizeShapeUp({difficulty:m[1] as ShapeUpDifficulty,duelSpeedRace:m[2]==='1'}):shapeUpSettings();
}

export function shapeUpDifficultyLabel(s:ShapeUpSettings){
 const tag=s.difficulty[0].toUpperCase()+s.difficulty.slice(1);
 return `${tag} · ${s.duelSpeedRace?'Speed Duel on':'Standard 2P'}`;
}

export function shapeStageStars(sessions:Session[],who:string,stage:number){
 return Math.max(0,...sessions.filter(s=>s.game==='shapeup'&&s.who===who&&(s.stage??1)===stage&&(!s.variant||/^shape:(chill|sport|pro):[01](?:\+team)?$/.test(s.variant))).map(s=>s.stars??0));
}
