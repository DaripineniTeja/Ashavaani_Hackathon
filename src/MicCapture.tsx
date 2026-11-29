import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { listMicrophones, micErrorMessage, recordingSupported, startRecording, transcribe, type MicRecording } from './recorder';
import { speechInputSupported, startDictation } from './speech';

type Mode = 'checking' | 'whisper' | 'browser' | 'none';
type Phase = 'idle' | 'recording' | 'transcribing';

const MIC_KEY = 'ashavaani-mic';
const readMic = () => { try { return localStorage.getItem(MIC_KEY) ?? ''; } catch { return ''; } };
const saveMic = (id: string) => { try { localStorage.setItem(MIC_KEY, id); } catch { /* storage unavailable */ } };

/** Voice capture: local Whisper (preferred) with a browser-speech fallback. Calls onText with each transcribed chunk. */
export function MicCapture({ language, languageName, onText, onBusy }: { language: string; languageName: string; onText: (text: string) => void; onBusy: (busy: boolean) => void }) {
  const [mode, setMode] = useState<Mode>('checking');
  const [phase, setPhase] = useState<Phase>('idle');
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState(readMic);
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const recording = useRef<MicRecording | null>(null);
  const stopBrowser = useRef<(() => void) | null>(null);

  const refreshMics = () => listMicrophones().then(list => setMics(list.filter(m => m.deviceId))).catch(() => setMics([]));

  useEffect(() => {
    const fallback: Mode = speechInputSupported() ? 'browser' : 'none';
    api<{ whisper: boolean }>('/voice/status').then(r => setMode(r.whisper && recordingSupported() ? 'whisper' : fallback)).catch(() => setMode(fallback));
    void refreshMics();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshMics);
    return () => { navigator.mediaDevices?.removeEventListener?.('devicechange', refreshMics); recording.current?.cancel(); stopBrowser.current?.(); };
  }, []);

  useEffect(() => { onBusy(phase !== 'idle'); }, [phase]);

  useEffect(() => {
    if (!deviceId || !mics.length || mics.some(m => m.deviceId === deviceId)) return;
    setDeviceId(''); saveMic(''); setError('The previously selected microphone is unavailable. Switched to System default.');
  }, [deviceId, mics]);

  useEffect(() => {
    if (phase !== 'recording' || mode !== 'whisper') return;
    const id = setInterval(() => {
      setSeconds(s => {
        const next = s + 1;
        if (next >= 3) setQuiet((recording.current?.peakLevel() ?? 1) < 0.06);
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, mode]);

  const finish = async () => {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    const peak = rec.peakLevel();
    const blob = await rec.stop();
    setQuiet(false);
    if (peak < 0.02) { setPhase('idle'); setError('No voice was picked up. Choose your earphone/headset mic in the list above, check it is not muted, and try again.'); return; }
    setPhase('transcribing');
    try {
      const result = await transcribe(blob, language);
      if (result.text) { setError(''); onText(result.text); setNotice(`Transcribed ${result.durationSeconds}s of audio. Check the text below and correct anything misheard.`); }
      else setError('No words could be made out. Speak a little closer to the mic and try again.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Transcription failed.'); }
    finally { setPhase('idle'); }
  };

  const startWhisper = async () => {
    setError(''); setNotice(''); setSeconds(0); setQuiet(false);
    try {
      recording.current = await startRecording(deviceId || undefined, setLevel, 90_000, () => { setNotice('Stopped after 90 seconds.'); void finish(); });
      setPhase('recording');
      void refreshMics(); // device names become visible once permission is granted
    } catch (e) {
      if (e instanceof DOMException && e.name === 'OverconstrainedError') { setDeviceId(''); saveMic(''); }
      setError(micErrorMessage(e));
    }
  };

  const startBrowser = () => {
    setError(''); setNotice(''); setInterim('');
    const stop = startDictation(language, {
      onInterim: setInterim,
      onFinal: text => { if (text) onText(text); },
      onError: setError,
      onEnd: () => { setPhase('idle'); setInterim(''); stopBrowser.current = null; }
    });
    if (stop) { stopBrowser.current = stop; setPhase('recording'); }
  };

  const toggle = () => {
    if (phase === 'recording') { if (mode === 'whisper') void finish(); else stopBrowser.current?.(); return; }
    if (mode === 'whisper') void startWhisper(); else if (mode === 'browser') startBrowser();
  };

  const label = phase === 'recording' ? (mode === 'whisper' ? 'Stop and transcribe' : 'Stop listening') : phase === 'transcribing' ? 'Transcribing…' : `Speak in ${languageName}`;

  return <div className="dictation">
    {mode === 'whisper' && <label className="mic-select">Microphone
      <select value={deviceId} disabled={phase !== 'idle'} onChange={e => { setDeviceId(e.target.value); saveMic(e.target.value); }}>
        <option value="">System default</option>
        {mics.filter(m => m.deviceId !== 'default').map((m, i) => <option key={m.deviceId} value={m.deviceId}>{m.label || `Microphone ${i + 1}`}</option>)}
      </select>
      {!mics.some(m => m.label) && <span className="hint">Microphone names appear after you allow access once.</span>}
    </label>}
    <details className="guided-questions"><summary>Suggested questions for the beneficiary</summary><ol><li>May I record your name, age, and household details?</li><li>What health concern or symptoms would you like to share, in your own words?</li><li>Do you have any known medical conditions, allergies, or current medicines to mention?</li><li>For relevant follow-up, are there pregnancy, infant, vaccination, or other care details you want recorded?</li><li>Is there anything else about your health history that the health worker should note?</li></ol><p className="hint">Ask respectfully and record only what the person chooses to share. AshaVaani documents information; it does not diagnose or prescribe.</p></details>
    <button type="button" className={phase === 'recording' ? 'primary mic-button listening' : 'primary mic-button'} onClick={toggle} disabled={mode === 'checking' || mode === 'none' || phase === 'transcribing'} aria-pressed={phase === 'recording'}>
      <span className="mic-dot" aria-hidden>●</span>{label}
    </button>
    {phase === 'recording' && mode === 'whisper' && <div className="recording-row">
      <div className="level" role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}><span style={{ width: `${Math.round(level * 100)}%` }} /></div>
      <span className="timer" aria-live="off">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
    </div>}
    {phase === 'recording' && mode === 'whisper' && quiet && <p className="warning-text" role="status">Very little sound is reaching the microphone. Check the microphone selected above, or hold the mic closer.</p>}
    {phase === 'recording' && mode === 'browser' && <p className="interim" aria-live="polite">{interim || 'Listening… speak now.'}</p>}
    {phase === 'transcribing' && <p className="interim" role="status">Transcribing your recording on the local speech service…</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {notice && !error && <p className="form-message" role="status">{notice}</p>}
    <p className="hint">{mode === 'whisper' ? 'Speech is transcribed by AshaVaani’s own Whisper service on this computer. Audio is not stored. Noise filtering and volume boost are on.'
      : mode === 'browser' ? 'Using your browser’s speech service, which may send audio to the browser vendor (for example Google in Chrome). Use synthetic visits only.'
      : mode === 'none' ? 'Voice input is not available in this browser. Type the summary instead.' : 'Checking speech service…'}</p>
  </div>;
}
