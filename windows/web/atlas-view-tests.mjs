import test from 'node:test';
import assert from 'node:assert/strict';
import {worldBible} from './world-bible.mjs';
import {worldScope,atlasScene,scopeBounds,scopeParent,scopeTitle,cameraFor,cameraBox,panCamera,zoomCamera,scaleKm,selectionInfo,journeyEndpoints,previewAtlasJourney} from './atlas-view-model.mjs';
test('W02.3 world scene uses the original six regions, eight land polygons and 34 planned paths',()=>{
 const s=atlasScene(worldScope);assert.equal(s.markers.length,6);assert.equal(s.land.length,8);assert.equal(s.routes.length,34);assert.equal(s.water.length,3);
 assert.ok(s.markers.every(x=>x.kind==='region'&&x.status==='planned'));assert.equal(s.local,false);
});
test('W02.3 region drill-down exposes only its surface anchors and the local scene only children',()=>{
 const r=atlasScene('region:val');assert.equal(r.markers.length,7);assert.ok(!r.markers.some(x=>x.id==='place:ultima-lumbre'));
 const v=atlasScene('place:valdoria-villa');assert.equal(v.local,true);assert.deepEqual(v.markers.map(x=>x.id),['place:ultima-lumbre']);
 assert.deepEqual(v.markers[0].point,[5200,4200]);assert.equal(v.routes.length,0);assert.equal(atlasScene('place:ultima-lumbre').markers.length,0);
 assert.equal(scopeParent('place:ultima-lumbre'),'place:valdoria-villa');assert.equal(scopeParent('place:valdoria-villa'),'region:val');assert.equal(scopeParent('region:val'),worldScope);assert.equal(scopeParent(worldScope),null);
 assert.equal(scopeTitle('place:ultima-lumbre'),'La Última Lumbre');
});
test('W02.3 zoom clamps and reset restores canonical scope framing',()=>{
 const c=cameraFor(worldScope);assert.deepEqual(cameraBox(c),[0,0,10000,10000]);
 assert.equal(zoomCamera(c,100).zoom,5);assert.equal(zoomCamera(c,.001).zoom,1);
 assert.throws(()=>zoomCamera(c,-1),/Zoom/);assert.throws(()=>zoomCamera(c,1,[2,0]),/Zoom/);
 assert.deepEqual(panCamera(c,9000,-9000),c);
});
test('W02.3 anchor zoom keeps a point stable when camera is not clamped',()=>{
 const c=zoomCamera(cameraFor(worldScope),2),a=[.35,.65],before=cameraBox(c);
 const d=zoomCamera(c,1.4,a),after=cameraBox(d);
 for(let i=0;i<2;i++)assert.ok(Math.abs((before[i]+before[2]*a[i])-(after[i]+after[2]*a[i]))<1e-8);
 const moved=panCamera(d,100000,-100000),box=cameraBox(moved);assert.ok(box[0]>=0&&box[1]>=0&&box[0]+box[2]<=10000+1e-8&&box[1]+box[3]<=10000+1e-8);
});
test('W02.3 map scale is projected only for regional and world scopes',()=>{
 assert.equal(scaleKm(cameraFor(worldScope)),2400);assert.equal(scaleKm(zoomCamera(cameraFor(worldScope),2)),1200);
 assert.ok(scaleKm(cameraFor('region:val'))<2400);assert.equal(scaleKm(cameraFor('place:valdoria-villa')),null);
 assert.equal(scopeBounds('region:val').length,4);assert.throws(()=>scopeBounds('missing'),/Ámbito/);
});
test('W02.3 selection and route planning are informational, never actions',()=>{
 const before=JSON.stringify(worldBible);
 assert.equal(selectionInfo('region:val').canTravel,false);assert.equal(selectionInfo('place:valdoria-villa').children,1);
 assert.equal(selectionInfo('place:ultima-lumbre').connections,0);
 assert.equal(journeyEndpoints.length,32);assert.ok(!journeyEndpoints.some(x=>x.id==='place:ultima-lumbre'));
 const p=previewAtlasJourney('place:valdoria-villa','place:vado-albor');assert.ok(p.legs.length);assert.equal(p.canTravel,false);
 assert.equal(JSON.stringify(worldBible),before);assert.ok(Object.isFrozen(worldBible));
});
