import './shapeup-overlay.css';
import {SHAPE_STAND,shapeDirections,shapePoseMeta,type ShapeQuest} from './shape-quest.ts';
const put=(e:Element,s:string)=>{if(e.textContent!==s)e.textContent=s;};

function drawPoseSvg(svg:SVGElement,angles:number[],groups?:boolean[]){
 const dirs=shapeDirections(angles);
 const ls:[number,number]=[19,17],rs:[number,number]=[29,17],lh:[number,number]=[21,28],rh:[number,number]=[27,28];
 const seg=(p:[number,number],d:[number,number,number],l:number):[number,number]=>[p[0]+d[0]*l,p[1]-d[1]*l];
 const le=seg(ls,dirs[0],6.5),lw=seg(le,dirs[1],6),re=seg(rs,dirs[2],6.5),rw=seg(re,dirs[3],6);
 const lk=seg(lh,dirs[4],7.5),la=seg(lk,dirs[5],7),rk=seg(rh,dirs[6],7.5),ra=seg(rk,dirs[7],7);
 const lines=[...svg.querySelectorAll<SVGLineElement>('line[data-seg]')];
 const coords:[[number,number],[number,number],number][]=[
  [ls,le,0],[le,lw,0],[rs,re,1],[re,rw,1],[lh,lk,2],[lk,la,2],[rh,rk,2],[rk,ra,2]
 ];
 coords.forEach(([a,b,g],i)=>{
  const l=lines[i];if(!l)return;
  l.setAttribute('x1',a[0].toFixed(1));l.setAttribute('y1',a[1].toFixed(1));
  l.setAttribute('x2',b[0].toFixed(1));l.setAttribute('y2',b[1].toFixed(1));
  l.dataset.match=String(!!groups?.[g]);
 });
}

export function shapeupOverlay(n:number,stage:number,coachName='RIZZQUAKE'){
 const host=document.querySelector<HTMLElement>('.stage'),root=document.createElement('div');root.className='shapeup-coach';root.dataset.players=String(n);host?.classList.add('shapeup-ar-stage');host?.append(root);
 root.innerHTML=`<div class="shape-brand"><b>SHAPE UP</b><span>STAGE ${stage}</span><em class="shape-stage-focus"></em></div><div class="shape-duel-bar" hidden></div><div class="shape-target-dock"><div class="shape-ref-badge" data-cat="animal"><b>🦅</b><span>ANIMAL</span></div><svg class="shape-pose-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="10" r="3.5"/><polygon points="19,17 29,17 27,28 21,28"/><line data-seg="0"/><line data-seg="1"/><line data-seg="2"/><line data-seg="3"/><line data-seg="4"/><line data-seg="5"/><line data-seg="6"/><line data-seg="7"/></svg><div class="shape-target-title"><small>POSE 1 / 8</small><strong>GET READY</strong><em class="shape-ref-cue"></em></div><div class="shape-timer" data-urgent="false"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="shape-timer-base" cx="24" cy="24" r="20"/><circle class="shape-timer-fill" cx="24" cy="24" r="20"/></svg><b>3</b></div></div><div class="shape-coach-caption">${coachName} <span>COACH</span></div>`;
 const stageLabel=root.querySelector('.shape-brand>span')!,focus=root.querySelector('.shape-stage-focus')!;
 const duelBar=root.querySelector<HTMLElement>('.shape-duel-bar')!;
 const refBadge=root.querySelector<HTMLElement>('.shape-ref-badge')!,refEmoji=refBadge.querySelector('b')!,refCat=refBadge.querySelector('span')!,refCue=root.querySelector('.shape-ref-cue')!;
 const iconSvg=root.querySelector<SVGElement>('.shape-pose-icon')!;
 const title=root.querySelector('.shape-target-title strong')!,number=root.querySelector('.shape-target-title>small')!,timerBox=root.querySelector<HTMLElement>('.shape-timer')!,timer=root.querySelector('.shape-timer b')!,arc=root.querySelector<SVGCircleElement>('.shape-timer-fill')!;
 const seats=Array.from({length:n},(_,p)=>{const e=document.createElement('section');e.className='shape-seat';e.dataset.player=String(p);e.style.setProperty('--seat',String(p));e.innerHTML='<div class="shapeup-world" data-cells="0"><div class="shape-score-row"><b>0</b><span>PTS</span><strong>0/8 · 0★</strong></div><div class="shape-streak-bar"><i></i></div><div class="shape-path"></div></div><div class="shape-live-status" role="status" aria-live="polite"><div class="shape-groups"><span>L ARM</span><span>R ARM</span><span>LEGS</span></div><strong>STEP INTO VIEW</strong><div class="shape-match-pct">--</div><div class="shape-hold"><i></i></div></div><div class="shape-earned-bonus" aria-live="polite"></div>';root.append(e);const path=e.querySelector('.shape-path')!;const tokens=Array.from({length:8},(_,i)=>{const s=document.createElement('i');s.textContent=String(i+1);path.append(s);return s;});return {e,status:e.querySelector('.shape-live-status strong')!,pct:e.querySelector('.shape-match-pct')!,fill:e.querySelector<HTMLElement>('.shape-hold i')!,groups:[...e.querySelectorAll<HTMLElement>('.shape-groups>span')],world:e.querySelector<HTMLElement>('.shapeup-world')!,score:e.querySelector('.shape-score-row>b')!,chain:e.querySelector('.shape-score-row>strong')!,streakFill:e.querySelector<HTMLElement>('.shape-streak-bar i')!,tokens,bonus:e.querySelector<HTMLElement>('.shape-earned-bonus')!};});
 return {update(g:ShapeQuest,name:string,guidance:{hint:string;quality:number;groups:boolean[];aligned:boolean}[],valid:boolean[],motion:boolean,speedLabels:string[]=[],targetPose:number[]=SHAPE_STAND){
 root.dataset.phase=g.phase;root.dataset.motion=String(motion);const next=g.poses[Math.min(g.poses.length-1,g.index+1)];
 const activeName=g.phase==='rest'?next[0]:name;
 const ref=shapePoseMeta(activeName);
 put(stageLabel,`STAGE ${stage} · ${g.stageName.toUpperCase()}${g.difficulty!=='sport'?` · ${g.difficulty.toUpperCase()}`:''}`);put(focus,g.focus);
 put(number,g.phase==='countdown'?'GET READY':g.phase==='rest'?'UP NEXT':g.phase==='result'?'POSE BANKED':`POSE ${g.index+1} / ${g.poses.length}`);
 put(title,g.phase==='countdown'?'STEP IN':activeName.toUpperCase());
 refBadge.dataset.cat=ref.category;
 put(refEmoji,ref.emoji);put(refCat,ref.category.toUpperCase());
 put(refCue,g.phase==='countdown'?'Step in so hands & feet show':ref.cue);
 drawPoseSvg(iconSvg,g.phase==='rest'?next[1]:targetPose,n===1&&valid[0]?guidance[0].groups:undefined);
 const rem=Math.ceil(g.remaining);
 timerBox.dataset.urgent=String((g.phase==='match'&&rem<=2)||g.hurryTriggered);
 put(timer,g.phase==='result'?'✓':g.phase==='rest'?'→':String(rem));
 arc.style.strokeDashoffset=String(126*(1-Math.min(1,g.remaining/(g.phase==='match'?g.matchSeconds:g.phase==='rest'?g.restSeconds:g.phase==='result'?g.resultSeconds:3))));

 const totals=g.seats.map((s,p)=>s.score+(g.duelBonus[p]??0));
 if(n===2){
  duelBar.hidden=false;
  const diff=totals[0]-totals[1];
  const leader=diff>0?0:diff<0?1:-1;
  duelBar.dataset.urgent=String(g.hurryTriggered&&g.phase==='match');
  put(duelBar,g.hurryTriggered&&g.phase==='match'?`⚡ P${g.duelFirstSeat+1} FIRST! +25 · ${g.remaining.toFixed(1)}s HURRY!`:leader===0?`👑 P1 LEADS +${diff}`:leader===1?`👑 P2 LEADS +${-diff}`:'⚔️ NECK & NECK');
 }else duelBar.hidden=true;

 seats.forEach((s,p)=>{const seat=g.seats[p],earned=seat.judged&&seat.locked,phase=g.phase;const pct=valid[p]?guidance[p].quality:0;const firstBadge=n===2&&g.duelFirstSeat===p?'⚡ FIRST! +25':'';const status=phase==='countdown'?'Get ready':phase==='rest'?`Next: ${next[0]}`:earned?(firstBadge||speedLabels[p]||(seat.verdict==='perfect'?'PERFECT SNAP!':'SHAPE LOCKED!')):phase==='result'?'Next pose!':!valid[p]?'Step back so hands & feet show':g.held[p]>0?'Hold steady…':guidance[p].aligned?'Hold steady…':guidance[p].hint;s.e.dataset.earned=String(earned);s.e.dataset.phase=phase;s.e.dataset.valid=String(valid[p]);s.e.dataset.leading=String(n===2&&totals[p]>totals[1-p]);put(s.status,status);put(s.pct,valid[p]?`${pct}%`:'--');s.fill.style.transform=`scaleX(${earned?1:Math.min(1,g.held[p]/g.lockHold)})`;s.groups.forEach((e,i)=>{e.dataset.match=String(valid[p]&&guidance[p].groups[i]);});put(s.score,String(totals[p]));const nextGoal=[3,5,8].find(v=>v>seat.combo);const goalTarget=nextGoal??8;s.streakFill.style.transform=`scaleX(${Math.min(1,seat.combo/goalTarget)})`;put(s.chain,seat.combo>=2?`🔥 ×${seat.combo} CHAIN${nextGoal?` → ${nextGoal}`:' MAX'}`:`${seat.path.filter(v=>v>=2).length}/8 · ${seat.stars}★`);s.bonus.hidden=!earned||phase!=='result'||(!firstBadge&&!speedLabels[p]&&seat.combo<2);put(s.bonus,seat.milestone?`${seat.combo} CHAIN! +${seat.milestone} BONUS`:firstBadge||speedLabels[p]||`STREAK ×${seat.combo}`);s.world.dataset.cells=String(seat.path.filter(v=>v>0).length);s.tokens.forEach((e,i)=>{e.dataset.current=String(g.index===i);e.dataset.stars=String(seat.path[i]);e.textContent=seat.path[i]>0?'★':seat.path[i]===0?'·':String(i+1);e.setAttribute('aria-label',`Pose ${i+1}: ${seat.path[i]<0?'upcoming':seat.path[i]+' stars'}`);});});
 },dispose(){root.remove();host?.classList.remove('shapeup-ar-stage');}};
}
