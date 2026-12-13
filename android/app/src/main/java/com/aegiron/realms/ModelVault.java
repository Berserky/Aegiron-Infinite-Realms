package com.aegiron.realms;
import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
final class ModelVault {
 interface Reporter { void update(String message,int progress); }
 private final Context context;
 private final ContentResolver resolver;
 private static final class Spec {
  final String name,relative,hash,marker;final long max,expected;
  Spec(String n,String r,String h,String m,long e,long x){name=n;relative=r;hash=h;marker=m;expected=e;max=x;}
 }
 private static final Spec[] SPECS={
  new Spec("aegiron-sd15-lite.gguf","art/LITE.gguf","c2f6e92f9d08d69cc673a1003528ac8199274b3c0eaec88d5fbefe5af67bd42b","art/LITE.verified",1750000000L,2000000000L),
  new Spec("aegiron-qwen.gguf","model.gguf","6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e",null,1120000000L,2000000000L),
  new Spec("aegiron-sdxl-q8.gguf","art/Q8.gguf","c25a143954d00f6eed6235cbe0f26d2a4e68c9f3452bef33bc6ffa3b3073856b","art/Q8.verified",4180000000L,5000000000L),
  new Spec("aegiron-sdxl-q4.gguf","art/Q4.gguf","1f64d77cbd8aee3ee1a0ae6e58ea64ba39308721150f38cfaa5ee57e9d4fd106","art/Q4.verified",2710000000L,5000000000L)
 };
 ModelVault(Context c){context=c.getApplicationContext();resolver=context.getContentResolver();}
 private File file(Spec s){return new File(context.getFilesDir(),s.relative);}
 private Uri find(Uri tree,String name)throws IOException{
  String root=DocumentsContract.getTreeDocumentId(tree);
  Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,root);
  String[] columns={DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE};
  try(Cursor cursor=resolver.query(children,columns,null,null,null)){
   if(cursor==null)throw new IOException("No se pudo leer la carpeta");
   while(cursor.moveToNext())if(name.equals(cursor.getString(1))&&!DocumentsContract.Document.MIME_TYPE_DIR.equals(cursor.getString(2)))return DocumentsContract.buildDocumentUriUsingTree(tree,cursor.getString(0));
  }
  return null;
 }
 private static String hex(byte[] bytes){StringBuilder h=new StringBuilder();for(byte b:bytes)h.append(String.format(Locale.ROOT,"%02x",b&255));return h.toString();}
 private InputStream open(Uri uri)throws IOException{InputStream in=resolver.openInputStream(uri);if(in==null)throw new IOException("No se pudo abrir el archivo");return in;}
 private String stream(InputStream source,OutputStream dest,Spec s,Reporter report,String stage)throws Exception{
  MessageDigest digest=MessageDigest.getInstance("SHA-256");byte[] buffer=new byte[1024*1024];long total=0,last=0;int n;
  try(InputStream in=source){while((n=in.read(buffer))!=-1){if(n==0)continue;total+=n;if(total>s.max)throw new IOException("Archivo demasiado grande: "+s.name);digest.update(buffer,0,n);if(dest!=null)dest.write(buffer,0,n);if(total-last>=32L*1024*1024){last=total;report.update(stage+" "+s.name+" · "+(total/1000000)+" MB",(int)Math.min(99,total*100/Math.max(1,s.expected)));}}}
  if(total==0)throw new IOException("Archivo vacío: "+s.name);return hex(digest.digest());
 }
 private void requireHash(String actual,Spec s)throws IOException{if(!s.hash.equals(actual))throw new IOException("SHA-256 no coincide: "+s.name+". No se utilizará ese archivo.");}
 private boolean installed(Spec s){File f=file(s);if(!f.isFile())return false;if(s.marker==null)return true;File m=new File(context.getFilesDir(),s.marker);if(m.length()!=64)return false;try(DataInputStream in=new DataInputStream(new FileInputStream(m))){byte[] b=new byte[64];in.readFully(b);return s.hash.equals(new String(b,StandardCharsets.US_ASCII));}catch(Exception e){return false;}}
 private void mark(Spec s)throws IOException{if(s.marker==null)return;File m=new File(context.getFilesDir(),s.marker);try(FileOutputStream out=new FileOutputStream(m)){out.write(s.hash.getBytes(StandardCharsets.US_ASCII));out.getFD().sync();}}
 int backup(Uri tree,Reporter report)throws Exception{
  int count=0;Uri root=DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree));
  for(Spec s:SPECS){if(!installed(s))continue;Uri existing=find(tree,s.name);
   if(existing!=null){requireHash(stream(open(existing),null,s,report,"Verificando respaldo"),s);count++;continue;}
   Uri created=DocumentsContract.createDocument(resolver,root,"application/octet-stream",s.name);if(created==null)throw new IOException("No se pudo crear "+s.name);
   boolean ok=false;
   try{try(OutputStream out=resolver.openOutputStream(created,"w")){if(out==null)throw new IOException("Carpeta no escribible");requireHash(stream(new FileInputStream(file(s)),out,s,report,"Respaldando"),s);}
    requireHash(stream(open(created),null,s,report,"Verificando copia"),s);if(find(tree,s.name)==null)throw new IOException("El proveedor cambió el nombre del modelo");ok=true;count++;
   }finally{if(!ok)try{DocumentsContract.deleteDocument(resolver,created);}catch(Exception ignored){}}
  }return count;
 }
 int restore(Uri tree,Reporter report)throws Exception{
  int count=0;
  for(Spec s:SPECS){if(installed(s)){count++;continue;}Uri source=find(tree,s.name);if(source==null)continue;File out=file(s);File parent=out.getParentFile();if(!parent.isDirectory()&&!parent.mkdirs())throw new IOException("No se pudo crear carpeta de modelos");
   if(parent.getUsableSpace()<s.expected+500000000L)throw new IOException("Espacio libre insuficiente para restaurar "+s.name);
   File tmp=new File(parent,out.getName()+".restore");if(tmp.exists()&&!tmp.delete())throw new IOException("No se pudo limpiar copia temporal");
   try{try(FileOutputStream dest=new FileOutputStream(tmp)){requireHash(stream(open(source),dest,s,report,"Restaurando"),s);dest.getFD().sync();}
    if(out.exists()&&!out.delete())throw new IOException("No se pudo sustituir modelo inválido");
    if(!tmp.renameTo(out))throw new IOException("No se pudo guardar "+s.name);mark(s);count++;
   }finally{if(tmp.exists())tmp.delete();}
  }return count;
 }
}
