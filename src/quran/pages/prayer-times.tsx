import { useLanguage } from "@/quran/components/language-provider";
import { useState, useEffect } from "react";
import { Link } from "@/quran/wouter-shim";
import { ChevronRight } from "lucide-react";
import { updatePrayerWidget } from "@/quran/lib/prayer-widget";
import { getDeviceCoordinates } from "@/quran/lib/device-location";

interface PrayerTimes {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

const prayerNames: Record<keyof PrayerTimes, string> = {
  Fajr: "الفجر",
  Sunrise: "الشروق",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

const prayerOrder: (keyof PrayerTimes)[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function formatCountdown(minutes: number, tr: (text: string, ...values: (string | number)[]) => string): string {
  if (minutes <= 0) return tr("الآن");
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return tr("{0} ساعة و {1} دقيقة", h, m);
  return tr("{0} دقيقة", m);
}

function getCurrentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function getNextPrayer(times: PrayerTimes): { name: string; key: keyof PrayerTimes; minutesLeft: number } | null {
  const now = getCurrentMinutes();
  for (const key of prayerOrder) {
    const mins = timeToMinutes(times[key]);
    if (mins > now) {
      return { name: prayerNames[key], key, minutesLeft: mins - now };
    }
  }
  // next is Fajr tomorrow
  const fajrMins = timeToMinutes(times.Fajr);
  return { name: prayerNames.Fajr, key: "Fajr", minutesLeft: (24 * 60 - now) + fajrMins };
}

export default function PrayerTimes() {
  return <PrayerTimesContent />;
}

function PrayerTimesContent() {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  const [times, setTimes] = useState<PrayerTimes | null>(null);
  const [city, setCity] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(getCurrentMinutes());
  const [date, setDate] = useState(() => {
    const d = new Date();
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  });

  useEffect(() => {
    const interval = setInterval(() => setNow(getCurrentMinutes()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    async function loadPrayerTimes() {
      let latitude: number;
      let longitude: number;
      try {
        ({ latitude, longitude } = await getDeviceCoordinates({ enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }));
      } catch {
        if (active) {
          setError("يرجى السماح بالوصول إلى الموقع الجغرافي لعرض أوقات الصلاة.");
          setLoading(false);
        }
        return;
      }

      try {
        const res = await fetch(`https://api.aladhan.com/v1/timings?latitude=${latitude}&longitude=${longitude}&method=4`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        const t = data.data.timings as PrayerTimes;
        const cleaned: Partial<PrayerTimes> = {};
        for (const key of prayerOrder) cleaned[key] = t[key].substring(0, 5);
        if (active) setTimes(cleaned as PrayerTimes);
        updatePrayerWidget(cleaned as Record<string, string>);

        try {
          const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=${language}`);
          const geoData = await geoRes.json();
          const addr = geoData.address;
          if (active) setCity(addr.city || addr.town || addr.village || addr.county || "موقعك");
        } catch {
          if (active) setCity("موقعك");
        }
      } catch {
        if (active) setError("تعذّر تحميل أوقات الصلاة. يرجى المحاولة لاحقاً.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPrayerTimes();
    return () => { active = false; };
  }, [language]);

  const nextPrayer = times ? getNextPrayer(times) : null;

  return (
    <div className="max-w-md mx-auto space-y-6 pb-10" dir={uiDir}>
      <div className="flex items-center gap-3 pt-2">
        <Link href="/" className="text-muted-foreground hover:text-primary transition-colors" data-testid="link-back-home">
          <ChevronRight className="w-6 h-6" />
        </Link>
        <div>
          <h1 className="font-serif text-2xl text-primary font-bold">{tr("أوقات الصلاة")}</h1>
          {city && <p className="font-sans text-xs text-muted-foreground">{tr(city)} — {date}</p>}
        </div>
      </div>

      {loading && (
        <div className="text-center py-16 space-y-3">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" style={{ borderWidth: 3 }} />
          <p className="font-sans text-muted-foreground text-sm">{tr("جارٍ تحديد الموقع وجلب الأوقات...")}</p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl font-sans text-sm text-center leading-relaxed">
          {tr(error)}
        </div>
      )}

      {nextPrayer && (
        <div className="bg-primary text-primary-foreground rounded-3xl p-6 text-center space-y-1 shadow-lg">
          <p className="font-sans text-sm opacity-80">{tr("الصلاة القادمة")}</p>
          <p className="font-serif text-4xl font-bold">{tr(nextPrayer.name)}</p>
          <p className="font-sans text-sm opacity-80">{tr("بعد")} {formatCountdown(nextPrayer.minutesLeft, tr)}</p>
        </div>
      )}

      {times && (
        <div className="space-y-2">
          {prayerOrder.map((key) => {
            const mins = timeToMinutes(times[key]);
            const isPast = mins < now;
            const isNext = nextPrayer?.key === key;

            return (
              <div
                key={key}
                className={`flex items-center justify-between px-5 py-4 rounded-2xl border transition-all ${
                  isNext
                    ? "border-primary bg-primary/10 shadow-sm"
                    : isPast
                    ? "border-border bg-card opacity-60"
                    : "border-border bg-card"
                }`}
                data-testid={`prayer-${key.toLowerCase()}`}
              >
                <div className="flex items-center gap-3">
                  {isNext && (
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse flex-shrink-0" />
                  )}
                  {!isNext && <span className="w-2 h-2 rounded-full bg-transparent flex-shrink-0" />}
                  <p className={`font-serif text-xl ${isNext ? "text-primary font-bold" : "text-foreground"}`}>
                    {tr(prayerNames[key])}
                  </p>
                </div>
                <p className={`font-sans text-lg font-semibold tabular-nums ${isNext ? "text-primary" : isPast ? "text-muted-foreground" : "text-foreground"}`} dir="ltr">
                  {times[key]}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {times && (
        <p className="font-sans text-xs text-center text-muted-foreground">
          {tr("الأوقات وفق طريقة أم القرى")}</p>
      )}
    </div>
  );
}
