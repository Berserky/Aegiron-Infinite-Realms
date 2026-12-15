import test from 'node:test';
import assert from 'node:assert/strict';
import {worldBible} from './world-bible.mjs';
import {worldFrame,regionFrames,relief,rivers,toWorld,toRegion,worldPosition,inPolygon,validatePolygon,validateAtlas,atlasSummary} from './world-atlas.mjs';
test('W02.1 cartography covers original canon without enabling gameplay',()=>{
 assert.equal(validateAtlas(),true);
 assert.deepEqual(atlasSummary,{regions:6,landPolygons:8,locations:33,regionalAnchors:32,interiors:1,relief:5,rivers:3,playableRoutes:0});
 assert.equal(worldFrame.id,'region:ilyr');
 assert.ok(worldBible.canon.locations.every(p=>p.availability==='planned'));
});
test('W02.1 world projection uses canonical centers and round-trips all regional anchors',()=>{
 for(const f of regionFrames){const r=worldBible.canon.regions.find(r=>r.id===f.id);assert.deepEqual(toWorld(f.id,[5000,5000]),[r.x,r.y]);}
 for(const p of worldBible.canon.locations.filter(p=>p.parentId===null)){
  const pos=worldPosition(p.id),local=toRegion(p.regionId,pos.point);
  assert.ok(Math.abs(local[0]-p.x)<1e-7&&Math.abs(local[1]-p.y)<1e-7,p.id);
  assert.equal(pos.anchorId,p.id);assert.equal(pos.local,false);
 }
 assert.throws(()=>toRegion('region:khar',[0,0]),/Fuera/);
 assert.throws(()=>worldPosition('place:unknown'),/desconocido/);
});
test('W02.1 inn remains nested in village rather than independent regional marker',()=>{
 const pos=worldPosition('place:ultima-lumbre'),village=worldPosition('place:valdoria-villa');
 assert.deepEqual(pos.point,village.point);assert.equal(pos.anchorId,village.anchorId);assert.equal(pos.local,true);
});
test('W02.1 simple polygons include boundary and reject malformed or crossed coastlines',()=>{
 const square=[[0,0],[10,0],[10,10],[0,10]];
 assert.equal(validatePolygon(square),true);
 assert.equal(inPolygon([0,5],square),true);assert.equal(inPolygon([5,5],square),true);assert.equal(inPolygon([11,5],square),false);
 assert.throws(()=>validatePolygon([[0,0],[10,10],[0,10],[10,0]]),/autointersectado/);
 assert.throws(()=>validatePolygon([[0,0],[1,1],[2,2]]),/superficie/);
 assert.throws(()=>validatePolygon([[0,0],[10,0],[10001,10]]),/inválido/);
});
test('W02.1 Veyra has independent islands and marine reef remains offshore',()=>{
 const v=regionFrames.find(r=>r.id==='region:vey');
 assert.equal(v.land.length,3);
 const reef=worldBible.canon.locations.find(p=>p.id==='place:arrecife-luto');
 assert.equal(v.land.some(poly=>inPolygon([reef.x,reef.y],poly)),false);
 for(const p of worldBible.canon.locations.filter(p=>p.regionId===v.id&&p.kind!=='sea'))assert.ok(v.land.some(poly=>inPolygon([p.x,p.y],poly)),p.id);
});
test('W02.1 drainage has downhill gradients, real confluence and distinct sea outlets',()=>{
 const albor=rivers.find(r=>r.id==='water:albor'),naciente=rivers.find(r=>r.id==='water:naciente'),estuario=rivers.find(r=>r.id==='water:estuario');
 assert.equal(albor.outlet,'western-sea');assert.equal(estuario.outlet,'eastern-sea');
 assert.deepEqual(albor.nodes.at(-1).point,worldPosition('place:delta-tres-bocas').point);
 assert.deepEqual(estuario.nodes.at(-1).point,worldPosition('place:puerto-mareas').point);
 assert.equal(naciente.joins,albor.id);assert.ok(albor.nodes.some(n=>JSON.stringify(n)===JSON.stringify(naciente.nodes.at(-1))));
 for(const r of rivers)assert.ok(r.nodes.every((n,i)=>!i||n.elevationM<=r.nodes[i-1].elevationM));
});
test('W02.1 atlas does not change canonical coordinates and is deeply frozen',()=>{
 assert.ok(Object.isFrozen(regionFrames[0].land[0][0])&&Object.isFrozen(relief[0].points[0])&&Object.isFrozen(rivers[0].nodes[0].point));
 assert.throws(()=>regionFrames[0].bounds[0]=0,TypeError);
 assert.equal(worldFrame.widthKm,2400);
});
