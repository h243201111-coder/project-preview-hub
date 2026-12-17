import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";

type WebRec = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

/** Continuous Arabic speech-to-text: Android speech service on the phone, Web Speech in the browser. */
export function useSpeechRecognition() {
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const committed = useRef("");
  const active = useRef(false);
  const web = useRef<WebRec | null>(null);
  const native = Capacitor.isNativePlatform();

  const startNative = useCallback(async () => {
    try {
      await SpeechRecognition.start({ language: "ar-SA", partialResults: true, popup: false, maxResults: 1 });
    } catch { /* restarted by the listening-state listener */ }
  }, []);

  useEffect(() => {
    if (!native) return;
    const subs = [
      SpeechRecognition.addListener("partialResults", (d: { matches: string[] }) => {
        setTranscript(`${committed.current} ${d.matches?.[0] ?? ""}`.trim());
      }),
      SpeechRecognition.addListener("listeningState", (d: { status: "started" | "stopped" }) => {
        if (d.status === "stopped" && active.current) {
          setTranscript((t) => { committed.current = t; return t; });
          setTimeout(() => { if (active.current) void startNative(); }, 150);
        }
      }),
    ];
    return () => { subs.forEach((s) => void s.then((h) => h.remove())); };
  }, [native, startNative]);

  const start = useCallback(async () => {
    setError(null); committed.current = ""; setTranscript("");
    if (native) {
      const { available } = await SpeechRecognition.available();
      if (!available) { setError("خدمة التعرف على الكلام غير متوفرة على هذا الهاتف."); return; }
      const perm = await SpeechRecognition.requestPermissions();
      if (perm.speechRecognition !== "granted") { setError("يجب السماح باستخدام الميكروفون لتجربة القراءة."); return; }
      active.current = true; setListening(true); void startNative(); return;
    }
    const Ctor = (window as unknown as { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => WebRec }).webkitSpeechRecognition;
    if (!Ctor) { setError("المتصفح لا يدعم التعرف على الكلام. جرّب Chrome أو تطبيق الهاتف."); return; }
    const rec = new Ctor();
    rec.lang = "ar-SA"; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) committed.current = `${committed.current} ${r[0].transcript}`; else interim += ` ${r[0].transcript}`;
      }
      setTranscript(`${committed.current} ${interim}`.trim());
    };
    rec.onerror = (e) => { if (e.error === "not-allowed") { active.current = false; setError("يجب السماح باستخدام الميكروفون لتجربة القراءة."); } };
    rec.onend = () => { if (active.current) { try { rec.start(); } catch { /* ignore */ } } else setListening(false); };
    web.current = rec; active.current = true; setListening(true); rec.start();
  }, [native, startNative]);

  const stop = useCallback(() => {
    active.current = false; setListening(false);
    if (native) void SpeechRecognition.stop().catch(() => undefined); else web.current?.stop();
  }, [native]);

  useEffect(() => () => { active.current = false; web.current?.stop(); if (native) void SpeechRecognition.stop().catch(() => undefined); }, [native]);
  return { transcript, listening, error, start, stop };
}
