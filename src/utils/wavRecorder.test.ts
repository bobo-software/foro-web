import { describe, expect, it } from 'vitest';
import { downsampleTo16k, encodeWav } from './wavRecorder';

describe('encodeWav', () => {
  it('writes a valid 16-bit mono PCM WAV header and samples', async () => {
    const samples = new Float32Array([0, 0.5, -0.5]);
    const blob = encodeWav(samples, 16000);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + samples.length * 2);

    const buffer = await blob.arrayBuffer();
    const view = new DataView(buffer);
    const readString = (offset: number, length: number) =>
      String.fromCharCode(...new Uint8Array(buffer, offset, length));

    expect(readString(0, 4)).toBe('RIFF');
    expect(readString(8, 4)).toBe('WAVE');
    expect(readString(12, 4)).toBe('fmt ');
    expect(readString(36, 4)).toBe('data');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000); // byte rate
    expect(view.getUint16(34, true)).toBe(16); // bits per sample
    expect(view.getUint32(40, true)).toBe(6); // data chunk size
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(Math.trunc(0.5 * 0x7fff));
    expect(view.getInt16(48, true)).toBe(Math.trunc(-0.5 * 0x8000));
  });

  it('clamps out-of-range samples', async () => {
    const blob = encodeWav(new Float32Array([2, -2]), 8000);
    const view = new DataView(await blob.arrayBuffer());
    expect(view.getInt16(44, true)).toBe(0x7fff);
    expect(view.getInt16(46, true)).toBe(-0x8000);
  });
});

describe('downsampleTo16k', () => {
  it('returns the input unchanged at 16 kHz', () => {
    const input = new Float32Array([0.1, 0.2, 0.3]);
    expect(downsampleTo16k(input, 16000)).toBe(input);
  });

  it('averages groups when downsampling from 32 kHz', () => {
    const input = new Float32Array([0, 1, 0.5, 0.5, -1, -1, 0, 0]);
    const output = downsampleTo16k(input, 32000);
    expect(output.length).toBe(4);
    expect(Array.from(output)).toEqual([0.5, 0.5, -1, 0]);
  });
});
