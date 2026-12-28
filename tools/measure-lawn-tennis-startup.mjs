// Local comparative measurement. Serve exact baseline and candidate builds separately.
// All contexts are cold, with identical asset delay and 1.3 s lobby dwell.
// This is NOT a public-network/device or physical-camera benchmark.
const baseline=process.env.BASELINE_URL,candidate=process.env.CANDIDATE_URL;
if(!baseline||!candidate) throw Error('Supply BASELINE_URL and CANDIDATE_URL serving exact builds');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE_PATH??'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const samples=[];
 for(let run=1;run<=3;run++)for(const [name,base] of [['before',baseline],['after',candidate]]){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  await page.route('**/assets/racket-games/tennis/**',async route=>{
   const url=route.request().url();
   if(url.includes('/models/')||url.includes('/stadium-'))await new Promise(r=>setTimeout(r,350));
   await route.continue();
  });
  await page.goto(new URL('/racket-games/tennis.html?sim',base).href,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Right',exact:true}).click();
  await page.waitForTimeout(1300);
  const start=Date.now();
  await page.getByRole('button',{name:'Play in Simulator',exact:true}).click();
  await page.locator('.lt-hud').waitFor({timeout:20000});
  await page.waitForFunction(()=>!!window.__tennis?.snapshot());
  samples.push({name,run,ms:Date.now()-start});await page.close();
 }
 console.log(JSON.stringify(samples,null,2));
}finally{await browser.close();}
