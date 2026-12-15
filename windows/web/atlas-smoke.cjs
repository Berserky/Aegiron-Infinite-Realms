// Mobile/desktop browser QA for the isolated atlas; no real bridge or external requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=__dirname;
 const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'atlas-preview.html';
  if(!/^[a-z0-9-]+\.(html|css|mjs)$/.test(name)||!fs.existsSync(path.join(root,name))){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.mjs')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(path.join(root,name)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser,page;const out=process.env.QA_SCREEN_DIR||path.join(root,'qa-screens');fs.mkdirSync(out,{recursive:true});try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const base='http://127.0.0.1:'+server.address().port,errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url());});
  await page.addInitScript(()=>{localStorage.setItem('qa-atlas-state','unchanged');window.qaCalls=0;window.AndroidGame=new Proxy({}, {get(){window.qaCalls++;throw Error('Unexpected native bridge');}});});
  await page.addInitScript(()=>{window.qaInput=[];for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture','click'])document.addEventListener(type,e=>{const target=e.target.closest?.('button,[data-marker],#atlas-map');window.qaInput.push({type,target:target?.id||target?.getAttribute('data-marker')||e.target.tagName,pointerType:e.pointerType,id:e.pointerId});if(window.qaInput.length>80)window.qaInput.shift();},true);});
  await page.goto(base+'/atlas-preview.html');await page.locator('[data-marker="region:val"]').waitFor();
  const map=page.locator('#atlas-map'),box=()=>map.getAttribute('viewBox');
  const waitBox=expected=>page.waitForFunction(v=>document.getElementById('atlas-map').getAttribute('viewBox')===v,expected,{timeout:5000});
  const waitCount=(selector,count)=>page.waitForFunction(({selector,count})=>document.querySelectorAll(selector).length===count,{selector,count},{timeout:5000});
  assert.equal(await page.locator('[data-marker]').count(),6);assert.equal(await page.locator('[data-connection]').count(),34);
  const initial=await box();await page.locator('#atlas-plus').tap();
  const oneZoom=10000/1.35;const width=async()=>Number((await box()).split(' ')[2]);
  await page.waitForFunction(w=>Math.abs(Number(document.getElementById('atlas-map').getAttribute('viewBox').split(' ')[2])-w)<1e-7,oneZoom);
  // Observe the compatibility-click window: a tap must advance exactly one zoom step.
  await page.waitForTimeout(350);assert.ok(Math.abs(await width()-oneZoom)<1e-7,'touch activation must not double zoom');
  // Real multi-touch input through Chromium mobile emulation.
  await map.scrollIntoViewIfNeeded();const r=await map.boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2;
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
  const beforePinch=Number((await box()).split(' ')[2]);
  await touch('touchStart',[[cx-32,cy],[cx+32,cy]]);
  await touch('touchMove',[[cx-65,cy],[cx+65,cy]]);
  await touch('touchEnd',[]);
  assert.ok(Number((await box()).split(' ')[2])<beforePinch,'pinch must zoom');
  const beforePan=await box();
  await touch('touchStart',[[cx,cy]]);await touch('touchMove',[[cx+20,cy+15]]);
  const intermediate=await box();await touch('touchMove',[[cx+42,cy+30]]);await touch('touchEnd',[]);
  assert.notEqual(await box(),intermediate,'drag must continue after implicit pointer capture transfers');
  assert.notEqual(await box(),beforePan,'drag must pan');
  await cdp.detach(); // release the explicit touch injection session before Playwright control taps
  await page.locator('#atlas-reset').tap();await waitBox(initial);assert.equal(await box(),initial);
  await page.locator('#atlas-plus').tap();await page.waitForFunction(w=>Math.abs(Number(document.getElementById('atlas-map').getAttribute('viewBox').split(' ')[2])-w)<1e-7,oneZoom,{timeout:5000});await page.waitForTimeout(350);assert.ok(Math.abs(await width()-oneZoom)<1e-7);
  await page.locator('#atlas-reset').tap();await waitBox(initial);
  await page.locator('#atlas-layers input[value="routes"]').uncheck();assert.equal(await page.locator('[data-layer="routes"]').getAttribute('display'),'none');
  await page.locator('#atlas-layers input[value="routes"]').check();
  await page.screenshot({path:path.join(out,'04-atlas-world.png'),fullPage:true});
  await page.locator('[data-marker="region:val"] circle').tap();await page.locator('#atlas-selection strong').filter({hasText:'Valdoria'}).waitFor();
  assert.match(await page.locator('#atlas-selection').innerText(),/Valdoria/);
  await page.locator('#atlas-open').tap();await waitCount('[data-marker]',7);assert.equal(await page.locator('[data-marker]').count(),7);
  assert.equal(await page.locator('[data-marker="place:ultima-lumbre"]').count(),0);
  await page.screenshot({path:path.join(out,'05-atlas-valdoria.png'),fullPage:true});
  await page.locator('[data-place="place:valdoria-villa"]').tap();await page.locator('#atlas-selection strong').filter({hasText:'Villa de Valdoria'}).waitFor();await page.locator('#atlas-open').tap();await waitCount('[data-marker]',1);
  assert.equal(await page.locator('[data-marker]').count(),1);assert.match(await page.locator('#atlas-scale').innerText(),/sin escala/);
  await page.locator('[data-place="place:ultima-lumbre"]').tap();await page.locator('#atlas-selection strong').filter({hasText:'La Última Lumbre'}).waitFor();await page.locator('#atlas-open').tap();await waitCount('[data-marker]',0);
  assert.match(await page.locator('#atlas-breadcrumb').innerText(),/Villa de Valdoria \/ La Última Lumbre/);
  assert.equal(await page.locator('[data-marker]').count(),0);
  await page.locator('#atlas-up').tap();await waitCount('[data-marker]',1);assert.equal(await page.locator('[data-marker]').count(),1);
  await page.locator('#atlas-plan').tap();await page.getByText('Estimación · Viaje no habilitado',{exact:true}).waitFor();
  assert.match(await page.locator('#atlas-itinerary').innerText(),/Viaje no habilitado/);
  assert.ok(await page.locator('[data-highlight]').count()>0);assert.equal(await page.locator('[data-marker]').count(),6);
  await page.screenshot({path:path.join(out,'06-atlas-journey.png'),fullPage:true});
  await page.locator('#atlas-from').selectOption('place:paso-tres-dientes');await page.locator('#atlas-to').selectOption('place:puente-guardia');
  await page.locator('#atlas-season').selectOption('winter');await page.locator('#atlas-plan').tap();await page.getByText('Sin conexión prevista con estos filtros.',{exact:true}).waitFor();
  assert.match(await page.locator('#atlas-itinerary').innerText(),/Sin conexión prevista/);
  assert.equal(await page.locator('[data-highlight]').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('qa-atlas-state')),'unchanged');assert.equal(await page.evaluate(()=>window.qaCalls),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
  const desktop=await browser.newPage({viewport:{width:1280,height:900}});
  desktop.on('pageerror',e=>errors.push(e.message));await desktop.goto(base+'/atlas-preview.html');await desktop.locator('[data-marker="region:val"]').waitFor();
  const dm=desktop.locator('#atlas-map'),db=await dm.getAttribute('viewBox');await dm.focus();await desktop.keyboard.press('+');assert.notEqual(await dm.getAttribute('viewBox'),db);
  await desktop.locator('[data-marker="region:val"]').focus();await desktop.keyboard.press('Enter');assert.match(await desktop.locator('#atlas-selection').innerText(),/Valdoria/);
  await desktop.locator('#atlas-open').click();assert.equal(await desktop.locator('[data-marker]').count(),7);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: atlas touch pinch/pan, zoom/reset, layers, world/region/local hierarchy, itinerary, winter closure, keyboard, no writes or external requests.');
 }catch(e){if(page){try{console.error('Atlas input trace:',JSON.stringify(await page.evaluate(()=>window.qaInput)));await page.screenshot({path:path.join(out,'07-atlas-failure.png'),fullPage:true});}catch{}}throw e;}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
