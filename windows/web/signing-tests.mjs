import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const wf=readFileSync(new URL('../../.github/workflows/build.yml',import.meta.url),'utf8');
const build=readFileSync(new URL('../../android/build-cloud.sh',import.meta.url),'utf8');
test('release publishing is gated by a permanent signature and no local inference payload',()=>{
 assert.match(wf,/AEGIRON_KEYSTORE_B64/);
 assert.match(wf,/AEGIRON_CERT_SHA256/);
 assert.match(wf,/run: bash android\/build-cloud\.sh/);
 assert.match(build,/gradle -p android .*assembleRelease/);
 assert.doesNotMatch(wf+'\n'+build,/assembleDebug/);
 assert.match(wf,/apksigner" verify --verbose --print-certs/);
 assert.match(wf,/Unexpected legacy payload/);
 assert.match(wf,/no APK will be published/);
 assert.ok(wf.indexOf('Require permanent signing configuration')<wf.indexOf('run: bash android/build-cloud.sh'));
 assert.ok(wf.indexOf('run: bash android/build-cloud.sh')<wf.indexOf('Sign and verify the single release APK'));
});
test('report APK size without an arbitrary size gate; reject only known obsolete artifacts',()=>{
 assert.match(wf,/Cloud APK size: \$size bytes/);
 assert.doesNotMatch(wf,/test\s+"\$size"\s+-(?:lt|le|eq)\b/);
 assert.match(wf,/libaegiron_\(jni\|sd/);
 assert.doesNotMatch(wf,/grep -Eq '\^lib\/\|/);
});
