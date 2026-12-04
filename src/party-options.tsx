import { useState } from 'react';
import { PARTY_LOOKS, choosePartyLook, partyLook } from './moon-experience.ts';
import { DANCE_TRACKS, chooseDance, danceChoice } from './dance-music.ts';
export function PartyOptions({musicOnly=false}:{musicOnly?:boolean}){
  const [look,setLook]=useState(()=>partyLook()),[track,setTrack]=useState<string>(()=>danceChoice().id);
  const selected=PARTY_LOOKS.find(item=>item.id===look)!;
  return <div className="moon-party-options">
    {!musicOnly&&<><fieldset className="setup-view"><legend>Your party look</legend><div className="moon-style-options">{PARTY_LOOKS.map(item=><button key={item.id} aria-pressed={look===item.id} onClick={()=>{choosePartyLook(item.id);setLook(item.id);}}>{item.name}</button>)}</div></fieldset>
    <figure className="moon-party-preview"><img src={`/assets/moon/${look==='prism'?'prism-visor.png':`${look}-preview.svg`}`} alt={`${selected.name} accessory preview`} /><figcaption>{selected.detail}</figcaption></figure></>}
    <fieldset className="setup-view"><legend>Dance soundtrack</legend>{DANCE_TRACKS.map(t=><button key={t.id} aria-pressed={track===t.id} onClick={()=>{chooseDance(t.id);setTrack(t.id);}}>{t.name}</button>)}<p className="dim">Music: {DANCE_TRACKS.find(t=>t.id===track)?.by} · {track==='synth'?'128 → 152 BPM build':<a href={DANCE_TRACKS.find(t=>t.id===track)?.source} target="_blank" rel="noreferrer">CC0 · source</a>}</p><p className="dim">{track==='synth'?'Faster each round · five dance stops':'Recording · original tempo'} · <a href="/music-review.html" target="_blank" rel="noreferrer">Compare the three new beats</a></p></fieldset>
  </div>;
}
