// Run `npm run build && npx vite preview --port 5198`, then `npm test`. Needs `npx playwright install chromium`, or CHROME=/path/to/chrome.
import { chromium } from 'playwright'
const S='build/', U='http://localhost:5198/', go=(a=[])=>chromium.launch({executablePath:process.env.CHROME,args:['--ignore-gpu-blocklist','--enable-gpu',...a]})
const ok=(n,c,x='')=>{console.log(c?'PASS':'FAIL',n,x);if(!c)process.exitCode=1}
const open=async(b,o,h='')=>{const p=await b.newPage(o);p.errs=[];p.on('pageerror',e=>p.errs.push(''+e));p.on('console',m=>m.type()==='error'&&p.errs.push(m.text()));await p.goto(U+h);await p.evaluate(()=>document.querySelector('#enter')?.click());await p.waitForFunction(()=>!document.body.classList.contains('loading'),null,{timeout:20000});return p}
const stop=(p,s,t=12000)=>p.waitForFunction(s=>document.body.dataset.stop===s,s,{timeout:t}).then(()=>true,()=>false)
const onto=async(p,s)=>{await p.mouse.move(700,400);for(let i=0;i<60&&await p.evaluate(()=>document.body.dataset.stop)!==s;i++){await p.mouse.wheel(0,90);await p.waitForTimeout(150)}return stop(p,s)}
const J={
 async fps(b){const p=await open(b,{viewport:{width:1440,height:810}});await p.waitForTimeout(4000)
  const fps=await p.evaluate(()=>new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t<2500?requestAnimationFrame(f):r(n/2.5)};f()}));ok('fps on Intel iGPU',fps>24,fps)},
 async desktop(b){const p=await open(b,{viewport:{width:1440,height:810}});ok('starts home',await stop(p,'home'));await p.waitForTimeout(1500)
  ok('six signposts',await p.locator('#pins button:visible').count()===6)
  await p.click('.btn[href="#about"]');ok('CTA walks to About',await stop(p,'about'))
  await p.mouse.move(900,400);for(let i=0;i<75&&await p.evaluate(()=>document.body.dataset.stop)!=='extracurricular';i++){await p.mouse.wheel(0,110);await p.waitForTimeout(130)}console.log('stopped at',await p.evaluate(()=>[scrollY/innerHeight,document.body.dataset.stop]));ok('wheel walks to Extracurricular',await stop(p,'extracurricular',4000))
  await p.click('nav a[href="#projects"]');await p.mouse.wheel(0,60);ok('nav to Projects',await stop(p,'projects'));await p.waitForTimeout(900)
  ok('focus follows',await p.evaluate(()=>document.activeElement.id)==='projects')
  ok('projects link to GitHub',await p.locator('[id^=projects] .links a[href^="https://github.com/"]').count()===4&&await p.locator('[id^=projects] .tome').count()===1);await p.click('nav a[href="#awards"]');await stop(p,'awards');await p.waitForTimeout(1500);await onto(p,'awards-2');await p.waitForTimeout(1500);await p.locator('#awards .card.up:not(.past) .tome').click();const at=await p.evaluate(()=>scrollY),count=t=>p.waitForFunction(t=>document.querySelector('.count').textContent===t,t,{timeout:6000}).then(()=>true,()=>false)
  ok('fairy opens the book',await count('Pages 1 and 2 of 3'));await p.waitForTimeout(300);await p.keyboard.press('ArrowRight');ok('arrow key turns the page',await count('Page 3 of 3'))
  ok('no page after the last',await p.locator('.next').isDisabled())
  await p.mouse.move(300,500);await p.mouse.wheel(0,400);await p.waitForTimeout(300);ok('page behind stays put',await p.evaluate(()=>scrollY)===at)
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#reader').open,null,{timeout:6000});ok('book closes, focus returns',await p.evaluate(()=>document.activeElement.className)==='tome')
  for(const n of[3,4])await onto(p,'awards-'+n);await onto(p,'experience');ok('scrolling goes to next place',await stop(p,'experience'))
  ok('music on by default',await p.getAttribute('#music','aria-pressed')==='true');await p.click('#music');ok('music toggles',await p.getAttribute('#music','aria-pressed')==='false')
  await p.click('#plain');ok('reading mode shows all',await p.locator('main section:visible').count()===15);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:S+'b_plain.png'})
  await p.click('#home .btn');ok('back into story',await stop(p,'about')&&!await p.evaluate(()=>document.body.classList.contains('plain')));ok('no errors',!p.errs.length,p.errs.slice(0,3))},
 async views(b){for(const h of['home','contact']){const p=await open(b,{viewport:{width:1440,height:810}},'#'+h);await stop(p,h);await p.waitForTimeout(3000);await p.screenshot({path:S+'b_'+h+'.png'});await p.close()}},
 async mobile(b){for(const h of['home','projects']){const p=await open(b,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2},'#'+h);ok('mobile '+h,await stop(p,h));await p.waitForTimeout(2000);ok('no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:S+'b_m'+h+'.png'});if(h==='projects'){const c=await p.evaluate(()=>{const r=document.querySelector('#projects .card').getBoundingClientRect();return[r.x+r.width/2-innerWidth/2,r.y+r.height/2-innerHeight/2]});ok('mobile card centred',Math.abs(c[0])<3&&Math.abs(c[1])<40,c)};ok('mobile clean',!p.errs.length,p.errs.slice(0,2));await p.close()}},
 async calm(b){const p=await open(b,{viewport:{width:1280,height:720},reducedMotion:'reduce'});await p.click('.btn[href="#about"]');await stop(p,'about');await p.click('nav a[href="#awards"]');ok('reduced motion jumps',await stop(p,'awards',5000));ok('calm clean',!p.errs.length,p.errs.slice(0,2))},
}
const b=await go();await J.fps(b).catch(e=>ok('fps',0,String(e).slice(0,200)))
const c=await go(['--disable-gpu','--disable-3d-apis'])
await Promise.all([...['views','mobile','calm','desktop'].map(k=>J[k](b).catch(e=>ok(k,0,String(e).slice(0,300)))),open(c,{viewport:{width:1280,height:720}}).then(async p=>ok('no WebGL falls back to page',await p.locator('main section:visible').count()===15))])
await b.close();await c.close()
