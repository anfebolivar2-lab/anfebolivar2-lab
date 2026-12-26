package t;
import android.app.*;import android.appwidget.*;import android.content.*;import android.net.Uri;import android.view.*;import android.widget.*;import co.todohidraulicos.panel.*;import org.junit.*;import org.junit.runner.RunWith;import org.robolectric.*;import org.robolectric.annotation.Config;import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk={26,30,34,35}) public class TarjetaTest{
 Application a=RuntimeEnvironment.getApplication();
 String pinta(int id){return ((TextView)Shadows.shadowOf(AppWidgetManager.getInstance(a)).getViewFor(id).findViewById(R.id.renglones)).getText().toString();}
 Notification aviso(String t){return new Notification.Builder(a,"c").setContentTitle("Tarjeta").setContentText(t).setSmallIcon(R.drawable.aviso).build();}
 @Test public void tarjeta(){
  int id=Shadows.shadowOf(AppWidgetManager.getInstance(a)).createWidget(Tarjeta.class,R.layout.tarjeta);Assert.assertTrue(pinta(id).startsWith("Abra la aplicación"));
  Avisos s=Robolectric.setupService(Avisos.class);NotificationManager n=(NotificationManager)a.getSystemService(Context.NOTIFICATION_SERVICE);
  Assert.assertTrue(s.onNotifyNotificationWithChannel("p#https://todohidraulicos.vercel.app/#0th-tarjeta",1,aviso("Equipos en el taller: 4\nVisitas de hoy: 2"),"Avisos"));
  Assert.assertEquals("Equipos en el taller: 4\nVisitas de hoy: 2",pinta(id));Assert.assertEquals("la tarjeta no debe sonar como aviso",0,Shadows.shadowOf(n).size());
  s.onNotifyNotificationWithChannel("p#x#0visita",2,aviso("Visita nueva"),"Avisos");Assert.assertEquals("los demás avisos sí salen",1,Shadows.shadowOf(n).size());Assert.assertTrue(pinta(id).startsWith("Equipos"));
  View v=Shadows.shadowOf(AppWidgetManager.getInstance(a)).getViewFor(id);v.findViewById(R.id.vender).performClick();Intent i=Shadows.shadowOf(a).getNextStartedActivity();Assert.assertEquals("https://todohidraulicos.vercel.app/panel?app=4&ir=venta",i.getDataString());
  s.onNotifyNotificationWithChannel("p#x#0th-tarjeta",1,aviso("-"),"Avisos");Assert.assertTrue("al cerrar sesión queda vacía",pinta(id).startsWith("Abra la aplicación"));
 }
 @Test public void compartir() throws Exception{
  Intent i=new Intent(Intent.ACTION_SEND).setType("image/jpeg").setPackage(a.getPackageName()).putExtra(Intent.EXTRA_STREAM,Uri.parse("content://fotos/1"));Assert.assertEquals(1,a.getPackageManager().queryIntentActivities(i,0).size());
  androidx.browser.trusted.sharing.ShareData d=com.google.androidbrowserhelper.trusted.SharingUtils.retrieveShareDataFromIntent(i);Assert.assertEquals(1,d.uris.size());
  androidx.browser.trusted.sharing.ShareTarget t=com.google.androidbrowserhelper.trusted.SharingUtils.parseShareTargetJson(a.getString(R.string.compartir));Assert.assertEquals("https://todohidraulicos.vercel.app/panel?compartir=1",t.action);Assert.assertEquals("fotos",t.params.files.get(0).name);
 }
 @Test public void accesos() throws Exception{
  android.content.res.XmlResourceParser x=a.getResources().getXml(R.xml.accesos);int n=0;while(x.next()!=1)if(x.getEventType()==2&&x.getName().equals("intent")){n++;String u=x.getAttributeValue("http://schemas.android.com/apk/res/android","data");Assert.assertTrue(u,u.startsWith("https://todohidraulicos.vercel.app/panel?app=4&ir="));}Assert.assertEquals(4,n);
 }
}
