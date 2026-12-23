import { useEffect, useRef, useState } from 'react';
import { playUiCue } from './audio.ts';
import { MOON_CAST, castOf, isCastId } from './character-registry.ts';
import type { Db } from './stats.ts';
import { CREW, crewOf, updateIdentity } from './moon-profile.ts';
import './player-picker.css';
export function PlayerPicker({db,current,slot,onSave,onSwitch,onClose}:{db:Db;current:string;slot:number;onSave:(db:Db)=>void;onSwitch:(index:number)=>void;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [nickname,setNickname]=useState(current.startsWith('Player ')||current==='Guest'?'':current);
  const confirmedId=crewOf(db.avatars?.[current]).id;
  const [selectedId,setSelectedId]=useState<string>(confirmedId);
  const avatar=selectedId;
  const setAvatar=setSelectedId;
  const isChanged=selectedId!==confirmedId;
  const [tourIndex,setTourIndex]=useState<number|null>(null);
  const [error,setError]=useState('');
  const reducedMotion=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(()=>{const d=dialog.current!;d.showModal();return()=>d.close();},[]);
  useEffect(()=>{
    if(tourIndex===null)return;
    playUiCue('pick',tourIndex);
    if(reducedMotion)return;
    const timer=window.setTimeout(()=>{
      if(tourIndex+1<MOON_CAST.length)setTourIndex(tourIndex+1);
      else setTourIndex(null);
    },3200);
    return()=>window.clearTimeout(timer);
  },[tourIndex,reducedMotion]);
  const previewId=tourIndex===null?avatar:MOON_CAST[tourIndex].id;
  const selectedCrew=crewOf(previewId);
  const selectedCast=isCastId(previewId)?castOf(previewId):null;
  const previewArt=tourIndex!==null&&previewId==='sway'&&!reducedMotion
    ? '/assets/characters/sway/intro-pilot.webp'
    : selectedCrew.art;
  const pickAvatar=(id:string,idx:number)=>{setTourIndex(null);playUiCue('pick',idx);setAvatar(id);};
  const save=()=>{const result=updateIdentity(db,current,nickname,avatar);if(!result.ok){setError(result.error);return;}playUiCue('confirm');onSave(result.db);onClose();};
  return <dialog ref={dialog} className="moon-player-picker" aria-labelledby="picker-title" onCancel={e=>{e.preventDefault();onClose();}} onKeyDown={e=>e.stopPropagation()}>
    <form onSubmit={e=>{e.preventDefault();save();}}>
      <header>
        <div>
          <p className="moon-eyebrow">PLAYER {slot+1} / MEET THE CREW</p>
          <h2 id="picker-title">Who’s making moves?</h2>
        </div>
        <div className="moon-picker-header-actions">
          {tourIndex===null
            ? <button type="button" className="ghost" onClick={()=>{playUiCue('tap');setTourIndex(0);}}>Meet the crew ▶</button>
            : <button type="button" className="ghost" onClick={()=>{playUiCue('tap');setTourIndex(null);}}>Skip intro</button>}
          <button type="button" className="ghost" onClick={onClose} aria-label="Close player picker">Close</button>
        </div>
      </header>
      <div className="moon-identity-main">
        <figure data-cutout={String(!!selectedCast)} data-tour={String(tourIndex!==null)} style={{'--crew-tone':selectedCrew.tone} as React.CSSProperties}>
          <img src={previewArt} alt={selectedCrew.name} />
          <figcaption>
            <div className="moon-cast-status-row">
              <b>{selectedCrew.name}</b>
              {selectedCast&&<span className="moon-ready-pill" data-ready={String(selectedCast.readiness.modelReady)}>{selectedCast.id===confirmedId?'Equipped · 3D':'Preview · 3D'}</span>}
            </div>
            <span>{selectedCrew.tag}</span>
            {selectedCast&&<>
              <div className="moon-skill-pills">{selectedCast.skills.map(s=><span key={s}>{s}</span>)}</div>
              <div className="moon-power-card">
                <strong>Style power · {selectedCast.power.name}</strong>
                <small>{tourIndex!==null?selectedCast.openingBeat:selectedCast.power.detail}</small>
              </div>
              <a className="moon-studio-link" href={`/tools/character-proof.html?character=${selectedCast.id}`} target="_blank" rel="noreferrer">Spin {selectedCast.name} in 3D Studio ↗</a>
              {tourIndex!==null&&<div className="moon-tour-nav"><span>{tourIndex+1} / {MOON_CAST.length}</span>{tourIndex+1<MOON_CAST.length&&<button type="button" className="ghost" onClick={()=>setTourIndex(tourIndex+1)}>Next →</button>}</div>}
            </>}
          </figcaption>
        </figure>
        <div className="moon-identity-options">
          <label htmlFor="moon-nickname">Your nickname <small>optional</small></label>
          <input id="moon-nickname" value={nickname} placeholder={current} maxLength={20} autoComplete="off" onChange={e=>{setNickname(e.target.value);setError('');}} />
          <p className="moon-section-kicker">Starter Cast · unique personalities &amp; signature celebrations (flair only, no gameplay buffs)</p>
          <div className="moon-cast-grid" role="group" aria-label="Choose your starter cast character">
            {MOON_CAST.map((c,i)=><button key={c.id} type="button" aria-label={`Cast ${c.name}`} aria-pressed={avatar===c.id} style={{'--crew-tone':c.tone} as React.CSSProperties} onClick={()=>pickAvatar(c.id,i)}>
              <img src={c.art} alt="" />
              <b>{c.name}</b>
              <small>{c.power.name}</small>
            </button>)}
          </div>
          <p className="moon-section-kicker">Classic Crew Badges · pick any look</p>
          <div className="moon-crew-grid" role="group" aria-label="Choose your character">{CREW.map((c,i)=><button key={c.id} type="button" aria-label={c.name} aria-pressed={avatar===c.id} onClick={()=>pickAvatar(c.id,i+3)}><img src={c.art} alt="" /><span>{c.name}</span></button>)}</div>
        </div>
      </div>
      {error&&<p className="error" role="alert">{error}</p>}
      <footer><div><span>Already in the crew?</span><div className="moon-existing-players">{db.profiles.filter(p=>p!==current).map(p=><button type="button" key={p} onClick={()=>{onSwitch(db.profiles.indexOf(p));onClose();}}><img src={crewOf(db.avatars?.[p]).art} alt="" />{p}</button>)}</div></div><button type="submit" className="primary">{isChanged?`Equip ${selectedCrew.name} ↗`:'Let’s play ↗'}</button></footer>
    </form>
  </dialog>;
}
