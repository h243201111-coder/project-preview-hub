package app.lovable.quranreader;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.util.Calendar;

/** Home-screen widget: next prayer (from the times the app last loaded) and the dhikr of the day. */
public class PrayerWidgetProvider extends AppWidgetProvider {
    static final String PREFS = "prayer_widget";
    private static final String[] KEYS = {"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"};
    private static final String[] NAMES = {"الفجر", "الظهر", "العصر", "المغرب", "العشاء"};
    private static final String[] DHIKR = {
        "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ",
        "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ",
        "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ",
        "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
        "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
        "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ",
        "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ",
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context, manager, ids);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, PrayerWidgetProvider.class));
        if (ids.length > 0) refresh(context, manager, ids);
    }

    private static int minutesOf(String hhmm) {
        try {
            String[] p = hhmm.trim().split(":");
            return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]);
        } catch (Exception e) { return -1; }
    }

    private static void refresh(Context context, AppWidgetManager manager, int[] ids) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Calendar now = Calendar.getInstance();
        int nowMin = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        String title = "افتح مواقيت الصلاة في التطبيق";
        String time = "";
        int nextMin = -1;
        for (int i = 0; i < KEYS.length; i++) {
            int m = minutesOf(prefs.getString(KEYS[i], ""));
            if (m > nowMin) { title = "الصلاة القادمة: " + NAMES[i]; time = prefs.getString(KEYS[i], ""); nextMin = m; break; }
        }
        if (nextMin < 0 && minutesOf(prefs.getString("Fajr", "")) >= 0) {
            title = "الصلاة القادمة: الفجر";
            time = prefs.getString("Fajr", "");
        }
        String dhikr = DHIKR[now.get(Calendar.DAY_OF_YEAR) % DHIKR.length];

        Intent open = new Intent(context, MainActivity.class);
        PendingIntent openApp = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer);
            views.setTextViewText(R.id.widget_prayer_name, title);
            views.setTextViewText(R.id.widget_prayer_time, time);
            views.setTextViewText(R.id.widget_dhikr, dhikr);
            views.setOnClickPendingIntent(R.id.widget_root, openApp);
            manager.updateAppWidget(id, views);
        }
        scheduleNext(context, now, nextMin);
    }

    /** Wakes the widget just after the next prayer (or at midnight) so it moves on by itself. */
    private static void scheduleNext(Context context, Calendar now, int nextMin) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        Calendar at = (Calendar) now.clone();
        at.set(Calendar.SECOND, 5);
        if (nextMin >= 0) { at.set(Calendar.HOUR_OF_DAY, nextMin / 60); at.set(Calendar.MINUTE, nextMin % 60 + 1); }
        else { at.add(Calendar.DAY_OF_YEAR, 1); at.set(Calendar.HOUR_OF_DAY, 0); at.set(Calendar.MINUTE, 1); }
        Intent intent = new Intent(context, PrayerWidgetProvider.class).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        int[] ids = AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, PrayerWidgetProvider.class));
        intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        PendingIntent pending = PendingIntent.getBroadcast(context, 1, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.set(AlarmManager.RTC, at.getTimeInMillis(), pending);
    }
}
