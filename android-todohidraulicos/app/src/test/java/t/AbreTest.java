package t;
import android.content.*;import android.content.pm.*;import android.app.*;import org.junit.*;import org.junit.runner.RunWith;import org.robolectric.*;import org.robolectric.annotation.Config;import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk={26,30,34,35},shadows=Estricto.class) public class AbreTest{
 @Test public void abre() throws Exception{ Application a=RuntimeEnvironment.getApplication(); ShadowPackageManager pm=Shadows.shadowOf(a.getPackageManager());
  PackageInfo c=new PackageInfo();c.packageName="com.android.chrome";c.versionName="143.0";c.versionCode=749900000;c.applicationInfo=new ApplicationInfo();c.applicationInfo.packageName=c.packageName;c.applicationInfo.enabled=true;pm.installPackage(c);
  ComponentName s=new ComponentName(c.packageName,"S"),n=new ComponentName(c.packageName,"N");pm.addServiceIfNotPresent(s);pm.addActivityIfNotPresent(n);
  IntentFilter f=new IntentFilter("android.support.customtabs.action.CustomTabsService");f.addCategory(Intent.CATEGORY_DEFAULT);f.addCategory("androidx.browser.trusted.category.TrustedWebActivities");f.addCategory("androidx.browser.trusted.category.LaunchSiteSettings");pm.addIntentFilterForService(s,f);
  IntentFilter w=new IntentFilter(Intent.ACTION_VIEW);w.addCategory(Intent.CATEGORY_BROWSABLE);w.addCategory(Intent.CATEGORY_DEFAULT);w.addDataScheme("http");w.addDataScheme("https");pm.addIntentFilterForActivity(n,w);
  Object b=java.lang.reflect.Proxy.newProxyInstance(getClass().getClassLoader(),new Class[]{android.support.customtabs.ICustomTabsService.class},(x,m,z)->{System.out.println("CHROME recibe "+m.getName());return m.getReturnType()==boolean.class?(Object)true:m.getReturnType()==int.class?(Object)0:null;});
  android.os.Binder bi=new android.os.Binder();bi.attachInterface((android.os.IInterface)b,"android.support.customtabs.ICustomTabsService");Shadows.shadowOf(a).setComponentNameAndServiceForBindService(s,bi);
  Intent i=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).setClassName(a,"com.google.androidbrowserhelper.trusted.LauncherActivity");
  org.robolectric.android.controller.ActivityController<com.google.androidbrowserhelper.trusted.LauncherActivity> k=Robolectric.buildActivity(com.google.androidbrowserhelper.trusted.LauncherActivity.class,i);k.setup();ShadowLooper.idleMainLooper();
  for(int q=0;q<30;q++){Thread.sleep(50);ShadowLooper.idleMainLooper(400,java.util.concurrent.TimeUnit.MILLISECONDS);}
  Intent u=Shadows.shadowOf(k.get()).getNextStartedActivity();if(u==null)u=Shadows.shadowOf(a).getNextStartedActivity();Assert.assertNotNull("no abrió Chrome",u);System.out.println("ABRE "+u.getDataString()+" en "+u.getPackage()+" twa="+u.getBooleanExtra("android.support.customtabs.extra.LAUNCH_AS_TRUSTED_WEB_ACTIVITY",false)+" splash="+u.hasExtra("androidx.browser.trusted.EXTRA_SPLASH_SCREEN_PARAMS"));
  System.out.println("ABRIO sdk "+android.os.Build.VERSION.SDK_INT+" cerrada="+k.get().isFinishing()); }
}
