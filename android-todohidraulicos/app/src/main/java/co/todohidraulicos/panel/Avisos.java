package co.todohidraulicos.panel;

import android.app.Notification;

import com.google.androidbrowserhelper.trusted.DelegationService;

/** Muestra los avisos de la página. El que trae la marca «th-tarjeta» no se muestra: se escribe en la tarjeta de la pantalla. */
public class Avisos extends DelegationService {
    @Override
    public boolean onNotifyNotificationWithChannel(String marca, int numero, Notification aviso, String canal) {
        if (marca != null && marca.endsWith("th-tarjeta")) {
            CharSequence texto = aviso.extras.getCharSequence(Notification.EXTRA_TEXT);
            Tarjeta.guardar(this, texto == null ? "" : texto.toString());
            return true;
        }
        return super.onNotifyNotificationWithChannel(marca, numero, aviso, canal);
    }
}
