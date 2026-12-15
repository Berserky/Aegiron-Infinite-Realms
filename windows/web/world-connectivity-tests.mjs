import test from 'node:test';
import assert from 'node:assert/strict';
import {worldBible} from './world-bible.mjs';
import {worldFrame,worldPosition} from './world-atlas.mjs';
import {connections,accessLinks,transportProfiles,connectivitySummary,validateConnectivity,locationHierarchy,inspectLocation,previewJourney} from './world-connectivity.mjs';
test('W02.2 network covers every regional anchor without activating canon',()=>{
 assert.equal(validateConnectivity(),true);
 assert.deepEqual(connectivitySummary,{surfaceLocations:32,regionalConnections:26,interregionalConnections:8,connections:34,interiorAccess:1,playableConnections:0});
 assert.equal(worldBible.canon.routes.length,0);
 assert.ok(connections.every(c=>c.status==='planned'&&c.geometryStatus==='schematic'));
 for(const p of worldBible.canon.locations.filter(p=>p.parentId===null))assert.ok(previewJourney('place:valdoria-villa',p.id),p.id);
});
test('W02.2 interregional corridors preserve exact endpoints, type and unique identities',()=>{
 for(const r of worldBible.plannedCorridors){
  const matching=connections.filter(c=>c.corridorId===r.id);assert.equal(matching.length,1);
  assert.deepEqual([matching[0].fromId,matching[0].toId,matching[0].kind],[r.fromId,r.toId,r.mode]);
 }
 assert.equal(new Set(connections.map(c=>c.id)).size,34);
});
test('W02.2 distances are bounded by actual projected endpoints and route estimates',()=>{
 for(const c of connections){
  assert.deepEqual(c.points[0],worldPosition(c.fromId).point);
  assert.deepEqual(c.points.at(-1),worldPosition(c.toId).point);
  const a=c.points[0],b=c.points.at(-1);
  const lower=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*worldFrame.widthKm/worldFrame.width);
  assert.equal(c.directKm,lower);assert.ok(c.distanceKm>=lower);
  assert.ok(c.durationHours>=Math.ceil(c.distanceKm/transportProfiles[c.kind].kmPerDay*24));
 }
 const exterior=connections.find(c=>c.corridorId==='corridor:c7');
 assert.ok(exterior.points.length>3&&exterior.distanceKm>exterior.directKm);
});
test('W02.2 seasonal filters block mountain passes; valid alternatives may be longer',()=>{
 const a='place:paso-tres-dientes',b='place:puente-guardia';
 const summer=previewJourney(a,b,{season:'summer',modes:['foot']});
 assert.ok(summer&&summer.legs.some(l=>l.connectionId==='connection:c1'));
 assert.equal(previewJourney(a,b,{season:'winter',modes:['foot']}),null);
 assert.throws(()=>previewJourney(a,b,{season:'unknown'}),/Opciones/);
});
test('W02.2 sea and river require transport; upstream preview takes longer',()=>{
 const a='place:vado-naciente',b='place:vado-albor';
 const downstream=previewJourney(a,b,{modes:['boat']}),upstream=previewJourney(b,a,{modes:['boat']});
 assert.ok(downstream&&upstream);assert.equal(downstream.distanceKm,upstream.distanceKm);
 assert.ok(upstream.durationHours>downstream.durationHours);assert.ok(downstream.requirements.includes('boat'));
 assert.equal(previewJourney('place:puerto-aguja','place:arrecife-luto',{modes:['foot']}),null);
 assert.ok(previewJourney('place:puerto-aguja','place:arrecife-luto',{modes:['ship']}).requirements.includes('vessel'));
});
test('W02.2 interior entry is independent of travel; hierarchy is stable',()=>{
 assert.deepEqual(locationHierarchy('place:ultima-lumbre').map(x=>x.id),['world:avarthia','region:ilyr','region:val','place:valdoria-villa','place:ultima-lumbre']);
 const v=inspectLocation('place:valdoria-villa'),inn=inspectLocation('place:ultima-lumbre');
 assert.equal(v.children[0].id,inn.location.id);assert.equal(inn.connections.length,0);
 assert.equal(accessLinks[0].parentId,v.location.id);assert.ok(accessLinks[0].requires.includes('present-at-parent'));
 assert.throws(()=>previewJourney(v.location.id,inn.location.id),/Anclaje/);
});
test('W02.2 preview is deterministic, read-only and never a travel permission',()=>{
 const a='place:valdoria-villa',b='place:veyr-alta';
 const r=previewJourney(a,b);assert.ok(r);assert.deepEqual(r,previewJourney(a,b));
 assert.equal(r.canTravel,false);assert.equal(r.status,'planned');assert.ok(r.legs.length>=2);
 assert.equal(r.distanceKm,r.legs.reduce((n,l)=>n+l.distanceKm,0));
 assert.equal(r.durationHours,r.legs.reduce((n,l)=>n+l.hours,0));
 assert.ok(r.legs.every((l,i)=>!i||r.legs[i-1].toId===l.fromId));
 assert.equal(r.legs[0].fromId,a);assert.equal(r.legs.at(-1).toId,b);
 assert.deepEqual(previewJourney(a,a).legs,[]);
 assert.equal(inspectLocation(b).canTravel,false);
 assert.ok(Object.isFrozen(connections[0].points[0])&&Object.isFrozen(accessLinks[0].requires));
 assert.throws(()=>connections[0].status='active',TypeError);
});
