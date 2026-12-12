package com.aegiron.realms;

import android.app.ActivityManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.PowerManager;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.TimeUnit;

final class LocalArt {
 private static final String BASE="https://huggingface.co/kostakoff/stable-diffusion-xl-base-1.0-GGUF/resolve/main/sd_xl_base_1.0_0_";
 private static final String Q8="c25a143954d00f6eed6235cbe0f26d2a4e68c9f3452bef33bc6ffa3b3073856b";
 private static final String Q4="1f64d77cbd8aee3ee1a0ae6e58ea64ba39308721150f38cfaa5ee57e9d4fd106";
 private final Context ctx;
 volatile boolean cancelled=false;
 volatile String phase="Motor gráfico experimental";
 volatile int progress=-1;
 volatile long workspaceBytes=0, workspaceBudget=0;
 volatile String memoryProfile="extended";volatile int weightBudget=0;
 private volatile Process process;
 private volatile HttpURLConnection connection;
 LocalArt(Context ctx){this.ctx=ctx;}
 private File directory(){File d=new File(ctx.getFilesDir(),"art");d.mkdirs();return d;}
 private String checked(String quality)throws IOException{if(!"Q8".equals(quality)&&!"Q4".equals(quality))throw new IOException("Modelo inválido");return quality;}
 private File model(String quality)throws IOException{return new File(directory(),checked(quality)+".gguf");}
 private File marker(String quality)throws IOException{return new File(directory(),checked(quality)+".verified");}
 private String hash(String quality)throws IOException{return "Q8".equals(checked(quality))?Q8:Q4;}
 boolean ready(String q){try{File f=model(q),m=marker(q);if(!f.isFile()||!m.isFile()||f.length()<2000000000L||m.length()!=64)return false;byte[] value=new byte[64];try(DataInputStream in=new DataInputStream(new FileInputStream(m))){in.readFully(value);}return hash(q).equals(new String(value,java.nio.charset.StandardCharsets.US_ASCII));}catch(Exception e){return false;}}
 private File binary(){return new File(ctx.getApplicationInfo().nativeLibraryDir,"libaegiron_sd.so");}
 JSONObject status(){JSONObject o=new JSONObject();try{ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();((ActivityManager)ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mem);o.put("engine",binary().canExecute());o.put("q8",ready("Q8"));o.put("q4",ready("Q4"));o.put("phase",phase);o.put("progress",progress);o.put("ramMiB",mem.totalMem/1048576);o.put("availableMiB",mem.availMem/1048576);o.put("freeMiB",directory().getUsableSpace()/1048576);o.put("auxLimitBytes",ArtMemoryPolicy.AUX_LIMIT);o.put("auxAvailableBytes",ArtMemoryPolicy.auxiliaryBudget(directory().getUsableSpace()));o.put("workspaceBytes",workspaceBytes);o.put("workspaceBudgetBytes",workspaceBudget);o.put("memoryProfile",memoryProfile);o.put("weightBudgetGiB",weightBudget);}catch(Exception ignored){}return o;}
 void reset(){cancelled=false;progress=-1;workspaceBytes=0;workspaceBudget=0;weightBudget=0;}
 void cancel(){cancelled=true;Process p=process;if(p!=null)p.destroyForcibly();HttpURLConnection c=connection;if(c!=null)c.disconnect();}
 private void check()throws IOException{if(cancelled)throw new IOException("Operación cancelada");}
 void remove(String q)throws Exception{File f=model(q);marker(q).delete();if(f.exists()&&!f.delete())throw new IOException("No se pudo eliminar el modelo");new File(directory(),q+".part").delete();phase="Modelo eliminado";}
 void download(String q)throws Exception{
  File out=model(q);if(ready(q)){phase="Modelo verificado";progress=100;return;}
  marker(q).delete();
  File part=new File(directory(),q+".part");
  long expected="Q8".equals(q)?4180000000L:2710000000L;
  if(directory().getUsableSpace()<Math.max(0L,expected-part.length())+500000000L)throw new IOException("Espacio libre insuficiente");
  String url=BASE+("Q8".equals(q)?"Q8_0":"Q4_0")+".gguf";
  long offset=part.length(),total=offset;HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();connection=c;
  c.setConnectTimeout(30000);c.setReadTimeout(45000);c.setInstanceFollowRedirects(true);if(offset>0)c.setRequestProperty("Range","bytes="+offset+"-");c.setRequestProperty("Accept-Encoding","identity");
  phase="Descargando SDXL "+q;progress=0;
  try{int code=c.getResponseCode();boolean append=offset>0&&code==206;if(code==416&&offset>0){part.delete();throw new IOException("El archivo parcial ya no es válido. Reinicia la descarga.");}if(code!=200&&code!=206)throw new IOException("Descarga HTTP "+code);if(append){String range=c.getHeaderField("Content-Range");if(range==null||!range.startsWith("bytes "+offset+"-"))throw new IOException("Rango de descarga inválido");}else{offset=0;total=0;}
   long length=c.getContentLengthLong();long goal=length>0?offset+length:expected;
   try(InputStream in=c.getInputStream();FileOutputStream f=new FileOutputStream(part,append)){byte[] buf=new byte[262144];int n;while((n=in.read(buf))!=-1){check();total+=n;if(total>5000000000L)throw new IOException("Modelo demasiado grande");f.write(buf,0,n);progress=(int)Math.min(99,total*100/Math.max(1,goal));}f.getFD().sync();}
   if(length>0&&total!=goal)throw new IOException("Descarga incompleta");
  }finally{connection=null;c.disconnect();}
  check();phase="Verificando SHA-256 de SDXL";progress=-1;MessageDigest md=MessageDigest.getInstance("SHA-256");
  try(InputStream in=new FileInputStream(part)){byte[] b=new byte[262144];int n;while((n=in.read(b))!=-1){check();md.update(b,0,n);}}
  StringBuilder hex=new StringBuilder();for(byte b:md.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
  if(!hash(q).equals(hex.toString())){part.delete();throw new IOException("SHA-256 no coincide; se eliminó el archivo inválido");}
  if(out.exists()&&!out.delete())throw new IOException("No se pudo reemplazar modelo");if(!part.renameTo(out))throw new IOException("No se pudo guardar modelo");try(FileOutputStream f=new FileOutputStream(marker(q))){f.write(hex.toString().getBytes(java.nio.charset.StandardCharsets.US_ASCII));f.getFD().sync();}
  phase="SDXL "+q+" instalado y verificado";progress=100;
 }
 private long treeBytes(File f){if(!f.isDirectory())return f.length();File[] children=f.listFiles();long sum=0;if(children!=null)for(File c:children)sum+=treeBytes(c);return sum;}
 private void cleanTree(File f){if(f.isDirectory()){File[] children=f.listFiles();if(children!=null)for(File c:children)cleanTree(c);}f.delete();}
 String generate(String q,String prompt,String kind,boolean quality,String profile)throws Exception{
  if(!ready(q))throw new IOException("Instala SDXL "+q+" primero");if(!binary().canExecute())throw new IOException("Motor gráfico no empaquetado o no ejecutable");if(prompt.trim().isEmpty()||prompt.length()>3000||!Arrays.asList("portrait","scene").contains(kind))throw new IOException("Solicitud inválida");
  ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();((ActivityManager)ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mem);
  long available=mem.availMem/ArtMemoryPolicy.MIB;
  boolean extended=ArtMemoryPolicy.useDisk(profile,available,q);memoryProfile=extended?"extended":"performance";
  long minimum=ArtMemoryPolicy.minimumRamMiB(q,extended);
  if(mem.lowMemory||available<minimum)throw new IOException("RAM física disponible insuficiente: "+available+" MiB; mínimo preventivo "+minimum+" MiB. Cierra otras aplicaciones. El almacenamiento no reemplaza los buffers de cálculo.");
  workspaceBudget=ArtMemoryPolicy.auxiliaryBudget(directory().getUsableSpace());
  if(workspaceBudget<500000000L)throw new IOException("Libera espacio: se protege 1 GB para Android y se necesitan al menos 500 MB de espacio auxiliar.");
  weightBudget=extended?ArtMemoryPolicy.weightBudgetGiB(available):0;
  PowerManager pm=(PowerManager)ctx.getSystemService(Context.POWER_SERVICE);if(Build.VERSION.SDK_INT>=29&&pm.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_SEVERE)throw new IOException("El teléfono está caliente. Deja que se enfríe.");
  File job=new File(directory(),"job-"+UUID.randomUUID());if(!job.mkdir())throw new IOException("No se pudo crear espacio de trabajo");File png=new File(job,"image.png"),log=new File(job,"generation.log");
  int w=quality?("portrait".equals(kind)?768:1024):("portrait".equals(kind)?512:768),h=quality?("portrait".equals(kind)?1024:640):("portrait".equals(kind)?768:512),steps=quality?24:12;
  List<String> cmd=new ArrayList<>(Arrays.asList(binary().getAbsolutePath(),"-m",model(q).getAbsolutePath(),"-p",prompt,"-n","text, watermark, signature, blurry, low quality, malformed hands, duplicate person","-o",png.getAbsolutePath(),"-W",String.valueOf(w),"-H",String.valueOf(h),"--steps",String.valueOf(steps),"--cfg-scale","5.5","--threads","4","--seed","-1","--vae-tiling","--mmap"));
  if(extended)Collections.addAll(cmd,"--params-backend","disk","--max-ram",String.valueOf(weightBudget),"--disable-prefetch");
  phase="Cargando SDXL "+q+" · "+w+"×"+h+" · "+steps+" pasos · "+(extended?"memoria extendida":"rendimiento");progress=-1;
  try{check();ProcessBuilder pb=new ProcessBuilder(cmd);pb.directory(job);pb.environment().put("TMPDIR",job.getAbsolutePath());pb.environment().put("HOME",job.getAbsolutePath());pb.redirectErrorStream(true);pb.redirectOutput(log);process=pb.start();long start=android.os.SystemClock.elapsedRealtime();
   while(!process.waitFor(1,TimeUnit.SECONDS)){check();workspaceBytes=treeBytes(job);if(ArtMemoryPolicy.stopForDisk(workspaceBytes,workspaceBudget,directory().getUsableSpace()))throw new IOException("Se alcanzó el límite de espacio auxiliar o la reserva de almacenamiento");((ActivityManager)ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mem);if(mem.lowMemory&&mem.availMem<768*ArtMemoryPolicy.MIB)throw new IOException("Presión crítica de RAM física; generación detenida");long elapsed=android.os.SystemClock.elapsedRealtime()-start;if(elapsed>1200000L)throw new IOException("Tiempo máximo de imagen alcanzado");if(Build.VERSION.SDK_INT>=29&&pm.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_SEVERE)throw new IOException("Generación detenida por temperatura");phase="Generando SDXL · "+(elapsed/1000)+" s · "+(extended?"pesos desde disco":"RAM física");if(log.length()>0){try(RandomAccessFile f=new RandomAccessFile(log,"r")){long size=f.length();f.seek(Math.max(0,size-4096));byte[] b=new byte[(int)Math.min(size,4096)];f.readFully(b);String tail=new String(b,java.nio.charset.StandardCharsets.UTF_8);java.util.regex.Matcher m=java.util.regex.Pattern.compile("(\\d+)\\s*/\\s*"+steps+"\\b").matcher(tail);while(m.find())progress=Math.min(99,Integer.parseInt(m.group(1))*100/steps);}}}
   check();workspaceBytes=treeBytes(job);if(ArtMemoryPolicy.stopForDisk(workspaceBytes,workspaceBudget,directory().getUsableSpace()))throw new IOException("Espacio auxiliar excedido");if(process.exitValue()!=0||!png.isFile()){String detail="";if(log.isFile()){try(RandomAccessFile f=new RandomAccessFile(log,"r")){long size=f.length();f.seek(Math.max(0,size-1200));byte[] b=new byte[(int)Math.min(size,1200)];f.readFully(b);detail=new String(b,java.nio.charset.StandardCharsets.UTF_8).replaceAll("[\\p{Cntrl}&&[^\\r\\n\\t]]"," ").trim();}}throw new IOException("SDXL no terminó (código "+process.exitValue()+"). "+detail);}
   BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeFile(png.getAbsolutePath(),bounds);if(bounds.outWidth<=0||bounds.outHeight<=0||bounds.outWidth>2048||bounds.outHeight>2048)throw new IOException("Salida gráfica inválida");
   Bitmap b=BitmapFactory.decodeFile(png.getAbsolutePath());if(b==null)throw new IOException("No se pudo leer la imagen");ByteArrayOutputStream out=new ByteArrayOutputStream();b.compress(Bitmap.CompressFormat.JPEG,88,out);b.recycle();if(out.size()>1050000)throw new IOException("Imagen demasiado grande para la campaña");progress=100;phase="Imagen creada localmente";return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
  }finally{Process p=process;process=null;if(p!=null&&p.isAlive()){p.destroyForcibly();try{p.waitFor(5,TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}}cleanTree(job);workspaceBytes=0;}
 }
}
