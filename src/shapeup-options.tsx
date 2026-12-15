import {useState} from 'react';
import {playUiCue} from './audio.ts';
import {shapeStage,shapePoseMeta} from './shape-quest.ts';
import {saveShapeUpSettings,shapeUpRules,shapeUpSettings,shapeUpVariant,type ShapeUpDifficulty,type ShapeUpSettings} from './shapeup-settings.ts';
import './shapeup-options.css';

const LEVELS:{id:ShapeUpDifficulty;label:string}[]=[
 {id:'chill',label:'Chill'},
 {id:'sport',label:'Sport'},
 {id:'pro',label:'Pro'},
];

export function ShapeUpOptions({stage=1,onChange}:{stage?:number;onChange?:(mode:string)=>void}){
 const [settings,setSettings]=useState<ShapeUpSettings>(shapeUpSettings);
 const content=shapeStage(stage),tuning=shapeUpRules(settings.difficulty);
 const update=(patch:Partial<ShapeUpSettings>)=>{
  playUiCue('toggle');
  const next=saveShapeUpSettings(patch);
  setSettings(next);
  onChange?.(shapeUpVariant(next));
 };
 return <div className="shape-options">
  <div className="shape-options-stage">
   <small>STAGE {stage} / 5 · {content.name.toUpperCase()}</small>
   <h3>{content.focus}</h3>
   <div className="shape-options-strip" aria-label="Stage pose references">
    {content.poses.map(([name])=>{
     const meta=shapePoseMeta(name);
     return <span key={name} title={`${name}: ${meta.cue}`}>{meta.emoji} <small>{name}</small></span>;
    })}
   </div>
  </div>
  <fieldset>
   <legend>Difficulty</legend>
   <div className="seg">
    {LEVELS.map(l=><button key={l.id} type="button" aria-pressed={settings.difficulty===l.id} onClick={()=>update({difficulty:l.id})}>{l.label}</button>)}
   </div>
   <p className="shape-options-note">{tuning.label}</p>
  </fieldset>
  <label className="shape-options-toggle">
   <input type="checkbox" checked={settings.duelSpeedRace} onChange={e=>update({duelSpeedRace:e.target.checked})}/>
   <span>2-Player Speed Duel <small>First to lock steals +25 pts & puts rival on a 2.8s hurry clock</small></span>
  </label>
 </div>;
}
