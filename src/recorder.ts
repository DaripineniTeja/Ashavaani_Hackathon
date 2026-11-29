// Microphone capture tuned for quiet speakers and noisy surroundings.
// Chain: mic (browser noise suppression + echo cancellation + auto gain) → high-pass (cuts rumble/fan/traffic hum)
// → boost (lifts quiet voices) → compressor/limiter (stops loud sounds clipping) → MediaRecorder.
// Audio stays in memory and is only uploaded to AshaVaani's own speech service.

export type MicRecording = { stop(): Promise<Blob>; cancel(): void; peakLevel(): number };

export const recordingSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export async function listMicrophones(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
}

const pickMimeType = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));

export function micErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone permission is blocked. Click the microphone icon in Chrome’s address bar, allow access, then try again.';
  if (name === 'NotFoundError') return 'No microphone was found. Connect earphones or a headset with a mic and try again.';
  if (name === 'NotReadableError') return 'The microphone is busy in another app (for example a call). Close that app and try again.';
  if (name === 'OverconstrainedError') return 'The selected microphone is no longer available. Choose another one.';
  return 'The microphone could not be started. Try another microphone or type the summary instead.';
}

/**
 * Starts recording. `onLevel` receives 0–1 loudness about 20×/s for the live meter.
 * Recording stops itself after `maxMs` and calls `onAutoStop`.
 */
export async function startRecording(deviceId: string | undefined, onLevel: (level: number) => void, maxMs = 90_000, onAutoStop?: () => void): Promise<MicRecording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
  });
  const ctx = new AudioContext();
  if (ctx.state !== 'running') await ctx.resume();
  const source = ctx.createMediaStreamSource(stream);
  const highpass = ctx.createBiquadFilter(); highpass.type = 'highpass'; highpass.frequency.value = 90;
  const boost = ctx.createGain(); boost.gain.value = 3;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -20; limiter.knee.value = 10; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.2;
  const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  const destination = ctx.createMediaStreamDestination();
  source.connect(highpass).connect(boost).connect(limiter);
  limiter.connect(analyser);
  limiter.connect(destination);

  const mimeType = pickMimeType();
  const recorder = new MediaRecorder(destination.stream, mimeType ? { mimeType, audioBitsPerSecond: 64_000 } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };

  let peak = 0; let frame = 0; let lastEmit = 0;
  const samples = new Float32Array(analyser.fftSize);
  const tick = (t: number) => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0; for (const s of samples) sum += s * s;
    const level = Math.min(1, Math.sqrt(sum / samples.length) * 5);
    peak = Math.max(peak, level);
    if (t - lastEmit > 50) { onLevel(level); lastEmit = t; }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  let done = false;
  const cleanup = () => {
    if (done) return; done = true;
    cancelAnimationFrame(frame); clearTimeout(timer);
    stream.getTracks().forEach(track => track.stop());
    void ctx.close();
    onLevel(0);
  };
  const timer = setTimeout(() => onAutoStop?.(), maxMs);
  recorder.start(1000);

  return {
    peakLevel: () => peak,
    cancel: () => { if (recorder.state !== 'inactive') recorder.stop(); cleanup(); },
    stop: () => new Promise<Blob>(resolve => {
      recorder.onstop = () => { cleanup(); resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })); };
      if (recorder.state === 'inactive') { cleanup(); resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })); } else recorder.stop();
    })
  };
}

export async function transcribe(blob: Blob, language: string): Promise<{ text: string; language: string; durationSeconds: number }> {
  const response = await fetch(`/api/voice/transcribe?language=${encodeURIComponent(language)}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Transcription failed. Try again or type the summary instead.');
  return body;
}
