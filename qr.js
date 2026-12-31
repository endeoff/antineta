'use strict';
// Čtečka QR kódu z obrázku. Vlastní, protože Safari žádnou nemá; kód výletu je hustý, proto se rovná podle všech zaměřovacích značek.
const Qr = (() => {
  const NA_BLOK = ['7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30', '10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28', '13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30', '17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30'].map(s => s.split(',').map(Number));
  const BLOKU = ['1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25', '1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49', '1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68', '1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81'].map(s => s.split(',').map(Number));
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11D; }
  const krat = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0, deleno = (a, b) => a ? EXP[LOG[a] + 255 - LOG[b]] : 0;
  const zarovnani = v => { if (v < 2) return []; const n = Math.floor(v / 7) + 2, k = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6]; for (let i = n - 2; i >= 0; i--) r.push(v * 4 + 10 - i * k); return r; };

  /// Opraví blok na místě; false, když je chyb moc.
  function oprav(b, ec) {
    const syn = [], dosad = (p, x) => { let r = 0; for (let i = p.length - 1; i >= 0; i--) r = krat(r, x) ^ p[i]; return r; }; let vada = 0;
    for (let i = 0; i < ec; i++) { let r = 0; for (const x of b) r = krat(r, EXP[i]) ^ x; syn.push(r); vada |= r; } if (!vada) return true;
    let c = [1], p = [1], l = 0, m = 1, bb = 1;
    for (let n = 0; n < ec; n++) { let d = syn[n]; for (let i = 1; i <= l; i++) d ^= krat(c[i] || 0, syn[n - i]); if (!d) { m++; continue; } const t = c.slice(), k = deleno(d, bb); for (let i = 0; i < p.length; i++) c[i + m] = (c[i + m] || 0) ^ krat(k, p[i]); for (let i = 0; i < c.length; i++) c[i] ||= 0; if (2 * l <= n) { l = n + 1 - l; p = t; bb = d; m = 1; } else m++; }
    if (l > ec / 2) return false;
    const om = Array(ec).fill(0); for (let i = 0; i < ec; i++) for (let j = 0; j <= i && j < c.length; j++) om[i] ^= krat(c[j], syn[i - j]);
    const der = c.map((x, i) => i % 2 ? x : 0).slice(1); let nalez = 0;
    for (let i = 0; i < b.length; i++) { const x = EXP[(255 - (b.length - 1 - i) % 255) % 255]; if (dosad(c, x)) continue; const d = dosad(der, x); if (!d) return false; nalez++; b[i] ^= krat(EXP[(b.length - 1 - i) % 255], deleno(dosad(om, x), d)); }
    return nalez === l;
  }
  function format(cti, n) {
    const a = [], b = []; for (let i = 0; i <= 5; i++) a.push(cti(8, i)); a.push(cti(8, 7), cti(8, 8), cti(7, 8)); for (let i = 9; i < 15; i++) a.push(cti(14 - i, 8));
    for (let i = 0; i < 8; i++) b.push(cti(n - 1 - i, 8)); for (let i = 8; i < 15; i++) b.push(cti(8, n - 15 + i)); let nej = 4, r = null;
    for (let d = 0; d < 32; d++) { let z = d; for (let i = 0; i < 10; i++) z = z << 1 ^ (z >> 9) * 0x537; const k = (d << 10 | z) ^ 0x5412; for (const s of [a, b]) { let h = 0; for (let i = 0; i < 15; i++) h += (k >> i & 1) !== s[i]; if (h < nej) { nej = h; r = d; } } }
    return r == null ? null : { uroven: [1, 0, 3, 2][r >> 3], maska: r & 7 };
  }
  const MASKY = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  function text(cti, n) {
    const v = (n - 17) / 4, f = format(cti, n); if (!f) return null; const zak = new Uint8Array(n * n), obd = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) zak[j * n + i] = 1; };
    obd(0, 0, 9, 9); obd(n - 8, 0, 8, 9); obd(0, n - 8, 9, 8); obd(6, 0, 1, n); obd(0, 6, n, 1); if (v > 6) { obd(n - 11, 0, 3, 6); obd(0, n - 11, 6, 3); }
    const z = zarovnani(v), q = z.length - 1; z.forEach((x, i) => z.forEach((y, j) => { if (!(i === 0 && j === 0 || i === 0 && j === q || i === q && j === 0)) obd(x - 2, y - 2, 5, 5); }));
    const kody = []; let bity = 0, k = 0; const maska = MASKY[f.maska];
    for (let p = n - 1; p > 0; p -= 2) { if (p === 6) p = 5; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = p - j, y = (p + 1 & 2) === 0 ? n - 1 - i : i; if (zak[y * n + x]) continue; bity = bity << 1 | cti(x, y) ^ (maska(x, y) === 0 ? 1 : 0); if (++k === 8) { kody.push(bity & 255); bity = k = 0; } } }
    const ec = NA_BLOK[f.uroven][v - 1], bl = BLOKU[f.uroven][v - 1], kratky = Math.floor(kody.length / bl), kratkych = bl - kody.length % bl, bloky = Array.from({ length: bl }, () => []); let i = 0;
    for (let a = 0; a <= kratky - ec; a++) for (let b = 0; b < bl; b++) if (a < kratky - ec || b >= kratkych) bloky[b].push(kody[i++]);
    for (let a = 0; a < ec; a++) for (let b = 0; b < bl; b++) bloky[b].push(kody[i++]);
    const data = []; for (const b of bloky) { if (!oprav(b, ec)) return null; data.push(...b.slice(0, -ec)); }
    let m = 0; const vem = c => { let r = 0; while (c--) { r = r * 2 + (data[m >> 3] >> 7 - (m & 7) & 1); m++; } return r; }, zbyva = () => data.length * 8 - m, tr = v < 10 ? 0 : v < 27 ? 1 : 2, ZN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', out = [];
    while (zbyva() >= 4) {
      const typ = vem(4); if (!typ) break;
      if (typ === 4) { let c = vem(tr ? 16 : 8); while (c-- && zbyva() >= 8) out.push(vem(8)); }
      else if (typ === 2) { let c = vem([9, 11, 13][tr]); while (c > 0 && zbyva() > 5) { const w = c > 1 ? vem(11) : vem(6); (c > 1 ? [Math.floor(w / 45), w % 45] : [w]).forEach(o => out.push(ZN.charCodeAt(o))); c -= 2; } }
      else if (typ === 1) { let c = vem([10, 12, 14][tr]); while (c > 0 && zbyva() > 3) { const l = Math.min(3, c); for (const o of String(vem([0, 4, 7, 10][l])).padStart(l, '0')) out.push(o.charCodeAt(0)); c -= 3; } }
      else if (typ === 7) { const a = vem(8); if (a > 127) vem(a > 191 ? 16 : 8); } else return null;
    }
    return new TextDecoder().decode(new Uint8Array(out));
  }

  /// Perspektiva z dvojic [x, y, X, Y] metodou nejmenších čtverců.
  function rovina(b) {
    const M = Array.from({ length: 8 }, () => new Float64Array(9)), s = 1 / 50, S = 1 / 500, pridej = (r, c) => { for (let i = 0; i < 8; i++) { for (let j = 0; j < 8; j++) M[i][j] += r[i] * r[j]; M[i][8] += r[i] * c; } };
    for (const [x0, y0, X0, Y0] of b) { const x = x0 * s, y = y0 * s, X = X0 * S, Y = Y0 * S; pridej([x, y, 1, 0, 0, 0, -x * X, -y * X], X); pridej([0, 0, 0, x, y, 1, -x * Y, -y * Y], Y); }
    if (b.length < 4) { M[6].fill(0); M[7].fill(0); for (const r of M) r[6] = r[7] = 0; M[6][6] = M[7][7] = 1; }
    for (let i = 0; i < 8; i++) { let p = i; for (let j = i + 1; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-12) return null; for (let j = 0; j < 8; j++) if (j !== i) { const k = M[j][i] / M[i][i]; if (k) for (let l = i; l < 9; l++) M[j][l] -= k * M[i][l]; } }
    const h = M.map((r, i) => r[8] / r[i]); return (x, y) => { x *= s; y *= s; const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w / S, (h[3] * x + h[4] * y + h[5]) / w / S]; };
  }
  /// `d` jsou barvy RGBA. Vrací text kódu, nebo null.
  function cti(d, w, h) {
    const o = new Uint8Array(w * h), g = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = g[i] = d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29 >> 8;
    // Zrnění z foťáku pryč; malému kódu by vyhlazení ublížilo, proto se zkouší i bez něj.
    for (let y = 1; y < h - 1; y++) for (let i = y * w + 1; i < y * w + w - 1; i++) g[i] = (o[i] * 4 + (o[i - 1] + o[i + 1] + o[i - w] + o[i + w]) * 2 + o[i - w - 1] + o[i - w + 1] + o[i + w - 1] + o[i + w + 1]) >> 4;
    return precti(g, w, h) ?? precti(o, w, h);
  }
  function precti(g, w, h) {
    const I = new Uint32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, r = 0; x < w; x++) { r += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; }
    const o = Math.max(12, Math.round(Math.min(w, h) / 18)), mez = new Uint8Array(w * h), t = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { const a = Math.max(0, y - o) * (w + 1), b = Math.min(h, y + o + 1), c = b * (w + 1), v = b - Math.max(0, y - o); for (let x = 0; x < w; x++) { const l = Math.max(0, x - o), p = Math.min(w, x + o + 1), m = (I[c + p] - I[c + l] - I[a + p] + I[a + l]) / ((p - l) * v); mez[y * w + x] = m; t[y * w + x] = g[y * w + x] < m * .95 - 2 ? 1 : 0; } }
    const tm = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? t[y * w + x] : 0;
    // Rohové čtverce: tmavá a světlá se střídají v poměru 1 : 1 : 3 : 1 : 1.
    const pomer = r => { const c = r[0] + r[1] + r[2] + r[3] + r[4], m = c / 7; return c >= 10 && Math.abs(r[2] - 3 * m) < 1.5 * m && [0, 1, 3, 4].every(i => Math.abs(r[i] - m) < Math.max(.65 * m, 1.1)); };
    const kriz = (x, y, dx, dy, max) => { const r = [0, 0, 0, 0, 0]; let i = 0; while (tm(x - i * dx, y - i * dy) && r[2] < max) { r[2]++; i++; } for (const [q, b] of [[1, 0], [0, 1]]) while (tm(x - i * dx, y - i * dy) === b && r[q] < max) { const X = x - i * dx, Y = y - i * dy; if (X < 0 || Y < 0) break; r[q]++; i++; } const zac = r[2]; i = 1; while (tm(x + i * dx, y + i * dy) && r[2] < 2 * max) { r[2]++; i++; } for (const [q, b] of [[3, 0], [4, 1]]) while (tm(x + i * dx, y + i * dy) === b && r[q] < max) { if (x + i * dx >= w || y + i * dy >= h) break; r[q]++; i++; } return pomer(r) ? { stred: r[2] / 2 - zac + .5, m: (r[0] + r[1] + r[2] + r[3] + r[4]) / 7 } : null; };
    let rohy = [];
    for (let y = 1; y < h; y += 2) { const r = [0, 0, 0, 0, 0]; let c = 0; for (let x = 0; x <= w; x++) { const b = x < w ? t[y * w + x] : 2; if (b === c) { r[4]++; continue; } if (c === 1 && pomer(r)) { const X = Math.round(x - r[4] - r[3] - r[2] / 2), max = r[2] * 2 + 4, a = kriz(X, y, 0, 1, max); if (a) { const Y = Math.round(y + a.stred), e = kriz(X, Y, 1, 0, max); if (e && Math.abs(e.m - a.m) < .5 * Math.max(e.m, a.m)) { const px = X + e.stred, py = y + a.stred, m = (e.m + a.m) / 2, k = rohy.find(q => Math.hypot(q.x - px, q.y - py) < 2.5 * m); if (k) { k.x = (k.x * k.n + px) / (k.n + 1); k.y = (k.y * k.n + py) / (k.n + 1); k.m = (k.m * k.n + m) / (k.n + 1); k.n++; } else rohy.push({ x: px, y: py, m, n: 1 }); } } } r.shift(); r.push(1); c = b; } }
    rohy = rohy.filter(q => q.n > 1).sort((a, b) => b.n - a.n).slice(0, 8); const trojice = [], dal = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (const a of rohy) for (const b of rohy) for (const c of rohy) { if (a === b || b === c || a === c || (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0) continue; const p = dal(a, b), q = dal(a, c), u = dal(b, c), ms = [a.m, b.m, c.m], e = Math.abs(p - q) / Math.max(p, q) + Math.abs(u / Math.hypot(p, q) - 1) * 2 + (Math.max(...ms) / Math.min(...ms) - 1) * .5; if (e < 1) trojice.push([e - Math.min(a.n, 4) * .06 - Math.min(b.n, 4) * .06 - Math.min(c.n, 4) * .06, a, b, c]); }
    trojice.sort((a, b) => a[0] - b[0]);
    for (const [, a, b, c] of trojice.slice(0, 5)) {
      const odhad = (dal(a, b) / (a.m + b.m) * 2 + dal(a, c) / (a.m + c.m) * 2) / 2 + 7, v0 = Math.round((odhad - 17) / 4), rozsah = Math.max(1, Math.ceil(v0 / 9)), verze = []; for (let i = 0; i <= rozsah; i++) for (const v of i ? [v0 - i, v0 + i] : [v0]) if (v > 0 && v < 41) verze.push(v);
      const mereno = verze.flatMap(v => [0, 1].map(sikmo => ({ n: v * 4 + 17, ...rovnej(a, b, c, v * 4 + 17, sikmo) }))).sort((p, q) => q.shoda - p.shoda);
      for (const { n, f, shoda } of mereno.slice(0, 3)) { if (shoda < .7) break; const r = text((x, y) => vzorek(f, x, y), n); if (r) return r; }
    }
    return null;
    function vzorek(f, x, y) { let s = 0; for (const [u, v] of [[.5, .5], [.5, .5], [.3, .5], [.7, .5], [.5, .3], [.5, .7]]) { const [X, Y] = f(x + u, y + v), i = Math.floor(X), j = Math.floor(Y); if (i < 0 || j < 0 || i >= w || j >= h) return 0; s += g[j * w + i] - mez[j * w + i]; } return s < 0 ? 1 : 0; }
    function rovnej(a, b, c, n, sikmo) {
      const body = [[3.5, 3.5, a.x, a.y], [n - 3.5, 3.5, b.x, b.y], [3.5, n - 3.5, c.x, c.y]]; let f = rovina(body);
      // Co je dál od foťáku, je menší: z velikosti rohů se odhadne naklonění.
      if (sikmo) { const p = (a.m / b.m) ** (2 / 3), q = (a.m / c.m) ** (2 / 3), k = n - 7; f = (x, y) => { x = (x - 3.5) / k; y = (y - 3.5) / k; const w = 1 + x * (p - 1) + y * (q - 1); return [(a.x + x * (b.x * p - a.x) + y * (c.x * q - a.x)) / w, (a.y + x * (b.y * p - a.y) + y * (c.y * q - a.y)) / w]; }; }
      const v = (n - 17) / 4, z = zarovnani(v), q = z.length - 1, znacky = [];
      z.forEach((x, i) => z.forEach((y, j) => { if (!(i === 0 && j === 0 || i === 0 && j === q || i === q && j === 0)) znacky.push([x + .5, y + .5]); })); znacky.sort((p, r) => p[0] + p[1] - r[0] - r[1]); let nasel = 0;
      // Od známých rohů dál: každá nalezená značka zpřesní odhad pro další.
      for (const [x, y] of znacky) {
        const [X, Y] = f(x, y), e = f(x + 1, y), k = f(x, y + 1), ex = e[0] - X, ey = e[1] - Y, kx = k[0] - X, ky = k[1] - Y, m = Math.hypot(ex, ey), R = Math.min(30, m * (body.length < 5 ? 4 : 2)), krok = Math.max(1, m / 4); let nej = 0, bx = 0, by = 0, pocet = 0;
        for (let dy = -R; dy <= R; dy += krok) for (let dx = -R; dx <= R; dx += krok) { let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += tm(Math.floor(X + dx + i * ex + j * kx), Math.floor(Y + dy + i * ey + j * ky)) === (Math.max(Math.abs(i), Math.abs(j)) === 1 ? 0 : 1); if (s > nej) { nej = s; bx = dx; by = dy; pocet = 1; } else if (s === nej && Math.hypot(dx - bx / pocet, dy - by / pocet) < m) { bx += dx; by += dy; pocet++; } }
        if (nej >= 23) { nasel++; body.push([x, y, X + bx / pocet, Y + by / pocet]); const g2 = body.length > (sikmo ? 5 : 3) && rovina(body); if (g2) f = g2; }
      }
      let s = 0; for (let i = 8; i < n - 8; i++) s += (vzorek(f, i, 6) === 1 - i % 2) + (vzorek(f, 6, i) === 1 - i % 2); return { f, shoda: s / (2 * (n - 16)) * .7 + (znacky.length ? nasel / znacky.length : 1) * .3 };
    }
  }
  return { cti };
})();
if (typeof module !== 'undefined') module.exports = Qr;
