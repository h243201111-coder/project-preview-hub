package app.lovable.quranreader;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives today's prayer times from the web app and refreshes the home-screen widget. */
@CapacitorPlugin(name = "PrayerWidget")
public class PrayerWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        JSObject times = call.getObject("times", new JSObject());
        SharedPreferences.Editor edit = getContext().getSharedPreferences(PrayerWidgetProvider.PREFS, Context.MODE_PRIVATE).edit();
        for (String key : new String[]{"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"}) {
            String value = times.getString(key);
            if (value != null) edit.putString(key, value);
        }
        edit.apply();
        PrayerWidgetProvider.refreshAll(getContext());
        call.resolve();
    }
}
