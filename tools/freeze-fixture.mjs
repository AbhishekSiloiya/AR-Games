// Synthetic camera/landmarks for repeatable browser verification. Never used by the app.
export async function installFreezeFixture(page,{pair=false}={}){
  await page.evaluate(async(pair)=>{
    window.__testWorkers?.forEach(w=>w.terminate());
    const pose=await import('/src/pose.ts');
    window.__fixture={modes:['still','still'],pair,stale:[false,false],capturedOld:[false,false],sequence:[0,0]};
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
    const ctx=canvas.getContext('2d'),video=document.querySelector('video');
    // Keep the original fake track alive: pairUp legitimately clones its camera track.
    ctx.fillStyle='#eee9df';ctx.fillRect(0,0,1280,720);video.srcObject=canvas.captureStream(30);ctx.fillRect(0,0,1280,720);await video.play();pose.feed.video=video;
    const neutral=(p)=>{
      const b=Array.from({length:33},()=>[.5,.5,1]);
      for(const [j,x,y]of [[0,.5,.15],[11,.42,.3],[12,.58,.3],[13,.35,.4],[14,.65,.4],[15,.3,.5],[16,.7,.5],[23,.44,.55],[24,.56,.55],[25,.44,.72],[26,.56,.72],[27,.44,.87],[28,.56,.87]])b[j]=[x,y,1];
      const mode=window.__fixture.modes[p],wave=Math.sin(performance.now()/140)*.10;
      if(mode==='dance'||mode==='noFeetDance'){b[15][0]+=wave;b[16][1]+=wave*.8;}
      if(mode==='wobble'){b[15][0]+=Math.sin(performance.now()/90)*.14;}
      if(mode==='noFeet'||mode==='noFeetDance'){b[27][2]=b[28][2]=0;}
      if(mode==='noHead')b[0][2]=0;
      if(mode==='jitter')b[15][0]+=.0005*Math.sin(performance.now()/40);
      if(window.__fixture.pair)for(const q of b)q[0]=(q[0]-.5)*.64+(p===0?.27:.73);
      return b;
    };
    const drawRoom=(bodies)=>{
      const wall=ctx.createLinearGradient(0,0,0,720);wall.addColorStop(0,'#eee9df');wall.addColorStop(1,'#d8dfd4');ctx.fillStyle=wall;ctx.fillRect(0,0,1280,720);
      ctx.fillStyle='#bdbaab';ctx.fillRect(0,555,1280,165);ctx.strokeStyle='#a8ad9f';ctx.lineWidth=2;for(let x=0;x<1280;x+=160){ctx.beginPath();ctx.moveTo(x,555);ctx.lineTo((x-640)*1.6+640,720);ctx.stroke();}
      ctx.fillStyle='#b3d4d4';ctx.fillRect(60,105,260,280);ctx.strokeStyle='#f8f4e8';ctx.lineWidth=14;ctx.strokeRect(60,105,260,280);ctx.beginPath();ctx.moveTo(190,105);ctx.lineTo(190,385);ctx.moveTo(60,245);ctx.lineTo(320,245);ctx.stroke();
      ctx.fillStyle='#adafb1';ctx.beginPath();ctx.roundRect(915,390,290,170,24);ctx.fill();ctx.fillStyle='#cec2a5';ctx.beginPath();ctx.roundRect(943,370,95,100,12);ctx.fill();
      ctx.fillStyle='#6a987c';ctx.beginPath();ctx.ellipse(1150,250,50,100,-.3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#c5aa88';ctx.fillRect(1110,310,80,90);
      bodies.forEach((body,p)=>{
        const xy=j=>[(1-body[j][0])*1280,body[j][1]*720];
        ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=p?'#c69ece':'#78a8a3';ctx.lineWidth=46;
        for(const [a,b]of [[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]){ctx.beginPath();ctx.moveTo(...xy(a));ctx.lineTo(...xy(b));ctx.stroke();}
        ctx.fillStyle=p?'#d2afd7':'#9ec7b4';ctx.beginPath();for(const [i,j]of [11,12,24,23].entries()){if(i===0)ctx.moveTo(...xy(j));else ctx.lineTo(...xy(j));}ctx.closePath();ctx.fill();
        const [x,y]=xy(0);ctx.fillStyle='#eac5a2';ctx.beginPath();ctx.ellipse(x,y,34,40,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#354d4b';ctx.beginPath();ctx.arc(x,y-17,34,Math.PI,2*Math.PI);ctx.fill();
      });
    };
    clearInterval(window.__fixtureTimer);
    const inject=()=>{
      window.__testWorkers?.forEach(w=>w.terminate());
      // Keep the bounded tracker watchdog alive without publishing fake inference.
      // Explicit Lite below prevents the deliberately old heartbeat triggering model downgrade.
      window.__testWorkers?.forEach(w=>w.onmessage?.({data:{type:'pose',landmarks:[],t:performance.now()-1000,ms:0}}));
      const now=performance.now(),bodies=[];
      if(window.__fixture.auto&&window.__freeze){const f=window.__freeze;window.__fixture.modes=[0,1].map(p=>{
        if(window.__fixture.absent?.[p]?.includes(f.cycle))return 'lost';
        if(f.recovering)return 'dance';if(f.phase==='dance')return 'dance';
        const duration=f.state.schedule[f.cycle][1]-.6,elapsed=f.state.elapsed;
        const partial=f.phase==='freeze'&&window.__fixture.partials?.[p]?.includes(f.cycle)&&elapsed>.6+duration*.20&&elapsed<.6+duration*.45;
        return partial||f.phase==='freeze'&&elapsed>.8&&window.__fixture.misses?.[p]?.includes(f.cycle)?'wobble':'still';
      });}
      for(let p=0;p<2;p++){
        const b=neutral(p),pl=pose.players[p],f=window.__fixture;
        if(f.stale[p]){bodies.push(pl.body);continue;}
        pl.body=b;pl.present=f.modes[p]!=='lost'&&(p===0||f.pair);pose.trackingSeen[p]=now;pose.poseSamples[p]={sequence:++f.sequence[p],capturedAt:f.capturedOld[p]?now-600:now,receivedAt:now};
        const aspect=1280/720,sw=Math.abs(b[11][0]-b[12][0])*aspect,x=(b[11][0]+b[12][0])/2*aspect,y=b[11][1];
        pl.frame={x,y,sw,aspect};pl.rig=b.map(q=>[(q[0]*aspect-x)/sw,(y-q[1])/sw,q[2],0,0]);
        pl.palms=[b[15].slice(0,2),b[16].slice(0,2)];
        if(f.modes[p]==='dance')pl.energy+=.12;
        pl.hands.forEach((hand,h)=>Object.assign(hand,{seen:true,x:pl.rig[15+h][0],y:pl.rig[15+h][1],t:now}));
        bodies.push(b);
      }
      drawRoom(bodies.slice(0,window.__fixture.pair?2:1));
    };
    inject();window.__fixtureTimer=setInterval(inject,33);
  },pair);
}
export async function installTrackingStub(page){
  await page.addInitScript(()=>{
    window.__nativeFullscreen=Element.prototype.requestFullscreen;
    Element.prototype.requestFullscreen=()=>Promise.resolve();localStorage.setItem('romp.model','lite');Object.defineProperty(globalThis,'MediaStreamTrackProcessor',{value:undefined,configurable:true});const Native=window.Worker;window.__testWorkers=[];
    // These suites test game behavior from injected observations, not inference quality.
    // Avoid a Vite classic-worker / MediaPipe fallback blocking the headless UI thread.
    window.Worker=class{constructor(url,...args){if(!String(url).includes('pose.worker'))return new Native(url,...args);window.__testWorkers.push(this);}postMessage(message){if(message.type==='init')queueMicrotask(()=>this.onmessage?.({data:{type:'ready',delegate:'fixture'}}));message.bitmap?.close();}terminate(){}};
  });
}
export async function bootFreeze(page,url){
  await installTrackingStub(page);
  await page.route('**/report',route=>route.fulfill({status:204,body:''}));
  await page.goto(url);await page.getByRole('button',{name:'Start',exact:true}).click();await page.getByRole('button',{name:/Tracking/,exact:true}).waitFor({timeout:15000});console.log('camera shell ready');
  await installFreezeFixture(page);
}
export async function enterFreeze(page,pair=false){
  if(pair){await page.getByRole('button',{name:'Together',exact:true}).click();await page.evaluate(()=>window.__fixture.pair=true);}
  await page.locator('button.moon-poster[data-game="freeze"]').click();await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForSelector('.freeze-play',{timeout:20000});
}
