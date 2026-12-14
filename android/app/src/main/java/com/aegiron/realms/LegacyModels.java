package com.aegiron.realms;
import java.io.*;
import org.json.JSONObject;
/** Deliberate allowlist: never delete campaigns, art results, credentials, backups or directories. */
final class LegacyModels {
 static final String[] PATHS={"model.gguf","model.part","art/LITE.gguf","art/LITE.part","art/LITE.verified","art/Q4.gguf","art/Q4.part","art/Q4.verified","art/Q8.gguf","art/Q8.part","art/Q8.verified"};
 static JSONObject scan(File root,boolean cleanup)throws Exception{long bytes=0,freed=0;int count=0,failed=0;File base=root.getCanonicalFile();for(String path:PATHS){File f=new File(base,path);if(!f.getCanonicalFile().equals(f.getAbsoluteFile())||!f.isFile())continue;long size=f.length();if(cleanup){if(f.delete())freed+=size;else{failed++;bytes+=size;count++;}}else{bytes+=size;count++;}}return new JSONObject().put("bytes",bytes).put("count",count).put("freed",freed).put("failed",failed);}
}
