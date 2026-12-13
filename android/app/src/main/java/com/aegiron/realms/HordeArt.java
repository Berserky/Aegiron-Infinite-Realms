package com.aegiron.realms;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.SystemClock;
import android.util.Base64;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

/** Public anonymous AI Horde. No paid account, no WebView network access. */
final class HordeArt {
 private static final String API="https://aihorde.net/api/v2/generate/";
 private static final int MAX_JSON=3500000;
 private volatile boolean cancelled;
 private volatile HttpURLConnection active;
 interface Reporter{void update(String message,int progress);}
 void reset(){cancelled=false;}
 void cancel(){cancelled=true;HttpURLConnection c=active;if(c!=null)c.disconnect();}
 private void check()throws IOException{if(cancelled)throw new IOException("Generación online cancelada");}
 private JSONObject request(String path,String method,JSONObject payload,boolean cleanup)throws Exception{
  if(!cleanup)check();
  HttpURLConnection c=(HttpURLConnection)new URL(API+path).openConnection();active=c;
  c.setConnectTimeout(cleanup?5000:15000);c.setReadTimeout(cleanup?5000:20000);
  c.setInstanceFollowRedirects(false);c.setRequestMethod(method);c.setRequestProperty("apikey","0000000000");c.setRequestProperty("Client-Agent","AEGIRON-Infinite-Realms:0.5.8:github.com/Berserky/Aegiron-Infinite-Realms");c.setRequestProperty("Accept","application/json");
  try{
   if(payload!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");byte[] data=payload.toString().getBytes(StandardCharsets.UTF_8);c.setFixedLengthStreamingMode(data.length);try(OutputStream out=c.getOutputStream()){out.write(data);}}
   int status=c.getResponseCode();if(status<200||status>=300){if(status==429)throw new IOException("AI Horde está limitando solicitudes; inténtalo más tarde.");if(status==403)throw new IOException("AI Horde rechazó la solicitud gratuita o sus filtros; no se realizó ningún cobro.");throw new IOException("AI Horde HTTP "+status);}
   try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(!cleanup)check();if(out.size()+n>MAX_JSON)throw new IOException("Respuesta online demasiado grande");out.write(b,0,n);}return new JSONObject(out.toString("UTF-8"));}
  }finally{active=null;c.disconnect();}
 }
 String generate(String prompt,String kind,Reporter reporter)throws Exception{
  if(prompt==null||prompt.trim().isEmpty()||prompt.length()>3000||!("portrait".equals(kind)||"scene".equals(kind)))throw new IOException("Solicitud online inválida");
  boolean portrait="portrait".equals(kind);
  JSONObject params=new JSONObject().put("width",portrait?384:512).put("height",portrait?512:384).put("steps",12).put("n",1).put("sampler_name","k_euler_a").put("cfg_scale",7);
  JSONObject payload=new JSONObject().put("prompt",prompt+" ### text, watermark, blurry, explicit nudity").put("params",params).put("nsfw",false).put("censor_nsfw",true).put("trusted_workers",false).put("slow_workers",true).put("allow_downgrade",true).put("shared",false).put("r2",false);
  String id=null;boolean complete=false;
  try{
   reporter.update("Enviando solicitud a AI Horde",-1);
   JSONObject accepted=request("async","POST",payload,false);
   id=accepted.optString("id");if(!id.matches("[a-fA-F0-9-]{36}")){id=null;throw new IOException("AI Horde no devolvió una solicitud válida");}
   long deadline=SystemClock.elapsedRealtime()+12*60*1000L;
   while(SystemClock.elapsedRealtime()<deadline){
    check();JSONObject status=request("check/"+id,"GET",null,false);
    if(status.optBoolean("faulted"))throw new IOException("AI Horde no pudo generar la imagen");
    if(status.optBoolean("done")){
     JSONObject result=request("status/"+id,"GET",null,false);if(result.optBoolean("faulted"))throw new IOException("AI Horde informó un fallo");
     JSONArray items=result.optJSONArray("generations");if(items==null||items.length()==0)throw new IOException("AI Horde no devolvió imágenes");
     JSONObject image=items.getJSONObject(0);
     if(image.optBoolean("censored")||!"ok".equals(image.optString("state","ok")))throw new IOException("Imagen no disponible o filtrada por el proveedor");
     String data=image.optString("img");if(data.isEmpty()||data.length()>3000000||data.startsWith("http"))throw new IOException("El proveedor no devolvió la imagen embebida solicitada");
     byte[] bytes=Base64.decode(data,Base64.DEFAULT);
     BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,bounds);
     if(bounds.outWidth<=0||bounds.outHeight<=0||bounds.outWidth>1024||bounds.outHeight>1024)throw new IOException("Imagen online inválida");
     Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length);if(bitmap==null)throw new IOException("No se pudo abrir la imagen online");
     ByteArrayOutputStream out=new ByteArrayOutputStream();try{if(!bitmap.compress(Bitmap.CompressFormat.JPEG,85,out))throw new IOException("No se pudo guardar imagen");}finally{bitmap.recycle();}
     if(out.size()>1050000)throw new IOException("Imagen online demasiado grande");
     check();complete=true;reporter.update("Ilustración online lista",100);return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
    }
    int pos=status.optInt("queue_position",-1),wait=status.optInt("wait_time",-1);
    reporter.update(status.optInt("processing",0)>0?"AI Horde está ilustrando":"Cola AI Horde"+(pos>=0?" · posición "+pos:"")+(wait>=0?" · estimado "+wait+" s":""),-1);
    for(int i=0;i<10;i++){check();Thread.sleep(500);}
   }
   throw new IOException("AI Horde no terminó en 12 minutos; puedes reintentar");
  }finally{if(id!=null&&!complete){try{request("status/"+id,"DELETE",null,true);}catch(Exception ignored){}}}
 }
}
