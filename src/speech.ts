// Browser speech adapter: Web Speech API dictation + speechSynthesis read-back.
// Chrome/Edge recognition streams audio to the browser vendor's online speech service; no audio is stored by AshaVaani.

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const speechInputSupported = () => !!ctor();
export const speechOutputSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

const errorMessages: Record<string, string> = {
  'not-allowed': 'Microphone permission was denied. Allow it in the browser, or type the summary instead.',
  'service-not-allowed': 'This browser blocked its speech service. Type the summary instead.',
  'no-speech': 'No speech was detected. Try again closer to the microphone.',
  'audio-capture': 'No microphone was found on this device.',
  network: 'The browser speech service could not be reached (it needs internet). Type the summary instead.',
  'language-not-supported': 'This browser cannot recognise the selected language. Type instead, or choose another language.'
};

export type DictationHandlers = { onInterim: (text: string) => void; onFinal: (text: string) => void; onError: (message: string) => void; onEnd: () => void };

/** Starts continuous dictation in `lang` (BCP-47, e.g. hi-IN). Returns a stop function, or null if unsupported. */
export function startDictation(lang: string, h: DictationHandlers): (() => void) | null {
  const Ctor = ctor();
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = lang; r.continuous = true; r.interimResults = true;
  r.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) h.onFinal(res[0].transcript.trim()); else interim += res[0].transcript;
    }
    h.onInterim(interim);
  };
  r.onerror = e => { if (e.error !== 'aborted') h.onError(errorMessages[e.error] ?? 'Speech recognition stopped unexpectedly. Type the summary instead.'); };
  r.onend = h.onEnd;
  try { r.start(); } catch { h.onError('Speech recognition could not start. Type the summary instead.'); return null; }
  return () => r.stop();
}

/** Reads text aloud. Returns false when speech output is unavailable. */
export function speak(text: string, lang: string): boolean {
  if (!speechOutputSupported()) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voice = speechSynthesis.getVoices().find(v => v.lang === lang) ?? speechSynthesis.getVoices().find(v => v.lang.startsWith(lang.split('-')[0]));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
  return true;
}

export const stopSpeaking = () => { if (speechOutputSupported()) speechSynthesis.cancel(); };
