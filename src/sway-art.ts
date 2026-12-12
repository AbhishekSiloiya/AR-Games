import {begin,mount,run} from './engine.ts';
import {freezeSway} from './freeze-sway.ts';
import {effects} from './pace.ts';

const stage=document.querySelector<HTMLElement>('#stage')!;
mount(stage);
effects.on=false;
const scene=begin();
scene.camera.setPosition(5.3,-1.76,10);
scene.camera.camera!.orthoHeight=2.02;
scene.ambient('#FFF2E8',.65);
const sway=await freezeSway(scene,1);
if(!sway)throw Error('Sway model unavailable');
scene.root.findByName('freeze-sway-shadow')!.enabled=false;
const hero=new URLSearchParams(location.search).get('pose')==='hold';
const pose=(elapsed:number,hold=hero)=>sway.update({phase:hold?'freeze':'countdown',elapsed,danceTime:7,bpm:126,motion:true,earned:false,musicOn:false},Infinity,false);
pose(hero?.5:2.27);
run(()=>{},scene);
Object.assign(window,{renderSwayIntro:(elapsed:number)=>{
  pose(elapsed,false);
  return new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
}});
document.documentElement.dataset.artReady='true';

