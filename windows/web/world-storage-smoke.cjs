const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aegiron-world-'));
 const server=http.createServer((req,res)=>{
  if(req.url==='/world-storage.mjs'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(path.join(__dirname,'world-storage.mjs')))}
  else{res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Storage QA</title>')}
 });
 let ctx;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  const open=async()=>{ctx=await chromium.launchPersistentContext(dir,{headless:true});const p=ctx.pages()[0]||await ctx.newPage();await p.goto(url);return p};
  let p=await open();
  const first=await p.evaluate(async()=>{
   const {openWorldStorage}=await import('/world-storage.mjs');
   const a=await openWorldStorage(indexedDB,'save:a'),b=await openWorldStorage(indexedDB,'save:b'),a2=await openWorldStorage(indexedDB,'save:a');
   try{
    const initial=await a.read(),created=await a.compareAndSwap(null,'initial'),other=await b.compareAndSwap(null,'independent');
    const race=await Promise.all([a.compareAndSwap('initial','one'),a2.compareAndSwap('initial','two')]);
    return {initial,created,other,race,value:await a.read(),b:await b.read()};
   }finally{a.close();b.close();a2.close()}
  });
  assert.equal(first.initial,null);assert.equal(first.created,true);assert.equal(first.other,true);assert.equal(first.race.filter(Boolean).length,1);assert.equal(first.b,'independent');
  await ctx.close();ctx=null;p=await open();
  const second=await p.evaluate(async()=>{
   const {openWorldStorage}=await import('/world-storage.mjs');const a=await openWorldStorage(indexedDB,'save:a'),b=await openWorldStorage(indexedDB,'save:b');
   try{return {a:await a.read(),b:await b.read(),stale:await a.compareAndSwap('initial','bad')}}finally{a.close();b.close()}
  });
  assert.deepEqual(second,{a:first.value,b:'independent',stale:false});
  console.log('PASS: real IndexedDB durable reload, isolated saves and atomic competing writes');
 }finally{if(ctx)await ctx.close();server.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
