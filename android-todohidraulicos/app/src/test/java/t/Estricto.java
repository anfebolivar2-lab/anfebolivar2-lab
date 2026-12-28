package t;
import android.content.*;import android.content.pm.*;import org.robolectric.annotation.*;import org.robolectric.shadow.api.Shadow;import org.robolectric.shadows.ShadowApplicationPackageManager;import org.robolectric.*;
// Misma regla de PackageManagerService para apps modernas
@Implements(className="android.app.ApplicationPackageManager",isInAndroidSdk=false) public class Estricto extends ShadowApplicationPackageManager{
 @Implementation protected void setComponentEnabledSetting(ComponentName c,int e,int f){
  if(c.getClassName().startsWith("com.google."))try{RuntimeEnvironment.getApplication().getPackageManager().getActivityInfo(c,PackageManager.MATCH_DISABLED_COMPONENTS);}catch(PackageManager.NameNotFoundException x){throw new IllegalArgumentException("Component class "+c.getClassName()+" does not exist in "+c.getPackageName());}
  super.setComponentEnabledSetting(c,e,f);}
}
