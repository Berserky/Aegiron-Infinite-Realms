import test from 'node:test';import assert from 'node:assert/strict';import {mod,proficiency,roll,randomDie} from './engine.mjs';
test('modificadores positivos y negativos',()=>{assert.equal(mod(18),4);assert.equal(mod(9),-1);assert.equal(mod(1),-5)});
test('competencia niveles 1 a 20',()=>{assert.deepEqual([1,5,9,13,17,20].map(proficiency),[2,3,4,5,6,6])});
test('tirada múltiple',()=>{assert.equal(roll({sides:6,count:3,bonus:2},()=>4).total,14)});
test('ventaja y desventaja',()=>{for(const [mode,total] of [['adv',17],['dis',6]]){let i=0;assert.equal(roll({mode,bonus:2},()=>[4,15][i++]).total,total)}});
test('rechaza combinaciones inválidas',()=>{assert.throws(()=>roll({sides:6,mode:'adv'}));assert.throws(()=>roll({count:0}));assert.throws(()=>roll({bonus:1.5}))});
test('dados reales dentro de rango',()=>{for(const s of [4,6,8,10,12,20,100])for(let i=0;i<100;i++){const n=randomDie(s);assert.ok(n>=1&&n<=s)}});
import {checkAbility,damageCharacter,attackRoll,newEncounter,oracle,makePrompt,freshCampaign} from './engine.mjs';
test('prueba de habilidad CD y competencia',()=>{assert.equal(checkAbility(16,5,true,15,()=>9).success,true);assert.equal(checkAbility(16,5,false,15,()=>9).success,false)});
test('crítico duplica dados, no modificador',()=>{let i=0;const r=attackRoll(3,99,8,2,()=>[20,4,5][i++]);assert.equal(r.total,11);assert.equal(r.critical,true)});
test('1 natural falla y no aplica daño',()=>{assert.equal(attackRoll(20,1,8,2,()=>1).hit,false)});
test('absorción de PG temporales y límite inferior',()=>{const ch={hp:10,tempHp:3};assert.equal(damageCharacter(ch,5),3);assert.deepEqual(ch,{hp:8,tempHp:0});damageCharacter(ch,99);assert.equal(ch.hp,0)});
test('oráculo reproduce extremos',()=>{assert.match(oracle(()=>1).text,/No/);assert.match(oracle(()=>6).text,/Sí/)});
test('prompt incluye estado y no inventar dados',()=>{const c=freshCampaign();c.encounter=newEncounter();c.memory='Un rey';const p=makePrompt(c,'Abrir puerta');assert.match(p,/Un rey/);assert.match(p,/Abrir puerta/);assert.match(p,/No controles al jugador ni inventes resultados/)});

import {readFileSync} from 'node:fs';
test('Android UI exposes real model controls and blocks remote scripts',()=>{const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');const app=readFileSync(new URL('./app.mjs',import.meta.url),'utf8');assert.match(html,/Content-Security-Policy/);for(const id of ['send','install','removeai']){assert.ok(html.includes('id="'+id+'"'));assert.ok(app.includes("$('"+id+"').hidden=!window.AndroidGame"));}});

import {draft,recommend,rolledStats,validDraft,makeCharacter,buildCampaign,openingPrompt,imagePrompt,milestone,classes} from './creator.mjs';
test('wizard validates standard and custom scores',()=>{const d=draft();assert.equal(validDraft(d),false);d.name='Aster';assert.equal(validDraft(d),true);d.stats.STR=19;assert.equal(validDraft(d),false);});
test('4d6 removes lowest and assigns class priorities',()=>{let i=0;const r=rolledStats('Mago',()=>[1,4,5,6][i++%4]);assert.equal(r.stats.INT,15);assert.equal(r.rolled.length,6);});
test('each class has valid level one stats and hit points',()=>{for(const name of Object.keys(classes)){const d=draft();d.name='Aster';d.className=name;d.stats=recommend(name);const ch=makeCharacter(d);assert.equal(ch.hp,Math.max(1,classes[name].die+mod(ch.abilities.CON)));assert.equal(ch.level,1);assert.ok(ch.inventory);}});
test('campaign origin persists and opening uses character and hook',()=>{const d=draft();d.name='Aster';const c=buildCampaign(d,()=>2);assert.equal(c.character.name,'Aster');assert.equal(c.introPending,true);assert.equal(c.gallery.length,1);assert.match(openingPrompt(c),/Aster/);assert.ok(openingPrompt(c).includes(c.origin.hook));});
test('image prompts use character and scene; no procedural SVG remains',()=>{const d=draft();d.name='Aster';d.appearance='Cabello blanco';const c=buildCampaign(d,()=>2);assert.match(imagePrompt(c,'portrait'),/Cabello blanco/);assert.match(imagePrompt(c,'scene','Una fortaleza'),/Una fortaleza/);assert.ok(milestone('El dragón aparece'));const source=readFileSync(new URL('./creator.mjs',import.meta.url),'utf8');assert.doesNotMatch(source,/data:image\/svg/);});
test('wizard, gallery and narrative controls are present',()=>{const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');for(const id of ['creation','creator','galleryitems','hero','startintro','imagefile'])assert.ok(html.includes('id="'+id+'"'));});

test('narration has timeout, cancellation and status controls',()=>{const app=readFileSync(new URL('./app.mjs',import.meta.url),'utf8');const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');assert.match(app,/170000/);assert.match(app,/cancelNarration/);assert.match(html,/id="narrationprogress"/);assert.match(html,/id="generateportrait"/);});
