// W07.3 — freight plans over the editorial network, not live RPG travel permissions.
// A verified dispatch authorizes this sandbox only. Seasonal conditions and equipment
// are supplied by the future world arbiter, never inferred from narrator prose.
import {previewJourney} from './world-connectivity.mjs';
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const fail=m=>{throw Error('Trade logistics: '+m)};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export const freightCapacity=freeze({foot:20,boat:40,ship:100});
export function planFreight(fromId,toId,options){
 if(fromId===toId||!exact(options,['season','modes','clearances'])||!Array.isArray(options.clearances)||new Set(options.clearances).size!==options.clearances.length||!options.clearances.every(x=>typeof x==='string')||!Array.isArray(options.modes)||new Set(options.modes).size!==options.modes.length)fail('opciones inválidas');
 const route=previewJourney(fromId,toId,{season:options.season,modes:options.modes});
 if(!route||!route.legs.length||route.requirements.some(r=>!options.clearances.includes(r))||options.clearances.some(r=>!route.requirements.includes(r)))fail('ruta o permisos incompatibles');
 return freeze({...route,capacity:Math.min(...route.legs.map(l=>freightCapacity[l.mode])),durationMinutes:route.durationHours*60});
}
