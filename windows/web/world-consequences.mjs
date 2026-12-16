// W08.2 — causal, bounded signals from prior daily economic reports.
// Proposals are not decrees, quests, money transfers or omniscient NPC knowledge.
import {castCanon} from './world-cast.mjs';
import {governments} from './world-institutions.mjs';
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
export const regionalShortageSignal='regional-supply-report';
const governmentsByRegion=new Map(governments.map(g=>[g.regionId,g]));
const maela=castCanon.characters.find(n=>n.id==='npc:maela');
const home=castCanon.locations.find(p=>p.id===maela.homeId);
const localGovernment=governmentsByRegion.get(home.regionId);
// The modeled report reaches the capital audit office the next day, not every NPC in the region.
export function deriveAuditNotice(previousReport,previousInstitutions){
 const r=previousReport?.regions.find(x=>x.regionId===home.regionId);
 const g=previousInstitutions?.institutions.find(x=>x.id===localGovernment.id);
 if(!r||r.unmet<=0||home.id!==localGovernment.seatId||g?.status!=='active'||!g.members.some(m=>m.npcId===maela.id&&m.effectiveStatus==='member'))return null;
 return freeze({tick:previousReport.tick+720,sourceTick:previousReport.tick,regionId:r.regionId,signal:{npcId:maela.id,tag:regionalShortageSignal}});
}
export function deriveRegionalPriorities(report,institutions){
 if(!report)return freeze([]);
 return freeze(report.regions.filter(r=>r.unmet>0).map(r=>{
  const g=governmentsByRegion.get(r.regionId),institution=institutions.institutions.find(x=>x.id===g.id);
  const active=institution?.status==='active';
  return {id:'supply:'+r.regionId+':'+report.tick,sourceTick:report.tick,regionId:r.regionId,factionId:g.id,severity:r.status==='crisis'?'critical':'elevated',unmet:r.unmet,shortageDays:r.shortageDays,kind:'investigate-supply-shortfall',status:active?'proposed':'unassigned',requiresResolution:true};
 }));
}
