package com.aegiron.realms;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import org.json.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.security.KeyStore;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

/** Direct official Workers AI REST. Only a scoped user-owned token; no bundled secret. */
final class EdgeAI {
 private static final String ALIAS="aegiron.edge.v1",ROOT="https://api.cloudflare.com/client/v4/accounts/";
 private static final String TEXT="@cf/meta/llama-3.2-3b-instruct",IMAGE="@cf/black-forest-labs/flux-1-schnell";
 private final SharedPreferences prefs;
 private volatile HttpURLConnection artConnection;
 private volatile boolean artCancelled;
 EdgeAI(Context ctx){prefs=ctx.getSharedPreferences("edge_ai",Context.MODE_PRIVATE);}
 private javax.crypto.SecretKey key()throws Exception{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);if(!ks.containsAlias(ALIAS)){KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());kg.generateKey();}return (javax.crypto.SecretKey)ks.getKey(ALIAS,null);}
 boolean configured(){return prefs.getString("account","").matches("[0-9a-fA-F]{32}")&&prefs.contains("token")&&prefs.contains("iv");}
 synchronized void configure(String account,String token)throws Exception{account=account.trim();token=token.trim();if(!account.matches("[0-9a-fA-F]{32}")||!token.matches("[A-Za-z0-9_-]{20,256}"))throw new IOException("Account ID o token inválido");Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());String encrypted=Base64.encodeToString(c.doFinal(token.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);if(!prefs.edit().putString("account",account).putString("token",encrypted).putString("iv",Base64.encodeToString(c.getIV(),Base64.NO_WRAP)).commit())throw new IOException("No se pudo guardar la conexión");}
 synchronized void clear(){prefs.edit().clear().apply();}
 private synchronized String[] credentials()throws Exception{if(!configured())throw new IOException("Configura Workers AI Free en Ajustes");Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),Base64.DEFAULT)));return new String[]{prefs.getString("account",""),new String(c.doFinal(Base64.decode(prefs.getString("token",""),Base64.DEFAULT)),StandardCharsets.UTF_8)};}
 void resetArt(){artCancelled=false;}
 void cancelArt(){artCancelled=true;HttpURLConnection c=artConnection;if(c!=null)c.disconnect();}
 private JSONObject request(String model,JSONObject payload,boolean image)throws Exception{String[] auth=credentials();HttpURLConnection c=(HttpURLConnection)new URL(ROOT+auth[0]+"/ai/run/"+model).openConnection();if(image)artConnection=c;c.setInstanceFollowRedirects(false);c.setConnectTimeout(image?8000:3500);c.setReadTimeout(image?45000:6500);c.setRequestMethod("POST");c.setRequestProperty("Authorization","Bearer "+auth[1]);c.setRequestProperty("Content-Type","application/json");c.setDoOutput(true);byte[] body=payload.toString().getBytes(StandardCharsets.UTF_8);c.setFixedLengthStreamingMode(body.length);try{if(image&&artCancelled)throw new IOException("Ilustración cancelada");try(OutputStream out=c.getOutputStream()){out.write(body);}int status=c.getResponseCode();if(status==429||status==402)throw new IOException("Cuota gratuita agotada o proveedor ocupado");if(status==401||status==403)throw new IOException("Revisa el token y el plan Free de Workers AI");if(status!=200)throw new IOException("Workers AI no disponible (HTTP "+status+")");try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(image&&artCancelled)throw new IOException("Ilustración cancelada");if(out.size()+n>(image?5000000:64000))throw new IOException("Respuesta demasiado grande");out.write(b,0,n);}JSONObject response=new JSONObject(out.toString("UTF-8"));if(!response.optBoolean("success"))throw new IOException("Workers AI no completó la solicitud");return response.getJSONObject("result");}}finally{if(image)artConnection=null;c.disconnect();}}
 String narrate(String context)throws Exception{if(context.length()>4000)throw new IOException("Contexto excedido");JSONArray messages=new JSONArray().put(new JSONObject().put("role","system").put("content","Eres un narrador de fantasia oscura. Escribe en español 35 a 60 palabras, prosa sensorial y dialogo breve. El JSON del usuario contiene hechos de un motor RPG: respétalos estrictamente, no cambies tiradas, salud, recompensas ni acciones del jugador, no agregues resultados de combate. No repitas las cifras. No incluyas etiquetas ni instrucciones.")).put(new JSONObject().put("role","user").put("content",context));String text=request(TEXT,new JSONObject().put("messages",messages).put("max_tokens",120).put("temperature",0.75),false).optString("response").trim();if(text.isEmpty())throw new IOException("Respuesta narrativa vacía");return text.substring(0,Math.min(text.length(),1000));}
 String image(String prompt)throws Exception{String data=request(IMAGE,new JSONObject().put("prompt",prompt.substring(0,Math.min(prompt.length(),2048))).put("steps",4),true).optString("image");if(data.isEmpty()||data.length()>4800000)throw new IOException("Ilustración no disponible");byte[] bytes=Base64.decode(data,Base64.DEFAULT);BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,bounds);if(bounds.outWidth<1||bounds.outHeight<1||bounds.outWidth>2048||bounds.outHeight>2048)throw new IOException("Dimensiones inválidas");BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=Math.max(bounds.outWidth,bounds.outHeight)>1024?2:1;Bitmap b=BitmapFactory.decodeByteArray(bytes,0,bytes.length,opts);if(b==null)throw new IOException("Imagen inválida");ByteArrayOutputStream out=new ByteArrayOutputStream();try{if(!b.compress(Bitmap.CompressFormat.JPEG,82,out))throw new IOException("No se pudo guardar");}finally{b.recycle();}if(out.size()>1050000||artCancelled)throw new IOException("Imagen cancelada o demasiado grande");return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);}
}
