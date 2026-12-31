'use strict';
// Mapa z dlaždic pro dotyk: tažení, přiblížení dvěma prsty, trasa se šipkami a poloha.
const ZTM = (z, x, y) => `https://ags.cuzk.gov.cz/arcgis1/rest/services/ZTM_WM/MapServer/tile/${z}/${y}/${x}`, OSM = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const svet = (lat, lon) => { const f = Math.sin(lat * Math.PI / 180); return [lon / 360 + .5, .5 - Math.log((1 + f) / (1 - f)) / (4 * Math.PI)]; };
class Mapa {
  constructor(el, naTah) {
    this.el = el; this.naTah = naTah; this.x = this.y = .5; this.z = 13; this.u = 0; this.topo = false; this.dlaz = new Map(); this.okraj = [0, 0, 0, 0];
    el.innerHTML = '<div class="v"><div class="dl"></div><svg><g></g></svg><div class="bd"></div></div><svg class="ja"><g></g></svg>'; this.v = el.firstChild; [this.dl, this.svg, this.bd] = this.v.children; this.g = this.svg.firstChild; this.jaG = el.lastChild.firstChild;
    const p = new Map(); let min = null;
    const stav = () => { const a = [...p.values()], r = el.getBoundingClientRect(), x = a.reduce((s, q) => s + q[0], 0) / a.length - r.left, y = a.reduce((s, q) => s + q[1], 0) / a.length - r.top; return { x, y, d: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0 }; };
    el.addEventListener('pointerdown', e => { p.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch {} min = stav(); });
    el.addEventListener('pointermove', e => {
      if (!p.has(e.pointerId)) return; p.set(e.pointerId, [e.clientX, e.clientY]); const n = stav(); if (Math.hypot(n.x - min.x, n.y - min.y) < 1 && n.d === min.d) return;
      this.stop(); const [tx, ty] = this.otoc(n.x - min.x, n.y - min.y, 1); this.x -= tx / this.s; this.y -= ty / this.s; if (n.d && min.d) this.priblizK(this.z + Math.log2(n.d / min.d), n.x, n.y); min = n; this.kresli(); this.naTah?.();
    });
    const konec = e => { p.delete(e.pointerId); if (p.size) min = stav(); }; el.addEventListener('pointerup', konec); el.addEventListener('pointercancel', konec);
    el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); this.stop(); this.priblizK(this.z - e.deltaY / 300, e.clientX - r.left, e.clientY - r.top); this.kresli(); this.naTah?.(); }, { passive: false });
    new ResizeObserver(() => { if (el.clientWidth) { this.zmena?.(); this.kresli(); } }).observe(el);
  }
  /// Když základní mapa nejde načíst (slabý signál), na minutu ji nahradí stažená turistická.
  get jeTopo() { return this.topo || Date.now() < (this.nouze || 0); }
  vypadek() { if (this.jeTopo) return; this.nouze = Date.now() + 60000; this.kresli(); this.naZdroj?.(); }
  get s() { return 256 * 2 ** this.z; }
  priblizK(z, px, py) { z = Math.max(5, Math.min(18, z)); const [dx, dy] = this.otoc(px - this.el.clientWidth / 2, py - this.el.clientHeight / 2, 1), a = this.s; this.z = z; this.x += dx / a - dx / this.s; this.y += dy / a - dy / this.s; }
  /// Mapa se kreslí severem nahoru a hotová se natočí o `u` stupňů; k = 1 z displeje do mapy, −1 z mapy na displej.
  otoc(x, y, k) { const a = this.u * k * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  naDisplej(b) { const w = this.el.clientWidth / 2, h = this.el.clientHeight / 2, [x, y] = this.naPlochu(b), [a, c] = this.otoc(x - w, y - h, -1); return [a + w, c + h]; }
  naPlochu(b) { const [x, y] = svet(b[0], b[1]); return [(x - this.x) * this.s + this.el.clientWidth / 2, (y - this.y) * this.s + this.el.clientHeight / 2]; }
  stop() { cancelAnimationFrame(this.anim); }
  /// Střed na bod uvnitř volné části okna (okraj: nahoře, vpravo, dole, vlevo).
  cil(sx, sy, z, niz = 0) { const s = 256 * 2 ** z, [n, p, d, l] = this.okraj, [x, y] = this.otoc((l - p) / 2, (n - d) / 2 + niz * (this.el.clientHeight - n - d), 1); return [sx - x / s, sy - y / s, z]; }
  jdi([x, y, z], plynule, uhel = this.u) {
    this.stop(); if (!plynule || document.hidden) { [this.x, this.y, this.z] = [x, y, z]; this.kresli(); return; } const u0 = this.u, u1 = Bod.uhel(this.u, uhel);
    const od = [this.x, this.y, this.z], t0 = performance.now(), k = t => { const u = Math.min(1, (t - t0) / 450), e = 1 - (1 - u) ** 3; [this.x, this.y, this.z] = [od[0] + (x - od[0]) * e, od[1] + (y - od[1]) * e, od[2] + (z - od[2]) * e]; this.u = u < 1 ? u0 + u1 * e : uhel; this.posun(); if (u < 1) this.anim = requestAnimationFrame(k); }; this.anim = requestAnimationFrame(k);
  }
  /// Přiblížení, při kterém je na šířku volné části okna vidět tolik metrů.
  proSirku(lat, metru) { const [n, p, d, l] = this.okraj, w = Math.min(this.el.clientWidth - l - p, this.el.clientHeight - n - d); return Math.max(9, Math.min(this.jeTopo ? 17 : 18, Math.log2(Math.max(60, w) * 40075016 * Math.cos(lat * Math.PI / 180) / metru / 256))); }
  /// Kamera dojíždí za polohou; `k` a `kz` říkají, jaký díl cesty ujede v tomhle snímku.
  sleduj(b, metru, k, kz, uhel = 0, niz = 0) {
    this.stop(); this.z += (this.proSirku(b[0], metru) - this.z) * kz; const [cx, cy] = this.cil(...svet(b[0], b[1]), this.z, niz), dx = cx - this.x, dy = cy - this.y;
    // Otáčí se kolem polohy, ne kolem středu okna.
    const [px, py] = this.otoc(dx * this.s, dy * this.s, -1); this.u += Bod.uhel(this.u, uhel) * kz; this.u = Bod.uhel(0, this.u); const [x, y] = this.cil(...svet(b[0], b[1]), this.z, niz), [zx, zy] = this.otoc(px * (1 - k), py * (1 - k), 1); this.x = x - zx / this.s; this.y = y - zy / this.s; this.posun();
  }
  /// Mezi celými překresleními se hotová mapa jen posouvá a zvětšuje, aby byl pohyb plynulý a šetřil baterii.
  posun() {
    const a = this.kotva, w = this.el.clientWidth / 2, h = this.el.clientHeight / 2; if (!a) return this.kresli();
    const k = 2 ** (this.z - a[2]), x = (a[0] - this.x) * this.s, y = (a[1] - this.y) * this.s; if (this.u && !a[3] || Math.abs(this.z - a[2]) > .2 || Math.abs(x) > 90 || Math.abs(y) > 90) return this.kresli();
    this.poloz(x, y, k); this.kresliJa();
  }
  poloz(x, y, k) {
    const w = this.el.clientWidth / 2, h = this.el.clientHeight / 2; this.v.style.transform = `translate(${w}px,${h}px) rotate(${(-this.u).toFixed(2)}deg) translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${k.toFixed(5)}) translate(${-w}px,${-h}px)`;
    // Značky a jejich názvy zůstávají vodorovně.
    const u = this.u.toFixed(1); if (u !== this.uS) { this.uS = u; this.bd.style.setProperty('--u', u + 'deg'); this.naOtoceni?.(this.u); }
  }
  kresliJa() {
    let s = ''; if (this.ja) { const [x, y] = this.naDisplej(this.ja); s = `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><circle r="${Math.max(30, this.presnost >= 60 ? this.presnost * this.s / (40075016 * Math.cos(this.ja[0] * Math.PI / 180)) : 0).toFixed(0)}" fill="#17323F" opacity=".16"/><path transform="rotate(${((this.smer || 0) - this.u).toFixed(1)})" d="M0-23L16 16 0 8-16 16z" fill="#17323F" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></g>`; }
    if (s !== this.jaS) this.jaG.innerHTML = this.jaS = s;
  }
  ukaz(body, plynule) {
    let a = 2, b = -1, c = 2, d = -1; for (const q of body) { const [x, y] = svet(q[0], q[1]); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
    const [n, p, o, l] = this.okraj, w = this.el.clientWidth - l - p, h = this.el.clientHeight - n - o; if (w < 40 || h < 40) return;
    // Celá trasa se ukazuje severem nahoru.
    const u = this.u; this.u = 0; const cil = this.cil((a + b) / 2, (c + d) / 2, Math.min(16.5, Math.log2(Math.min(w / Math.max(1e-9, b - a), h / Math.max(1e-9, d - c)) / 256))); if (plynule && !document.hidden) this.u = u; this.jdi(cil, plynule, 0);
  }
  nastav(o) { Object.assign(this, o); if (o.mista) { this.bd.innerHTML = ''; this.prvky = o.mista.map(m => { const e = document.createElement('div'); e.className = 'bod ' + (m.typ || ''); e.innerHTML = ikona(m.druh); if (m.nazev) { const s = document.createElement('span'); s.textContent = m.nazev; e.append(s); } this.bd.append(e); return e; }); } this.kresli(); }
  cesta(p) { let d = '', a, b; p.forEach(([x, y], i) => { if (i && i < p.length - 1 && Math.abs(x - a) + Math.abs(y - b) < 2) return; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); a = x; b = y; }); return d; }
  sipky(p, mam = []) {
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const cel = s[s.length - 1], w = this.el.clientWidth, h = this.el.clientHeight; if (p.length < 2 || cel < 40) return '';
    let j = 0; const bod = x => { while (j > 0 && s[j] > x) j--; while (j < p.length - 2 && s[j + 1] < x) j++; const d = s[j + 1] - s[j], u = d ? Math.min(1, Math.max(0, (x - s[j]) / d)) : 0; return [p[j][0] + (p[j + 1][0] - p[j][0]) * u, p[j][1] + (p[j + 1][1] - p[j][1]) * u]; };
    // Kde vede cesta tam i zpět souběžně, šipky přes sebe nejdou.
    let v = ''; for (let x = cel % 115 / 2 + 20; x < cel; x += 115) { const [mx, my] = bod(x); if (Math.hypot(mx - w / 2, my - h / 2) > Math.hypot(w, h) / 2 + 110) continue; const a = bod(x - 8), c = bod(x + 8); if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 6 || mam.some(q => Math.hypot(q[0] - mx, q[1] - my) < 34)) continue; mam.push([mx, my]); v += `<path d="M12 0L-9 10-5 0-9-10z" transform="translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${(Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / Math.PI).toFixed(0)})" fill="#17323F" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`; } return v;
  }
  kresli() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w) return; this.kotva = [this.x, this.y, this.z, !!this.u]; this.poloz(0, 0, 1);
    // Natočená mapa musí zakrýt i rohy okna.
    const R = Math.hypot(w, h) / 2, O = 100 + (this.u ? R - w / 2 : 0), Q = 100 + (this.u ? R - h / 2 : 0);
    // Na jemném displeji se berou podrobnější dlaždice a zmenší se, aby byly ostré.
    const tz = Math.max(5, Math.min(this.jeTopo ? 16 : 18, Math.round(this.z + (devicePixelRatio > 1 ? .45 : 0)))), v = this.s / 2 ** tz, n = 2 ** tz, lx = this.x * this.s - w / 2, ly = this.y * this.s - h / 2, chci = new Set();
    for (let i = Math.floor((lx - O) / v); i <= (lx + w + O) / v; i++) for (let j = Math.floor((ly - Q) / v); j <= (ly + h + Q) / v; j++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue; const k = `${this.jeTopo ? 't' : 'o'}/${tz}/${i}/${j}`; chci.add(k); let t = this.dlaz.get(k);
      if (!t) { t = new Image(); t.alt = ''; t.draggable = false; t.crossOrigin = 'anonymous'; t.onload = () => { t.hotovo = true; this.uklid(); }; t.onerror = () => { t.style.visibility = 'hidden'; t.hotovo = true; t.chyba = true; if (k[0] === 'o') this.vypadek(); }; if (k[0] === 'o') setTimeout(() => { if (!t.hotovo && t.isConnected) this.vypadek(); }, 7000); t.src = (this.jeTopo ? ZTM : OSM)(tz, i, j); t.p = [tz, i, j]; this.dlaz.set(k, t); this.dl.append(t); }
    }
    this.chci = chci;
    for (const [, t] of this.dlaz) { const [z, i, j] = t.p, q = this.s / 2 ** z; t.style.cssText = `width:${q + .6}px;height:${q + .6}px;transform:translate(${i * q - lx}px,${j * q - ly}px);z-index:${z === tz ? 2 : 1};${t.chyba ? 'visibility:hidden' : ''}`; }
    this.uklid(); let s = '';
    const cara = (d, c, l, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${l}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
    if (this.usla?.length > 1) { const d = this.cesta(this.usla.map(b => this.naPlochu(b))); s += cara(d, '#fff', 11) + cara(d, '#8097A3', 6); }
    if (this.trasa?.length > 1) { const p = this.trasa.map(b => this.naPlochu(b)), d = this.cesta(p), o = this.odbocka?.map(b => this.naPlochu(b)), l = this.siroka ? 3 : 0; s += cara(d, '#fff', 11 + l) + cara(d, '#D2351D', 6 + l) + this.sipky(this.obrat ? p.slice(0, this.obrat + 1) : p, o ? o.filter((_, i) => !(i % 3)) : []);
      // Nejbližší odbočka: tlustá šipka přesně tudy, kudy se jde.
      if (o) { const n = o.length - 1, u = Math.atan2(o[n][1] - o[n - 2][1], o[n][0] - o[n - 2][0]) * 180 / Math.PI, t = 'M' + o.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L'), hrot = x => `<path d="M20 0L-6 17V-17z" transform="translate(${o[n][0].toFixed(1)} ${o[n][1].toFixed(1)}) rotate(${u.toFixed(0)})" fill="#17323F" ${x} stroke-linejoin="round"/>`; s += cara(t, '#fff', 20) + hrot('stroke="#fff" stroke-width="9"') + cara(t, '#17323F', 12) + hrot('stroke="#17323F" stroke-width="2"'); } }
    if (this.navrat) s += cara(this.cesta(this.navrat.map(b => this.naPlochu(b))), '#17323F', 5, 'stroke-dasharray=".1 11"');
    this.g.innerHTML = s; this.kresliJa();
    (this.mista || []).forEach((m, i) => { const [x, y] = this.naPlochu(m.bod); this.prvky[i].style.transform = `translate(${x}px,${y}px) rotate(var(--u,0deg))`; });
  }
  /// Staré dlaždice zůstanou vidět, dokud se nenačtou nové.
  uklid() { if (!this.chci || [...this.chci].some(k => !this.dlaz.get(k)?.hotovo)) { if (this.dlaz.size < 160) return; } for (const [k, t] of this.dlaz) if (!this.chci.has(k)) { t.remove(); this.dlaz.delete(k); } }
}
