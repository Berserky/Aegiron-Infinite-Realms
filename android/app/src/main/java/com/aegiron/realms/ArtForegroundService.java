package com.aegiron.realms;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;
public final class ArtForegroundService extends Service {
 private static final String CHANNEL="aegiron_art";
 private static final int ID=3401;
 private final Handler handler=new Handler(Looper.getMainLooper());
 private PowerManager.WakeLock wake;
 private Notification notification(){Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);PendingIntent show=PendingIntent.getActivity(this,1,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);Intent stop=new Intent(this,ArtForegroundService.class).setAction("cancel");PendingIntent cancel=PendingIntent.getService(this,2,stop,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);return new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_menu_gallery).setContentTitle("Aegiron · Taller de ilustraciones").setContentText("Generando tu imagen localmente. Puedes volver al juego.").setContentIntent(show).setOnlyAlertOnce(true).setOngoing(true).addAction(new Notification.Action.Builder(null,"Cancelar",cancel).build()).build();}
 @Override public void onCreate(){super.onCreate();NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Ilustraciones de Aegiron",NotificationManager.IMPORTANCE_LOW));}
 @Override public int onStartCommand(Intent intent,int flags,int startId){if(intent!=null&&"cancel".equals(intent.getAction())){MainActivity.cancelActiveArt();return START_NOT_STICKY;}if(Build.VERSION.SDK_INT>=34)startForeground(ID,notification(),ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);else startForeground(ID,notification());if(wake==null){PowerManager pm=getSystemService(PowerManager.class);wake=pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"aegiron:art");wake.setReferenceCounted(false);wake.acquire(30*60*1000L);}return START_NOT_STICKY;}
 @Override public IBinder onBind(Intent i){return null;}
 @Override public void onDestroy(){handler.removeCallbacksAndMessages(null);if(wake!=null&&wake.isHeld())wake.release();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
}
