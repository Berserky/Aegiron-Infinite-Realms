const {chromium}=require('playwright');const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{const root=__dirname;
 const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1);if(!/^[a-z0-9-]+\.(html|css|mjs)$/.test(name)||!fs.existsSync(path.join(root,name))){res.writeHead(404);res.end();return}res.setHeader('Content-Type',name.endsWith('.mjs')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(path.join(root,name)))});
 let browser;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});const errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url())});
 await page.addInitScript(()=>{localStorage.setItem('qa-pilot','untouched');window.AndroidGame=new Proxy({}, {get(){throw Error('Unexpected native bridge')}})});
 await page.goto(base+'/canonical-play.html');
 await page.locator('#campaign-id').fill('smoke');await page.locator('#hero-id').fill('hero-one');await page.locator('#open').click();await page.locator('#start').waitFor({state:'visible'});
 await page.locator('#start').click();await page.locator('#game').waitFor({state:'visible'});
 assert.equal(await page.locator('#wallet').innerText(),'100 cobres');
 await page.getByRole('button',{name:'Comprar Grano',exact:true}).click();await page.waitForFunction(()=>document.getElementById('revision').textContent==='1');
 assert.equal(await page.locator('#wallet').innerText(),'96 cobres');assert.match(await page.locator('#inventory').innerText(),/Grano: 1/);
 const archive=page.locator('[data-faction="faction:org-archivo"]');await archive.getByRole('button',{name:'Solicitar ingreso'}).click();await page.waitForFunction(()=>document.getElementById('revision').textContent==='2');
 assert.match(await archive.innerText(),/Solicitud pendiente/);
 await page.reload();await page.locator('#game').waitFor({state:'visible'});assert.equal(await page.locator('#revision').innerText(),'2');assert.equal(await page.locator('#wallet').innerText(),'96 cobres');
 await page.getByRole('button',{name:'Dejar pasar ocho horas (sin curación)',exact:true}).click();await page.waitForFunction(()=>document.getElementById('revision').textContent==='3');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.QA_SCREEN_DIR){fs.mkdirSync(process.env.QA_SCREEN_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.QA_SCREEN_DIR,'07-canonical-play.png'),fullPage:true})}
 await page.setViewportSize({width:1280,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('#hero-id').fill('other');await page.locator('#open').click();await page.getByText('Registro incompatible o dañado. No se ha sobrescrito.').waitFor();assert.equal(await page.locator('#game').isVisible(),false);assert.equal(await page.locator('#start').isVisible(),false);
 await page.locator('#hero-id').fill('hero-one');await page.locator('#open').click();await page.locator('#game').waitFor({state:'visible'});assert.equal(await page.locator('#revision').innerText(),'3');
 
 // Exercise the real browser transfer path and explicit confirmation.
 await page.evaluate(()=>{delete window.AndroidGame});
 const downloadPromise=page.waitForEvent('download');await page.locator('#archive-export').click();const download=await downloadPromise;
 const archiveFile=await download.path();assert.ok(archiveFile);const exported=fs.readFileSync(archiveFile,'utf8');assert.equal(JSON.parse(exported).format,'aegiron.gameplay-clock');
 const key='scenario-vado-v1:campaign:smoke';
 await page.evaluate(async key=>{const {openWorldStorage}=await import('/world-storage.mjs');const s=await openWorldStorage(indexedDB,key);try{const raw=await s.read(),slots=JSON.parse(raw);slots.primary='damaged';if(!await s.compareAndSwap(raw,JSON.stringify(slots)))throw Error('QA conflict')}finally{s.close()}},key);
 await page.locator('#refresh').click();await page.locator('#archive-recovery-panel').waitFor({state:'visible'});assert.equal(await page.locator('#archive-recover').isDisabled(),true);
 await page.locator('#archive-recovery-confirm').check();await page.locator('#archive-recover').click();await page.getByText('Copia anterior restaurada y guardada.',{exact:true}).waitFor();assert.equal(await page.locator('#revision').innerText(),'2');
 // A second browser context has independent IndexedDB, like another device.
 const second=await browser.newPage({viewport:{width:393,height:852}});await second.goto(base+'/canonical-play.html');
 await second.locator('#campaign-id').fill('smoke');await second.locator('#hero-id').fill('hero-one');await second.locator('#open').click();await second.locator('#archive-file').waitFor({state:'visible'});
 await second.locator('#archive-file').setInputFiles({name:'campaign.json',mimeType:'application/json',buffer:Buffer.from(exported)});await second.locator('#archive-import').waitFor({state:'visible'});
 assert.equal(await second.locator('#game').isVisible(),false);await second.locator('#archive-import').click();await second.getByText('Campaña importada y guardada.',{exact:true}).waitFor();
 assert.equal(await second.locator('#revision').innerText(),'3');assert.equal(await second.locator('#wallet').innerText(),'96 cobres');assert.match(await second.locator('[data-faction="faction:org-archivo"]').innerText(),/Solicitud pendiente/);
 for(let i=0;i<4;i++){await second.getByRole('button',{name:'Esperar una hora',exact:true}).click();await second.waitForFunction(r=>document.getElementById('revision').textContent===String(r),4+i)}
 await second.locator('[data-choice="threaten"]').click();await second.waitForFunction(()=>document.getElementById('revision').textContent==='8');
 await second.locator('[data-choice="apologize"]').click();await second.waitForFunction(()=>document.getElementById('revision').textContent==='9');
 await second.locator('[data-choice="ask-proof"]').click();await second.waitForFunction(()=>document.getElementById('revision').textContent==='10');
 assert.match(await second.locator('#dialogue-history').innerText(),/No te debo una audiencia/);
 await second.reload();await second.locator('#game').waitFor({state:'visible'});assert.equal(await second.locator('#revision').innerText(),'10');assert.match(await second.locator('#dialogue-history').innerText(),/no deshace la amenaza/);assert.equal(await second.locator('[data-choice="apologize"]').count(),0);
 await second.locator('[data-choice="file-retraction"]').click();await second.waitForFunction(()=>document.getElementById('revision').textContent==='11');
 assert.match(await second.locator('#social-commitments').innerText(),/espera al día siguiente/);
 assert.equal(await second.locator('[data-choice="review-retraction"]').count(),0);
 for(let i=0;i<3;i++){await second.getByRole('button',{name:'Dejar pasar ocho horas (sin curación)',exact:true}).click();await second.waitForFunction(r=>document.getElementById('revision').textContent===String(r),12+i)}
 await second.locator('[data-choice="review-retraction"]').click();await second.waitForFunction(()=>document.getElementById('revision').textContent==='15');
 assert.match(await second.locator('#social-commitments').innerText(),/Retractación revisada/);
 assert.match(await second.locator('#dialogue-history').innerText(),/no por recuperada mi confianza/);
 await second.reload();await second.locator('#game').waitFor({state:'visible'});assert.equal(await second.locator('#revision').innerText(),'15');assert.match(await second.locator('#social-commitments').innerText(),/Retractación revisada/);
 const beforeSale=Number((await second.locator('#wallet').innerText()).split(' ')[0]);
 await second.getByRole('button',{name:'Vender Grano',exact:true}).click();await second.waitForFunction(()=>document.getElementById('revision').textContent==='16');
 assert.ok(Number((await second.locator('#wallet').innerText()).split(' ')[0])>beforeSale);assert.equal(await second.getByRole('button',{name:'Vender Grano',exact:true}).count(),0);
 assert.match(await second.locator('#inventory').innerText(),/Sin mercancías/);
 await second.reload();await second.locator('#game').waitFor({state:'visible'});assert.equal(await second.locator('#revision').innerText(),'16');assert.match(await second.locator('#inventory').innerText(),/Sin mercancías/);
 // The route is visible but cannot be launched without the actual reserve.
 assert.match(await second.locator('#location').innerText(),/Vado de Albor/);
 assert.match(await second.locator('#travel-options').innerText(),/Provisiones insuficientes/);
 assert.equal(await second.getByRole('button',{name:'Viajar a Villa de Valdoria',exact:true}).count(),0);
 await second.close();
 // Fresh independent campaign: actually travel, activate the market and supply circuit.
 const third=await browser.newPage({viewport:{width:393,height:852}});
 third.on('pageerror',e=>errors.push(e.message));
 await third.goto(base+'/canonical-play.html');
 await third.locator('#campaign-id').fill('supply-smoke');await third.locator('#hero-id').fill('supply-hero');await third.locator('#open').click();
 await third.locator('#start').waitFor({state:'visible'});await third.locator('#start').click();await third.locator('#game').waitFor({state:'visible'});
 for(const [name,rev] of [['Grano',1],['Agua',2]]){
  await third.getByRole('spinbutton',{name:'Cantidad de '+name,exact:true}).fill('6');
  await third.getByRole('button',{name:'Comprar '+name,exact:true}).click();
  await third.waitForFunction(r=>document.getElementById('revision').textContent===String(r),rev);
 }
 await third.getByRole('button',{name:'Viajar a Villa de Valdoria',exact:true}).click();
 await third.waitForFunction(()=>document.getElementById('revision').textContent==='3',{},{timeout:60000});
 assert.match(await third.locator('#location').innerText(),/Villa de Valdoria/);
 await third.getByRole('button',{name:'Acceder al mercado de Villa',exact:true}).click();
 await third.waitForFunction(()=>document.getElementById('revision').textContent==='4',{},{timeout:60000});
 await third.getByRole('button',{name:'Activar abastecimiento del puesto',exact:true}).click();
 await third.waitForFunction(()=>document.getElementById('revision').textContent==='5',{},{timeout:60000});
 assert.match(await third.locator('#market').innerText(),/Circuito activo/);
 await third.getByRole('button',{name:'Activar incidencias en los próximos envíos',exact:true}).click();
 await third.waitForFunction(()=>document.getElementById('revision').textContent==='6',{},{timeout:60000});
 assert.match(await third.locator('#market').innerText(),/Incidencias activas/);
 await third.getByRole('button',{name:'Contratar a Porteadores del Vado',exact:true}).click();
 await third.waitForFunction(()=>document.getElementById('revision').textContent==='7',{},{timeout:60000});
 await third.getByRole('button',{name:'Dejar pasar ocho horas (sin curación)',exact:true}).click();
 await third.waitForFunction(()=>document.getElementById('revision').textContent==='8',{},{timeout:60000});
 assert.match(await third.locator('#market').innerText(),/Porteadores del Vado · Caja:/);
 assert.match(await third.locator('#market').innerText(),/Transporte: 10 cobres/);
 assert.match(await third.locator('#market').innerText(),/En tránsito/);
 await third.reload();await third.locator('#game').waitFor({state:'visible',timeout:60000});
 assert.match(await third.locator('#market').innerText(),/En tránsito/);
 assert.equal(await third.getByRole('button',{name:'Activar abastecimiento del puesto',exact:true}).count(),0);
 assert.equal(await third.getByRole('button',{name:'Activar incidencias en los próximos envíos',exact:true}).count(),0);
 assert.equal(await third.getByRole('button',{name:'Contratar a Porteadores del Vado',exact:true}).count(),0);
 assert.match(await third.locator('#market').innerText(),/Pago reservado en destino/);
 assert.match(await third.locator('#market').innerText(),/Incidencias activas/);
 assert.ok(await third.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await third.close();
 // New profile/encounter on a fresh, independent browser campaign. The old
 // regression path above still uses the legacy journal without a hero profile.
 const adventure=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 adventure.on('pageerror',e=>errors.push(e.message));adventure.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url())});
 await adventure.goto(base+'/canonical-play.html');
 await adventure.locator('#campaign-id').fill('albor-0');await adventure.locator('#hero-id').fill('test');await adventure.locator('#open').click();await adventure.locator('#start').waitFor({state:'visible'});await adventure.locator('#start').click();
 await adventure.locator('#canonical-hero-name').fill('Aren');await adventure.locator('#canonical-hero-class').selectOption('Guerrero');await adventure.locator('#canonical-hero-create').click();
 await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='1');
 assert.match(await adventure.locator('#hero-profile').innerText(),/Aren/);assert.match(await adventure.locator('#hero-profile').innerText(),/12 \/ 12/);
 await adventure.locator('[data-adventure="albor-survey-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='2');
 assert.match(await adventure.locator('#adventure-content').innerText(),/d20 3 \+ 3 = 6 \/ CD 12 · Fallo/);
 assert.equal(await adventure.locator('[data-adventure="albor-survey-v1"]').count(),0);
 await adventure.locator('[data-adventure="albor-cross-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='3');
 assert.match(await adventure.locator('#hero-profile').innerText(),/10 \/ 12/);assert.match(await adventure.locator('#adventure-content').innerText(),/Daño recibido: 2 PG/);assert.equal(await adventure.locator('[data-adventure]').count(),0);
 await adventure.reload();await adventure.locator('#game').waitFor({state:'visible'});assert.match(await adventure.locator('#hero-profile').innerText(),/10 \/ 12/);assert.match(await adventure.locator('#adventure-content').innerText(),/d20 3 \+ 3 = 6 \/ CD 12 · Fallo/);
 assert.equal(await adventure.locator('#wallet').innerText(),'100 cobres');assert.ok(await adventure.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.QA_SCREEN_DIR)await adventure.screenshot({path:path.join(process.env.QA_SCREEN_DIR,'08-canonical-adventure.png'),fullPage:true});
 // Reach the existing Villa route, without activating its market or supply chain.
 for(const [name,rev] of [['Grano',4],['Agua',5]]){
  await adventure.getByRole('spinbutton',{name:'Cantidad de '+name,exact:true}).fill('6');
  await adventure.getByRole('button',{name:'Comprar '+name,exact:true}).click();
  await adventure.waitForFunction(r=>document.getElementById('revision').textContent===String(r),rev);
 }
 await adventure.getByRole('button',{name:'Viajar a Villa de Valdoria',exact:true}).click();
 await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='6',{},{timeout:60000});
 assert.equal(await adventure.locator('[data-duel="sira-duel-start-v1"]').count(),0);
 await adventure.getByRole('button',{name:'Dejar pasar ocho horas (sin curación)',exact:true}).click();
 await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='7',{},{timeout:60000});
 for(let rev=8;rev<=10;rev++){await adventure.getByRole('button',{name:'Esperar una hora',exact:true}).click();await adventure.waitForFunction(r=>document.getElementById('revision').textContent===String(r),rev,{timeout:60000})}
 await adventure.locator('[data-duel="sira-duel-start-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='11',{},{timeout:60000});
 assert.match(await adventure.locator('#duel-content').innerText(),/En combate/);assert.equal(await adventure.locator('[data-outside-combat]').first().isVisible(),false);
 await adventure.locator('[data-duel="sira-duel-guard-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='12',{},{timeout:60000});
 let duelText=await adventure.locator('#duel-content').innerText();assert.match(duelText,/Ronda 1/);assert.match(duelText,/Contraataque preparado/);
 await adventure.reload();await adventure.locator('#game').waitFor({state:'visible',timeout:60000});assert.equal(await adventure.locator('#duel-content').innerText(),duelText);assert.equal(await adventure.locator('[data-outside-combat]').first().isVisible(),false);
 await adventure.locator('[data-duel="sira-duel-yield-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='13',{},{timeout:60000});
 assert.match(await adventure.locator('#duel-content').innerText(),/Rendición/);assert.equal(await adventure.locator('[data-outside-combat]').first().isVisible(),true);assert.equal(await adventure.locator('[data-duel="sira-duel-start-v1"]').count(),0);
 if(process.env.QA_SCREEN_DIR)await adventure.screenshot({path:path.join(process.env.QA_SCREEN_DIR,'09-canonical-duel.png'),fullPage:true});
 // Dialogue is no longer hard-coded to Maela: Sira's testimony and skill
 // result are journal-derived and survive a real IndexedDB reload.
 await adventure.locator('[data-npc="npc:sira"] [data-choice="sira-ask-forest-v1"]').click();
 await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='14',{},{timeout:60000});
 assert.match(await adventure.locator('#dialogue-history').innerText(),/Sira Neral: Los habitantes cuentan/);
 assert.match(await adventure.locator('#dialogue-history').innerText(),/testimonio, no certeza/);
 await adventure.locator('[data-choice="sira-clarify-source-v1"]').click();
 await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='15',{},{timeout:60000});
 const dialogueText=await adventure.locator('#dialogue-history').innerText();
 assert.match(dialogueText,/Persuasión: d20 3 \+ 0 = 3 \/ CD 12 · Fallo/);
 assert.equal(await adventure.locator('[data-choice="sira-clarify-source-v1"]').count(),0);
 await adventure.reload();await adventure.locator('#game').waitFor({state:'visible',timeout:60000});
 assert.equal(await adventure.locator('#dialogue-history').innerText(),dialogueText);
 assert.equal(await adventure.locator('[data-choice="sira-accept-uncertainty-v1"]').count(),1);
 assert.equal(await adventure.locator('[data-npc="npc:elian"]').count(),0);
 assert.ok(await adventure.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.QA_SCREEN_DIR)await adventure.screenshot({path:path.join(process.env.QA_SCREEN_DIR,'10-canonical-dialogue.png'),fullPage:true});
 const walletBeforeInn=await adventure.locator('#wallet').innerText();
 await adventure.locator('[data-interior="inn-enter-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='16',{},{timeout:60000});
 assert.match(await adventure.locator('#location').innerText(),/La Última Lumbre/);
 assert.match(await adventure.locator('#inn-access').innerText(),/Descubierto/);
 assert.equal(await adventure.locator('[data-destination]').count(),0);
 assert.equal(await adventure.locator('[data-npc="npc:sira"]').count(),0);
 await adventure.locator('[data-npc="npc:elian"] [data-choice="elian-ask-forest-v1"]').click();
 await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='17',{},{timeout:60000});
 await adventure.locator('[data-choice="elian-compare-sira-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='18',{},{timeout:60000});
 assert.match(await adventure.locator('#dialogue-history').innerText(),/Elian Sorel: Si Sira oyó lo mismo/);
 assert.match(await adventure.locator('#dialogue-history').innerText(),/no significa que sean dos testigos independientes/);
 const innHistory=await adventure.locator('#dialogue-history').innerText();
 await adventure.reload();await adventure.locator('#game').waitFor({state:'visible',timeout:60000});
 assert.match(await adventure.locator('#location').innerText(),/La Última Lumbre/);
 assert.equal(await adventure.locator('#dialogue-history').innerText(),innHistory);
 assert.equal(await adventure.locator('#wallet').innerText(),walletBeforeInn);
 assert.ok(await adventure.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.QA_SCREEN_DIR)await adventure.screenshot({path:path.join(process.env.QA_SCREEN_DIR,'11-canonical-inn.png'),fullPage:true});
 await adventure.locator('[data-interior="inn-exit-v1"]').click();await adventure.waitForFunction(()=>document.getElementById('revision').textContent==='19',{},{timeout:60000});
 assert.match(await adventure.locator('#location').innerText(),/Villa de Valdoria/);
 assert.match(await adventure.locator('#inn-access').innerText(),/Descubierto/);
 assert.equal(await adventure.locator('[data-npc="npc:elian"]').count(),0);
 assert.equal(await adventure.locator('#wallet').innerText(),walletBeforeInn);


 await adventure.close();

 assert.equal(await page.evaluate(()=>localStorage.getItem('qa-pilot')),'untouched');assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS canonical candidate UI: explicit start, buy, apply, reload, foreign hero, mobile/desktop layout, canonical hero, persistent hazard, tactical duel, multiactor dialogue and first canonical interior');
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
