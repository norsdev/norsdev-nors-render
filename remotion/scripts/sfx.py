"""Synthesize the sound effects used by the Remotion renderer (no third-party audio).

Every sound is generated here from noise and sine waves, so there is no licence to track.
Writes 48 kHz mono WAV files into remotion/public/sfx/.
Usage: python3 sfx.py <out_dir>
"""
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
rng = np.random.default_rng(7)


def env(n, attack, release, curve=3.0):
    t = np.linspace(0, 1, n)
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    r = np.clip((1 - t) / max(release, 1e-4), 0, 1) ** curve
    return a * r


def lowpass(x, cutoff):
    # one-pole filter, cutoff may be an array (sweeps)
    cutoff = np.broadcast_to(cutoff, x.shape)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        a = 1 - np.exp(-2 * np.pi * cutoff[i] / SR)
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def noise(sec):
    return rng.standard_normal(int(SR * sec))


def sweep(f0, f1, sec):
    n = int(SR * sec)
    f = np.geomspace(f0, f1, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def write(path, x):
    x = np.clip(x, -1, 1)
    data = (x * 32767).astype('<i2').tobytes()
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)


def whoosh(sec=0.55, f0=300, f1=4000, center=0.55):
    n = int(SR * sec)
    t = np.linspace(0, 1, n)
    shape = np.exp(-((t - center) ** 2) / 0.04)
    cut = f0 + (f1 - f0) * shape
    return norm(lowpass(noise(sec), cut) * shape, 0.8)


def build():
    out = {}
    # cinematic hit: sub drop + noise burst
    n = int(SR * 1.2)
    t = np.arange(n) / SR
    sub = np.sin(2 * np.pi * (38 + 60 * np.exp(-t * 9)) * t) * np.exp(-t * 3.2)
    burst = lowpass(noise(1.2), 1800) * np.exp(-t * 14)
    out['impact'] = norm(sub * 1.0 + burst * 0.6, 0.95)
    out['whoosh'] = whoosh()
    out['swoosh'] = whoosh(0.45, 600, 7000, 0.6)
    # whip: short, bright, fast
    out['whip'] = norm(highpass(whoosh(0.28, 900, 9000, 0.7), 500), 0.8)
    out['swish'] = norm(highpass(whoosh(0.35, 1500, 10000, 0.5), 1200), 0.7)
    # riser: noise + rising tone
    sec = 1.1
    n = int(SR * sec)
    tt = np.linspace(0, 1, n)
    rise = lowpass(noise(sec), 300 + 6000 * tt**2) * tt**2
    tone = sweep(180, 900, sec) * tt**3 * 0.35
    out['riser'] = norm(rise + tone, 0.7)
    # ding: bell partials
    n = int(SR * 1.4)
    t = np.arange(n) / SR
    bell = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in [(1318, 1, 3.5), (2637, 0.45, 5), (3951, 0.2, 7), (1975, 0.25, 4.5)])
    out['ding'] = norm(bell * env(n, 0.002, 1, 1.2), 0.8)
    # pop: tiny pitched blip
    n = int(SR * 0.12)
    t = np.arange(n) / SR
    out['pop'] = norm(np.sin(2 * np.pi * (900 * np.exp(-t * 30) + 300) * t) * np.exp(-t * 45), 0.8)
    # shimmer: airy sparkle for light leaks
    sec = 1.2
    n = int(SR * sec)
    t = np.arange(n) / SR
    sh = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) for f in (2093, 2637, 3136, 4186)) * 0.25
    out['shimmer'] = norm((sh * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) + highpass(noise(sec), 5000) * 0.3) * env(n, 0.3, 0.7, 2), 0.6)
    # tick
    n = int(SR * 0.05)
    t = np.arange(n) / SR
    out['tick'] = norm(highpass(noise(0.05), 3000) * np.exp(-t * 120), 0.7)
    return out


def main():
    out_dir = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/sfx')
    out_dir.mkdir(parents=True, exist_ok=True)
    sounds = build()
    for name, x in sounds.items():
        write(out_dir / f'{name}.wav', x)
    print(f'sfx: {len(sounds)} files')


if __name__ == '__main__':
    main()
