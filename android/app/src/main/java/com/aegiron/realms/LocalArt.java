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
 private static final String LITE="c2f6e92f9d08d69cc673a1003528ac8199274b3c0eaec88d5fbefe5af67bd42b";
 private static final String LITE_URL="https://huggingface.co/gpustack/stable-diffusion-v1-5-GGUF/resolve/fcce3d7/stable-diffusion-v1-5-Q4_0.gguf";
 private static final String Q8="c25a143954d00f6eed6235cbe0f26d2a4e68c9f3452bef33bc6ffa3b3073856b";
 private static final String Q4="1f64d77cbd8aee3ee1a0ae6e58ea64ba39308721150f38cfaa5ee57e9d4fd106";
 private final Context ctx;
 volatile boolean cancelled=false;
 volatile String phase="Motor gráfico experimental";
 volatile int progress=-1;
 volatile long workspaceBytes=0, workspaceBudget=0;
 volatile String memoryProfile="extended";volatile double weightBudget=0;
 volatile String diagnostic="";volatile int artStage=0,artStep=0,artSteps=0;volatile long elapsedSeconds=0;volatile boolean failed=false;
 private volatile Process process;
 private volatile HttpURLConnection connection;
 private final HordeArt cloud=new HordeArt();private final EdgeAI edge;
 LocalArt(Context ctx,EdgeAI edge){this.ctx=ctx;this.edge=edge;}
 private File directory(){File d=new File(ctx.getFilesDir(),"art");d.mkdirs();return d;}
 private String checked(String quality)throws IOException{if(!"Q8".equals(quality)&&!"Q4".equals(quality)&&!"LITE".equals(quality))throw new IOException("Modelo inválido");return quality;}
 private File model(String quality)throws IOException{return new File(directory(),checked(quality)+".gguf");}
 private File marker(String quality)throws IOException{return new File(directory(),checked(quality)+".verified");}
 private String hash(String quality)throws IOException{return "LITE".equals(checked(quality))?LITE:"Q8".equals(quality)?Q8:Q4;}
 boolean ready(String q){try{File f=model(q),m=marker(q);if(!f.isFile()||!m.isFile()||f.length()<("LITE".equals(q)?1500000000L:2000000000L)||m.length()!=64)return false;byte[] value=new byte[64];try(DataInputStream in=new DataInputStream(new FileInputStream(m))){in.readFully(value);}return hash(q).equals(new String(value,java.nio.charset.StandardCharsets.US_ASCII));}catch(Exception e){return false;}}
 private File binary(){return new File(ctx.getApplicationInfo().nativeLibraryDir,"libaegiron_sd.so");}
 private File gpuBinary(){return new File(ctx.getApplicationInfo().nativeLibraryDir,"libaegiron_sd_vk.so");}
 private boolean gpuAvailable(){return gpuBinary().canExecute()&&ctx.getPackageManager().hasSystemFeature("android.hardware.vulkan.version");}
 volatile String computeBackend="cpu";volatile double gpuBudget=0;volatile long startRamMiB=0,minRamMiB=0,modelBytes=0;volatile boolean diskFirst=false;
 private void swapStats(JSONObject o){try(BufferedReader r=new BufferedReader(new FileReader("/proc/meminfo"))){String line;long total=-1,free=-1;while((line=r.readLine())!=null){if(line.startsWith("SwapTotal:"))total=Long.parseLong(line.trim().split("\\s+")[1]);if(line.startsWith("SwapFree:"))free=Long.parseLong(line.trim().split("\\s+")[1]);}if(total>=0&&free>=0){o.put("swapTotalMiB",total/1024);o.put("swapUsedMiB",Math.max(0,total-free)/1024);}}catch(Exception ignored){}}
 JSONObject status(){JSONObject o=new JSONObject();try{ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();((ActivityManager)ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mem);o.put("engine",binary().canExecute());o.put("vulkan",gpuAvailable());o.put("backend",computeBackend);o.put("q8",ready("Q8"));o.put("q4",ready("Q4"));o.put("lite",ready("LITE"));o.put("gameCategory",ctx.getApplicationInfo().category==android.content.pm.ApplicationInfo.CATEGORY_GAME);o.put("phase",phase);o.put("progress",progress);o.put("ramMiB",mem.totalMem/1048576);o.put("availableMiB",mem.availMem/1048576);o.put("freeMiB",directory().getUsableSpace()/1048576);o.put("auxLimitBytes",ArtMemoryPolicy.AUX_LIMIT);o.put("auxAvailableBytes",ArtMemoryPolicy.auxiliaryBudget(directory().getUsableSpace()));o.put("workspaceBytes",workspaceBytes);o.put("workspaceBudgetBytes",workspaceBudget);o.put("memoryProfile",memoryProfile);o.put("weightBudgetGiB",weightBudget);o.put("diagnostic",diagnostic);o.put("failed",failed);o.put("stage",artStage);o.put("step",artStep);o.put("steps",artSteps);o.put("elapsedSeconds",elapsedSeconds);o.put("diskFirst",diskFirst);o.put("gpuBudgetGiB",gpuBudget);o.put("startRamMiB",startRamMiB);o.put("minRamMiB",minRamMiB);o.put("modelBytes",modelBytes);o.put("diskFirstAvailableBytes",ArtMemoryPolicy.diskFirstBudget(directory().getUsableSpace()));swapStats(o);}catch(Exception ignored){}return o;}
 void reset(){edge.resetArt();cloud.reset();cancelled=false;progress=-1;workspaceBytes=0;workspaceBudget=0;weightBudget=0;gpuBudget=0;startRamMiB=0;minRamMiB=0;modelBytes=0;diskFirst=false;diagnostic="";failed=false;artStage=0;artStep=0;artSteps=0;elapsedSeconds=0;}
 void recordError(Throwable e){String raw=e.getMessage()==null?"Error gráfico":e.getMessage();if(diagnostic.isEmpty())diagnostic=ArtFeedback.clean(raw);if(cancelled){phase="Generación cancelada";failed=false;}else{failed=true;phase=raw.length()>230?"No se pudo completar la operación. Consulta el diagnóstico.":raw;}progress=-1;}
 void cancel(){cancelled=true;edge.cancelArt();cloud.cancel();Process p=process;if(p!=null)p.destroyForcibly();HttpURLConnection c=connection;if(c!=null)c.disconnect();}
 private void check()throws IOException{if(cancelled)throw new IOException("Operación cancelada");}
 void remove(String q)throws Exception{File f=model(q);marker(q).delete();if(f.exists()&&!f.delete())throw new IOException("No se pudo eliminar el modelo");new File(directory(),q+".part").delete();phase="Modelo eliminado";}
 void download(String q)throws Exception{
  File out=model(q);if(ready(q)){phase="Modelo verificado";progress=100;return;}
  marker(q).delete();
  File part=new File(directory(),q+".part");
  long expected="LITE".equals(q)?1750000000L:"Q8".equals(q)?4180000000L:2710000000L;
  if(directory().getUsableSpace()<Math.max(0L,expected-part.length())+500000000L)throw new IOException("Espacio libre insuficiente");
  String url="LITE".equals(q)?LITE_URL:BASE+("Q8".equals(q)?"Q8_0":"Q4_0")+".gguf";
  long offset=part.length(),total=offset;HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();connection=c;
  c.setConnectTimeout(30000);c.setReadTimeout(45000);c.setInstanceFollowRedirects(true);if(offset>0)c.setRequestProperty("Range","bytes="+offset+"-");c.setRequestProperty("Accept-Encoding","identity");
  phase="Descargando modelo "+q;progress=0;
  try{int code=c.getResponseCode();boolean append=offset>0&&code==206;if(code==416&&offset>0){part.delete();throw new IOException("El archivo parcial ya no es válido. Reinicia la descarga.");}if(code!=200&&code!=206)throw new IOException("Descarga HTTP "+code);if(append){String range=c.getHeaderField("Content-Range");if(range==null||!range.startsWith("bytes "+offset+"-"))throw new IOException("Rango de descarga inválido");}else{offset=0;total=0;}
   long length=c.getContentLengthLong();long goal=length>0?offset+length:expected;
   try(InputStream in=c.getInputStream();FileOutputStream f=new FileOutputStream(part,append)){byte[] buf=new byte[262144];int n;while((n=in.read(buf))!=-1){check();total+=n;if(total>5000000000L)throw new IOException("Modelo demasiado grande");f.write(buf,0,n);progress=(int)Math.min(99,total*100/Math.max(1,goal));}f.getFD().sync();}
   if(length>0&&total!=goal)throw new IOException("Descarga incompleta");
  }finally{connection=null;c.disconnect();}
  check();phase="Verificando SHA-256 del modelo";progress=-1;MessageDigest md=MessageDigest.getInstance("SHA-256");
  try(InputStream in=new FileInputStream(part)){byte[] b=new byte[262144];int n;while((n=in.read(b))!=-1){check();md.update(b,0,n);}}
  StringBuilder hex=new StringBuilder();for(byte b:md.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
  if(!hash(q).equals(hex.toString())){part.delete();throw new IOException("SHA-256 no coincide; se eliminó el archivo inválido");}
  if(out.exists()&&!out.delete())throw new IOException("No se pudo reemplazar modelo");if(!part.renameTo(out))throw new IOException("No se pudo guardar modelo");try(FileOutputStream f=new FileOutputStream(marker(q))){f.write(hex.toString().getBytes(java.nio.charset.StandardCharsets.US_ASCII));f.getFD().sync();}
  phase="Modelo "+q+" instalado y verificado";progress=100;
 }
 private String readTail(File log,int limit)throws IOException{if(!log.isFile())return "";try(RandomAccessFile f=new RandomAccessFile(log,"r")){long size=f.length();int count=(int)Math.min(size,limit);f.seek(size-count);byte[] b=new byte[count];f.readFully(b);return new String(b,java.nio.charset.StandardCharsets.UTF_8);}}
 private long treeBytes(File f){if(!f.isDirectory())return f.length();File[] children=f.listFiles();long sum=0;if(children!=null)for(File c:children)sum+=treeBytes(c);return sum;}
 private void cleanTree(File f){if(f.isDirectory()){File[] children=f.listFiles();if(children!=null)for(File c:children)cleanTree(c);}f.delete();}
 String generateEdge(String prompt)throws Exception{computeBackend="edge";diskFirst=false;memoryProfile="online";phase="FLUX Schnell · generando en Cloudflare";progress=-1;String result=edge.image(prompt);progress=100;phase="Ilustración lista";return result;}
 String generateOnline(String prompt,String kind)throws Exception{computeBackend="online";diskFirst=false;memoryProfile="online";return cloud.generate(prompt,kind,(message,step)->{phase=message;progress=step;});}
 String generate(String q,String prompt,String kind,String detail,String profile,String backend)throws Exception{
  boolean quality="high".equals(detail),draft="draft".equals(detail),safe="safe".equals(detail);if(!Arrays.asList("micro","safe","draft","fast","high").contains(detail)||!Arrays.asList("cpu","vulkan").contains(backend))throw new IOException("Configuración inválida");boolean gpu="vulkan".equals(backend),lite="LITE".equals(q);if(gpu&&!gpuAvailable())throw new IOException("Vulkan no disponible en este dispositivo; selecciona CPU.");computeBackend=backend;
  if(!ready(q))throw new IOException("Instala el modelo "+q+" primero");if(!binary().canExecute())throw new IOException("Motor gráfico no empaquetado o no ejecutable");if(prompt.trim().isEmpty()||prompt.length()>3000||!Arrays.asList("portrait","scene").contains(kind))throw new IOException("Solicitud inválida");
  ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();((ActivityManager)ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mem);
  long available=mem.availMem/ArtMemoryPolicy.MIB;
  boolean extended=ArtMemoryPolicy.useDisk(profile,available,q);diskFirst=(gpu||lite)&&extended;memoryProfile=diskFirst?"disk-first":extended?"extended":"performance";startRamMiB=available;minRamMiB=available;modelBytes=model(q).length();
  long minimum=ArtMemoryPolicy.minimumRamMiB(q,extended);
  if(mem.lowMemory||available<minimum)throw new IOException("RAM física disponible insuficiente: "+available+" MiB; mínimo preventivo "+minimum+" MiB. Cierra otras aplicaciones. El almacenamiento no reemplaza los buffers de cálculo.");
  workspaceBudget=diskFirst?ArtMemoryPolicy.diskFirstBudget(directory().getUsableSpace()):ArtMemoryPolicy.auxiliaryBudget(directory().getUsableSpace());
  if(workspaceBudget<500000000L)throw new IOException("Libera espacio: se protege 1 GB para Android y se necesitan al menos 500 MB de espacio auxiliar.");
  weightBudget=diskFirst?(lite?ArtMemoryPolicy.liteHostBudgetGiB(available):ArtMemoryPolicy.diskHostBudgetGiB(available)):extended?ArtMemoryPolicy.weightBudgetGiB(available):0;gpuBudget=gpu&&diskFirst?ArtMemoryPolicy.gpuBudgetGiB(available):0;
  PowerManager pm=(PowerManager)ctx.getSystemService(Context.POWER_SERVICE);if(Build.VERSION.SDK_INT>=29&&pm.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_SEVERE)throw new IOException("El teléfono está caliente. Deja que se enfríe.");
  File job=new File(directory(),"job-"+UUID.randomUUID());if(!job.mkdir())throw new IOException("No se pudo crear espacio de trabajo");File png=new File(job,"image.png"),log=new File(job,"generation.log");
  int w=safe?("portrait".equals(kind)?320:480):quality?("portrait".equals(kind)?768:1024):draft?("portrait".equals(kind)?384:576):("portrait".equals(kind)?512:768),h=safe?("portrait".equals(kind)?480:320):quality?("portrait".equals(kind)?1024:640):draft?("portrait".equals(kind)?576:384):("portrait".equals(kind)?768:512),steps=safe?6:quality?24:draft?8:12;
  if(lite){boolean micro="micro".equals(detail);int shortSide=micro?256:("safe".equals(detail)||draft)?320:384,longSide=micro?384:("safe".equals(detail)||draft)?448:512;w="portrait".equals(kind)?shortSide:longSide;h="portrait".equals(kind)?longSide:shortSide;steps=micro?6:("safe".equals(detail)||draft)?8:quality?20:12;}else if("micro".equals(detail)){throw new IOException("Micro requiere el modelo móvil LITE");}
  List<String> cmd=new ArrayList<>(Arrays.asList((gpu?gpuBinary():binary()).getAbsolutePath(),"-m",model(q).getAbsolutePath(),"-p",prompt,"-n","text, watermark, signature, blurry, low quality, malformed hands, duplicate person","-o",png.getAbsolutePath(),"-W",String.valueOf(w),"-H",String.valueOf(h),"--steps",String.valueOf(steps),"--cfg-scale","5.5","--threads",(diskFirst||lite)?"2":"4","--seed","-1","--vae-tiling","--mmap"));
  if(diskFirst){
   // Explicit disk residency disables auto-fit in the pinned engine. Keep the
   // known compute placement; segmentation remains enabled with a GPU budget.
   Collections.addAll(cmd,"--backend",gpu?"diffusion=vulkan0,te=cpu,vae=cpu":"cpu","--auto-fit","off","--params-backend","diffusion=disk,te=disk,vae=disk","--max-ram",String.valueOf(weightBudget),"--disable-prefetch","--batched-cfg","off","--vae-tile-size","128x128");
   if(gpu)Collections.addAll(cmd,"--max-vram","vulkan0="+gpuBudget);
  }else{
   Collections.addAll(cmd,"--backend",gpu?"diffusion=vulkan0,te=cpu,vae=cpu":"cpu","--auto-fit","on");
   if(extended){Collections.addAll(cmd,"--max-ram",String.valueOf(weightBudget));if(!ArtMemoryPolicy.allowPrefetch(available))Collections.addAll(cmd,"--disable-prefetch");if(available<4096)Collections.addAll(cmd,"--batched-cfg","off");}
  }
  phase=ArtFeedback.title(0);progress=-1;artSteps=steps;
  try{check();ProcessBuilder pb=new ProcessBuilder(cmd);pb.directory(job);pb.environment().put("TMPDIR",job.getAbsolutePath());pb.environment().put("HOME",job.getAbsolutePath());pb.redirectErrorStream(true);pb.redirectOutput(log);process=pb.start();long start=android.os.SystemClock.elapsedRealtime(),lastOutput=start,lastLength=-1;
   while(!process.waitFor(1,TimeUnit.SECONDS)){check();workspaceBytes=treeBytes(job);if(ArtMemoryPolicy.stopForDisk(workspaceBytes,workspaceBudget,directory().getUsableSpace())||(diskFirst&&directory().getUsableSpace()<2*ArtMemoryPolicy.GB))throw new IOException("Se alcanzó el límite de espacio auxiliar o la reserva de almacenamiento");((ActivityManager)ctx.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mem);minRamMiB=Math.min(minRamMiB,mem.availMem/ArtMemoryPolicy.MIB);if(mem.lowMemory&&mem.availMem<768*ArtMemoryPolicy.MIB)throw new IOException("Presión crítica de RAM física; generación detenida");long elapsed=android.os.SystemClock.elapsedRealtime()-start;if(elapsed>1800000L)throw new IOException("Tiempo máximo de imagen alcanzado");if(Build.VERSION.SDK_INT>=29&&pm.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_SEVERE)throw new IOException("Generación detenida por temperatura");elapsedSeconds=elapsed/1000;long logLength=log.length();if(logLength!=lastLength){lastLength=logLength;lastOutput=android.os.SystemClock.elapsedRealtime();}if(ArtMemoryPolicy.stalled(android.os.SystemClock.elapsedRealtime()-lastOutput,gpu)){diagnostic="Modelo "+q+" · "+backend+" · sin salida nueva durante "+((android.os.SystemClock.elapsedRealtime()-lastOutput)/1000)+" s\n"+ArtFeedback.clean(readTail(log,8192));throw new IOException("El motor no emitió actividad durante el límite de seguridad. Intento detenido; prueba el modelo móvil en CPU.");}if(log.length()>0){String tail=readTail(log,8192);artStage=ArtFeedback.stage(tail,artStage);if(artStage>=2){artStep=ArtFeedback.step(tail,steps,artStep);progress=artStage==3?95:Math.min(90,artStep*90/steps);}}phase=ArtFeedback.title(artStage);}

   check();workspaceBytes=treeBytes(job);if(ArtMemoryPolicy.stopForDisk(workspaceBytes,workspaceBudget,directory().getUsableSpace())||(diskFirst&&directory().getUsableSpace()<2*ArtMemoryPolicy.GB))throw new IOException("Espacio auxiliar excedido");if(process.exitValue()!=0||!png.isFile()){int exit=process.exitValue();diagnostic="Modelo "+q+" · "+computeBackend+" · "+w+"x"+h+" · "+steps+" pasos · presupuesto "+weightBudget+" GiB · RAM inicial "+available+" MiB · RAM mínima del sistema "+minRamMiB+" MiB · pesos "+(diskFirst?"disco explícito":"automático")+" · GPU presupuesto "+gpuBudget+" GiB · salida "+exit+"\n"+ArtFeedback.clean(readTail(log,8192));throw new IOException(ArtFeedback.failure(diagnostic,exit));}

   BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeFile(png.getAbsolutePath(),bounds);if(bounds.outWidth<=0||bounds.outHeight<=0||bounds.outWidth>2048||bounds.outHeight>2048)throw new IOException("Salida gráfica inválida");
   Bitmap b=BitmapFactory.decodeFile(png.getAbsolutePath());if(b==null)throw new IOException("No se pudo leer la imagen");ByteArrayOutputStream out=new ByteArrayOutputStream();b.compress(Bitmap.CompressFormat.JPEG,88,out);b.recycle();if(out.size()>1050000)throw new IOException("Imagen demasiado grande para la campaña");progress=100;artStage=4;artStep=artSteps;phase="Tu ilustración está lista";return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
  }catch(Exception e){if(diagnostic.isEmpty()){try{diagnostic="Modelo "+q+" · "+backend+" · RAM inicial/mínima "+startRamMiB+"/"+minRamMiB+" MiB · "+e.getMessage()+"\n"+ArtFeedback.clean(readTail(log,8192));}catch(Exception ignored){}}throw e;}finally{Process p=process;process=null;if(p!=null&&p.isAlive()){p.destroyForcibly();try{p.waitFor(5,TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}}cleanTree(job);workspaceBytes=0;}
 }
}
