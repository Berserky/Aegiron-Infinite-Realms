// Browser/WebView storage adapter. One transaction per compare-and-swap.
export async function openWorldStorage(factory,saveId){
 if(!factory||typeof saveId!=='string'||!saveId.trim()||saveId.length>160)throw Error('Almacenamiento inválido');
 const db=await new Promise((resolve,reject)=>{
  const r=factory.open('aegiron-world-v1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('saves');
  r.onerror=()=>reject(r.error);
  r.onblocked=()=>reject(Error('Base bloqueada'));
  r.onsuccess=()=>resolve(r.result);
 });
 db.onversionchange=()=>db.close();
 return {
  close:()=>db.close(),
  read:()=>new Promise((resolve,reject)=>{
   const tx=db.transaction('saves','readonly'),r=tx.objectStore('saves').get(saveId);
   tx.oncomplete=()=>resolve(r.result===undefined?null:r.result);
   tx.onabort=()=>reject(tx.error||Error('Lectura cancelada'));
  }),
  compareAndSwap:(before,after)=>new Promise((resolve,reject)=>{
   if((before!==null&&typeof before!=='string')||typeof after!=='string'){reject(Error('Datos inválidos'));return}
   const tx=db.transaction('saves','readwrite',{durability:'strict'}),store=tx.objectStore('saves'),r=store.get(saveId);
   let matched=false;
   tx.oncomplete=()=>resolve(matched);
   tx.onabort=()=>reject(tx.error||Error('Escritura cancelada'));
   r.onsuccess=()=>{
    if((r.result===undefined?null:r.result)!==before)return;
    matched=true;store.put(after,saveId);
   };
  })
 };
}
