(() => {
'use strict';
const $ = (s) => document.querySelector(s);
const LABELS = ['RAZOÁVEL','BOM','ÓTIMO','EXCELENTE','EXCEPCIONAL','IMPECÁVEL','PERFEITO'];
const STATS = [['hp','HP'],['atk','Atk'],['def','Def'],['spa','SpA'],['spd','SpD'],['spe','Spe']];
const TYPE_COLORS = {normal:'#9a9a78',fire:'#f08030',water:'#6890f0',electric:'#e0b81c',grass:'#5fb840',ice:'#6cc8c8',fighting:'#c03028',poison:'#a040a0',ground:'#c8a850',flying:'#8f78e8',psychic:'#f85888',bug:'#a8b820',rock:'#a89030',ghost:'#705898',dragon:'#6f38f8',dark:'#6f5848',steel:'#9898b8',fairy:'#e87fb4'};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');

const state = { poke:null, shiny:false, gender:'', ability:'', stars:0, seller:'', item:null, iv:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0}, hideOthers:false, level:'', nature:'', ot:'', val:{brl:'', gold:'', silver:'', trade:''} };
let POKES = [], ITEM_GROUPS = [], ITEMS = [];

/* ---------- imagens ---------- */
const imgCache = new Map();
function loadImg(src){
  if (imgCache.has(src)) return imgCache.get(src);
  const im = new Image();
  const e = { im, ok:false };
  im.onload = () => { e.ok = true; scheduleRender(); };
  im.onerror = () => { e.fail = true; };
  im.src = src;
  imgCache.set(src, e);
  return e;
}
const spriteSrc = (p, shiny) => 'assets/' + (shiny && p.s ? 'shiny' : 'sprites') + '/' + p.id + '.png';
const itemSrc = (it) => 'assets/items/' + it.id + '.png';

/* ---------- combo (autocomplete) ---------- */
function combo(o){
  const { input, list } = o;
  let rows = [], cur = -1;
  const open = () => { list.hidden = false; };
  const close = () => { list.hidden = true; cur = -1; };
  function render(){
    rows = o.query(input.value.trim());
    list.innerHTML = '';
    let n = 0;
    rows.forEach((r) => {
      const li = document.createElement('li');
      if (r.grp){ li.className = 'grp'; li.textContent = r.grp; list.appendChild(li); return; }
      li.className = (r.cls || '') + (o.imgClass ? ' ' + o.imgClass : '');
      li.dataset.i = rows.indexOf(r);
      if (r.img){ const im = document.createElement('img'); im.loading = 'lazy'; im.src = r.img; im.alt = ''; li.appendChild(im); }
      const sp = document.createElement('span'); sp.textContent = r.label; li.appendChild(sp);
      if (r.sub){ const sm = document.createElement('small'); sm.textContent = r.sub; li.appendChild(sm); }
      list.appendChild(li); n++;
    });
    if (!n){ const li = document.createElement('li'); li.className = 'grp'; li.textContent = 'Nada encontrado'; list.appendChild(li); }
    cur = -1; open();
  }
  const opts = () => [...list.querySelectorAll('li[data-i]')];
  function hi(d){
    const l = opts(); if (!l.length) return;
    cur = (cur + d + l.length) % l.length;
    l.forEach((x,i) => x.classList.toggle('on', i === cur));
    l[cur].scrollIntoView({block:'nearest'});
  }
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]'); if (!li) return;
    o.pick(rows[+li.dataset.i]); close();
  });
  input.addEventListener('input', () => { o.onType && o.onType(); render(); });
  input.addEventListener('focus', () => { if (o.openOnFocus){ input.select(); render(); } });
  input.addEventListener('click', () => { if (o.openOnFocus && list.hidden) render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown'){ e.preventDefault(); if (list.hidden) render(); hi(1); }
    else if (e.key === 'ArrowUp'){ e.preventDefault(); hi(-1); }
    else if (e.key === 'Enter'){ e.preventDefault(); const l = opts(); const t = l[cur >= 0 ? cur : 0]; if (t && !list.hidden){ o.pick(rows[+t.dataset.i]); close(); input.blur(); } }
    else if (e.key === 'Escape') close();
  });
  document.addEventListener('pointerdown', (e) => {
    if (list.hidden || list.contains(e.target) || e.target === input) return;
    close(); o.onBlur && o.onBlur();
  });
  return { close };
}

/* ---------- Pokémon ---------- */
const pokeInput = $('#poke');
function typePill(t){ return '<span class="tp" style="background:' + TYPE_COLORS[t] + '">' + cap(t) + '</span>'; }
function setPoke(p){
  state.poke = p;
  const info = $('#pokeInfo');
  if (!p){ info.hidden = true; $('#abilityChips').innerHTML = ''; scheduleRender(); return; }
  pokeInput.value = p.n;
  info.hidden = false;
  $('#pokeTitle').textContent = p.n + ' - ' + p.t.map(cap).join(' / ');
  $('#pokeTypes').innerHTML = p.t.map(typePill).join('');
  updateThumb();
  // habilidades
  const chips = $('#abilityChips'); chips.innerHTML = '';
  const all = p.a.map((a) => [a, '']).concat(p.h ? [[p.h, ' (oculta)']] : []);
  all.forEach(([a, suf]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = a + suf; b.dataset.a = a;
    b.onclick = () => { $('#ability').value = a; state.ability = a; markChips(); scheduleRender(); };
    chips.appendChild(b);
  });
  if (p.a.length){ $('#ability').value = p.a[0]; state.ability = p.a[0]; }
  markChips();
  scheduleRender();
}
function updateThumb(){ const p = state.poke; if (p) $('#pokeThumb').src = spriteSrc(p, state.shiny); }
function markChips(){ document.querySelectorAll('#abilityChips button').forEach((b) => b.classList.toggle('on', norm(b.dataset.a) === norm(state.ability))); }
function exactPoke(q){ const n = norm(q); return n ? POKES.find((p) => norm(p.n) === n) : null; }
combo({
  input: pokeInput, list: $('#pokeList'), imgClass: 'poke',
  query(q){
    const n = norm(q);
    let res = POKES;
    if (n){
      const starts = [], inc = [];
      for (const p of POKES){
        const pn = norm(p.n);
        if (pn.startsWith(n) || (p.id < 10000 && String(p.id) === q.trim())) starts.push(p);
        else if (pn.includes(n)) inc.push(p);
      }
      res = starts.concat(inc);
    }
    return res.slice(0, 40).map((p) => ({ p, label: p.n, sub: p.t.map(cap).join(' / '), img: spriteSrc(p, false) }));
  },
  pick: (r) => setPoke(r.p),
  onType(){ const e = exactPoke(pokeInput.value); if (e) setPoke(e); else { state.poke = null; $('#pokeInfo').hidden = true; $('#abilityChips').innerHTML=''; scheduleRender(); } },
  onBlur(){ if (!state.poke){ const e = exactPoke(pokeInput.value); if (e) setPoke(e); } },
});
$('#shiny').addEventListener('change', (e) => { state.shiny = e.target.checked; updateThumb(); scheduleRender(); });
$('#gender').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  state.gender = b.dataset.v;
  document.querySelectorAll('#gender button').forEach((x) => x.classList.toggle('on', x === b));
  scheduleRender();
});

/* ---------- habilidade / vendedor / preço ---------- */
$('#ability').addEventListener('input', (e) => { state.ability = e.target.value.trim(); markChips(); scheduleRender(); });
$('#seller').addEventListener('input', (e) => { state.seller = e.target.value.trim(); try { localStorage.setItem('rmt_seller', state.seller); } catch (_) {} scheduleRender(); });
/* ---------- nível / nature / OT / valor ---------- */
const NATURES = ['Hardy','Lonely','Brave','Adamant','Naughty','Bold','Docile','Relaxed','Impish','Lax','Timid','Hasty','Serious','Jolly','Naive','Modest','Mild','Quiet','Bashful','Rash','Calm','Gentle','Sassy','Careful','Quirky'];
{
  const sel = $('#nature');
  NATURES.forEach((n) => { const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
  sel.addEventListener('change', () => { state.nature = sel.value; scheduleRender(); });
}
$('#level').addEventListener('input', (e) => {
  const v = e.target.value.replace(/\D/g, '');
  state.level = v ? String(Math.min(9999, parseInt(v, 10))) : '';
  scheduleRender();
});
$('#ot').addEventListener('input', (e) => { state.ot = e.target.value.trim(); scheduleRender(); });
['brl', 'gold', 'silver', 'trade'].forEach((k) => {
  $('#v-' + k).addEventListener('input', (e) => { state.val[k] = e.target.value.trim(); clearValorErr(); scheduleRender(); });
});
function valueParts(){
  const v = state.val, out = [];
  if (v.brl) out.push(/^r\$/i.test(v.brl) ? v.brl : 'R$ ' + v.brl);
  if (v.gold) out.push(/gold$/i.test(v.gold) ? v.gold : v.gold + ' Gold');
  if (v.silver) out.push(/silver$/i.test(v.silver) ? v.silver : v.silver + ' Silver');
  if (v.trade) out.push(/^trade\b/i.test(v.trade) ? v.trade : 'Trade: ' + v.trade);
  return out;
}
function clearValorErr(){ $('#valorErr').hidden = true; $('#valorField').classList.remove('bad'); }
function checkValor(){
  if (valueParts().length) return true;
  $('#valorErr').hidden = false; $('#valorField').classList.add('bad');
  $('#valorField').scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('#v-brl').focus({ preventScroll: true });
  return false;
}

/* ---------- estrelas ---------- */
const STAR_PATH = 'M12 2.2l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17l-6 3.3 1.3-6.6L2.4 9.1l6.7-.8z';
const starsEl = $('#stars');
LABELS.forEach((l, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.title = l; b.setAttribute('aria-label', (i+1) + ' - ' + l);
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + STAR_PATH + '"/></svg><span>' + (i+1) + '</span>';
  b.onclick = () => setStars(state.stars === i + 1 ? 0 : i + 1);
  starsEl.appendChild(b);
});
function setStars(n){
  state.stars = n;
  [...starsEl.children].forEach((b, i) => b.classList.toggle('on', i < n));
  $('#starLabel').textContent = n ? n + ' - ' + LABELS[n-1] : '';
  scheduleRender();
}

/* ---------- item ---------- */
const itemInput = $('#item');
function setItem(it){
  state.item = it;
  itemInput.value = it ? it.n : '';
  $('#itemClear').hidden = !it;
  scheduleRender();
}
combo({
  input: itemInput, list: $('#itemList'), openOnFocus: true, imgClass: 'item',
  query(q){
    const n = norm(q);
    const out = [{ label: 'Sem item', cls: 'none', it: null }];
    for (const g of ITEM_GROUPS){
      const its = (!n || (state.item && itemInput.value === state.item.n)) ? g.items : g.items.filter((i) => norm(i.n).includes(n));
      if (!its.length) continue;
      out.push({ grp: g.g });
      its.forEach((i) => out.push({ label: i.n, it: i, img: i.i ? itemSrc(i) : null }));
    }
    return out;
  },
  pick: (r) => setItem(r.it),
  onType(){ if (state.item && itemInput.value !== state.item.n){ state.item = null; $('#itemClear').hidden = true; scheduleRender(); } },
  onBlur(){ if (!state.item){ const n = norm(itemInput.value); const e = n && ITEMS.find((i) => norm(i.n) === n); if (e) setItem(e); else if (!n) setItem(null); } },
});
$('#itemClear').addEventListener('click', () => setItem(null));

/* ---------- IVs ---------- */
const ivsEl = $('#ivs');
STATS.forEach(([k, name]) => {
  const d = document.createElement('div'); d.className = 'iv'; d.id = 'iv-' + k;
  d.innerHTML = '<label for="in-' + k + '">' + name + '<button type="button" data-k="' + k + '">31</button></label><input id="in-' + k + '" type="number" inputmode="numeric" min="0" max="31" placeholder="0">';
  ivsEl.appendChild(d);
  const inp = d.querySelector('input');
  inp.addEventListener('input', () => {
    let v = inp.value === '' ? 0 : Math.round(+inp.value);
    if (!(v >= 0)) v = 0; if (v > 31){ v = 31; inp.value = '31'; }
    state.iv[k] = v; ivUi(); scheduleRender();
  });
  d.querySelector('button').addEventListener('click', () => { inp.value = '31'; state.iv[k] = 31; ivUi(); scheduleRender(); });
});
function count31(){ return STATS.filter(([k]) => state.iv[k] === 31).length; }
function ivUi(){
  STATS.forEach(([k]) => $('#iv-' + k).classList.toggle('max', state.iv[k] === 31));
  const n = count31(); $('#badge31').textContent = n ? n + 'x31' : '';
}
$('#hideOthers').addEventListener('change', (e) => { state.hideOthers = e.target.checked; scheduleRender(); });

/* ---------- canvas (4:3 = 1440x1080) ---------- */
const canvas = $('#card'), ctx = canvas.getContext('2d');
const W = 1440, H = 1080;
canvas.width = W; canvas.height = H;
const LOGO = 'assets/gt-logo.svg';
const LOGO_AR = 640.6 / 232.9;
let logoCache = null;
const BG = '#01072b';

function rr(x, y, w, h, r){ ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); } }
function goldGrad(y, h){ const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ffdf5e'); g.addColorStop(1, '#ff9d1c'); return g; }
function star(cx, cy, R, filled){
  ctx.beginPath();
  for (let i = 0; i < 10; i++){
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.48 : R;
    ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.lineJoin = 'round';
  if (filled){ ctx.fillStyle = goldGrad(cy - R, R * 2); ctx.fill(); ctx.strokeStyle = '#b86a00'; ctx.lineWidth = 3; ctx.stroke(); }
  else { ctx.fillStyle = '#060d2e'; ctx.fill(); ctx.strokeStyle = '#2c3d78'; ctx.lineWidth = 3; ctx.stroke(); }
}
const fontOf = (font, s) => font.replace('{s}', s);
function shrink(text, font, maxW, size, min){
  let s = size; ctx.font = fontOf(font, s);
  while (s > min && ctx.measureText(text).width > maxW){ s -= 1; ctx.font = fontOf(font, s); }
  return s;
}
function splitLines(text, maxW){
  const words = text.split(/\s+/), lines = [];
  let cur = '';
  for (const w of words){
    const t = cur ? cur + ' ' + w : w;
    if (!cur || ctx.measureText(t).width <= maxW) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function fitLines(text, font, maxW, size, min){
  for (let s = size; s >= min; s -= 2){
    ctx.font = fontOf(font, s);
    const lines = splitLines(text, maxW);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size: s };
  }
  ctx.font = fontOf(font, min);
  let lines = splitLines(text, maxW);
  if (lines.length > 2) lines = [lines[0], lines.slice(1).join(' ')];
  let s = min;
  while (s > 16 && lines.some((l) => ctx.measureText(l).width > maxW)){ s -= 2; ctx.font = fontOf(font, s); }
  return { lines, size: s };
}
function pill(x, y, w, h, fill){ rr(x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill(); }
function panel(x, y, w, h, r){
  rr(x, y, w, h, r); ctx.fillStyle = '#071040'; ctx.fill();
  ctx.strokeStyle = '#1f2f6b'; ctx.lineWidth = 2; ctx.stroke();
}

/* rasteriza o logo em alta resolução uma vez (nítido e sem taint: arquivo local) */
function logoSource(){
  if (logoCache) return logoCache;
  const e = loadImg(LOGO);
  if (!e.ok) return null;
  const c = document.createElement('canvas');
  c.width = 2400; c.height = Math.round(2400 / LOGO_AR);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(e.im, 0, 0, c.width, c.height);
  logoCache = c;
  return c;
}
function drawLogo(x, y, w, alpha){
  const src = logoSource(); if (!src) return;
  ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, x, y, w, w / LOGO_AR);
  ctx.restore();
}

const ivSum = () => STATS.reduce((a, [k]) => a + state.iv[k], 0);

/* segmentos coloridos desenhados em sequência; reduz a fonte até caber */
function drawSegments(segs, x, y, maxW, size, min, align){
  const width = (s) => segs.reduce((a, g) => { ctx.font = g.font(s * (g.k || 1)); return a + ctx.measureText(g.t).width; }, 0);
  let s = size;
  while (s > min && width(s) > maxW) s -= 1;
  const total = width(s);
  let cx = align === 'center' ? x + (maxW - total) / 2 : align === 'right' ? x + maxW - total : x;
  ctx.textAlign = 'left';
  segs.forEach((g) => {
    ctx.font = g.font(s * (g.k || 1)); ctx.fillStyle = g.c;
    ctx.fillText(g.t, cx, y + (g.dy || 0));
    cx += ctx.measureText(g.t).width;
  });
  return s;
}
const LIL = (s) => s + 'px Lilita, sans-serif';
const NUN = (s) => '800 ' + s + 'px Nunito, sans-serif';
const NUN9 = (s) => '900 ' + s + 'px Nunito, sans-serif';
const MUTED = '#8e9dcc', WHITE = '#ffffff', GOLD = '#ffcc33';

function draw(){
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const p = state.poke, n31 = count31();

  // fundo
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, 120, 80, W / 2, 400, 1100);
  vg.addColorStop(0, 'rgba(40,70,170,.28)'); vg.addColorStop(1, 'rgba(1,7,43,0)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  rr(14, 14, W - 28, H - 28, 34); ctx.strokeStyle = 'rgba(255,204,51,.6)'; ctx.lineWidth = 3; ctx.stroke();

  // cabeçalho: logo centralizado com folga em todos os lados
  {
    const lh = 146, lw = lh * LOGO_AR;
    // logo no canto superior direito, com folga da borda e da linha dourada
    drawLogo(W - 56 - lw, 42, lw);
    // "À VENDA" à esquerda, centralizado verticalmente no cabeçalho
    const pw = 264, ph = 76, px = 48, py = 115 - ph / 2;
    pill(px, py, pw, ph, goldGrad(py, ph));
    ctx.fillStyle = '#2a1a00'; ctx.font = LIL(46); ctx.textAlign = 'center'; ctx.fillText('À VENDA', px + pw / 2, 115 + 16); ctx.textAlign = 'left';
  }
  const hl = ctx.createLinearGradient(48, 0, W - 48, 0);
  hl.addColorStop(0, 'rgba(255,204,51,0)'); hl.addColorStop(.5, 'rgba(255,204,51,.8)'); hl.addColorStop(1, 'rgba(255,204,51,0)');
  ctx.fillStyle = hl; ctx.fillRect(48, 214, W - 96, 2);

  // colunas
  const top = 234, bot = 726;
  const LX = 48, LW = 520, RX = 592, RW = W - 48 - RX;
  panel(LX, top, LW, bot - top, 30);
  panel(RX, top, RW, bot - top, 30);

  // sprite
  {
    const cx = LX + LW / 2;
    const rg = ctx.createRadialGradient(cx, top + 240, 30, cx, top + 240, 240);
    rg.addColorStop(0, state.shiny ? 'rgba(255,204,51,.30)' : 'rgba(90,130,255,.26)'); rg.addColorStop(1, 'rgba(7,16,64,0)');
    ctx.fillStyle = rg; ctx.fillRect(LX + 4, top + 4, LW - 8, bot - top - 8);
    const floor = bot - 46;
    ctx.beginPath(); ctx.ellipse(cx, floor + 6, 170, 28, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.fill();
    if (p){
      const e = loadImg(spriteSrc(p, state.shiny));
      if (e.ok){
        const b = spriteBox(e.im);
        let k = 4.6;
        k = Math.min(k, 440 / b.w, (floor - top - 40) / b.h);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(e.im, b.x, b.y, b.w, b.h, cx - b.w * k / 2, floor - b.h * k, b.w * k, b.h * k);
        ctx.imageSmoothingEnabled = true;
      }
    } else {
      ctx.fillStyle = '#2a3a78'; ctx.font = LIL(240); ctx.textAlign = 'center'; ctx.fillText('?', cx, top + 320); ctx.textAlign = 'left';
    }
    if (state.shiny){
      pill(LX + 22, top + 22, 178, 50, goldGrad(top + 22, 50));
      star(LX + 52, top + 47, 16, false); ctx.fillStyle = '#fff6c9'; ctx.fill();
      ctx.fillStyle = '#2a1a00'; ctx.font = LIL(30); ctx.fillText('SHINY', LX + 78, top + 58);
    }
  }

  // coluna direita
  const x0 = RX + 40, cw = RW - 80;
  const blocks = [];
  { // nome + gênero + Lv
    const name = p ? p.n : 'Escolha um Pokémon';
    const lv = state.level ? 'Lv ' + state.level : '';
    ctx.font = LIL(46);
    const lvW = lv ? ctx.measureText(lv).width + 26 : 0;
    const gW = state.gender ? 52 : 0;
    const f = fitLines(name, '{s}px Lilita, sans-serif', cw - lvW - gW, 78, 38);
    const lh = f.size * 1.02;
    blocks.push({ h: f.lines.length * lh, gap: 0, draw(y){
      const base = (i) => y + f.size * .82 + i * lh;
      ctx.fillStyle = p ? WHITE : '#5f719f';
      f.lines.forEach((l, i) => { ctx.font = LIL(f.size); ctx.fillText(l, x0, base(i)); });
      const last = f.lines.length - 1;
      ctx.font = LIL(f.size);
      let ex = x0 + ctx.measureText(f.lines[last]).width;
      if (state.gender){
        ctx.fillStyle = state.gender === 'm' ? '#5aa9ff' : '#ff7ab8'; ctx.font = NUN(Math.max(44, f.size * .72));
        ctx.fillText(state.gender === 'm' ? '♂' : '♀', ex + 12, base(last));
        ex += 12 + ctx.measureText(state.gender === 'm' ? '♂' : '♀').width;
      }
      if (lv){
        ctx.fillStyle = GOLD; ctx.font = LIL(Math.max(36, f.size * .6));
        ctx.fillText(lv, ex + 22, base(last));
      }
    }});
  }
  if (state.stars){ // classificação + estrelas na mesma linha
    blocks.push({ h: 64, gap: 14, draw(y){
      const lab = LABELS[state.stars - 1];
      ctx.font = LIL(50);
      const lw = ctx.measureText(lab).width;
      const R = 27, step = 60;
      const starsW = 2 * R + 6 * step;
      let ls = 50;
      if (lw + 24 + starsW > cw){ ls = shrink(lab, '{s}px Lilita, sans-serif', cw - 24 - starsW, 50, 30); }
      ctx.fillStyle = GOLD; ctx.font = LIL(ls); ctx.fillText(lab, x0, y + 50);
      const sx = x0 + ctx.measureText(lab).width + 24 + R;
      for (let i = 0; i < 7; i++) star(sx + i * step, y + 33, R, i < state.stars);
    }});
  }
  if (p){ // tipos: "Psychic / Fairy"
    blocks.push({ h: 52, gap: 12, draw(y){
      const segs = [];
      p.t.forEach((t, i) => {
        if (i) segs.push({ t: ' / ', c: MUTED, font: LIL });
        segs.push({ t: cap(t), c: TYPE_COLORS[t] || '#aaa', font: LIL });
      });
      drawSegments(segs, x0, y + 42, cw, 46, 26);
    }});
  }
  { // nature | IVs: soma/186
    const sum = ivSum();
    blocks.push({ h: 50, gap: 10, draw(y){
      const segs = [];
      if (state.nature){ segs.push({ t: state.nature, c: WHITE, font: NUN9 }); segs.push({ t: '  |  ', c: '#4a5c96', font: NUN }); }
      segs.push({ t: 'IVs: ', c: MUTED, font: NUN });
      segs.push({ t: sum + '/186', c: GOLD, font: NUN9 });
      drawSegments(segs, x0, y + 40, cw, 42, 24);
    }});
  }
  const infoLine = (lab, val, icon) => ({ h: 50, gap: 8, draw(y){
    let tx = x0;
    if (icon && icon.i){
      const e = loadImg(itemSrc(icon));
      if (e.ok){ ctx.imageSmoothingEnabled = false; ctx.drawImage(e.im, x0, y + 2, 48, 48); ctx.imageSmoothingEnabled = true; }
      tx = x0 + 58;
    }
    drawSegments([{ t: lab + ': ', c: MUTED, font: NUN }, { t: val, c: WHITE, font: NUN9 }], tx, y + 40, x0 + cw - tx, 42, 22);
  }});
  if (state.ability) blocks.push(infoLine('Habilidade', state.ability));
  if (state.item) blocks.push(infoLine('Held item', state.item.n, state.item));
  if (state.ot) blocks.push(infoLine('OT', state.ot));

  const avail = bot - top - 36;
  let total = blocks.reduce((a, b, i) => a + b.h + (i ? b.gap : 0), 0);
  if (total > avail){
    const gaps = blocks.slice(1).reduce((a, b) => a + b.gap, 0);
    const f = Math.max(0, 1 - (total - avail) / Math.max(1, gaps));
    blocks.forEach((b, i) => { if (i) b.gap *= f; });
    total = blocks.reduce((a, b, i) => a + b.h + (i ? b.gap : 0), 0);
  }
  let y = top + Math.max(18, (bot - top - total) / 2);
  blocks.forEach((b, i) => { if (i) y += b.gap; b.draw(y); y += b.h; });

  // IVs (faixa)
  const IY = 744, IH = 196;
  panel(48, IY, W - 96, IH, 28);
  ctx.fillStyle = WHITE; ctx.font = LIL(38); ctx.fillText('IVs', 80, IY + 48);
  if (n31){
    const t = n31 + 'x31'; ctx.font = LIL(40); const w = ctx.measureText(t).width + 46;
    pill(W - 80 - w, IY + 10, w, 50, goldGrad(IY + 10, 50));
    ctx.fillStyle = '#2a1a00'; ctx.textAlign = 'center'; ctx.fillText(t, W - 80 - w / 2, IY + 47); ctx.textAlign = 'left';
  }
  const tiles = (state.hideOthers && n31) ? STATS.filter(([k]) => state.iv[k] === 31) : STATS;
  const gap = 16, inner = W - 160;
  const tw = tiles.length >= 4 ? (inner - (tiles.length - 1) * gap) / tiles.length : (inner - 3 * gap) / 4;
  const rowW = tiles.length * tw + (tiles.length - 1) * gap;
  const sx = 80 + (inner - rowW) / 2, ty = IY + 68, th = 112;
  tiles.forEach(([k, name], i) => {
    const x = sx + i * (tw + gap), v = state.iv[k], max = v === 31;
    rr(x, ty, tw, th, 20);
    if (max){ ctx.fillStyle = goldGrad(ty, th); ctx.fill(); }
    else { ctx.fillStyle = '#040b2c'; ctx.fill(); ctx.strokeStyle = '#1d2c63'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.textAlign = 'center';
    ctx.fillStyle = max ? '#3a2500' : '#6f81b3'; ctx.font = NUN9(28); ctx.fillText(name.toUpperCase(), x + tw / 2, ty + 38);
    ctx.fillStyle = max ? '#2a1a00' : '#7d8fbe'; ctx.font = LIL(60); ctx.fillText(String(v), x + tw / 2, ty + 98);
    ctx.textAlign = 'left';
  });

  // base: Valor | Vendedor
  const FY = 956, FH = 90;
  panel(48, FY, W - 96, FH, 28);
  const vals = valueParts();
  const baseY = FY + 60;
  const vSegs = [{ t: 'Valor: ', c: MUTED, font: NUN }];
  if (vals.length){
    vals.forEach((v, i) => { if (i) vSegs.push({ t: '  |  ', c: '#4a5c96', font: NUN }); vSegs.push({ t: v, c: GOLD, font: LIL, k: 1.18 }); });
  } else vSegs.push({ t: '—', c: '#4a5c96', font: LIL, k: 1.18 });
  const sSegs = [{ t: 'Vendedor: ', c: MUTED, font: NUN }, { t: state.seller || '—', c: WHITE, font: LIL, k: 1.18 }];
  // divide a faixa conforme o tamanho de cada lado (mín. 30% / máx. 70%)
  const innerW = W - 96 - 64, gapMid = 80;
  const widthAt = (segs, s) => segs.reduce((acc, g) => { ctx.font = g.font(s * (g.k || 1)); return acc + ctx.measureText(g.t).width; }, 0);
  const size = 38;
  const wv = widthAt(vSegs, size), ws = widthAt(sSegs, size);
  let split = (innerW - gapMid) * (wv / Math.max(1, wv + ws));
  split = Math.max((innerW - gapMid) * .3, Math.min((innerW - gapMid) * .7, split));
  const leftW = split, rightX = 80 + split + gapMid, rightW = innerW - gapMid - split;
  drawSegments(vSegs, 80, baseY, leftW, size, 18);
  ctx.fillStyle = 'rgba(120,145,210,.3)'; ctx.fillRect(80 + split + gapMid / 2 - 1, FY + 18, 2, FH - 36);
  drawSegments(sSegs, rightX, baseY, rightW, size, 18);
  blobDirty();
}

/* caixa do conteúdo não transparente do sprite (sprites 96x96 têm muita margem) */
const boxCache = new WeakMap();
function spriteBox(im){
  if (boxCache.has(im)) return boxCache.get(im);
  let box = { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight };
  try {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++){
      if (d[(y * c.width + x) * 4 + 3] > 12){ if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 >= x0) box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  } catch (_) {}
  boxCache.set(im, box);
  return box;
}

/* ---------- render agendado / exportação ---------- */
let raf = 0, fontsReady = false, cached = null, tmr = 0;
function scheduleRender(){ if (!fontsReady || raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function blobDirty(){ cached = null; clearTimeout(tmr); tmr = setTimeout(() => canvas.toBlob((b) => { cached = b; }, 'image/png'), 250); }
const getBlob = () => cached ? Promise.resolve(cached) : new Promise((r) => canvas.toBlob(r, 'image/png'));
function fileName(){
  const s = (x) => norm(x) || '';
  return ['rmt', s(state.poke ? state.poke.n : 'pokemon'), s(state.seller)].filter(Boolean).join('-') + '.png';
}
$('#btnDownload').addEventListener('click', async () => {
  if (!checkValor()) return;
  draw(); const blob = await getBlob(); if (!blob) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName();
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});
$('#btnOpen').addEventListener('click', () => { if (!checkValor()) return; draw(); $('#modalImg').src = canvas.toDataURL('image/png'); $('#modal').hidden = false; });
$('#modalClose').addEventListener('click', () => { $('#modal').hidden = true; });
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') $('#modal').hidden = true; });
(function(){
  try {
    const f = new File([new Blob(['x'], {type:'image/png'})], 'a.png', {type:'image/png'});
    if (navigator.canShare && navigator.canShare({ files: [f] })) $('#btnShare').hidden = false;
  } catch (_) {}
})();
$('#btnShare').addEventListener('click', async () => {
  if (!checkValor()) return;
  const blob = cached || await getBlob(); if (!blob) return;
  const file = new File([blob], fileName(), { type: 'image/png' });
  const t = (state.poke ? state.poke.n : 'Pokémon') + (count31() ? ' ' + count31() + 'x31' : '') + (state.seller ? ' · vendedor ' + state.seller : '');
  try { await navigator.share({ files: [file], text: t }); } catch (e) { if (e && e.name !== 'AbortError') alert('Não foi possível compartilhar. Use "Baixar imagem".'); }
});

/* ---------- init ---------- */
async function init(){
  try { const s = localStorage.getItem('rmt_seller'); if (s){ $('#seller').value = s; state.seller = s; } } catch (_) {}
  try {
    const [p, i] = await Promise.all([fetch('data/pokemon.json').then((r) => r.json()), fetch('data/items.json').then((r) => r.json())]);
    POKES = p; ITEM_GROUPS = i; ITEMS = i.flatMap((g) => g.items);
  } catch (e) {
    $('#form').insertAdjacentHTML('afterbegin', '<p style="color:#ff8a8a">Erro ao carregar os dados. Abra o site por um servidor (ex.: GitHub Pages), não direto do arquivo.</p>');
  }
  try { await Promise.all([document.fonts.load('40px Lilita', 'ÁÇÃ♂'), document.fonts.load('800 24px Nunito', 'ÁÇ')]); } catch (_) {}
  fontsReady = true; ivUi(); draw();
}
init();
})();
