// W08.4 — versioned, checksummed unified campaign saves, isolated from existing RPG saves.
// SHA-256 detects accidental corruption; it is not authentication or anti-cheat.
// Storage adapter must provide durable atomic compareAndSwap of the entire two-slot record.
import {restoreUnifiedWorld,advanceUnifiedWorld} from './unified-world.mjs';
const fail=m=>{throw Error('Unified save: '+m)};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const MAX=2000000,BUNDLE_MAX=2*MAX+400000;
const encoder=new TextEncoder();
const fits=(x,max)=>typeof x==='string'&&x.length<=max&&encoder.encode(x).length<=max;
const canonical=x=>{
 if(x===null||typeof x==='boolean'||typeof x==='string'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 if(x&&Object.getPrototypeOf(x)===Object.prototype)return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 fail('valor no serializable');
};
async function digest(x){
 const bytes=encoder.encode(canonical(x));
 if(bytes.length>MAX)fail('tamaño excesivo');
 if(!globalThis.crypto?.subtle)fail('SHA-256 no disponible');
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
function identity(expected){
 if(!exact(expected,['campaignId','heroId'])||!id(expected.campaignId)||!id(expected.heroId))fail('identidad requerida');
 return expected;
}
function match(world,expected){
 identity(expected);
 if(world.campaignId!==expected.campaignId||world.heroId!==expected.heroId)fail('campaña o héroe incompatible');
}
function parse(raw,max){
 if(!fits(raw,max))fail('tamaño o formato inválido');
 try{return JSON.parse(raw)}catch{fail('JSON dañado')}
}
export async function encodeUnifiedSave(world){
 const payload={format:'aegiron.unified-world',schemaVersion:1,world:restoreUnifiedWorld(world)};
 const raw=JSON.stringify({...payload,checksum:await digest(payload)});
 if(!fits(raw,MAX))fail('tamaño excesivo');return raw;
}
export async function decodeUnifiedSave(raw,expected){
 identity(expected);
 const s=parse(raw,MAX);
 if(!exact(s,['format','schemaVersion','world','checksum'])||s.format!=='aegiron.unified-world'||s.schemaVersion!==1||typeof s.checksum!=='string'||!/^[0-9a-f]{64}$/.test(s.checksum))fail('versión o formato incompatible');
 const {checksum,...payload}=s;
 if(await digest(payload)!==checksum)fail('integridad inválida');
 match(s.world,expected);return restoreUnifiedWorld(s.world);
}
function encodeBundle(primary,backup){
 const raw=JSON.stringify({format:'aegiron.unified-slots',schemaVersion:1,primary,backup});
 if(!fits(raw,BUNDLE_MAX))fail('tamaño de respaldo');return raw;
}
function slots(raw){
 const x=parse(raw,BUNDLE_MAX);
 if(!exact(x,['format','schemaVersion','primary','backup'])||x.format!=='aegiron.unified-slots'||x.schemaVersion!==1||typeof x.primary!=='string'||!(x.backup===null||typeof x.backup==='string'))fail('contenedor incompatible');
 return x;
}
function prefix(previous,current){
 return previous.startTick===current.startTick&&previous.canonId===current.canonId&&previous.canonVersion===current.canonVersion&&previous.revision<current.revision&&canonical(previous.days)===canonical(current.days.slice(0,previous.revision));
}
export async function inspectUnifiedStorage(raw,expected){
 identity(expected);
 if(raw===null)return {status:'absent'};
 let x;try{x=slots(raw)}catch{return {status:'unrecoverable',reason:'container-invalid'};}
 let primary=null,backup=null;
 try{primary=await decodeUnifiedSave(x.primary,expected)}catch{}
 if(x.backup!==null)try{backup=await decodeUnifiedSave(x.backup,expected)}catch{}
 if(primary){
  const validBackup=backup&&prefix(backup,primary);
  return {status:'ready',world:primary,backupRevision:validBackup?backup.revision:null,backupStatus:x.backup===null?'absent':validBackup?'valid':'invalid'};
 }
 // A valid independent backup may be offered; never silently replace the primary.
 return backup?{status:'recovery',world:backup,backupRevision:backup.revision}:{status:'unrecoverable',reason:'no-valid-slot'};
}
async function persist(storage,raw,candidate){
 try{return await storage.compareAndSwap(raw,candidate)===true?'committed':'conflict'}catch{return 'write-failed'}
}
export async function initializeUnifiedStorage(storage,world,expected){
 match(world,expected);
 const raw=await storage.read();
 if(raw!==null)return {status:'occupied'};
 const candidate=encodeBundle(await encodeUnifiedSave(world),null);
 const status=await persist(storage,raw,candidate);
 return status==='committed'?{status,world:restoreUnifiedWorld(world)}:{status};
}
export async function commitUnifiedDays(storage,expected,days,expectedRevision){
 const raw=await storage.read(),loaded=await inspectUnifiedStorage(raw,expected);
 if(loaded.status!=='ready')return {status:loaded.status};
 const current=loaded.world;
 // Exact retry of an already recorded batch is safe; divergent requests are rejected.
 if(Number.isSafeInteger(expectedRevision)&&expectedRevision>=0&&expectedRevision<current.revision){
  if(Array.isArray(days)&&days.length>=1&&days.length<=3&&expectedRevision+days.length<=current.revision&&canonical(current.days.slice(expectedRevision,expectedRevision+days.length))===canonical(days))return {status:'duplicate',world:current};
  return {status:'conflict'};
 }
 if(expectedRevision!==current.revision)return {status:'conflict'};
 const next=advanceUnifiedWorld(current,days,expectedRevision);
 const candidate=encodeBundle(await encodeUnifiedSave(next),slots(raw).primary);
 const status=await persist(storage,raw,candidate);
 return status==='committed'?{status,world:next}:{status};
}
export async function recoverUnifiedStorage(storage,expected,confirmedBackupRevision,expectedRaw){
 // The caller must explicitly accept the rollback and supply the exact inspected bytes.
 if(!Number.isSafeInteger(confirmedBackupRevision)||confirmedBackupRevision<0||typeof expectedRaw!=='string')fail('confirmación requerida');
 const raw=await storage.read();
 if(raw!==expectedRaw)return {status:'conflict'};
 const loaded=await inspectUnifiedStorage(raw,expected);
 if(loaded.status!=='recovery')return {status:loaded.status==='ready'?'not-required':loaded.status};
 if(confirmedBackupRevision!==loaded.backupRevision)return {status:'conflict'};
 const candidate=encodeBundle(slots(raw).backup,null);
 const status=await persist(storage,raw,candidate);
 return status==='committed'?{status,world:loaded.world}:{status};
}
