import test from 'node:test';
import assert from 'node:assert/strict';
import {worldBible} from './world-bible.mjs';
import {castCanon,castIdentities} from './world-cast.mjs';
test('W04.2 preserves original canon and all non-character layers',()=>{assert.equal(worldBible.canon.characters.length,0);assert.equal(castCanon.canonVersion,2);for(const k of Object.keys(worldBible.canon).filter(k=>!['characters','canonVersion'].includes(k)))assert.deepEqual(castCanon[k],worldBible.canon[k])});
test('W04.2 four individual profiles with distinct histories and voices',()=>{assert.equal(castCanon.characters.length,4);assert.equal(castIdentities.length,4);for(const k of ['history','voice','occupation'])assert.equal(new Set(castIdentities.map(x=>x[k])).size,4)});
test('W04.2 preserves asymmetric attitudes and independent adventurer',()=>{assert.equal(castCanon.characters.find(x=>x.id==='npc:sira').factionId,null);assert.equal(castIdentities.find(x=>x.id==='npc:maela').relationships[0].attitude,'conflicted');assert.equal(castIdentities.find(x=>x.id==='npc:taren').relationships[0].attitude,'friendly')});
test('W04.2 no playable places, assigned leaders or activated routes',()=>{assert.ok(castCanon.locations.every(x=>x.availability==='planned'));assert.ok(castCanon.factions.every(x=>x.leaderId===null));assert.equal(castCanon.routes.length,0)});
