// Original Compound Lab icon: muted forest green rounded tile with compound curve, bars, and comparison arc.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}
function mix(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k)
  ];
}
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const bg = [0x2d, 0x5a, 0x46];        // #2d5a46 forest green
const bgDeep = [0x23, 0x46, 0x36];    // subtle vertical depth
const barColor = [0x4c, 0x7b, 0x66];  // soft muted sage bars
const cream = [0xf4, 0xf2, 0xec];     // #f4f2ec warm paper curve
const amber = [0xde, 0x93, 0x62];     // #de9362 Plan B comparison arc

function curveA(u) {
  return 0.77 - 0.50 * Math.pow(u, 1.85);
}
function curveB(u) {
  return 0.77 - 0.34 * Math.pow(u, 1.35);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const strokeA = Math.max(3, n * 0.042);
  const strokeB = Math.max(2, n * 0.025);
  const segs = 28;
  const ptsA = [];
  const ptsB = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    ptsA.push([0.16 + 0.68 * u, curveA(u)]);
    ptsB.push([0.16 + 0.68 * u, curveB(u)]);
  }
  const bars = [
    [0.19, 0.29, 0.67],
    [0.35, 0.45, 0.59],
    [0.51, 0.61, 0.49],
    [0.67, 0.77, 0.36]
  ];

  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1);
    data[rowOffset] = 0;
    const ny = (y + 0.5) / n;
    const base = mix(bg, bgDeep, ny * 0.7);
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      let col = base;

      // Subtle rising bars representing periodic contributions
      for (const [bx1, bx2, byTop] of bars) {
        if (nx >= bx1 && nx <= bx2 && ny >= byTop && ny <= 0.80) {
          col = mix(base, barColor, 0.85);
          break;
        }
      }

      // Baseline rule
      if (nx >= 0.14 && nx <= 0.86 && Math.abs(ny - 0.805) < 0.011) {
        col = mix(col, cream, 0.42);
      }

      // Plan B softer dashed comparison curve
      let dB = Infinity;
      for (let i = 0; i < segs; i++) {
        const d = distToSegment(nx, ny, ptsB[i][0], ptsB[i][1], ptsB[i + 1][0], ptsB[i + 1][1]);
        if (d < dB) dB = d;
      }
      const dBpx = dB * n;
      if (dBpx < strokeB) {
        const dashOn = Math.floor((nx * 14) % 2) === 0;
        if (dashOn) {
          const alpha = Math.max(0, Math.min(1, (strokeB - dBpx) / 1.4 + 0.5));
          col = mix(col, amber, alpha * 0.92);
        }
      }

      // Plan A primary solid compound curve
      let dA = Infinity;
      for (let i = 0; i < segs; i++) {
        const d = distToSegment(nx, ny, ptsA[i][0], ptsA[i][1], ptsA[i + 1][0], ptsA[i + 1][1]);
        if (d < dA) dA = d;
      }
      const dApx = dA * n;
      if (dApx < strokeA) {
        const alpha = Math.max(0, Math.min(1, (strokeA - dApx) / 1.5 + 0.5));
        col = mix(col, cream, alpha);
      }

      // Terminal dot on Plan A peak
      const dDot = Math.hypot((nx - 0.84) * n, (ny - curveA(1)) * n);
      if (dDot < n * 0.056) {
        col = cream;
      } else if (dDot < n * 0.072) {
        col = mix(col, bg, 0.55);
      }

      const o = rowOffset + 1 + x * 3;
      data[o] = col[0];
      data[o + 1] = col[1];
      data[o + 2] = col[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
