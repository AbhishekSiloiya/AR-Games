import { chromium } from '/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const base = process.env.RACKET_GAMES_URL || 'http://127.0.0.1:4190';
const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const response=await page.goto(`${base}/`); assert.equal(response.status(),200);
 await page.getByRole('heading',{name:'Your room. Your court.'}).waitFor();
 assert.equal(await page.locator('.game').count(),4);
 await page.getByRole('link',{name:'Play table tennis'}).click(); await page.locator('.tt-lobby').waitFor();
 await page.goto(`${base}/racket-games/table-tennis.html?sim`);
 await page.locator('button[data-hand="right"]').click();
 await page.getByRole('button',{name:'Play in Simulator',exact:true}).click();
 await page.locator('.tt-hud').waitFor();
 const before=await page.evaluate(()=>window.__tabletennis.snapshot().paddle.x);
 await page.mouse.move(200,400);await page.waitForTimeout(300);
 const after=await page.evaluate(()=>window.__tabletennis.snapshot().paddle.x);assert.notEqual(before,after);
 await page.screenshot({path:'output/playwright/racket-games/10-public-gameplay.png'});
 await page.locator('.tt-pause').click();await page.getByRole('button',{name:'Keep playing'}).waitFor();
 assert.deepEqual(errors,[]); console.log('PASS Racket Games catalog, navigation, simulator first input, assets, pause and console.');
}finally{await browser.close()}
