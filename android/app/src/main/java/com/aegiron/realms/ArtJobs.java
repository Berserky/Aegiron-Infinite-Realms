package com.aegiron.realms;
import android.content.Context;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

final class ArtJobs {
 private final File dir;
 ArtJobs(Context c){dir=new File(c.getFilesDir(),"art");dir.mkdirs();}
 static boolean validId(String id){return id!=null&&id.matches("[a-fA-F0-9-]{36}");}
 private AtomicFile meta(){return new AtomicFile(new File(dir,"active-job.json"));}
 private AtomicFile image(){return new AtomicFile(new File(dir,"active-result.txt"));}
 private static void write(AtomicFile file,String text)throws IOException{FileOutputStream out=null;try{out=file.startWrite();out.write(text.getBytes(StandardCharsets.UTF_8));file.finishWrite(out);}catch(IOException e){if(out!=null)file.failWrite(out);throw e;}}
 private JSONObject read(){try{return new JSONObject(new String(meta().readFully(),StandardCharsets.UTF_8));}catch(Exception e){return new JSONObject();}}
 private void set(String id,String state,String message)throws Exception{JSONObject o=new JSONObject();o.put("id",id);o.put("state",state);o.put("message",message);write(meta(),o.toString());}
 synchronized void begin(String id)throws Exception{if(!validId(id))throw new IOException("Identificador inválido");JSONObject old=read();if("complete".equals(old.optString("state")))throw new IOException("Hay una ilustración terminada pendiente de guardar");image().delete();set(id,"running","Ilustración en curso");}
 synchronized void complete(String id,String data)throws Exception{if(!id.equals(read().optString("id")))throw new IOException("Trabajo no coincide");write(image(),data);set(id,"complete","Ilustración lista");}
 synchronized void fail(String id,String message){try{if(id.equals(read().optString("id")))set(id,"failed",message);}catch(Exception ignored){}}
 synchronized JSONObject status(boolean active){JSONObject o=read();if("running".equals(o.optString("state"))&&!active){String id=o.optString("id");try{if(image().getBaseFile().isFile())set(id,"complete","Ilustración recuperada");else set(id,"interrupted","Android interrumpió el trabajo. Puedes reintentar.");}catch(Exception ignored){}o=read();}return o;}
 synchronized String result(String id)throws Exception{JSONObject o=read();if(!id.equals(o.optString("id"))||!"complete".equals(o.optString("state")))throw new IOException("Ilustración no disponible");return new String(image().readFully(),StandardCharsets.UTF_8);}
 synchronized void ack(String id)throws Exception{JSONObject o=read();if(id.equals(o.optString("id"))&&!"running".equals(o.optString("state"))){meta().delete();image().delete();}}
}
