// W01.4 — one versioned editorial entry point. Not an executable gameplay world.
import {geography,plannedCorridors} from './world-geography.mjs';
import {governments,cultures,beliefs,organizations,relations,validateInstitutions} from './world-institutions.mjs';
import {naturalCanon,speciesProfiles,magicLaws,magicDisciplines,bestiary,validateNaturalCanon} from './world-nature.mjs';
import {compileCanon} from './canon.mjs';
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
export const worldBible=freeze({
 editorialVersion:'1.0.0',status:'candidate',canon:naturalCanon,
 plannedCorridors,governments,cultures,beliefs,organizations,relations,
 speciesProfiles,magicLaws,magicDisciplines,bestiary,
 integration:{atlas:'W02',persistence:'W03',individuals:'W04',magicRules:'W08',creatureEncounters:'W14'},
 constraints:{worldExpansion:'append-only IDs; incompatible changes require explicit version and migration',plannedPlacesPlayable:false,mandatoryMainQuest:false,autoAssignNpcLeaders:false}
});
const sortObject=v=>Array.isArray(v)?v.map(sortObject):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sortObject(v[k])])):v;
export const canonicalText=v=>JSON.stringify(sortObject(v));
export function auditWorldBible(b){
 const fail=m=>{throw Error('World Bible: '+m);};
 if(b.editorialVersion!=='1.0.0'||b.status!=='candidate')fail('versión editorial');
 const c=compileCanon(b.canon);
 if(c.canonId!=='world:avarthia'||c.canonVersion!==1||c.startEpoch!==483)fail('identidad inicial');
 for(const k of ['regions','locations','facts','routes'])if(canonicalText(c[k])!==canonicalText(geography[k]))fail('geografía o cronología alterada: '+k);
 validateInstitutions(c,b.governments,b.cultures,b.beliefs,b.organizations,b.relations,b.plannedCorridors);
 validateNaturalCanon(c,b.speciesProfiles,b.magicLaws,b.magicDisciplines,b.bestiary);
 const projection=(rows,keys)=>rows.map(r=>Object.fromEntries(keys.map(k=>[k,r[k]])));
 if(canonicalText(c.factions)!==canonicalText(projection([...b.governments,...b.beliefs,...b.organizations],['id','name','kind','seatId','leaderId'])))fail('proyección de facciones');
 if(canonicalText(c.species)!==canonicalText(projection(b.speciesProfiles,['id','name'])))fail('proyección de especies');
 const ids=[...c.regions,...c.locations,...c.routes,...c.factions,...c.species,...c.characters,...c.facts,...b.cultures,...b.plannedCorridors,...b.relations,...b.magicDisciplines,...b.bestiary].map(x=>x.id);
 if(new Set(ids).size!==ids.length)fail('ID duplicado entre capas');
 if(c.locations.some(p=>p.availability!=='planned')||c.routes.length||c.characters.length||b.constraints.plannedPlacesPlayable!==false||b.constraints.mandatoryMainQuest!==false||b.constraints.autoAssignNpcLeaders!==false)fail('activación prematura');
 const byPlace=new Map(c.locations.map(p=>[p.id,p])),byRegion=new Map(c.regions.map(r=>[r.id,r]));
 const adjacency=new Map(c.regions.filter(r=>r.parentId==='region:ilyr').map(r=>[r.id,new Set()]));
 for(const x of b.plannedCorridors){
  const a=byPlace.get(x.fromId),z=byPlace.get(x.toId);
  if(!a||!z||a.regionId===z.regionId||!adjacency.has(a.regionId)||!adjacency.has(z.regionId)||x.status!=='planned'||!['road','river','sea','mountain'].includes(x.mode))fail('corredor no válido');
  adjacency.get(a.regionId).add(z.regionId);adjacency.get(z.regionId).add(a.regionId);
 }
 const reached=new Set(),stack=['region:val'];while(stack.length){const r=stack.pop();if(reached.has(r))continue;reached.add(r);stack.push(...adjacency.get(r));}
 if(reached.size!==adjacency.size)fail('región desconectada');
 // A regional precedent is not necessarily the actual founding date of the present government.
 for(const g of b.governments){
  const fact=c.facts.find(f=>f.id===g.originFactId);
  if(!fact.subjectIds.some(id=>id===g.regionId||byPlace.get(id)?.regionId===g.regionId||byRegion.get(id)?.id===g.regionId))fail('precedente histórico sin vínculo territorial');
 }
 const summary={regions:adjacency.size,locations:c.locations.length,facts:c.facts.length,governments:b.governments.length,cultures:b.cultures.length,beliefs:b.beliefs.length,organizations:b.organizations.length,factions:c.factions.length,corridors:b.plannedCorridors.length,relations:b.relations.length,species:c.species.length,disciplines:b.magicDisciplines.length,creatures:b.bestiary.length,individuals:c.characters.length,playableLocations:0,uniqueIds:ids.length};
 return Object.freeze(summary);
}
export const worldBibleSummary=auditWorldBible(worldBible);
