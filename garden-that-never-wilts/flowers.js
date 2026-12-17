// The flowers. Every petal is generated as a small curved surface, so there are no image files.
// To add a flower: write a shape in S, add its colours to K and its name to INFO.
const Flowers = (() => {
  const T = window.THREE;
  if (!T) return null;
  let sd = 7;
  const rnd = (a = 1, b) => {
    sd = (sd * 16807) % 2147483647;
    const r = sd / 2147483647;
    return b === undefined ? r * a : a + r * (b - a);
  };
  const mix = (a, b, t) => a + (b - a) * t,
    cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    ss = (a, b, x) => {
      x = cl((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    };
  const lin = (h) => {
    const c = new T.Color(h).convertSRGBToLinear();
    return [c.r, c.g, c.b];
  };
  /* ---------- petals -> flowers ---------- */
  // Each petal is a small curved sheet: a midrib bent from angle a0 to a1, widened, cupped, ruffled.
  class Geo {
    constructor() {
      this.p = [];
      this.n = [];
      this.d = [];
      this.i = [];
    }
    petal(o) {
      const {
        az = 0,
        L = 0.4,
        W = 0.2,
        a0 = 0.5,
        a1 = 1,
        r0 = 0.03,
        y0 = 0,
        cup = 0.2,
        ruf = 0,
        rf = 5,
        b = 0.5,
        t = 8,
        layer = 1,
        nu = 6,
        nv = 7,
        kind = 0,
        wrap = 0,
        notch = 0,
        ox = 0,
        oz = 0,
        roll = 0,
      } = o;
      const base = this.p.length / 3,
        ph = rnd(6.28),
        pos = [];
      let r = r0,
        y = y0,
        pv = 0;
      for (let j = 0; j <= nv; j++) {
        const q0 = j / nv,
          v = q0 * 0.45 + 0.55 * (1 - Math.pow(1 - q0, 1.6)),
          a = mix(a0, a1, v * v * 0.6 + v * 0.4);
        r += Math.sin(a) * (v - pv) * L;
        y += Math.cos(a) * (v - pv) * L;
        pv = v;
        const w = W * Math.pow(v, b) * Math.sqrt(Math.max(0, 1 - Math.pow(v, t))) + W * 0.03;
        for (let i = 0; i <= nu; i++) {
          const u = (i / nu) * 2 - 1,
            x = u * w;
          const off = cup * w * u * u + ruf * L * Math.sin(u * rf + ph + v * 3) * v * v,
            ext = -notch * L * v * v * (u * u * 0.9 - 0.25 * Math.cos(u * 9));
          let rr = r - Math.cos(a) * off + Math.sin(a) * ext,
            yy = y + Math.sin(a) * off + Math.cos(a) * ext + roll * x * v;
          const f = x / (Math.abs(rr) + 0.09),
            s = mix(x, Math.sin(f) * rr, wrap),
            c = mix(rr, Math.cos(f) * rr, wrap);
          pos.push([s * Math.cos(az) + c * Math.sin(az) + ox, yy, c * Math.cos(az) - s * Math.sin(az) + oz]);
          this.d.push(u, v, layer, kind);
        }
      }
      const N = pos.map(() => [0, 0, 0]),
        w1 = nu + 1;
      const tri = (a, b, c) => {
        const A = pos[a],
          B = pos[b],
          C = pos[c],
          e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
          f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        for (const k of [a, b, c]) for (let q = 0; q < 3; q++) N[k][q] += n[q];
        this.i.push(base + a, base + b, base + c);
      };
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const a = j * w1 + i;
          tri(a, a + 1, a + w1);
          tri(a + 1, a + w1 + 1, a + w1);
        }
      pos.forEach((q, k) => {
        this.p.push(...q);
        const n = N[k],
          l = Math.hypot(...n) || 1;
        this.n.push(n[0] / l, n[1] / l, n[2] / l);
      });
    }
    done() {
      const g = new T.BufferGeometry(),
        p = this.p,
        lo = [9, 9, 9],
        hi = [-9, -9, -9];
      p.forEach((x, i) => {
        lo[i % 3] = Math.min(lo[i % 3], x);
        hi[i % 3] = Math.max(hi[i % 3], x);
      });
      const c = lo.map((l, i) => (l + hi[i]) / 2);
      let m = 0;
      for (let i = 0; i < p.length; i += 3)
        m = Math.max(m, Math.hypot(p[i] - c[0], p[i + 1] - c[1], p[i + 2] - c[2]));
      for (let i = 0; i < p.length; i++) p[i] = ((p[i] - c[i % 3]) * 0.5) / m;
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute("data", new T.Float32BufferAttribute(this.d, 4));
      g.setIndex(this.i);
      return g;
    }
  }
  const GA = 2.39996;
  const floret = (g, x, y, z, s, n, k = 0) => {
    const q = rnd(6);
    for (let i = 0; i < n; i++)
      g.petal({
        az: q + (i * 6.283) / n,
        L: s,
        W: s * 0.42,
        a0: 0.7,
        a1: 1.5,
        r0: 0.004,
        y0: y,
        ox: x,
        oz: z,
        t: 5,
        nu: 2,
        nv: 3,
        kind: k,
        layer: 0.9,
      });
  };
  const disc = (g, r, n, h, y = 0) => {
    for (let i = 0; i < n; i++) {
      const t = Math.sqrt(i / n),
        a = i * GA;
      g.petal({
        az: a,
        ox: Math.sin(a) * r * t,
        oz: Math.cos(a) * r * t,
        y0: y + h * (1 - t * t) * 0.5,
        r0: 0,
        L: h,
        W: 0.024,
        a0: 0.1,
        a1: 0.5 * t + 0.2,
        nu: 1,
        nv: 2,
        kind: 1,
        layer: 1 - t * 0.5,
      });
    }
  };
  const S = {
    rose(g) {
      const n = 38;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        g.petal({
          az: i * GA + rnd(0.3),
          L: mix(0.3, 0.56, t),
          W: mix(0.13, 0.34, t),
          r0: mix(0.0, 0.06, t),
          y0: mix(0.1, -0.02, t),
          a0: mix(0.12, 0.95, t ** 1.3),
          a1: mix(-0.25, 1.75, t ** 1.1),
          cup: mix(0.1, 0.28, t),
          ruf: 0.028 * t,
          rf: 3,
          b: 0.45,
          t: 5,
          wrap: mix(1, 0.45, t),
          layer: t,
          notch: 0.04,
          nu: 8,
          nv: 10,
        });
      }
    },
    peony(g) {
      for (let i = 0; i < 64; i++) {
        const t = i / 63;
        g.petal({
          az: i * GA + rnd(0.6),
          L: mix(0.3, 0.56, t) * rnd(0.9, 1.1),
          W: mix(0.1, 0.27, t),
          r0: mix(0, 0.05, t),
          y0: mix(0.06, -0.02, t),
          a0: mix(0.1, 1.05, t),
          a1: mix(-0.1, 1.25, t) + rnd(-0.2, 0.2),
          cup: mix(0.2, 0.42, t),
          ruf: mix(0.03, 0.03, t),
          rf: 3.6,
          b: 0.6,
          t: 6,
          wrap: 0.5,
          layer: t,
          notch: 0.1,
          nu: 9,
          nv: 8,
        });
      }
    },
    ranunc(g) {
      for (let i = 0; i < 66; i++) {
        const t = i / 65;
        g.petal({
          az: i * GA,
          L: mix(0.16, 0.5, t),
          W: mix(0.07, 0.23, t),
          r0: mix(0, 0.07, t),
          y0: mix(0.16, -0.02, t),
          a0: mix(0.25, 1.25, t),
          a1: mix(-0.7, 0.75, t ** 1.4),
          cup: 0.3,
          ruf: 0.01,
          b: 0.5,
          t: 5,
          wrap: 0.8,
          layer: t,
          nu: 6,
          nv: 8,
        });
      }
    },
    marigold(g) {
      for (let i = 0; i < 150; i++) {
        const t = i / 149;
        g.petal({
          az: i * GA + rnd(0.4),
          L: mix(0.2, 0.44, t) * rnd(0.9, 1.1),
          W: mix(0.06, 0.12, t),
          r0: 0.02,
          y0: mix(0.12, -0.08, t),
          a0: mix(0.0, 1.3, t),
          a1: mix(-0.35, 1.85, t),
          cup: -0.2,
          ruf: 0.045,
          rf: 3.4,
          b: 0.7,
          t: 5,
          layer: mix(0.35, 1, t),
          notch: 0.05,
          nu: 6,
          nv: 6,
        });
      }
    },
    cosmos(g) {
      for (let i = 0; i < 8; i++)
        g.petal({
          az: (i * 6.283) / 8 + rnd(-0.08, 0.08),
          L: 0.5,
          W: 0.205,
          a0: 1.05,
          a1: 1.6 + rnd(-0.2, 0.2),
          cup: 0.12,
          ruf: 0.018,
          rf: 9,
          b: 0.75,
          t: 7,
          notch: 0.09,
          layer: 0.7 + 0.3 * (i % 2),
          y0: (i % 2) * 0.012,
          nu: 10,
          nv: 8,
        });
      disc(g, 0.085, 70, 0.05, 0.02);
    },
    lily(g) {
      for (let i = 0; i < 6; i++)
        g.petal({
          az: (i * 6.283) / 6,
          L: 0.68,
          W: i % 2 ? 0.15 : 0.115,
          a0: 0.35,
          a1: 2.15,
          cup: 0.35,
          ruf: 0.02,
          rf: 5,
          b: 0.7,
          t: 2.3,
          layer: i % 2 ? 1 : 0.8,
          y0: (i % 2) * 0.01,
          nu: 8,
          nv: 12,
        });
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.5;
        g.petal({ az: a, L: 0.4, W: 0.007, a0: 0.2, a1: 0.65, t: 20, nu: 1, nv: 5, kind: 2 });
        const q = 0.165;
        g.petal({
          az: a + 1.57,
          ox: Math.sin(a) * q,
          oz: Math.cos(a) * q,
          y0: 0.355,
          L: 0.07,
          W: 0.016,
          a0: 1.2,
          a1: 1.9,
          t: 3,
          nu: 2,
          nv: 3,
          kind: 1,
        });
      }
    },
    tulip(g) {
      for (let i = 0; i < 9; i++) {
        const t = i < 3 ? 0.25 : i < 6 ? 0.65 : 1;
        g.petal({
          az: i * 2.094 + (i > 2 && i < 6 ? 1.05 : 0) + (i > 5 ? 0.5 : 0),
          L: 0.62 + 0.05 * t,
          W: 0.27,
          r0: 0.03,
          a0: mix(0.75, 1.0, t),
          a1: mix(-0.45, 0.1, t),
          cup: 0.15,
          ruf: 0.012,
          b: 0.45,
          t: 3.6,
          wrap: 0.75,
          layer: t,
          nu: 8,
          nv: 9,
        });
      }
    },
    daisy(g) {
      for (let i = 0; i < 26; i++)
        g.petal({
          az: (i * 6.283) / 13 + (i > 12 ? 0.24 : 0) + rnd(-0.05, 0.05),
          L: 0.46 * rnd(0.93, 1.05),
          W: 0.06,
          a0: 1.15,
          a1: 1.65 + rnd(-0.12, 0.12),
          cup: 0.2,
          b: 0.4,
          t: 6,
          y0: i > 12 ? 0.012 : 0,
          layer: i > 12 ? 1 : 0.75,
          nu: 3,
          nv: 5,
        });
      disc(g, 0.12, 110, 0.05, 0.02);
    },
    poppy(g) {
      for (let i = 0; i < 6; i++) {
        const t = i < 3 ? 1 : 0.5;
        g.petal({
          az: i * 2.094 + (i < 3 ? 0 : 1.05),
          L: 0.5,
          W: 0.34,
          a0: mix(0.7, 1.05, t),
          a1: mix(0.95, 1.35, t),
          cup: 0.25,
          ruf: 0.05,
          rf: 6,
          b: 0.5,
          t: 6,
          wrap: 0.4,
          layer: t,
          nu: 10,
          nv: 8,
        });
      }
      disc(g, 0.07, 60, 0.09, 0.02);
    },
    corn(g) {
      for (let i = 0; i < 46; i++) {
        const t = i / 45;
        g.petal({
          az: i * GA,
          L: mix(0.2, 0.46, t),
          W: mix(0.03, 0.085, t),
          a0: mix(0.1, 1.0, t),
          a1: mix(0.2, 1.5, t),
          cup: 0.4,
          ruf: 0.06,
          rf: 9,
          b: 1.3,
          t: 14,
          notch: 0.3,
          layer: mix(0.3, 1, t),
          nu: 4,
          nv: 5,
        });
      }
    },
    lavender(g) {
      g.petal({ L: 1.1, W: 0.008, a0: 0, a1: 0.06, t: 30, nu: 1, nv: 6, kind: 3 });
      for (let k = 0; k < 16; k++)
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047 + k * 0.5,
            y = 0.34 + k * 0.05,
            s = 0.055 * (1 - k / 22);
          g.petal({
            az: a,
            y0: y,
            L: s * 1.7,
            W: s * 0.62,
            a0: 0.5,
            a1: 1.2,
            r0: 0.012,
            cup: 0.4,
            t: 4,
            nu: 2,
            nv: 3,
            layer: rnd(0.6, 1),
          });
        }
    },
    gyps(g) {
      for (let i = 0; i < 30; i++) {
        const a = i * GA,
          r = 0.46 * Math.sqrt(i / 30) + 0.02,
          y = 0.62 + 0.2 * Math.sqrt(1 - r * r * 3.4) + rnd(-0.07, 0.07);
        const l = Math.hypot(r, y);
        g.petal({
          az: a,
          L: l,
          W: 0.005,
          a0: Math.atan2(r, y) * 0.6,
          a1: Math.atan2(r, y) * 1.35,
          r0: 0,
          t: 30,
          nu: 1,
          nv: 4,
          kind: 3,
        });
        for (let q = 0; q < 2; q++)
          floret(
            g,
            Math.sin(a) * r + rnd(-0.05, 0.05),
            y + rnd(-0.03, 0.04),
            Math.cos(a) * r + rnd(-0.05, 0.05),
            0.05,
            5,
          );
      }
    },
    leaf(g) {
      for (let i = 0; i < 13; i++) {
        const t = i / 12;
        g.petal({
          az: i * GA,
          L: mix(0.36, 0.5, t),
          W: 0.13,
          r0: 0.02,
          y0: mix(0.38, 0, t),
          a0: mix(0.3, 0.9, t),
          a1: mix(0.8, 1.7, t),
          cup: 0.3,
          ruf: 0.02,
          b: 0.7,
          t: 2.4,
          kind: 3,
          layer: mix(1, 0.6, t),
          nu: 4,
          nv: 6,
        });
      }
    },
    fern(g) {
      for (let f = 0; f < 5; f++) {
        const a = f * 1.256 + rnd(0.5);
        for (let k = 1; k < 17; k++)
          for (const s of [-1, 1]) {
            const v = k / 17,
              r = 0.55 * v,
              y = 0.5 * v * (1.5 - v);
            const q = 0.17 * Math.sin(v * 2.6 + 0.4) * (1 - v * 0.55);
            g.petal({
              az: a + s * 1.25,
              ox: Math.sin(a) * r,
              oz: Math.cos(a) * r,
              y0: y,
              r0: 0,
              L: q,
              W: 0.021,
              a0: 1.35,
              a1: 1.75,
              t: 3,
              b: 0.4,
              nu: 2,
              nv: 3,
              kind: 3,
              layer: 1,
            });
          }
      }
    },
    tuft(g) {
      for (let i = 0; i < 44; i++) {
        const a = rnd(6.28),
          r = rnd(0.14);
        g.petal({
          az: a,
          ox: rnd(-0.2, 0.2),
          oz: rnd(-0.2, 0.2),
          r0: r,
          L: rnd(0.5, 1),
          W: 0.014,
          a0: rnd(0.3),
          a1: rnd(0.3, 1.2),
          t: 2,
          b: 0.1,
          nu: 1,
          nv: 5,
          kind: 3,
          layer: rnd(0.6, 1),
        });
      }
    },
  };
  const geos = {};
  for (const k in S) {
    const g = new Geo();
    S[k](g);
    geos[k] = g.done();
  }
  // species, deep colour, body colour, edge colour, upright?, size
  const K = [
    ["rose", "#2c0008", "#98061a", "#e0303f", 0, 1],
    ["rose", "#b02a5a", "#f07aa0", "#ffc3d2", 0, 1],
    ["peony", "#d9487e", "#f99abb", "#ffe0e6", 0, 1.2],
    ["peony", "#e58a8a", "#ffd0c6", "#fff4ec", 0, 1.15],
    ["ranunc", "#d2420e", "#ff8a4a", "#ffc592", 0, 0.9],
    ["ranunc", "#d98a06", "#ffc928", "#fff08c", 0, 0.85],
    ["marigold", "#b93500", "#ff7a08", "#ffb02e", 0, 0.95],
    ["cosmos", "#8e0c4e", "#e0307e", "#f777ac", 0, 0.95],
    ["cosmos", "#d9709c", "#ffd9e6", "#ffffff", 0, 0.9],
    ["lily", "#b9c46a", "#fff3ec", "#ffffff", 0, 1.25],
    ["tulip", "#d0543a", "#ff7f72", "#ffc0ac", 1, 0.85],
    ["daisy", "#dfe0c8", "#ffffff", "#ffffff", 0, 0.75],
    ["lavender", "#4a2a9a", "#8a63dc", "#c3a4ff", 1, 1.15],
    ["corn", "#1b2aa8", "#4a6cf0", "#9ab4ff", 0, 0.7],
    ["poppy", "#4a0203", "#c81c0e", "#f45a34", 0, 0.95],
    ["gyps", "#e4e8d8", "#ffffff", "#ffffff", 1, 1.1],
    ["rose", "#e0683a", "#ffb083", "#ffe2c4", 0, 1],
    ["leaf", "#12381a", "#3f7a2c", "#86b04a", 1, 1.1],
    ["fern", "#1c4a18", "#57902c", "#a4c856", 1, 1.25],
    ["tuft", "#24481a", "#6f9a36", "#c2cc66", 1, 1.2],
  ].map((k) => ({ g: k[0], a: lin(k[1]), b: lin(k[2]), c: lin(k[3]), up: k[4], s: k[5] }));

  // what each flower is called and what it traditionally stands for
  const INFO = [
    ["Red rose", "Love"],
    ["Pink rose", "Gratitude and admiration"],
    ["Pink peony", "Good fortune and a happy marriage"],
    ["Blush peony", "Bashfulness"],
    ["Orange ranunculus", "Charm"],
    ["Yellow ranunculus", "Cheerfulness"],
    ["Marigold", "Warmth and remembrance"],
    ["Pink cosmos", "Harmony"],
    ["Pale cosmos", "Peace"],
    ["White lily", "Purity and devotion"],
    ["Coral tulip", "A declaration of love"],
    ["Daisy", "Innocence and new beginnings"],
    ["Lavender", "Calm and devotion"],
    ["Cornflower", "Delicacy and hope"],
    ["Poppy", "Remembrance"],
    ["Baby's breath", "Everlasting love"],
    ["Peach rose", "Sincerity"],
  ];
  K.forEach((k, i) => {
    if (INFO[i]) {
      k.name = INFO[i][0];
      k.means = INFO[i][1];
    }
  });
  return { geos, K, rnd, mix, cl, ss, lin };
})();
