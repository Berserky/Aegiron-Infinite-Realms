import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const gradle=read('../../android/app/build.gradle'),java=read('../../android/app/src/main/java/com/aegiron/realms/MainActivity.java'),workflow=read('../../.github/workflows/build.yml'),html=read('./index.html'),app=read('./app.mjs'),preview=read('./atlas-preview.html'),css=read('./atlas-preview.css');
const runtime=['atlas-preview.css','atlas-preview.mjs','atlas-view-model.mjs','world-connectivity.mjs','world-atlas.mjs','world-bible.mjs','world-nature.mjs','world-institutions.mjs','world-geography.mjs','canon.mjs'];
const gradleFiles=[...gradle.match(/include ([^\n]+)/)[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
const nativeFiles=[...java.match(/Arrays\.asList\(([^)]+)\)\.contains\(p\)/)[1].matchAll(/"\/([^"]+)"/g)].map(x=>x[1]);
test('W02.4 Gradle and WebView authorize the same exact runtime asset set',()=>{
 assert.deepEqual([...gradleFiles].sort(),[...nativeFiles].sort());
 assert.equal(new Set(gradleFiles).size,gradleFiles.length);
 for(const file of runtime)assert.ok(gradleFiles.includes(file),file);
 for(const file of gradleFiles)assert.doesNotMatch(file,/tests\.mjs|smoke\.cjs|lock\.json|atlas-preview\.html/);
});
test('W02.4 runtime module import graph is complete and local',()=>{
 for(const file of gradleFiles.filter(x=>x.endsWith('.mjs'))){
  const source=read('./'+file);
  for(const m of source.matchAll(/(?:^\s*import\s+(?:[^;\n]*?\s+from\s+)?|\bimport\(\s*)['"]([^'"\n]+)['"]/gm)){
   assert.match(m[1],/^\.\//,file);
   assert.ok(gradleFiles.includes(m[1].slice(2)),file+' imports '+m[1]);
  }
 }
 assert.match(app,/import\('\.\/atlas-preview\.mjs'\)/);
 assert.doesNotMatch(app,/^import .*atlas-preview/m);
});
test('W02.4 APK verification includes runtime while excluding development artifacts',()=>{
 const check=workflow.match(/for f in ([^\n]+); do grep/)[1].split(' ');
 assert.deepEqual([...check].sort(),[...gradleFiles].sort());
 const reject=workflow.match(/if grep -Eq '([^']+)'/)[1],pattern=new RegExp(reject);
 for(const file of gradleFiles)assert.equal(pattern.test('assets/'+file),false,file);
 for(const file of ['atlas-view-tests.mjs','atlas-smoke.cjs','atlas-preview.html','world-bible-lock.json','world-connectivity-tests.mjs','canon-tests.mjs','play.mjs'])assert.ok(pattern.test('assets/'+file),file);
});
test('W02.4 embedded atlas shares controls with standalone preview without duplicate IDs',()=>{
 const ids=s=>[...s.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
 const all=ids(html);assert.equal(new Set(all).size,all.length);
 for(const id of ids(preview).filter(x=>x!=='atlas'))assert.ok(all.includes(id),id);
 assert.ok(all.includes('game-atlas'));assert.ok(all.includes('atlasview'));
 assert.match(html,/id="game-atlas" class="atlas-shell" hidden/);
 assert.match(css,/\.atlas-shell \*{/);assert.doesNotMatch(css,/(^|})\s*(?:body|:root|button|input|select)\s*[{,]/);
});
test('W02.4 atlas startup is recovery guarded, has no save calls and remains a separate view',()=>{
 assert.match(app,/function ensureAtlas\(\)\{if\(atlasMounted\|\|atlasLoading\|\|recoveryMode\)return/);
 const loader=app.split('function ensureAtlas(){')[1].split('\nfunction tab')[0];
 assert.doesNotMatch(loader,/\bsave\s*\(|AndroidGame|localStorage|sessionStorage/);
 assert.match(app,/if\(mode==='atlasview'\)ensureAtlas\(\)/);
 assert.match(app,/Volver|atlasadventure/);
 assert.match(html,/frame-src 'none'/);
});
