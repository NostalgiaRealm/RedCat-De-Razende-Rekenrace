#!/usr/bin/env python3
"""Levels of a recording made with quiet-audio --record: silence, clipping and jumps, per second.
usage: check-sound.py FILE.wav"""
import struct, sys
import numpy as np
raw = open(sys.argv[1], 'rb').read()
c, r = struct.unpack_from('<HI', raw, 22)
assert raw[:4] == b'RIFF' and struct.unpack_from('<H', raw, 34)[0] == 16
at = raw.index(b'data') + 8     # the length after it is missing when the recorder was stopped early
x = np.frombuffer(raw[at:at + (len(raw) - at) // (2 * c) * 2 * c], '<i2').reshape(-1, c) / 32768
rms = [float(np.sqrt((x[i:i + r] ** 2).mean())) for i in range(0, len(x) - r, r)]
print(f'{len(x) / r:.1f} s, {r} Hz, {c} channels, peak {abs(x).max():.2f}, clipped samples {int((abs(x) >= 0.999).sum())}')
print('level per second:', ' '.join(f'{v:.3f}' for v in rms))
# a gap: 5 to 300 ms of exact silence inside sound
quiet = (abs(x).max(axis=1) == 0).astype(int); edge = np.flatnonzero(np.diff(np.r_[0, quiet, 0]))
gaps = [(round(a / r, 2), round((b - a) / r * 1000)) for a, b in edge.reshape(-1, 2) if 0.005 * r < b - a < 0.3 * r]
print('short gaps (at s, ms):', gaps[:20])
