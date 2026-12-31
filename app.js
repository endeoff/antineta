'use strict';
// Poloha funguje jen přes zabezpečené spojení.
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.replace('https:' + location.href.slice(5));
const $ = s => document.querySelector(s), app = $('#app'), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cz = (x, d = 0) => x.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d }), km = m => cz(m / 1000, 1) + ' km', blizko = m => m < 995 ? cz(Math.round(m / (m < 100 ? 5 : 10)) * (m < 100 ? 5 : 10)) + ' m' : km(m);
const cas = s => { const m = Math.round(s / 300) * 5; return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ` ${m % 60} min` : ''); };
const obdobi = d => ['zima', 'zima', 'jaro', 'jaro', 'jaro', 'leto', 'leto', 'leto', 'podzim', 'podzim', 'podzim', 'zima'][d.getMonth()];
const pocasi = k => k < 1 ? 'jasno' : k < 2 ? 'skoro jasno' : k < 3 ? 'polojasno' : k === 45 || k === 48 ? 'mlha' : k >= 95 ? 'bouřky' : k >= 71 && k <= 77 || k === 85 || k === 86 ? 'sněžení' : k >= 51 && k <= 57 ? 'mrholení' : k >= 61 ? 'déšť' : 'zataženo';
// Všechno zůstává jen v telefonu.
const pamet = { cti(k, v) { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } }, zapis(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const S = { vylety: pamet.cti('vylety', []), kod: null, vylet: null, ved: null, ja: null, kurz: null, kompas: null, pohled: 'ja', topo: false, sever: pamet.cti('sever', false), hlaska: '', hleda: false, stazeno: null, vyrazil: null, bezPolohy: false };
let mapa, hlida = null, zamek = null, zvuk = null, stah = 0, ohlaseno = new Set(), mimoKdy = 0, zapsano = 0;

function dotaz(t, ano, ne) { const d = $('#dotaz'); d.querySelector('h2').textContent = t; const [n, a] = d.querySelectorAll('button'); n.textContent = ne; a.textContent = ano; return new Promise(r => { n.onclick = () => d.close('ne'); a.onclick = () => d.close('ano'); d.onclose = () => r(d.returnValue === 'ano'); d.returnValue = 'ne'; d.showModal(); }); }

// Kopce ve tvaru převýšení; turista stojí tam, kde je člověk.
const STROMY = [[.07, 46], [.13, 30], [.67, 48], [.73, 32], [.93, 40]];
function kopce(v) {
  const e = $('.zem'); if (!e) return; const w = e.clientWidth, h = e.clientHeight, n = 120, b = Array.from({ length: n + 1 }, (_, i) => v.bod(v.delka * i / n)[2]), a = Math.min(...b), c = Math.max(...b), y = x => 98 - 54 * (x - a) / Math.max(100, c - a);
  e.querySelectorAll('svg.k,img,.chodec').forEach(x => x.remove()); const o = obdobi(v.den), p = S.ved ? S.ved.metry / v.delka : null;
  let s = `<svg class="k" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="louka" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--l1)"/><stop offset=".35" stop-color="var(--l2)"/><stop offset=".6" stop-color="var(--zeme)"/></linearGradient></defs><path fill="url(#louka)" d="M0 ${h}${b.map((q, i) => `L${(w * i / n).toFixed(1)} ${y(q).toFixed(1)}`).join('')}L${w} ${h}z"/></svg>`;
  for (const [k, l] of STROMY) if (p == null || Math.abs(p - k) * w > 30) s = `<img src="strom-${o}.svg" alt="" style="left:${w * k - l * .22}px;top:${y(b[Math.round(k * n)]) + 4 - l}px;width:${l * .44}px;height:${l}px">` + s;
  if (p != null) s += `<div class="chodec" style="left:${Math.min(w - 44, Math.max(2, w * p - 21))}px;top:${y(b[Math.round(p * n)]) - 40}px">${ikona(v.zpusob)}</div>`;
  e.insertAdjacentHTML('afterbegin', s);
}
const zdroje = () => `<div class="zdroje"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>${mapa?.jeTopo ? '<a href="https://www.cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-sitovych-sluzeb-CUZK.aspx" target="_blank" rel="noopener">ČÚZK – on-line</a>' : ''}</div>`;
const jeOkruh = v => Bod.dal(v.body[0], v.body[v.body.length - 1]) < 60;
const body = v => [...v.mista.map(m => ({ ...m })), ...(jeOkruh(v) ? [] : [{ bod: v.body[v.body.length - 1], druh: 'vlajka', typ: 'cil' }]), { bod: v.body[0], druh: 'start', typ: 'start', nazev: v.start }];
function vzhled(o) { document.body.className = o; $('meta[name=theme-color]').content = { zima: '#6FA8D0', jaro: '#8CCBEA', leto: '#3FA2DC', podzim: '#EDBB97' }[o]; }

function uvod() {
  mapa = null; vzhled(obdobi(new Date())); app.className = 'uv';
  app.innerHTML = `<section class="uvod"><h1 class="c"><i>A</i>nti<i>neta</i></h1><p class="ch" role="status">${esc(S.hlaska)}</p><button class="velke" data-sken>Naskenovat QR kód</button>${S.vylety.map((p, i) => `<div class="vyl"><button data-i="${i}"><span>${esc(p.nazev)}</span><span>${km(p.delka)}</span></button><button class="x" data-x="${i}" aria-label="Smazat ${esc(p.nazev)}">${ikona('krizek')}</button></div>`).join('')}</section><section class="zem"></section>`;
  app.onclick = async e => { const b = e.target.closest('button'); if (!b) return; if ('sken' in b.dataset) skenuj(); else if (b.dataset.i) otevri(S.vylety[b.dataset.i].kod); else if (b.dataset.x && await dotaz('Smazat výlet?', 'Smazat', 'Nechat')) { S.vylety.splice(b.dataset.x, 1); pamet.zapis('vylety', S.vylety); uvod(); } };
  const v = { delka: 1, bod: x => [0, 0, 60 + 45 * Math.sin(x * 7) + 25 * Math.sin(x * 17)], den: new Date(), zpusob: 'pesky' }; kopce(v);
}

/// Fotoaparát v okně přes celou obrazovku; obraz zůstává v telefonu.
let skener = null;
async function skenuj() {
  if (skener) return; const ja = skener = { proud: null }, e = document.createElement('section'); e.className = 'sken'; e.innerHTML = '<video playsinline muted autoplay></video><div class="ram"></div><p role="status">Namiř na QR kód v Antinetě</p><button class="velke">Zrušit</button>'; app.append(e);
  const video = e.querySelector('video'), p = e.querySelector('p');
  ja.konec = () => { if (skener !== ja) return; skener = null; ja.proud?.getTracks().forEach(t => t.stop()); e.remove(); }; e.querySelector('button').onclick = x => { x.stopPropagation(); ja.konec(); };
  try {
    const proud = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (skener !== ja) { proud.getTracks().forEach(t => t.stop()); return; }
    ja.proud = proud; video.srcObject = proud; await video.play();
  } catch (x) { if (skener === ja) { ja.konec(); S.hlaska = x?.name === 'NotAllowedError' ? 'Povol fotoaparát v nastavení telefonu pro Safari' : 'Fotoaparát se nepodařilo zapnout'; uvod(); } return; }
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  while (skener === ja) {
    const w = video.videoWidth, h = video.videoHeight, a = Math.min(w, h), n = Math.min(a, 1080);
    if (a) {
      if (c.width !== n) c.width = c.height = n; g.drawImage(video, (w - a) / 2, (h - a) / 2, a, a, 0, 0, n, n); let t = null; try { t = Qr.cti(g.getImageData(0, 0, n, n).data, n, n); } catch {}
      if (t) { const kod = t.slice(t.indexOf('#') + 1); if (t.includes('#') && Vylet.zKodu(kod)) { ja.konec(); navigator.vibrate?.(80); otevri(kod); return; } p.textContent = 'Tenhle kód není výlet z Antinety'; }
    }
    await new Promise(r => setTimeout(r, 120));
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) skener?.konec(); });

function pred() {
  const v = S.vylet; vzhled(obdobi(v.den)); app.className = 'pred';
  app.innerHTML = `<section class="hlava"><button class="zpet" data-a="zpet">‹ Výlety</button><h1>${esc(v.nazev)}</h1><div class="c">${km(v.delka)}</div><div class="udaje"><div><small>${v.naKole ? 'Jízda' : 'Chůze'}</small><b>${cas(v.sekundy)}</b></div><div><small>Do kopce</small><b>${cz(v.stoupani)} m</b></div><div id="poc"></div></div></section><div class="mapa"></div><section class="zem"><div><p class="stah" role="status"></p><button class="velke" data-a="vyrazit">Vyrazit</button></div></section>`;
  mapa = new Mapa($('.mapa'), () => { S.pohled = 'ruka'; }); mapa.topo = !navigator.onLine; mapa.okraj = [58, 34, 100, 34]; S.pohled = 'cela'; $('.zem').insertAdjacentHTML('beforeend', zdroje());
  mapa.naZdroj = () => { $('.zdroje')?.remove(); $('.zem').insertAdjacentHTML('beforeend', zdroje()); };
  mapa.zmena = () => { if (S.pohled === 'cela') mapa.ukaz(v.body); kopce(v); }; mapa.nastav({ trasa: v.body, obrat: v.obrat, mista: body(v) }); mapa.ukaz(v.body);
  app.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'zpet') { nesleduj(); S.vylet = null; S.hlaska = ''; history.replaceState(null, '', location.pathname); uvod(); } else if (a === 'vyrazit') vyraz(); };
  stahni(v); predpoved(v); kopce(v); predem();
}
async function predpoved(v) {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${v.body[0][0].toFixed(2)}&longitude=${v.body[0][1].toFixed(2)}&daily=weather_code,temperature_2m_max&timezone=auto&forecast_days=16`), d = (await r.json()).daily, k = `${v.den.getFullYear()}-${String(v.den.getMonth() + 1).padStart(2, '0')}-${String(v.den.getDate()).padStart(2, '0')}`, i = d.time.indexOf(k);
    if (i >= 0 && S.vylet === v && $('#poc')) $('#poc').innerHTML = `<small>Počasí</small><b>${cz(Math.round(d.temperature_2m_max[i])).replace('-', '−')} °C, ${pocasi(d.weather_code[i])}</b>`;
  } catch {}
}
/// Turistická mapa kolem trasy, aby fungovala bez signálu.
function kolem(v) { const s = new Set(); for (let z = 9; z <= 16; z++) for (let m = 0; m <= v.delka; m += 120) { const [a, b] = v.bod(m), [x, y] = svet(a, b), n = 2 ** z; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) s.add(ZTM(z, Math.floor(x * n) + i, Math.floor(y * n) + j)); } return [...s]; }
async function stahni(v) {
  const ja = ++stah, e = () => ja === stah ? $('.stah') : null; S.stazeno = null; if (!('caches' in window)) return;
  try {
    const c = await caches.open('mapa'), u = kolem(v); if ((await c.keys()).length > 5000) { await caches.delete('mapa'); return stahni(v); }
    let i = 0, hotovo = 0, dobre = 0; const prace = async () => { while (i < u.length && ja === stah) { const x = u[i++]; try { if (!await c.match(x)) { const r = await fetch(x); if (!r.ok) throw 0; await c.put(x, r); } dobre++; } catch {} hotovo++; if (e()) e().textContent = `Stahuju mapu ${Math.floor(99 * hotovo / u.length)} %`; } };
    await Promise.all(Array.from({ length: 6 }, prace)); S.stazeno = dobre > u.length * .9; if (e()) e().textContent = S.stazeno ? 'Mapa stažená' : '';
  } catch { if (e()) e().textContent = ''; }
}

const SIP = { vlevo: '<path d="M18 21v-8a4 4 0 0 0-4-4H5M10 4L5 9l5 5"/>', vpravo: '<path d="M6 21v-8a4 4 0 0 1 4-4h9M14 4l5 5-5 5"/>', nahoru: '<path d="M12 20V4M6 10l6-6 6 6"/>', zpatky: '<path d="M17 21V9a5 5 0 0 0-10 0v10M3 15l4 4 4-4"/>', vlajka: '<path d="M6 21V4h12l-3 4 3 4H6"/>', hleda: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>' };
const sip = (n, u = 0) => `<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${u.toFixed(0)}deg)">${SIP[n]}</svg>`;
const uhelNavratu = () => S.ja ? Bod.uhel(S.kurz ?? 0, Bod.smer(S.ja, S.ved.kTrase)) : 0;
function karta() {
  const w = S.ved;
  if (S.bezPolohy) return [sip('hleda'), 'Poloha je vypnutá', 'Povol ji v nastavení telefonu pro Safari', 1];
  if (w.stav === 'vCili') return [sip('vlajka'), 'V cíli', km(w.v.delka) + (S.vyrazil ? ' za ' + cas((Date.now() - S.vyrazil) / 1000) : '')];
  const dlouho = Date.now() - S.hledaOd > 15000;
  if (!S.ja) return [sip('hleda'), 'Hledám polohu', dlouho ? 'Venku to půjde rychleji' : ''];
  if (S.presnost >= 150) return [sip('hleda'), 'Zpřesňuju', dlouho ? 'Zapni v telefonu Přesnou polohu pro Safari' : 'jsi někde v kruhu'];
  if (w.stav === 'naStart') return [sip('nahoru', uhelNavratu()), blizko(w.odstup), 'na začátek trasy'];
  if (w.stav === 'mimo') return [sip('nahoru', uhelNavratu()), blizko(w.odstup), 'mimo trasu, vrať se ' + Vedeni.navrat(uhelNavratu()), 1];
  if (w.vedle) return [sip('nahoru', uhelNavratu()), blizko(w.odstup), 'vedle trasy, vrať se ' + Vedeni.navrat(uhelNavratu()), 1];
  const x = P.m ?? w.metry, o = w.odbockaOd(x); if (!o) return [sip('nahoru'), blizko(w.zbyva), 'rovně do cíle'];
  const a = Math.abs(o.uhel), m = w.v.mista.find(q => q.m > x + 30);
  return [a > 165 ? sip('zpatky') : a < 55 ? sip('nahoru', o.uhel) : sip(o.uhel < 0 ? 'vlevo' : 'vpravo'), o.metry < 8 ? 'Teď' : blizko(o.metry), Vedeni.slovy(o.uhel) + (o.pak != null ? ', hned pak ' + Vedeni.slovy(o.pak) : m ? ', pak ' + m.nazev : '')];
}
function jizda() {
  const v = S.ved.v; vzhled(obdobi(v.den)); app.className = 'jizda';
  app.innerHTML = '<div class="mapa"></div><div class="mlha"></div><section class="karta" aria-live="polite"></section><p class="hlaska" role="status"></p><section class="zem"><div class="dole"></div></section>';
  P = novyPohyb(); mapa = new Mapa($('.mapa'), () => { S.tahKdy = Date.now(); if (S.pohled !== 'ruka') { S.pohled = 'ruka'; dole(); } }); mapa.nastav({ mista: body(v) });
  $('.zem').insertAdjacentHTML('beforeend', `<div class="kul" style="position:absolute"><button data-a="sever" aria-label="Otáčet mapu podle směru"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l4.500 10h-9z" fill="#F0573D"/><path d="M12 22l4.500-10h-9z" fill="currentColor"/></svg></button><button data-a="topo" aria-label="Turistická mapa">${ikona('mapa')}</button><button data-a="ja" aria-label="Moje poloha">${ikona('poloha')}</button></div>`);
  mapa.naOtoceni = u => { const e = $('[data-a=sever] svg'); if (e) e.style.transform = `rotate(${-u}deg)`; };
  mapa.naZdroj = dole; mapa.zmena = () => { okraje(); pohled(false); kopce(v); };
  app.onclick = async e => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'topo') { S.topo = !S.topo; kresli(); } else if (a === 'sever') { S.sever = !S.sever; pamet.zapis('sever', S.sever || null); S.pohled = 'ja'; kresli(); } else if (a === 'ja') { S.pohled = 'ja'; kresli(); } else if (a === 'cela') { S.tahKdy = Date.now(); S.pohled = S.pohled === 'ja' ? 'cela' : 'ja'; kresli(); }
    else if (a === 'jina') najdiJinou(); else if (a === 'hotovo') ukonci(); else if (a === 'ukoncit' && await dotaz('Ukončit navigaci?', 'Ukončit', 'Pokračovat')) ukonci();
  };
  dole(); okraje(); kresli(false);
}
function okraje() { const k = $('.karta'), z = $('.zem'); if (k && z) mapa.okraj = [k.offsetTop + k.offsetHeight + 24, 30, z.offsetHeight + 10, 30]; }
function dole() {
  const w = S.ved, e = $('.dole'); if (!w || !e) return;
  e.innerHTML = w.stav === 'vCili' ? '<button class="velke" data-a="hotovo">Hotovo</button>' : `<div class="cisla"><div><div class="c">${km(w.zbyva)}</div><small>zbývá</small></div><div><div class="c">${new Date(Date.now() + w.zbyvaSekund * 1000).toLocaleTimeString('cs-CZ', { hour: 'numeric', minute: '2-digit' })}</div><small>v cíli</small></div><div><div class="c">${cz(Math.round(w.doKopce / 5) * 5)} m</div><small>do kopce</small></div></div><div class="odkazy">${w.stav === 'mimo' ? `<button data-a="jina" ${S.hleda ? 'disabled' : ''}>${S.hleda ? 'Hledám cestu…' : 'Najít jinou cestu'}</button>` : `<button data-a="cela">${S.pohled === 'ja' ? 'Celá trasa' : 'Zpět k poloze'}</button>`}<button class="k" data-a="ukoncit">Ukončit</button></div>`;
  $('[data-a=topo]').setAttribute('aria-pressed', S.topo); $('[data-a=sever]').setAttribute('aria-pressed', !S.sever); $('[data-a=ja]').setAttribute('aria-pressed', S.pohled === 'ja'); $('.zem .zdroje')?.remove(); $('.zem').insertAdjacentHTML('beforeend', zdroje());
}

/// Co je vidět na mapě mezi dvěma polohami z telefonu: šipka jde dál stejnou rychlostí po trase a další poloha ji jen opraví.
const novyPohyb = () => ({ m: null, b: null, od: [0, 0], smer: null, otoc: null, rychlost: 0, kdy: 0 });
let P = novyPohyb(), smycka = 0, snimek = 0, kartaKdy = 0;
const klid = matchMedia('(prefers-reduced-motion: reduce)');
/// Kolik metrů je vidět na šířku: v klidu kus cesty dopředu, u odbočky jen její okolí.
function sirka(w) {
  if (S.presnost >= 150) return Math.min(20000, S.presnost * 2.6); const kolo = w.v.naKole, daleko = kolo ? 700 : 320, zblizka = kolo ? 260 : 130; if (w.stav !== 'naTrase') return Math.max(daleko, Math.min(20000, w.odstup * 2.4));
  const x = P.m ?? w.metry, o = w.odbockaOd(x), za = w.v.odbocky.some(i => x - w.v.m[i] >= 2 && x - w.v.m[i] < (kolo ? 30 : 14)); return za ? zblizka : o ? Math.max(zblizka, Math.min(daleko, o.metry * (S.sever ? 2.3 : 1.7))) : daleko;
}
/// Natočení mapy a o kolik je šipka níž, aby bylo vidět víc dopředu.
const naklon = () => S.sever || P.otoc == null ? [0, 0] : [P.otoc, .17];
function pohyb(dt) {
  const w = S.ved, v = w.v; if (!S.ja) return; const k = t => dt > 2 || klid.matches ? 1 : 1 - Math.exp(-dt / t), na = w.stav === 'naTrase' && S.presnost < 150; let b, smer = S.kurz;
  if (na) {
    // Přes odbočku se šipka nedopočítává, dokud ji nepotvrdí skutečná poloha.
    const o = w.odbocka, c = Math.min(v.delka, o ? Math.max(w.metry, o.m) : Infinity, w.metry + P.rychlost * Math.min(4, (Date.now() - P.kdy) / 1000));
    const skok = P.m == null || Math.abs(P.m - c) > 80; P.m = skok ? c : c < P.m && P.m - c < 6 ? P.m : P.m + (c - P.m) * k(c < P.m ? 2.5 : .6);
    // Drobná nepřesnost se srovná na trasu; kdo z ní opravdu schází, toho je vidět vedle.
    const a = Math.min(1, Math.max(0, (w.odstup - Math.max(8, Math.min(20, S.presnost * .8))) / 8)), t = w.kTrase; P.od = P.od.map((x, i) => x + ((S.ja[i] - t[i]) * a - x) * (skok ? 1 : k(.6))); b = v.bod(P.m).slice(0, 2).map((x, i) => x + P.od[i]);
    const vpred = Bod.smer(v.bod(P.m - 2), v.bod(P.m + 8)); if (P.rychlost > .4 && a < .5 && !(S.jde && Math.abs(Bod.uhel(S.kurz, vpred)) > 110)) smer = vpred;
    // Mapa míří tam, kam vede cesta k nejbližší odbočce; otočí se, až když se jí projde.
    const q = w.odbockaOd(P.m), kam = Math.min(v.delka, P.m + 25, q ? q.m : Infinity); if (w.vedle) { if (S.jde) P.otoc = S.kurz; } else if (kam - P.m > 4) P.otoc = Bod.smer(v.bod(P.m), v.bod(kam)); else if (P.otoc == null) P.otoc = vpred;
  } else { P.m = null; P.od = [0, 0]; b = S.ja; if (S.jde && S.presnost < 60) P.otoc = S.kurz; }
  P.b = !P.b || Bod.dal(P.b, b) > 300 ? [...b] : P.b.map((x, i) => x + (b[i] - x) * k(na ? .15 : .7));
  if (smer != null) P.smer = P.smer == null ? smer : P.smer + Bod.uhel(P.smer, smer) * k(.35);
  Object.assign(mapa, { ja: P.b, smer: P.smer, presnost: S.presnost });
  if (S.pohled === 'ja') mapa.sleduj(P.b, sirka(w), k(.3), k(.8), ...naklon()); else mapa.kresliJa();
}
function tik(t) {
  smycka = 0; if (!S.ved || S.ved.stav === 'vCili' || !mapa || app.className !== 'jizda') return; smycka = requestAnimationFrame(tik); if (t - snimek < 30) return;
  const dt = (t - snimek) / 1000; snimek = t; pohyb(dt); if (t - kartaKdy > 200) { kartaKdy = t; kresliKartu(); }
}
function pohled(plynule) {
  const w = S.ved; if (!w || !mapa) return;
  if (S.pohled === 'ja' && S.ja) { if (!plynule || document.hidden) mapa.sleduj(P.b || S.ja, sirka(w), 1, 1, ...naklon()); } else if (S.pohled === 'cela' || !S.ja && S.pohled === 'ja') mapa.ukaz(w.v.body, plynule);
}
function kresliKartu() { const [i, a, b, c] = karta(), k = $('.karta'), h = `${i}<div><div class="c">${esc(a)}</div>${b ? `<p>${esc(b)}</p>` : ''}</div>`; if (k.dataset.h !== h) { k.innerHTML = h; k.dataset.h = h; } k.classList.toggle('cer', !!c); }
/// Kousek trasy před odbočkou a za ní, když už je blízko.
function kusOdbocky(w) { const o = w.stav === 'naTrase' && w.odbockaOd(P.m ?? w.metry), v = w.v, [d, l] = v.naKole ? [400, 40] : [180, 20]; if (!o || o.metry > d) return null; const a = Math.max(0, o.m - l), c = Math.min(v.delka, o.m + l * 1.2); return c - a < l ? null : Array.from({ length: 19 }, (_, i) => v.bod(a + (c - a) * i / 18)); }
function kresli(plynule = true) {
  const w = S.ved, v = w.v; if (!mapa) return; if (S.ja && !P.b) pohyb(9); kresliKartu(); $('.hlaska').textContent = S.hlaska;
  const x = P.m ?? w.metry; let j = v.m.findIndex(q => q > x); if (j < 0) j = v.body.length; const tady = v.bod(x);
  mapa.topo = S.topo || !navigator.onLine; mapa.nastav({ siroka: true, odbocka: kusOdbocky(w), usla: x > 5 ? [...v.body.slice(0, j), tady] : null, trasa: [tady, ...v.body.slice(j)], obrat: v.obrat >= j ? v.obrat - j + 1 : null, navrat: S.ja && (w.stav === 'mimo' || w.vedle || w.stav === 'naStart' && w.odstup > 40) ? [S.ja, w.kTrase] : null });
  dole(); kopce(v); pohled(plynule); if (!smycka) smycka = requestAnimationFrame(tik);
}

// Displej při navigaci nezhasne; když se stránka vrátí do popředí, hlídání se obnoví.
async function sviti() { try { if (S.ved && S.ved.stav !== 'vCili' && !document.hidden && 'wakeLock' in navigator) { zamek = await navigator.wakeLock.request('screen'); if (!S.ved) { zamek.release(); zamek = null; } } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.ved) { sviti(); if (Date.now() - Math.max(S.fixKdy || 0, sledujOd) > 8000) sleduj(); } });
let sledujOd = 0, znovu = 0;
const nesleduj = () => { clearTimeout(znovu); if (hlida != null) navigator.geolocation.clearWatch(hlida); hlida = null; };
function sleduj() {
  if (!navigator.geolocation || !(S.ved || S.vylet) || S.ved?.stav === 'vCili') return; nesleduj(); sledujOd = Date.now(); let presna = false;
  const mam = p => { S.bezPolohy = false; S.fixKdy = Date.now(); if (!S.znaPolohu) { S.znaPolohu = true; pamet.zapis('poloha', 1); } const c = p.coords, f = [[c.latitude, c.longitude], c.accuracy, c.speed, c.heading]; S.posledni = f; if (S.ved) nova(...f); };
  const ne = e => { if (e.code === 1) { nesleduj(); S.bezPolohy = true; if (S.ved) kresli(); } else if (hlida != null) { clearTimeout(znovu); znovu = setTimeout(sleduj, 1000); } };
  hlida = navigator.geolocation.watchPosition(p => { if (p.coords.accuracy < 150) presna = true; else if (presna) return; mam(p); }, ne, { enableHighAccuracy: true, maximumAge: 5000, timeout: 60000 });
  // Přibližná poloha ze sítě je hned; přesná ji nahradí, jakmile ji telefon najde.
  const ja = hlida; if (Date.now() - (S.fixKdy || 0) > 20000) navigator.geolocation.getCurrentPosition(p => { if (hlida === ja && !presna) mam(p); }, () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 });
}
/// Kdo už polohu jednou povolil, tomu se hledá hned po otevření výletu.
async function predem() {
  let ano = !!pamet.cti('poloha'); try { const s = (await navigator.permissions.query({ name: 'geolocation' })).state; ano = s === 'granted' || ano && s !== 'denied'; } catch {}
  if (ano && S.vylet && !S.ved) sleduj();
}
function natoceni(e) { const k = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (k == null || S.kompas != null && Math.abs(Bod.uhel(S.kompas, k)) < 2) return; S.kompas = k; if (!S.jde) S.kurz = k; }
/// Volá se rovnou z klepnutí, jinak iPhone zvuk a kompas nepovolí.
function pripravTelefon() {
  try { zvuk ??= new (window.AudioContext || window.webkitAudioContext)(); zvuk.resume(); } catch {}
  try { const D = window.DeviceOrientationEvent, zapni = () => { addEventListener('deviceorientationabsolute', natoceni); addEventListener('deviceorientation', natoceni); }; if (D?.requestPermission) D.requestPermission().then(r => r === 'granted' && zapni()).catch(() => {}); else zapni(); } catch {}
}
function pipni(tony) { navigator.vibrate?.(tony.length > 2 ? [200, 100, 200, 100, 200] : 200); if (!zvuk || zvuk.state !== 'running') return; tony.forEach((f, i) => { const o = zvuk.createOscillator(), g = zvuk.createGain(), t = zvuk.currentTime + i * .2; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(zvuk.destination); o.start(t); o.stop(t + .2); }); }

function vyraz() { S.ved = new Vedeni(S.vylet); S.vyrazil = Date.now(); S.ja = null; S.pohled = 'ja'; S.hlaska = ''; ohlaseno = new Set(); mimoKdy = 0; S.hledaOd = Date.now(); S.presnost = 0; S.bezPolohy = false; pripravTelefon(); uloz(true); jizda(); if (hlida == null) sleduj(); if (S.posledni && Date.now() - S.fixKdy < 20000) nova(...S.posledni); setTimeout(() => { if (S.ved && (!S.ja || S.presnost >= 150)) kresli(); }, 15500); sviti(); }
function ukonci() { nesleduj(); zamek?.release().catch(() => {}); zamek = null; removeEventListener('deviceorientation', natoceni); removeEventListener('deviceorientationabsolute', natoceni); S.ved = null; S.ja = null; S.hlaska = ''; pamet.zapis('jizda', null); S.vylet = Vylet.zKodu(S.kod); S.vylet ? pred() : uvod(); }
/// Rozjetá navigace přežije zavření stránky, i když vede po nově nalezené cestě.
function uloz(hned) { const w = S.ved; if (!w || !hned && Math.abs(w.metry - zapsano) < 80) return; zapsano = w.metry; const { body, odbocky, mista, sekundy, stoupani, nazev, start, zpusob, den, obrat } = w.v; pamet.zapis('jizda', { kod: S.kod, metry: w.metry, vyrazil: S.vyrazil, v: { body, odbocky, mista, sekundy, stoupani, nazev, start, zpusob, obrat, den: +den } }); }
function nova(b, presnost, rychlost, kurz) {
  const w = S.ved; if (!w) return; const pred = w.stav; S.ja = b; S.presnost = presnost; S.jde = rychlost > .7 && kurz != null && !isNaN(kurz); if (S.jde) S.kurz = kurz; else if (S.kompas != null) S.kurz = S.kompas;
  const bylo = w.metry, bylVedle = w.vedle, ted = Date.now(), t = (ted - P.kdy) / 1000; w.poloha(b, presnost);
  // Rychlost po trase; z telefonu, a když ji nehlásí, z ujité vzdálenosti.
  const r = rychlost >= 0 && rychlost != null ? rychlost : P.kdy && t > .3 && t < 15 && pred === 'naTrase' ? Math.max(0, w.metry - bylo) / t : 0; P.rychlost = w.stav !== 'naTrase' || r < .3 ? 0 : Math.min(w.v.naKole ? 15 : 2.5, P.rychlost ? P.rychlost + (r - P.rychlost) * .4 : r); P.kdy = ted;
  if (w.stav === 'mimo') { if (Date.now() - mimoKdy > 180000) { mimoKdy = Date.now(); pipni([660, 440, 330]); } } else { if (pred === 'mimo') S.hlaska = ''; mimoKdy = 0; }
  if (w.vedle && !bylVedle && pred !== 'mimo') pipni([660, 440]);
  const o = w.stav === 'naTrase' && !w.vedle && w.odbocka; if (o && o.metry < (w.v.naKole ? 90 : 40) && !ohlaseno.has(o.poradi)) { ohlaseno.add(o.poradi); pipni(o.uhel < 0 ? [880, 660] : [660, 880]); if (S.pohled !== 'ja' && Date.now() - (S.tahKdy || 0) > 8000) S.pohled = 'ja'; }
  if (o && o.metry < (w.v.naKole ? 25 : 10) && !ohlaseno.has(o.poradi + 't')) { ohlaseno.add(o.poradi + 't'); pipni([990]); }
  if (w.stav === 'vCili' && pred !== 'vCili') { pipni([523, 659, 784]); nesleduj(); zamek?.release().catch(() => {}); }
  uloz(pred !== w.stav); if (!document.hidden) kresli();
}

/// Z místa, kde člověk stojí, zpátky na trasu kousek dál; vybere se nejkratší celek. Hledá BRouter nad OpenStreetMap, zdarma.
async function najdiJinou() {
  const w = S.ved, v = w?.v, tady = S.ja; if (!w || !tady || S.hleda) return; S.hleda = true; S.hlaska = ''; kresli();
  const cile = [...new Set([250, 600, 1200, 2200].map(x => Math.min(v.delka, w.metry + x)))], f = b => b[1].toFixed(6) + ',' + b[0].toFixed(6); let nej = null, odpoved = false;
  // Dotazy jdou najednou; po první nalezené cestě se na ostatní čeká už jen chvíli.
  const jeden = async c => { try {
    const r = await fetch(`https://brouter.de/brouter?lonlats=${f(tady)}|${f(v.bod(c))}&profile=${{ pesky: 'hiking-mountain', trekove: 'trekking', silnicni: 'fastbike', horske: 'mtb' }[v.zpusob]}&alternativeidx=0&format=geojson`, { signal: AbortSignal.timeout(20000) }); odpoved = true; if (!r.ok) return;
    const t = (await r.json()).features[0], b = t.geometry.coordinates.map(q => [q[1], q[0], q[2] || 0]), d = +t.properties['track-length'], st = +t.properties['filtered ascend'] || 0; if (b.length < 2) return;
    if (!nej || d - c < nej.d - nej.c) nej = { c, d, body: b, stoupani: st, sekundy: v.naKole ? +t.properties['total-time'] || d / 4 : d / 4000 * 3600 + st * 6 };
  } catch {} };
  const vse = cile.map(jeden); await Promise.race([Promise.all(vse), Promise.any(vse.map(p => p.then(() => { if (!nej) throw 0; }))).then(() => new Promise(r => setTimeout(r, 3000)), () => {})]);
  S.hleda = false; if (S.ved !== w) return;
  if (!nej) { S.hlaska = odpoved ? 'Jinou cestu se nepodařilo najít' : 'Na jinou cestu je potřeba signál'; kresli(); return; }
  S.ved = new Vedeni(v.pokracuj(nej, nej.c)); ohlaseno = new Set(); mimoKdy = 0; S.pohled = 'ja'; S.ved.poloha(tady, 10); uloz(true); jizda();
}

function otevri(kod) {
  const v = Vylet.zKodu(kod); if (!v) { S.hlaska = 'Tenhle kód není výlet z Antinety'; uvod(); return; }
  S.kod = kod; S.vylet = v; S.hlaska = ''; S.vylety = [{ kod, nazev: v.nazev, delka: v.delka }, ...S.vylety.filter(p => p.kod !== kod)].slice(0, 30); pamet.zapis('vylety', S.vylety);
  skener?.konec(); if (location.hash !== '#' + kod) history.replaceState(null, '', '#' + kod); pred();
}
async function start() {
  const kod = location.hash.slice(1), j = pamet.cti('jizda', null);
  if (j?.v?.body?.length > 1 && !S.ved) try {
    if (!kod || kod === j.kod || !await dotaz('Ukončit rozjetou navigaci?', 'Ukončit', 'Pokračovat')) { S.kod = j.kod; S.vylet = Vylet.zKodu(j.kod); S.vyrazil = j.vyrazil; S.ved = new Vedeni(new Vylet({ ...j.v, den: new Date(j.v.den) }), j.metry); jizda(); sleduj(); sviti(); addEventListener('click', pripravTelefon, { once: true }); return; }
    pamet.zapis('jizda', null);
  } catch { pamet.zapis('jizda', null); S.ved = null; }
  kod ? otevri(kod) : uvod();
}
addEventListener('hashchange', async () => { const k = location.hash.slice(1); if (!k || k === S.kod) return; if (S.ved) { if (!await dotaz('Ukončit rozjetou navigaci?', 'Ukončit', 'Pokračovat')) return; ukonci(); } otevri(k); });
addEventListener('online', () => S.ved ? kresli() : mapa && (mapa.topo = false, mapa.kresli())); addEventListener('offline', () => S.ved ? kresli() : mapa && (mapa.topo = true, mapa.kresli()));
addEventListener('resize', () => { if (!S.vylet && !S.ved && !skener) uvod(); });
setInterval(() => { if (S.ved && !document.hidden) dole(); }, 20000);
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
