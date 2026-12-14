import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('release publishing is gated by a permanent signature and no local inference payload',()=>{const wf=readFileSync(new URL('../../.github/workflows/build.yml',import.meta.url),'utf8');assert.match(wf,/AEGIRON_KEYSTORE_B64/);assert.match(wf,/AEGIRON_CERT_SHA256/);assert.match(wf,/assembleRelease/);assert.doesNotMatch(wf,/assembleDebug/);assert.match(wf,/apksigner" verify --verbose --print-certs/);assert.match(wf,/Unexpected legacy payload/);assert.match(wf,/no APK will be published/);});
