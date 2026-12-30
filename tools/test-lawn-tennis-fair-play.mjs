import assert from 'node:assert/strict';
import { mkdirSync, existsSync } from 'node:fs';
import { installStubs, installPoseFixture } from './racket-camera-fixture.mjs';
const macDriver='/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs';
let executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
let chromium;
try { ({chromium}=await import(process.env.PLAYWRIGHT_MODULE_PATH??'playwright')); }
catch (err) {
  if(err.code!=='ERR_MODULE_NOT_FOUND'||!existsSync(macDriver)) throw err;
  ({chromium}=await import(macDriver));
  executablePath??='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
}
const base=process.env.RACKET_GAMES_URL||'http://127.0.0.1:4190';
const out='output/playwright/lawn-tennis-fair-play';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({ executablePath,headless:true,args:['--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('/assets/music/')) errors.push(m.text());});
  await page.goto(base+'/racket-games/tennis.html?sim');
  await page.getByRole('button',{name:'Right',exact:true}).click();
  await page.getByRole('button',{name:'Pro ⚡',exact:true}).click();
  await page.getByRole('button',{name:'Body-led',exact:true}).click();
  await page.getByRole('button',{name:'Best of 3',exact:true}).click();
  await page.getByRole('button',{name:'Quick Play',exact:false}).click();
  await page.locator('.lt-hud').waitFor({timeout:20000});
  await page.getByText('0 / 3 legal returns',{exact:true}).waitFor();
  // #6: Simulator must start ready (not TRACKING PAUSED) before any mouse movement.
  assert.equal(await page.evaluate(()=>window.__tennis.snapshot().recovering),false,'simulator starts ready before first pointer move');
  // #5: Quick Play must NOT overwrite saved preferences in localStorage.
  const savedAfterQuick=await page.evaluate(()=>JSON.parse(localStorage.getItem('air.racket.tennis.settings.v1')||'null'));
  assert.equal(savedAfterQuick?.pace,'pro','Quick Play leaves saved pace intact');
  assert.equal(savedAfterQuick?.footwork,'body-led','Quick Play leaves saved footwork intact');
  assert.equal(savedAfterQuick?.format,'bo3','Quick Play leaves saved format intact');
  await page.screenshot({path:out+'/01-quick-warmup.png'});

  // Use actual simulator pointer events and live rendered racket/ball snapshots.
  // No game state mutation: the feedback driver positions the pointer and swings
  // as the ball approaches. The clock assist avoids long browser waits.
  const warmup=await page.evaluate(()=>{
    const game=window.__tennis;
    let px=0,py=-0.1,high=0,rivalReturns=0,last='',hitCount=0;
    for(let i=0;i<1500;i++){
      const a=game.snapshot(),b=a.ball,h=a.racketHeads[0];
      high=Math.max(high,a.practiceHits);
      hitCount=Math.max(hitCount,a.rallyHits);
      if(last==='toOpponent'&&a.phase==='toBounce')rivalReturns++;
      last=a.phase;
      if(!a.warmingUp) return {done:true,high,rivalReturns,hitCount,points:a.points,format:a.format};
      if(h&&(a.phase==='toStrike'||a.phase==='toBounce')){
        px=Math.max(-.95,Math.min(.95,px+(b.x-h.x)*.1));
        py=Math.max(-.95,Math.min(.95,py+(b.y-h.y)*.17));
        if(a.legalLanding&&Math.hypot(b.x-h.x,b.y-h.y,b.z-h.z)<.85)
          px=Math.max(-.95,Math.min(.95,px+(i%2?.1:-.1)));
      }else{px=0;py=-.1;}
      dispatchEvent(new PointerEvent('pointermove',{clientX:(px+1)*innerWidth/2,clientY:(1-py)*innerHeight/2}));
      game.advance(1000/60);
    }
    return {done:false,high,rivalReturns,hitCount,last:game.snapshot()};
  });
  assert.equal(warmup.done,true,JSON.stringify(warmup));
  assert.ok(warmup.hitCount>=3,JSON.stringify(warmup));
  assert.ok(warmup.rivalReturns>=1,JSON.stringify(warmup));
  assert.equal(warmup.format,'rally');
  assert.deepEqual(warmup.points,[0,0]);
  await page.screenshot({path:out+'/02-quick-match.png'});

  // Deterministic injected flights explicitly exercise scoreboard wiring.
  // Separate from the above pointer-driven rally proof.
  const result=await page.evaluate(()=>{
    const g=window.__tennis,s=g.state;
    const injected=(side,legal)=>{
      const player=side==='player';
      Object.assign(s,{phase:player?'toOpponent':'toBounce',legalLanding:legal,serveInFlight:null,
        flightWasServe:false,ballAge:0,ball:{x:legal?0:5.5,y:0.165,z:player?-10.3:10.3,
        vx:0,vy:-2,vz:player?-2:2,spinY:0,spinX:0,bouncesNear:0,bouncesFar:0,netHit:false}});
      g.advance(17);
      return g.snapshot().points;
    };
    const out=injected('player',false);
    const winner=injected('player',true);
    for(let i=0;i<6;i++)injected('opponent',false);
    return {out,winner,end:g.snapshot()};
  });
  assert.deepEqual(result.out,[0,1]);
  assert.deepEqual(result.winner,[1,1]);
  assert.deepEqual(result.end.points,[7,1]);assert.equal(result.end.winner,'player');
  assert.match(await page.locator('.lt-row-you .lt-pts').innerText(),/^7$/);
  await page.screenshot({path:out+'/03-match-result.png'});
  assert.deepEqual(errors,[]);

  // Camera stream fixture (no physical camera). Confirm invalid pose freezes
  // the actual runtime immediately, then reacquisition resumes.
  const camera=await browser.newPage({viewport:{width:1280,height:720}});
  await installStubs(camera);
  await camera.goto(base+'/racket-games/tennis.html');
  await camera.getByRole('button',{name:'Right',exact:true}).click();
  await camera.getByRole('button',{name:'Step on Court',exact:false}).click();
  await installPoseFixture(camera);
  await camera.getByRole('button',{name:/Start Grass Match/i}).click();
  await camera.locator('.lt-hud').waitFor({timeout:20000});
  await camera.waitForFunction(()=>!window.__tennis.snapshot().recovering);
  await camera.evaluate(()=>{window.__ttFixture.present=false;window.__ttPushPose();});
  // #4: A brief loss stays frozen silently without flashing TRACKING PAUSED immediately.
  const earlyLoss=await camera.evaluate(()=>{
    const g=window.__tennis,b=g.snapshot();
    g.advance(100);const a=g.snapshot();
    return {recovering:a.recovering,before:b.ball,after:a.ball};
  });
  assert.equal(earlyLoss.recovering,false,'brief loss must not immediately flicker banner');
  assert.deepEqual(earlyLoss.before,earlyLoss.after,'brief loss still freezes ball physics immediately');
  await camera.waitForFunction(()=>window.__tennis.snapshot().recovering,{},{timeout:2000});
  const frozen=await camera.evaluate(()=>{
    const g=window.__tennis,b=g.snapshot();
    g.advance(1000);const a=g.snapshot();
    return {before:b.ball,after:a.ball,beforePoints:b.points,afterPoints:a.points};
  });
  assert.deepEqual(frozen.before,frozen.after);assert.deepEqual(frozen.beforePoints,frozen.afterPoints);
  await camera.screenshot({path:out+'/04-camera-recovery.png'});
  await camera.evaluate(()=>{window.__ttFixture.present=true;window.__ttPushPose();});
  await camera.waitForFunction(()=>!window.__tennis.snapshot().recovering);
  // #1: Pump continuous fresh pose frames during toss wind-up and serve sweep so
  // headless CI timer jitter never creates a >125ms gap that resets the tracker.
  await camera.evaluate(()=>{window.__ttFixture.left.raised=true;window.__ttPushPose();});
  await camera.waitForFunction(()=>window.__tennis.snapshot().phase==='tossFlight');
  await camera.evaluate(async()=>{
    const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
    const fx=window.__ttFixture;
    fx.left.raised=false;
    fx.right.x=0.75;fx.right.y=0.05;
    for(let i=0;i<7;i++){
      window.__ttPushPose();
      window.__tennis.advance(40);
      await sleep(40);
    }
    for(const [x,y] of [[0.45,0.12],[0.05,0.20],[-0.45,0.27],[-0.82,0.32]]){
      fx.right.x=x;fx.right.y=y;
      window.__ttPushPose();
      window.__tennis.advance(40);
      if(window.__tennis.snapshot().rallyHits>=1)break;
      await sleep(40);
    }
  });
  await camera.waitForFunction(()=>window.__tennis.snapshot().rallyHits>=1,{},{timeout:7000});
  await camera.screenshot({path:out+'/05-camera-fixture-serve.png'});
  await camera.close();
  // WebGL failure must be visible instead of a black canvas.
  const noGpu=await browser.newPage({viewport:{width:375,height:812}});
  await noGpu.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){return /^webgl/i.test(kind)?null:native.call(this,kind,...args);};
  });
  await noGpu.goto(base+'/racket-games/tennis.html?sim');
  const cta=await noGpu.getByRole('button',{name:'Quick Play',exact:false}).boundingBox();
  assert.ok(cta&&cta.y+cta.height<812,'Quick play should be above fold on mobile');
  await noGpu.getByRole('button',{name:'Right',exact:true}).click();
  await noGpu.getByRole('button',{name:'Quick Play',exact:false}).click();
  await noGpu.getByText('3D graphics could not start.',{exact:false}).waitFor();
  assert.equal(await noGpu.locator('.lt-lobby').count(),1);
  await noGpu.screenshot({path:out+'/06-no-webgl-mobile.png'});
  await noGpu.close();

  // First-time user (no saved hand) clicking Quick Play -> Setup -> select Left -> Start Grass Match
  // must mount LawnTennisPlay instead of hanging on "Preparing your court".
  const firstRun=await browser.newPage({viewport:{width:1280,height:720}});
  const firstRunErrors=[];
  firstRun.on('pageerror',err=>firstRunErrors.push(err.message));
  await firstRun.goto(base+'/racket-games/tennis.html?sim');
  await firstRun.getByRole('button',{name:'Quick Play',exact:false}).click();
  await firstRun.locator('.lt-setup').waitFor({timeout:10000});
  await firstRun.locator('button[data-hand="left"]').click();
  await firstRun.getByRole('button',{name:/Start Grass Match/i}).click();
  await firstRun.locator('.lt-hud').waitFor({timeout:20000});
  await firstRun.locator('.lt-loading').waitFor({state:'hidden'});
  const firstSnap=await firstRun.evaluate(()=>({
    snap:window.__tennis.snapshot(),
    saved:JSON.parse(localStorage.getItem('air.racket.tennis.settings.v1')||'null'),
  }));
  assert.equal(firstSnap.snap.warmingUp,true,'first-time Quick Play enters 3-return warm-up');
  assert.equal(firstSnap.snap.pace,'chill','first-time Quick Play uses chill preset');
  assert.equal(firstSnap.saved?.hand,'left','chosen hand is persisted');
  assert.equal(firstSnap.saved?.pace,'club','first-time Quick Play does not overwrite default pace');
  assert.equal(firstSnap.saved?.format,'quick','first-time Quick Play does not overwrite default format');
  assert.deepEqual(firstRunErrors,[]);
  await firstRun.close();
  console.log('PASS Lawn Tennis browser: actual simulator legal warm-up and rival return, injected first-to-7 scoring/HUD, camera fixture loss/recovery and serve, mobile Quick Play, no-WebGL fallback, first-time Quick Play.');
} finally {await browser.close();}
