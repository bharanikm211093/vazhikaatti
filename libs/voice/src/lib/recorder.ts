// Records one spoken utterance from the microphone and returns it as 16 kHz mono 16-bit WAV (base64),
// the format Wispr Flow's transcription API expects. Recording stops on its own after the speaker
// pauses, after a hard limit, or when stop() is called (tap the mic again).

export interface Utterance {
  wavBase64: string;
  seconds: number;
}

export interface RecorderHandle {
  done: Promise<Utterance | null>; // null = nothing was said
  stop(): void; // finish now and keep what was said
  cancel(): void; // discard
}

const MIN_SPEECH_RMS = 0.006; // never treat less than this as speech
const MAX_SPEECH_RMS = 0.04; // ...and always treat more than this as speech
const NO_SPEECH_MS = 7000; // give up if nobody speaks
const MAX_MS = 20000;

export interface RecorderOptions {
  /** pause that ends the utterance; longer for people who speak slowly */
  endSilenceMs?: number;
  onLevel?: (level: number) => void;
}

export async function recordUtterance({ endSilenceMs = 1600, onLevel }: RecorderOptions = {}): Promise<RecorderHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  await ctx.resume().catch(() => undefined); // may start suspended; a suspended context measures silence
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  let cancelled = false;
  let heard = false;
  let floor = 0.01; // background noise: drops at once, rises slowly, so a noisy room raises the bar
  const started = performance.now();
  let lastVoice = started;
  const buf = new Float32Array(analyser.fftSize);
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const rms = Math.sqrt(sum / buf.length);
    onLevel?.(Math.min(1, rms * 12));
    const now = performance.now();
    floor = Math.min(floor * 1.01 + 0.00002, Math.max(rms, 0.0005));
    if (rms > Math.min(MAX_SPEECH_RMS, Math.max(MIN_SPEECH_RMS, floor * 3))) {
      heard = true;
      lastVoice = now;
    }
    const silentEnd = heard && now - lastVoice > endSilenceMs;
    const nobody = !heard && now - started > NO_SPEECH_MS;
    if (silentEnd || nobody || now - started > MAX_MS) finish();
  }, 100);

  let resolveDone!: (u: Utterance | null) => void;
  const done = new Promise<Utterance | null>((r) => (resolveDone = r));

  function cleanup() {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => undefined);
  }
  function finish() {
    if (recorder.state !== 'inactive') recorder.stop();
  }
  recorder.onstop = async () => {
    cleanup();
    if (cancelled || !heard || !chunks.length) return resolveDone(null);
    try {
      const blob = new Blob(chunks, { type: recorder.mimeType });
      resolveDone(await toWav16k(await blob.arrayBuffer()));
    } catch {
      resolveDone(null);
    }
  };
  recorder.start(250); // from here on nothing is lost: the caller may now say "speak"

  return {
    done,
    stop: finish,
    cancel() {
      cancelled = true;
      finish();
    },
  };
}

/** Decode any recorded format, resample to 16 kHz mono, and encode as 16-bit PCM WAV (base64). */
async function toWav16k(encoded: ArrayBuffer): Promise<Utterance> {
  const decoder = new AudioContext();
  const decoded = await decoder.decodeAudioData(encoded);
  decoder.close().catch(() => undefined);
  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const pcm = (await offline.startRendering()).getChannelData(0);

  const bytes = new Uint8Array(44 + pcm.length * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (offset: number, s: string) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length * 2, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, 'data');
  view.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { wavBase64: btoa(binary), seconds: decoded.duration };
}
