import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../../android/build-cloud.sh',import.meta.url));
const settings=readFileSync(new URL('../../android/settings.gradle',import.meta.url),'utf8');
function check(scenario,expectedStatus,expectedCalls) {
 const dir=mkdtempSync(join(tmpdir(),'aegiron-build-qa-'));
 try {
  const calls=join(dir,'calls');
  writeFileSync(join(dir,'gradle'), '#!/bin/bash\n'+
   'echo "$AEGIRON_MAVEN_MIRROR $*" >> "$QA_CALLS"\n'+
   'case "$QA_SCENARIO:$AEGIRON_MAVEN_MIRROR" in\n'+
   'success:0|network:1) exit 0;;\n'+
   'network:0|outage:*) echo "Received status code 429 from server: Too Many Requests"; exit 1;;\n'+
   'compile:*) echo "MainActivity.java: error: cannot find symbol"; exit 1;;\n'+
   '*) exit 99;;\nesac\n',{mode:0o755});
  writeFileSync(join(dir,'sleep'),'#!/bin/bash\nexit 0\n',{mode:0o755});
  const r=spawnSync('bash',[script],{encoding:'utf8',env:{...process.env,PATH:dir+':'+process.env.PATH,QA_CALLS:calls,QA_SCENARIO:scenario}});
  assert.equal(r.status,expectedStatus,r.stdout+r.stderr);
  const lines=readFileSync(calls,'utf8').trim().split('\n');
  assert.deepEqual(lines.map(l=>l.split(' ')[0]),expectedCalls);
  for(const l of lines){assert.match(l,/assembleRelease/);assert.doesNotMatch(l,/--offline|assembleDebug/);}
 }finally{rmSync(dir,{recursive:true,force:true});}
}
test('Cloud build starts online even without a cached Android plugin',()=>check('success',0,['0']));
test('Cloud build retries rate limits with one trusted mirror',()=>check('network',0,['0','1']));
test('Cloud build fails immediately on compilation errors',()=>check('compile',1,['0']));
test('Cloud build stops after a bounded repository outage',()=>check('outage',1,['0','1']));
test('Mirror selection preserves Google Maven and normal Maven Central defaults',()=>{
 assert.equal((settings.match(/https:\/\/maven-central\.storage-download\.googleapis\.com\/maven2\//g)||[]).length,2);
 assert.equal((settings.match(/mavenCentral\(\)/g)||[]).length,2);
 assert.equal((settings.match(/google\(\)/g)||[]).length,2);
 assert.match(settings,/gradlePluginPortal\(\)/);
});
