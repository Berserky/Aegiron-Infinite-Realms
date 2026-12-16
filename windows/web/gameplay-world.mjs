// W08.5 — candidate gameplay boundary for the canonical world, not the Valdoria pilot.
// The caller is the future authoritative game controller, not player text or the narrator.
// No activation of planned locations/routes, automatic wall-clock progress or pilot migration.
import {castCanon,castIdentities} from './world-cast.mjs';
import {plannedRoutine,knownFacts} from './character-life.mjs';
import {createUnifiedWorld,emptyWorldDay,unifiedWorldView,unifiedNpcChronicle,unifiedWorldLimits} from './unified-world.mjs';
import {inspectUnifiedStorage,initializeUnifiedStorage,commitUnifiedDays} from './unified-save.mjs';
const fail=m=>{throw Error('Gameplay world: '+m)};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const places=new Map(castCanon.locations.map(p=>[p.id,p]));
const people=new Map(castCanon.characters.map(p=>[p.id,p]));
const minds=new Map(castIdentities.map(p=>[p.id,p]));
const DAY=1440;
export async function startGameplayWorld(storage,identity){
 // Explicit start only. Never overwrite occupied or damaged storage.
 if(!exact(identity,['campaignId','heroId']))fail('identidad inválida');
 return initializeUnifiedStorage(storage,createUnifiedWorld(identity.campaignId,identity.heroId),identity);
}
export async function readGameplayWorld(storage,identity){
 return inspectUnifiedStorage(await storage.read(),identity);
}
export function gameplayScene(world,placeId){
 const place=places.get(placeId);if(!place)fail('lugar no canónico');
 const view=unifiedWorldView(world);
 const visible=view.living.people.filter(p=>p.placeId===placeId&&plannedRoutine(p.npcId,view.tick%DAY).availability==='open');
 return freeze({campaignId:view.campaignId,revision:view.revision,tick:view.tick,
  location:{id:place.id,name:place.name,availability:place.availability},
  // Planned is not playable: the caller may use this only for development preview.
  playable:place.availability==='playable',
  people:visible.map(p=>({id:p.npcId,name:people.get(p.npcId).name,occupation:minds.get(p.npcId).occupation})),
  canAdvanceDay:view.revision<unifiedWorldLimits.maxDays});
}
export function npcDialogueContext(world,placeId,npcId){
 // Per-NPC internal narrator packet. Never expose the packet directly to the player.
 // No global chronicle, private identity, secrets or invented future actions.
 const scene=gameplayScene(world,placeId);
 if(!scene.people.some(p=>p.id===npcId))fail('PNJ no disponible en la escena');
 const npc=minds.get(npcId);
 const memory=unifiedNpcChronicle(world,npcId,{limit:12}).map(r=>({
  tick:r.tick,category:r.category,kind:r.kind,status:r.status,
  // Only scoped observations and confirmed numeric report fields, not evidence or causal IDs.
  ...(r.category==='social'?{subjectId:r.details.subjectId}:{}),
  ...(r.kind==='audit-report-received'?{unmet:r.details.unmet,severity:r.details.severity}:{}),
 }));
 return freeze({npcId,name:people.get(npcId).name,voice:npc.voice,
  tick:scene.tick,locationId:placeId,knowledge:knownFacts(npcId).map(k=>({...k})),memory});
}
export async function executeGameplayWorldAction(storage,identity,action){
 // Only the explicit day boundary is implemented. Ordinary turns/read/dialogue do not advance time.
 // No arbitrary external event injection, narrator command execution, or invented route activation.
 if(!exact(action,['kind','expectedRevision'])||action.kind!=='wait-day'||!Number.isSafeInteger(action.expectedRevision)||action.expectedRevision<0)fail('acción no autorizada');
 const loaded=await readGameplayWorld(storage,identity);
 if(loaded.status!=='ready')return {status:loaded.status};
 const revision=action.expectedRevision,world=loaded.world;
 if(revision>world.revision)return {status:'conflict'};
 if(revision>=unifiedWorldLimits.maxDays)return {status:'limit'};
 const next=emptyWorldDay(world.startTick+(revision+1)*DAY);
 // W08.4 owns the atomic write, previous revision and exact retry semantics.
 return commitUnifiedDays(storage,identity,[next],revision);
}
