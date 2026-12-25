package co.todohidraulicos.panel;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.text.format.DateFormat;
import android.widget.RemoteViews;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

import java.util.Date;

/** Tarjeta de la pantalla del celular. Los renglones los manda el panel y quedan solo en este celular. */
public class Tarjeta extends AppWidgetProvider {
    private static final String CAJA = "tarjeta";

    static void guardar(Context c, String texto) {
        String limpio = texto.trim();
        if (limpio.equals("-")) limpio = "";
        if (limpio.length() > 300) limpio = limpio.substring(0, 300);
        c.getSharedPreferences(CAJA, Context.MODE_PRIVATE).edit().putString("texto", limpio).putLong("cuando", System.currentTimeMillis()).apply();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] puestas = m.getAppWidgetIds(new ComponentName(c, Tarjeta.class));
        if (puestas != null) for (int i : puestas) m.updateAppWidget(i, vista(c));
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] puestas) {
        for (int i : puestas) m.updateAppWidget(i, vista(c));
    }

    static RemoteViews vista(Context c) {
        android.content.SharedPreferences p = c.getSharedPreferences(CAJA, Context.MODE_PRIVATE);
        String texto = p.getString("texto", "");
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.tarjeta);
        v.setTextViewText(R.id.renglones, texto.isEmpty() ? c.getString(R.string.tarjeta_vacia) : texto);
        Date cuando = new Date(p.getLong("cuando", 0));
        v.setTextViewText(R.id.cuando, texto.isEmpty() ? "" : DateFormat.format("d/MM", cuando) + " " + DateFormat.getTimeFormat(c).format(cuando));
        v.setOnClickPendingIntent(R.id.tarjeta, ir(c, 0, ""));
        v.setOnClickPendingIntent(R.id.recibir, ir(c, 1, "&ir=recepcion"));
        v.setOnClickPendingIntent(R.id.vender, ir(c, 2, "&ir=venta"));
        return v;
    }

    private static PendingIntent ir(Context c, int n, String destino) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(c.getString(R.string.panel) + destino), c, LauncherActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, n, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
