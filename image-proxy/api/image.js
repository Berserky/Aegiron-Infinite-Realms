import {timingSafeEqual} from 'node:crypto';
export const config={maxDuration:180};
const equal=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);};
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const token=process.env.AEGIRON_ACCESS_TOKEN,key=process.env.OPENAI_API_KEY;
 if(!token||token.length<24||!key)return res.status(503).json({error:'Image server not configured'});
 if(!equal(req.headers.authorization,'Bearer '+token))return res.status(401).json({error:'Unauthorized'});
 let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{return res.status(400).json({error:'Invalid JSON'});}
 const {kind,prompt}=body||{};if(!['portrait','scene'].includes(kind)||typeof prompt!=='string'||prompt.length<5||prompt.length>3500)return res.status(400).json({error:'Invalid image request'});
 try{
 const upstream=await fetch('https://api.openai.com/v1/images/generations',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-image-2.5-flare',prompt,n:1,size:kind==='portrait'?'1024x1536':'1536x1024',quality:'medium',output_format:'jpeg',output_compression:75}),signal:AbortSignal.timeout(150000)});
 if(!upstream.ok)return res.status(upstream.status===429?429:502).json({error:'Image provider could not complete request'});
 const result=await upstream.json(),image=result.data?.[0]?.b64_json;if(typeof image!=='string'||image.length>4800000)return res.status(502).json({error:'Invalid or oversized image response'});
 return res.status(200).json({image});
 }catch{return res.status(502).json({error:'Image provider unavailable'});}
}
