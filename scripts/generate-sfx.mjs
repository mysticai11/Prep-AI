import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.join(process.cwd(), 'assets', 'sfx');
fs.mkdirSync(OUT_DIR, { recursive: true });

function writeWav(filename, samples, sampleRate = 22050) {
  const numSamples = samples.length;
  const byteLength = 44 + numSamples * 2;
  const buf = Buffer.alloc(byteLength);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(byteLength - 8, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20); // Linear PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.writeFileSync(path.join(OUT_DIR, filename), buf);
}

function synthTone(durationSec, fn, sampleRate = 22050) {
  const count = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = fn(i / sampleRate, durationSec);
  }
  return out;
}

// 1. ink_snap.wav — crisp percussive snap (65ms)
writeWav(
  'ink_snap.wav',
  synthTone(0.065, (t) => Math.exp(-t * 65) * Math.sin(2 * Math.PI * (920 - t * 3500) * t) * 0.65),
);

// 2. ignition_click.wav — sharp ignition click (85ms)
writeWav(
  'ignition_click.wav',
  synthTone(0.085, (t) => Math.exp(-t * 48) * Math.sin(2 * Math.PI * (640 + t * 2400) * t) * 0.7),
);

// 3. paper_flick.wav — soft paper flick (55ms)
writeWav(
  'paper_flick.wav',
  synthTone(0.055, (t) => Math.exp(-t * 80) * Math.sin(2 * Math.PI * 420 * t) * 0.35),
);

// 4. focus_chime.wav — soft two-note chime (220ms)
writeWav(
  'focus_chime.wav',
  synthTone(0.22, (t) => {
    const f = t < 0.1 ? 587.33 : 880;
    return Math.exp(-t * 14) * Math.sin(2 * Math.PI * f * t) * 0.45;
  }),
);

// 5. day_cleared.wav — triumphant editorial chord (360ms)
writeWav(
  'day_cleared.wav',
  synthTone(0.36, (t) => {
    const env = Math.exp(-t * 8);
    const s1 = Math.sin(2 * Math.PI * 523.25 * t);
    const s2 = Math.sin(2 * Math.PI * 659.25 * t);
    const s3 = Math.sin(2 * Math.PI * 783.99 * t);
    return env * ((s1 + s2 + s3) / 3) * 0.6;
  }),
);

console.log('Generated 5 offline SFX files in assets/sfx/');
