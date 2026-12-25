import {keeperArt} from './goalie-stages.ts';
import {jabStage} from './jab-presentation.ts';
// The curated MOON release. Legacy game modules and saved sessions stay intact.
export type MoonGameCategory = 'sports' | 'reflex' | 'movement';
export const MOON_CATEGORIES: readonly { id: 'all' | MoonGameCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sports', label: 'Sports' },
  { id: 'reflex', label: 'Action' },
  { id: 'movement', label: 'Dance & Pose' },
];
export const MOON_GAME_IDS: string[] = ['slice','goalie','freeze','shapeup','jacks','jab','tabletennis','stepgrid'];
export const MOON_CATALOG: Record<string,{name:string;world:string;hook:string;move:string;category:MoonGameCategory;art:string;steps:string[]}> = {
 slice:{name:'Slice',world:'JUICE THE MOMENT',hook:'Big swings. Juicy chaos.',move:'Swipe · react',category:'reflex',art:'slice',steps:['Swipe an open hand through flying fruit.','Chain three fruit in one swing for a bonus.','Avoid bombs. Grab glowing banana power-ups.']},
 goalie:{name:'Goalie',world:'OWN THE GOAL',hook:'Your save. Your spotlight.',move:'Reach · react',category:'sports',art:'goalie',steps:['Follow the ball. Stage 2 adds top corners; later shots bend. Optional rings show the landing spot.','Move either glove to meet the ball. Choose your speed in Difficulty.','Either glove can save. Build a streak; gold balls are worth three.']},
 freeze:{name:'Freeze',world:'DANCE. STOP. SPARKLE.',hook:'Your room. Your disco.',move:'Dance · freeze',category:'movement',art:'freeze',steps:['Dance while the music plays. Earn a Star Coin.','Music stops? Keep up to two more coins. Moving melts this bonus; earned coins stay.','Five stops light up the disco. Play together to build one shared party.']},
 shapeup:{name:'Shape Up',world:'STRIKE YOUR SHAPE',hook:'Make a pose. Make it yours.',move:'Pose · hold',category:'movement',art:'shapeup',steps:['Copy new stage-specific poses beside your live view.','Green joints mean matched. Hold briefly to bank stars and flow bonuses.','Watch the next-pose preview. Chain all eight for the gold finish.']},
 jacks:{name:'Jack Attack',world:'ARMS UP. GAME ON.',hook:'The galaxy is in your hands.',move:'Aim · fire',category:'reflex',art:'jacks',steps:['Aim and raise to shoot instantly. Lower, then raise for the next shot.','Watch the attack timer. Purple ships give 5 seconds of rapid fire.','When READY, jump or hold both hands high to launch a barrage.']},
 jab:{name:'Jab',world:'FIND YOUR FIGHT',hook:'Gloves on. World off.',move:'Punch · duck',category:'reflex',art:'jab',steps:['Follow LEFT or RIGHT. Extend that arm toward the raised outer mitt.','Land four punches to complete a combination. Reset between hits.','When DUCK appears, bend your knees. Then return to guard.']},
 tabletennis:{name:'Table Tennis',world:'SPIN. SLICE. RALLY.',hook:'Your hand. Championship pace.',move:'Swing · toss',category:'sports',art:'tabletennis',steps:['Pick Left or Right handed in Game settings or raise your paddle hand in setup.','Lift your off-hand to toss & serve, or swipe cleanly through oncoming rallies.','Slice down to float, loop up for topspin, or land 3 clean hits for Golden Power.']},
 stepgrid:{name:'Step Grid',world:'OWN THE FLOOR.',hook:'Hands, clap, feet & jump.',move:'Step · clap',category:'movement',art:'stepgrid',steps:['Stand centered on HOME and complete the quick 3-tap reach check (L, R, Clap).','Hit top glowing orbs with your hands, meet both hands center to Clap, and tap L/R feet on the floor!','Stage 3 unlocks Clap drops and Stage 4+ adds full-width gold Jump waves.']},
};
const WORLD_ART:Record<string,string>={slice:'juice',goalie:'stadium',freeze:'club',shapeup:'galaxy',jacks:'galaxy',jab:'boxing',tabletennis:'stadium',stepgrid:'club'};
export const moonArt = (id:string,stage=1) => id==='jacks'?'/assets/moon/jacks/orbit-v1.png':id==='shapeup'?'/assets/moon/shapeup/pavilion-v1.png':id==='slice'?'/assets/moon/slice/orchard-v1.png':id==='freeze'?'/assets/moon/freeze/studio-v1.png':id==='goalie'?keeperArt(stage):id==='jab'?jabStage(stage).art:id==='tabletennis'?(stage>=4?'/assets/moon/tabletennis/arena-finals-v1.jpg':'/assets/moon/tabletennis/arena-day-v1.jpg'):id==='stepgrid'?'/assets/moon/cards/stepgrid-v1.webp':`/assets/moon/play/${WORLD_ART[id] ?? 'galaxy'}.webp`;
export const moonBuddy = (id:string) => ['jab','goalie','freeze','slice','shapeup','jacks','tabletennis','stepgrid'].includes(id)?'/assets/moon/crew/rizzquake.webp':`/assets/moon/play/${['goalie','jacks','jab'].includes(id)?'moodi-action':'fuzzbyte-cheer'}.webp`;

export const moonCardArt=(id:string)=>`/assets/moon/cards/${MOON_GAME_IDS.includes(id)?id:'jacks'}-v1.webp`;
