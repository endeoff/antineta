'use strict';
// Výlet z QR kódu a vedení po trase. Stejná pravidla jako Jadro/Telefon.swift; bez stránky, aby šlo zkoušet.
const RAD = Math.PI / 180;
const Bod = {
  metry: (b, o) => [(b[1] - o[1]) * 111195 * Math.cos(o[0] * RAD), (b[0] - o[0]) * 111195],
  dal(a, b) { const s = Math.sin((b[0] - a[0]) * RAD / 2), t = Math.sin((b[1] - a[1]) * RAD / 2), h = s * s + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * t * t; return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h))); },
  smer(a, b) { const [x, y] = Bod.metry(b, a); return Math.atan2(x, y) / RAD; },
  uhel(a, b) { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; },
};
const DRUHY = ['hrad', 'zamek', 'zricenina', 'rozhledna', 'vyhlidka', 'vodopad', 'jeskyne', 'vrchol', 'rozcestnik', 'obec', 'parkoviste'], ZPUSOBY = ['pesky', 'trekove', 'silnicni', 'horske'];

class Vylet {
  /// body: [lat, lon, výška]; odbocky: pořadí bodů
  constructor(o) { Object.assign(this, o); let s = 0; this.m = this.body.map((b, i) => i ? s += Bod.dal(this.body[i - 1], b) : 0); this.delka = s; this.naKole = this.zpusob !== 'pesky'; }
  /// Kód může přijít odkudkoli, proto se každá hodnota kontroluje. Špatný vrátí null.
  static zKodu(k) {
    try {
      if (!/^[A-Za-z0-9_-]{16,20000}$/.test(k)) return null;
      const d = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); let i = 2;
      const chyba = () => { throw new Error('kód'); };
      const cislo = (a, b) => { let u = 0, p = 1; for (;;) { if (i >= d.length || p > 2 ** 42) chyba(); const x = d[i++]; u += (x & 127) * p; if (x < 128) break; p *= 128; } const v = u % 2 ? -(u + 1) / 2 : u / 2; if (v < a || v > b) chyba(); return v; };
      const text = () => { const n = cislo(0, 80); if (i + n > d.length) chyba(); i += n; return new TextDecoder().decode(d.subarray(i - n, i)); };
      if (d[0] !== 1 || d[1] & 0xEC) return null;
      const dny = cislo(0, 40000), sekundy = cislo(0, 2e6), stoupani = cislo(0, 30000), nazev = text(), start = text(), body = []; let n = cislo(2, 6000), p = [0, 0, 0];
      for (let j = 0; j < n; j++) { p = [p[0] + cislo(-36e6, 36e6), p[1] + cislo(-36e6, 36e6), p[2] + cislo(-20000, 20000)]; if (Math.abs(p[0]) > 85e5 || Math.abs(p[1]) > 18e6 || Math.abs(p[2]) > 1e4) chyba(); body.push([p[0] / 1e5, p[1] / 1e5, p[2]]); }
      const obrat = d[1] & 16 ? n - 1 : null; if (obrat) { body.push(...body.slice(0, -1).reverse()); n = body.length; }      // zpátky stejnou cestou
      const odbocky = []; let q = 0; for (let j = cislo(0, n); j > 0; j--) { q += cislo(0, n); if (q >= n) chyba(); odbocky.push(q); }
      const mista = []; for (let j = cislo(0, 12); j > 0; j--) { const druh = DRUHY[cislo(0, DRUHY.length - 1)], m = cislo(0, 2e6), la = cislo(-85e5, 85e5), lo = cislo(-18e6, 18e6); mista.push({ druh, m, bod: [la / 1e5, lo / 1e5], nazev: text() }); }
      const u = new Date(Date.UTC(2024, 0, 1 + dny)), v = new Vylet({ body, odbocky, mista, sekundy, stoupani, nazev, start, obrat, zpusob: ZPUSOBY[d[1] & 3], den: new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()) });
      return v.delka > 20 ? v : null;
    } catch { return null; }
  }
  bod(x) {
    x = Math.min(Math.max(0, x), this.delka); let a = 0, b = this.m.length - 1; while (b - a > 1) { const s = a + b >> 1; if (this.m[s] <= x) a = s; else b = s; }
    const d = this.m[b] - this.m[a], u = d > 0 ? (x - this.m[a]) / d : 0, p = this.body[a], q = this.body[b]; return p.map((v, i) => v + (q[i] - v) * u);
  }
  zatoceni(i) { const a = this.bod(this.m[i] - 15), b = this.bod(this.m[i] + 15); return Bod.uhel(Bod.smer(a, this.body[i]), Bod.smer(this.body[i], b)); }
  /// Nová cesta z místa, kde člověk stojí, napojená na zbytek trasy od `od` metrů. n: {body, sekundy, stoupani}
  pokracuj(n, od) {
    let i = this.m.findIndex(x => x > od + 1); if (i < 0) i = this.body.length;
    const zbytek = this.body.slice(i), body = [...n.body, ...zbytek], posun = n.body.length - i; let st = 0; for (let j = 1; j < zbytek.length; j++) st += Math.max(0, zbytek[j][2] - zbytek[j - 1][2]);
    const v = new Vylet({ ...this, body, start: '', obrat: this.obrat >= i ? this.obrat + posun : null, odbocky: [], mista: [], stoupani: n.stoupani + Math.min(st, this.stoupani), sekundy: n.sekundy + this.sekundy * Math.max(0, this.delka - od) / Math.max(1, this.delka) }), spoj = n.body.length - 1, o = new Set(this.odbocky.filter(x => x >= i).map(x => x + posun));
    let min = -99; for (let j = 1; j <= Math.min(spoj, body.length - 2); j++) if (Math.abs(v.zatoceni(j)) >= (j === spoj ? 40 : 60) && v.m[j] - min > 12) { o.add(j); min = v.m[j]; }
    const nova = v.m[spoj]; v.odbocky = [...o].sort((a, b) => a - b); v.mista = this.mista.filter(x => x.m > od).map(x => ({ ...x, m: x.m - od + nova })); return v;
  }
}

/// stav: naStart, naTrase, mimo, vCili
class Vedeni {
  constructor(v, metry = 0) { this.v = v; this.metry = metry; this.stav = metry > 0 ? 'naTrase' : 'naStart'; this.odstup = 0; this.kTrase = v.body[0]; this.venku = 0; this.stranou = 0; let s = 0; this.nahoru = v.body.map((b, i) => i ? s += Math.max(0, b[2] - v.body[i - 1][2]) : 0); }
  nejbliz(b, od, po, plynule) {
    const v = this.v; let nej = Infinity, r = null;
    for (let i = 0; i < v.body.length - 1; i++) {
      if (v.m[i + 1] < od || v.m[i] > po) continue;
      const q = Bod.metry(v.body[i + 1], v.body[i]), p = Bod.metry(b, v.body[i]), d2 = q[0] * q[0] + q[1] * q[1], l = v.m[i + 1] - v.m[i], a = l > 0 ? Math.max(0, (od - v.m[i]) / l) : 0, z = l > 0 ? Math.min(1, (po - v.m[i]) / l) : 1;
      const u = Math.min(Math.max(a, d2 > 0 ? (p[0] * q[0] + p[1] * q[1]) / d2 : 0), Math.max(a, z)), d = Math.hypot(p[0] - u * q[0], p[1] - u * q[1]), m = v.m[i] + u * l;
      // Cesta tam a zpět leží na stejném místě: přednost má pokračování vpřed a co nejblíž poslední poloze.
      const cena = d + (plynule ? m < this.metry ? (this.metry - m) * .3 : (m - this.metry) * .02 : 0); if (cena < nej - .01) { nej = cena; r = { d, m }; }
    }
    return r;
  }
  poloha(b, presnost) {
    if (this.stav === 'vCili' || !(presnost >= 0 && presnost < 150)) return;
    const mez = Math.max(35, Math.min(80, presnost * 1.5)), cel = this.v.delka; let n = this.nejbliz(b, Math.max(0, this.metry - 80), Math.min(cel, this.metry + 350), true);
    if (!n || n.d > mez) { const v = this.nejbliz(b, 0, cel); if (v) { const dal = this.nejbliz(b, Math.min(this.metry, cel), cel), c = dal && dal.d <= Math.max(mez, v.d + 10) ? dal : v; if (c.d <= mez || this.stav === 'naStart' || !n) n = c; else if (n.d > v.d + 60) n = c; } }
    if (!n) return;
    this.odstup = n.d; this.kTrase = this.v.bod(n.m); this.stranou = n.d > Math.max(18, presnost * 1.6) ? this.stranou + 1 : 0;
    if (n.d <= mez) { this.venku = 0; this.metry = n.m; this.stav = 'naTrase'; if (cel - n.m < 25 && cel > 100) { this.stav = 'vCili'; this.metry = cel; } }
    else if (this.stav !== 'naStart' && ++this.venku >= 3) this.stav = 'mimo';
  }
  /// Ještě ne úplně mimo, ale už zřetelně vedle: nejspíš minutá odbočka.
  get vedle() { return this.stav === 'naTrase' && this.stranou >= 3; }
  get zbyva() { return Math.max(0, this.v.delka - this.metry); }
  get doKopce() {
    const c = this.nahoru[this.nahoru.length - 1]; if (!c) return 0; const m = this.v.m; let i = m.length - 1; while (i > 0 && m[i] > this.metry) i--;
    const h = i + 1 < m.length ? this.nahoru[i] + (this.nahoru[i + 1] - this.nahoru[i]) * (this.metry - m[i]) / Math.max(1e-6, m[i + 1] - m[i]) : this.nahoru[i]; return this.v.stoupani * (1 - h / c);
  }
  get zbyvaSekund() { return this.v.sekundy * (this.zbyva / 4000 + this.doKopce / 300) / Math.max(.001, this.v.delka / 4000 + this.v.stoupani / 300); }
  /// Nejbližší odbočka z daného místa trasy; platí, dokud se jí neprojde. `pak` je ta, která přijde hned za ní.
  odbockaOd(x) {
    const v = this.v, p = v.odbocky.findIndex(i => v.m[i] > x - 2); if (p < 0) return null; const i = v.odbocky[p], j = v.odbocky[p + 1];
    return { poradi: p, m: v.m[i], metry: Math.max(0, v.m[i] - x), uhel: v.zatoceni(i), pak: j != null && v.m[j] - v.m[i] < (v.naKole ? 80 : 40) ? v.zatoceni(j) : null };
  }
  get odbocka() { return this.odbockaOd(this.metry); }
  static slovy(u) { const s = u < 0 ? 'doleva' : 'doprava', a = Math.abs(u); return a > 165 ? 'zpátky' : a > 125 ? 'ostře ' + s : a < 55 ? 'mírně ' + s : s; }
  static navrat(u) { const a = Math.abs(u); return a < 35 ? 'rovně' : a > 145 ? 'zpátky' : u < 0 ? 'doleva' : 'doprava'; }
}
if (typeof module !== 'undefined') module.exports = { Bod, Vylet, Vedeni };
