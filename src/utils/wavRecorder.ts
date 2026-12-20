export const VOICE_TARGET_SAMPLE_RATE = 16000;
export const VOICE_MAX_SECONDS = 120;

function writeString(view: DataView, offset: number, value: string): void {
  for (let i = 0; i < value.length; i++) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
}

/** Encodes mono Float32 samples (-1..1) as a 16-bit PCM WAV Blob. */
export function encodeWav(samples: Float32Array, sampleRate = VOICE_TARGET_SAMPLE_RATE): Blob {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // format = PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // byte rate
  view.setUint16(32, bytesPerSample, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += bytesPerSample;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** Downmixes to mono by averaging channels, then resamples to 16 kHz. */
export function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === VOICE_TARGET_SAMPLE_RATE) return input;
  if (inputSampleRate <= 0 || input.length === 0) return input;
  const ratio = inputSampleRate / VOICE_TARGET_SAMPLE_RATE;
  if (ratio < 1) {
    // Unusual low-rate device: upsample linearly so the WAV header sample rate stays 16 kHz.
    const outLength = Math.max(1, Math.round(input.length / ratio));
    const out = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const left = Math.floor(pos);
      const right = Math.min(input.length - 1, left + 1);
      const frac = pos - left;
      out[i] = (input[left] ?? 0) * (1 - frac) + (input[right] ?? 0) * frac;
    }
    return out;
  }
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count += 1;
    }
    out[i] = count > 0 ? sum / count : (input[Math.min(input.length - 1, start)] ?? 0);
  }
  return out;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export function isVoiceRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    getAudioContextCtor() != null &&
    typeof Blob !== 'undefined'
  );
}

/**
 * Records microphone audio and returns a 16 kHz mono 16-bit WAV Blob (the format
 * DeepSeek ASR accepts), so no server-side transcoding is required.
 */
export class WavRecorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private gain: GainNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = VOICE_TARGET_SAMPLE_RATE;
  private startedAt = 0;
  private stopped = false;

  async start(): Promise<void> {
    if (this.stream) return;
    if (!isVoiceRecordingSupported()) {
      throw new Error('Voice recording is not supported in this browser.');
    }
    const Ctor = getAudioContextCtor();
    if (!Ctor) throw new Error('Voice recording is not supported in this browser.');

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    const context = new Ctor();
    this.context = context;
    this.sampleRate = context.sampleRate || VOICE_TARGET_SAMPLE_RATE;
    this.source = context.createMediaStreamSource(this.stream);
    this.processor = context.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.stopped = false;

    this.processor.onaudioprocess = (event) => {
      if (this.stopped) return;
      this.chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
    };
    // ScriptProcessor only fires while connected to the destination; route through a muted gain.
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    this.source.connect(this.processor);
    this.processor.connect(this.gain);
    this.gain.connect(context.destination);
    this.startedAt = Date.now();
    if (context.state === 'suspended') {
      await context.resume().catch(() => undefined);
    }
  }

  elapsedMs(): number {
    return this.startedAt ? Date.now() - this.startedAt : 0;
  }

  stop(): { blob: Blob; durationMs: number } {
    this.stopped = true;
    const totalSamples = this.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const merged = new Float32Array(totalSamples);
    let offset = 0;
    for (const chunk of this.chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    const sampleRate = this.sampleRate;
    const durationMs = this.elapsedMs();
    this.chunks = [];
    this.cleanup();
    const downsampled = downsampleTo16k(merged, sampleRate);
    return { blob: encodeWav(downsampled, VOICE_TARGET_SAMPLE_RATE), durationMs };
  }

  cancel(): void {
    this.stopped = true;
    this.chunks = [];
    this.cleanup();
  }

  private cleanupTracks(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }

  private cleanup(): void {
    try {
      this.processor?.disconnect();
      this.source?.disconnect();
      this.gain?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.processor = null;
    this.source = null;
    this.gain = null;
    this.cleanupTracks();
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined);
    }
  }
}
