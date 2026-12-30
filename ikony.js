'use strict';
// Vlastní ikony 24 × 24. Tahy mají třídu t, výplně jsou bez ní.
const T = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const MRAK = 'M7 18a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.02A4 4 0 0 1 17.5 18z', MRAKV = 'M7 14a4.2 4.2 0 0 1-.5-8.37 5.8 5.8 0 0 1 11.1 1A3.8 3.8 0 0 1 17.4 14z';
const kapky = (x, y = 17) => x.map(a => `<path d="M${a} ${y}l-1.2 3.6" fill="none" stroke="#6FB7E9" stroke-width="2" stroke-linecap="round"/>`).join('');
const vlocky = x => x.map(a => `<circle cx="${a}" cy="19" r="1.5" fill="#CFE6F5"/>`).join('');
const slunce = (x, y, r) => `<g fill="#F5B83D" stroke="#F5B83D" stroke-width="2" stroke-linecap="round"><circle cx="${x}" cy="${y}" r="${r}"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(u => { const c = Math.cos(u / 57.3), s = Math.sin(u / 57.3); return `<path d="M${x + c * (r + 3)} ${y + s * (r + 3)}L${x + c * (r + 4.6)} ${y + s * (r + 4.6)}"/>`; }).join('')}</g>`;
const mrak = d => `<path d="${d}" fill="#fff"/>`;
const IKONY = {
  pesky: `<circle cx="13" cy="3.6" r="2.2"/><path d="M9.2 7.2c-1.6.3-2.9 1.6-3.2 3.3l-.7 3.6c-.1.7.4 1.3 1.1 1.4l1.7.2z"/><path ${T} d="M12.2 8l-1.6 6 3.2 2.8.9 5M10.6 14l-1 3.6-2.8 4.2M12.4 8.6l2.4 3 3 .8M18.6 10.4v11.4"/>`,
  trekove: `<g ${T}><circle cx="5.4" cy="16" r="3.9"/><circle cx="18.6" cy="16" r="3.9"/><path d="M5.4 16l3.8-7h6.6l2.8 7M9.2 9l3 7 3.6-7M12.2 16H5.4M7.6 8.6h3M15.8 9l-.8-2.6h2.6"/></g>`,
  silnicni: `<g ${T}><path d="M7.5 4L3.5 20M16.5 4l4 16M12 4.5v2.2M12 10.6v2.8M12 17.3v2.4"/></g>`,
  horske: `<path d="M14.6 5.2a1 1 0 0 1 1.7 0l6.2 12.2a1.1 1.1 0 0 1-1 1.6H15l-4-7.3z"/><path d="M7.4 9.2a1 1 0 0 1 1.7 0l4.4 8.2a1.1 1.1 0 0 1-1 1.6H2.7a1.1 1.1 0 0 1-1-1.6z"/>`,
  poloha: '<path d="M21 3.4L3.6 10.6c-.8.3-.7 1.4.1 1.6l7 1.3 1.3 7c.2.8 1.3.9 1.6.1L20.800 3.800z"/>',
  mapa: '<path d="M8 3.600L3.300 5.500a1 1 0 0 0-.6.900v13.100c0 .5.500.800 1 .6L8 18.400zM9.500 3.600v14.800l5 2V5.600zM16 5.600v14.800l4.700-1.900a1 1 0 0 0 .6-.900V4.500c0-.5-.500-.800-1-.6z"/>',
  vlajka: '<path d="M4 3.200a1.100 1.100 0 0 1 2.200 0c4-1.700 7 2 13.300-.1.500-.1.900.2.900.7v9.400c0 .4-.2.700-.6.800-6 1.900-9.300-1.600-13.600-.2v7a1.100 1.100 0 0 1-2.200 0z"/>',
  sirka: `<path ${T} d="M2.5 12h19M7 7.500L2.500 12 7 16.500M17 7.500l4.500 4.500-4.500 4.500"/>`,
  zpet: `<path ${T} d="M8 5L3.500 9.500 8 14M4 9.500h11a5 5 0 0 1 0 10h-4"/>`,
  krizek: `<path ${T} d="M6 6l12 12M18 6L6 18"/>`,
  kalendar: `<path ${T} d="M4 6.500h16V20H4zM4 10.500h16M8 3.500v4M16 3.500v4"/><path d="M7 13h2.500v2H7zM11 13h2.500v2H11zM15 13h2.500v2H15zM7 16.500h2.500v2H7zM11 16.500h2.500v2H11z"/>`,
  kapka: '<path d="M12 2.500c3.500 4.600 6.500 8 6.500 11.700a6.500 6.500 0 0 1-13 0C5.500 10.500 8.500 7.100 12 2.500z"/>',
  vitr: `<path ${T} d="M3 9h11a2.700 2.700 0 1 0-2.700-2.700M3 13h15a2.700 2.700 0 1 1-2.700 2.700M3 17h7a2.200 2.200 0 1 1-2.200 2.200"/>`,
  zapad: `<path ${T} d="M2.500 18h19M7 14.500a5 5 0 0 1 10 0M12 3v4M9.800 5.200L12 7.400l2.200-2.200M3.500 12l1.500.700M20.500 12l-1.500.7"/>`,
  parkoviste: `<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.500 6.500h4.300a3.700 3.700 0 0 1 0 7.400h-1.900v3.600H8.500zm2.400 2.200v3h1.700a1.500 1.500 0 0 0 0-3z"/>`,
  start: `<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="12" cy="12" r="3.500"/>`,
  hrad: '<path d="M3 21V6h3v2h2.500V6h7v2H18V6h3v15h-6v-4a3 3 0 0 0-6 0v4z"/>', zamek: '<path d="M3 7l4.500 4L12 4l4.500 7L21 7l-2 12H5z"/>',
  zricenina: '<path d="M3 21V9l3 2V8h3v3l3 3 2-4h3v5l4-1v7h-6v-3a3 3 0 0 0-6 0v3z"/>', rozhledna: `<path d="M7 3h10v5H7z"/><path ${T} d="M9 8L6.500 21M15 8l2.500 13M8 14h8M7 18.500h10"/>`,
  vyhlidka: '<path d="M12 5.500c5 0 8.600 3.800 10 6.500-1.400 2.700-5 6.500-10 6.500S3.400 14.700 2 12c1.400-2.700 5-6.500 10-6.500zm0 2.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
  vodopad: '<path d="M12 2.500c3.500 4.600 6.500 8 6.500 11.700a6.500 6.500 0 0 1-13 0C5.500 10.500 8.500 7.100 12 2.500z"/>', jeskyne: '<path d="M2.500 20C3 11 7 5 12 5s9 6 9.500 15h-5c0-4-1.800-7-4.500-7s-4.500 3-4.500 7z"/>', vrchol: '<path d="M12 4l10 16H2z"/>',
  jasno: slunce(12, 12, 4.4), polojasno: slunce(15.5, 8, 3) + mrak(MRAK), zatazeno: mrak(MRAK), mlha: mrak(MRAKV) + '<path d="M5 17.500h14M7.500 21h9" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>',
  dest: mrak(MRAKV) + kapky([8.500, 12.700, 17]), snih: mrak(MRAKV) + vlocky([8, 12, 16]), bourka: mrak(MRAKV) + '<path d="M13 13l-3.500 5h3l-1 4 4.500-5.500h-3l1.500-3.500z" fill="#F5B83D"/>' + kapky([7.500, 18]),
};
const ikona = (n, popis) => `<svg class="i" viewBox="0 0 24 24" ${popis ? `role="img" aria-label="${popis}"` : 'aria-hidden="true"'}>${IKONY[n] || ''}</svg>`;
