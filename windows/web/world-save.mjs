import {createWorldState,validateWorldState} from './canon.mjs';
const fail=m=>{throw Error('World save v1: '+m)};
const exact=(o,keys)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('campos incompatibles')};
const str=(s,n,empty=false)=>typeof s==='string'&&s.length<=n&&(empty||s.trim().length>0);
const id=s=>str(s,160)&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(s);
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const MAX=2000000;
function clone(o){const s=JSON.stringify(o);if(typeof s!=='string'||new TextEncoder().encode(s).length>MAX)fail('tamaño inválido');return JSON.parse(s)}
function heroCheck(c,h){
 exact(h,['id','name','speciesId','origin']);
 if(!id(h.id)||!str(h.name,120)||!c.species.some(s=>s.id===h.speciesId))fail('héroe inválido');
 exact(h.origin,['history','personality','goal','appearance','confirmedFactIds']);
 for(const [k,n] of Object.entries({history:6000,personality:300,goal:300,appearance:600}))if(!str(h.origin[k],n,true))fail('origen inválido');
 const ids=h.origin.confirmedFactIds;
 if(!Array.isArray(ids)||ids.length>100||new Set(ids).size!==ids.length||ids.some(x=>!c.facts.some(f=>f.id===x)))fail('referencias históricas inválidas');
}
export function validateWorldSave(c,s){
 exact(s,['format','schemaVersion','canonId','canonVersion','saveId','revision','hero','worldState','history','createdAt','updatedAt']);
 if(s.format!=='aegiron.world'||s.schemaVersion!==1||s.canonId!==c.canonId||s.canonVersion!==c.canonVersion||!id(s.saveId))fail('identidad incompatible');
 heroCheck(c,s.hero);validateWorldState(c,s.worldState);
 if(s.worldState.saveId!==s.saveId||s.revision!==s.worldState.revision)fail('identidad o revisión divergente');
 // W03.1 accepts genesis only. W03.2 will define validated event transitions.
 if(s.revision!==0||s.worldState.tick!==0||!Array.isArray(s.history)||s.history.length!==0||Object.keys(s.worldState.npcOverrides).length||Object.keys(s.worldState.factionOverrides).length||s.worldState.discoveredIds.length!==1)fail('estado no inicial; requiere motor de eventos');
 if(!date(s.createdAt)||!date(s.updatedAt)||s.createdAt!==s.updatedAt)fail('fecha inicial inválida');
 return true;
}
export function createWorldSave(c,{saveId,startId,hero,now}){
 const s={format:'aegiron.world',schemaVersion:1,canonId:c.canonId,canonVersion:c.canonVersion,saveId,revision:0,hero:clone(hero),worldState:createWorldState(c,saveId,startId),history:[],createdAt:now,updatedAt:now};
 validateWorldSave(c,s);return s;
}
export function encodeWorldSave(c,s){validateWorldSave(c,s);const copy=clone(s);validateWorldSave(c,copy);return JSON.stringify(copy)}
export function decodeWorldSave(c,raw){if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX)fail('tamaño inválido');const s=JSON.parse(raw);validateWorldSave(c,s);return s}
