package com.aegiron.realms;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.regex.Matcher;
final class ArtFeedback {
 private static final Pattern ANSI=Pattern.compile("\\x1b\\[[0-?]*[ -/]*[@-~]");
 static String clean(String value){return ANSI.matcher(value==null?"":value).replaceAll("").replaceAll("[\\p{Cntrl}&&[^\\r\\n\\t]]"," ").trim();}
 static String failure(String detail,int exit){String t=clean(detail).toLowerCase(Locale.ROOT);if(t.contains("errordevicelost")||t.contains("device lost on vulkan")||t.contains("errorinitializationfailed"))return "Vulkan perdió el dispositivo. Prueba Boceto seguro con el modo Almacenamiento primero; si persiste, el controlador no tolera esta carga. Tu modelo y solicitud siguen guardados.";if(t.contains("configured host weight limit exceeded")||t.contains("weight preparation")||t.contains("workspace capacity"))return "Memoria insuficiente para esta etapa. Cierra otras apps y vuelve a intentar. El modelo sigue guardado.";if(t.contains("out of memory")||t.contains("bad_alloc")||t.contains("cannot allocate")||exit==137||exit==9)return "Android no pudo reservar memoria para la imagen. Cierra otras apps e inténtalo de nuevo.";if(t.contains("no space left"))return "No hay espacio libre suficiente. Libera almacenamiento e inténtalo de nuevo.";return "No se pudo completar la ilustración. Tu aventura y tu modelo siguen guardados.";}
 static int stage(String detail,int old){String t=clean(detail).toLowerCase(Locale.ROOT);if(t.contains("decode_vae")||t.contains("decoding image")||t.contains("decode latent")||t.contains("vae decode"))return Math.max(old,3);if(t.contains("sampling started")||t.contains("sampling.cpp"))return Math.max(old,2);if(t.contains("encode_prompt")||t.contains("encoding prompt"))return Math.max(old,1);return old;}
 static int step(String detail,int steps,int previous){Matcher m=Pattern.compile("(\\d+)\\s*/\\s*"+steps+"\\b").matcher(clean(detail));int n=previous;while(m.find()){try{int v=Integer.parseInt(m.group(1));if(v>=0&&v<=steps)n=Math.max(n,v);}catch(NumberFormatException ignored){}}return n;}
 static String title(int stage){switch(stage){case 1:return "Interpretando la escena";case 2:return "Dando forma a la ilustración";case 3:return "Revelando los detalles";default:return "Preparando el motor artístico";}}
}
