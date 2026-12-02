const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 기본은 3D 첫 화면, ?hero=video 면 영상 첫 화면
const heroMode = new URLSearchParams(location.search).get('hero') !== 'video';
gsap.registerPlugin(ScrollTrigger);

if (heroMode) {
  document.querySelector('.hero').remove();
} else {
  const hv = document.querySelector('.hero video');
  hv.poster = hv.dataset.poster; hv.src = hv.dataset.src; hv.play().catch(() => {});
}
document.querySelectorAll('#cap .c[data-mode]').forEach(c => { if (c.dataset.mode !== (heroMode ? 'hero' : 'section')) c.remove(); });

let lenis;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = el => lenis ? lenis.scrollTo(el) : el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
const nav = document.getElementById('nav');
addEventListener('scroll', () => nav.classList.toggle('solid', scrollY > innerHeight * 0.6), { passive: true });

if (!heroMode && !reduce) {
  gsap.to('.hero h1 .l i', { y: 0, duration: 1.4, ease: 'expo.out', stagger: 0.1, delay: 0.15 });
  gsap.to('.hero p, .meta', { opacity: 1, duration: 1, delay: 0.9, stagger: 0.15 });
  gsap.to('.hero video', { scale: 1, yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
}

// ── 품목 데이터 (상세 내용은 main/js/data.js의 PD)
const ITEMS = [
  ['deox', '탈산제', 'Al 25–65 / 90+%', '국내 · 포스코엠텍', 'deox'],
  ['recarb_lump', '가탄제 · 소괴탄', 'FC 80–91%', '중국 · 러시아', 'lump'],
  ['recarb_pow', '가탄제 · 분탄', 'FC 75–82%', '중국 · 러시아', 'powder'],
  ['fesi', '페로실리콘', 'Si 75 · Si 60', '중국', 'fesi'],
  ['alscrap', '알루미늄 스크랩', 'ISRI · UBC · 70 Chip', '국내 · 미국 · 유럽 · 일본', 'alscrap'],
  ['simet', '메탈실리콘', '441 · 553 · 3303', '중국', 'simet'],
  ['alingot', '알루미늄 잉곳', 'P1020 · ADC12', 'ALBA · EGA · Rusal', 'alingot'],
  ['steel', '철강 제품 · EAF Dust', '형강 · 철근 · 후판', '국내 · 중동', 'steel']
];
// 두 사진을 좌우로 붙인 그림은 PC 팝업(세로로 긴 칸)에서 양쪽이 반씩 잘려, 위아래로 붙인 -v 사본을 쓴다. 모바일(가로 16:9)은 원본
const TALL_IMG = new Set(['steel', 'deox']);
const WHOLE_IMG = new Set(['deox']);
const ITEM = Object.fromEntries(ITEMS.map(([k, n, s, o, img]) => [k, { n, img }]));
// 품목 → 대표 투입 공정(3D 단계), 공정 → 그 공정 원료
const ITEM_STEP = { recarb_lump: 1, recarb_pow: 1, deox: 2, fesi: 2, steel: 5, alscrap: 6, simet: 6, alingot: 6 };
const STEP_ITEMS = { 1: ['recarb_lump', 'recarb_pow'], 2: ['deox', 'fesi'], 3: ['steel'], 4: ['recarb_lump', 'fesi', 'deox'], 5: ['steel'], 6: ['alscrap', 'simet', 'alingot'], 7: ['alingot'] };
// 3D 라벨 글자 조각 → 품목 (라벨 하나에 품목 여러 개면 조각마다 따로 누른다)
const LABEL_ITEM = {
  '가탄제': 'recarb_lump', '소괴탄': 'recarb_lump', '분탄 취입': 'recarb_pow', 'LF 가탄제': 'recarb_lump',
  '탈산제': 'deox', '페로실리콘': 'fesi', 'EAF Dust 자원화': 'steel', '형강': 'steel', '철근': 'steel', '후판': 'steel',
  '알루미늄 스크랩': 'alscrap', '잉곳': 'alingot', '잉곳(희석)': 'alingot', '메탈실리콘': 'simet', 'ADC12 합금 잉곳': 'alingot'
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 3D 무대 공통: 캡션 · 탭 · 자동 넘김 · 키보드 · 모바일은 같은 3D를 미리 렌더한 그림
// 원칙: 휠은 항상 페이지 스크롤. 단계 이동은 탭 · 라벨 · ←→ 같은 명시적 조작으로만
const MOB = matchMedia('(max-width: 760px)').matches;
const loadScript = src => new Promise((ok, fail) => { const el = document.createElement('script'); el.src = src; el.async = false; el.onload = ok; el.onerror = fail; document.head.appendChild(el); });
let threeReady;
const loadThree = () => threeReady ||= Promise.all(['build/three.min.js', 'examples/js/utils/BufferGeometryUtils.js', 'examples/js/environments/RoomEnvironment.js']
  .map(f => loadScript('https://cdn.jsdelivr.net/npm/three@0.147.0/' + f)));

function stage(o) {
  const sec = document.getElementById(o.sec), caps = [...sec.querySelectorAll('.cap .c')], tabs = sec.querySelector('.tabs');
  const st = { step: -1, line: null, auto: !reduce };
  const btns = o.names.map((n, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
    // 번호 탭: 3D 전체 화면의 번호 표시와 같은 번호
    b.innerHTML = (o.numbered && i ? `<i>${i}</i>` : '') + esc(n);
    b.addEventListener('click', () => { stopAuto(); setStep(i, true); }); tabs.appendChild(b); return b;
  });
  const phs = MOB ? caps.map((_, i) => { const d = document.createElement('div'); d.className = 'ph'; d.style.backgroundImage = `url(media/m/${o.mob}${i}.webp)`; sec.querySelector('.gl').appendChild(d); return d; }) : [];
  function setStep(i, user) {
    if (i === st.step) return; st.step = i;
    if (st.line) st.line.focus(i);
    phs.forEach((p, k) => k === i
      ? gsap.fromTo(p, { opacity: p.style.opacity || 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: reduce ? 0 : 0.8, ease: 'power2.out', overwrite: true })
      : gsap.to(p, { opacity: 0, duration: reduce ? 0 : 0.5, overwrite: true }));
    caps.forEach((c, k) => c.classList.toggle('on', k === i));
    sec.classList.toggle('overview', i === 0);
    btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', k === i); });
    // 모바일 탭 줄은 가로로 넘친다 → 고른 탭을 가운데로 (scrollIntoView는 페이지까지 세로로 움직여서 안 씀)
    if (MOB) tabs.scrollTo({ left: btns[i].offsetLeft - (tabs.clientWidth - btns[i].offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    if (user) history.replaceState(null, '', '#' + o.hashes[i]);
  }
  // 자동 넘김: 보일 때만 6초마다, 한 번이라도 직접 조작하면 다시 켜지지 않음
  function stopAuto() { st.auto = false; }
  // 보임 여부 · 준비 시점은 위치를 직접 잰다(IntersectionObserver는 헤드리스 등에서 늦거나 안 와서 3D가 안 뜨는 일이 있었다)
  const shown = () => { const r = sec.getBoundingClientRect(), vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return vis / Math.min(r.height, innerHeight); };
  Object.defineProperty(st, 'visible', { get: () => shown() > 0.5 });
  setInterval(() => { if (st.auto && st.visible && !document.hidden && !modalOpen()) setStep((st.step + 1) % caps.length); }, 6000);
  function mount() {
    if (MOB || st.mounting) return; st.mounting = true;
    removeEventListener('scroll', near);
    loadThree().then(() => loadScript(o.src)).then(() => {
      st.line = window[o.lib].mount(sec.querySelector('.gl'), sec.querySelector('.labels'));
      o.onLabels && o.onLabels(sec.querySelector('.labels'), st);
      st.line.focus(st.step);
    });
  }
  // 화면 1.6배 거리 안으로 들어오면 미리 준비
  function near() { const r = sec.getBoundingClientRect(); if (r.top < innerHeight * 1.6 && r.bottom > -innerHeight * 0.6) mount(); }
  if (o.eager) mount(); else { addEventListener('scroll', near, { passive: true }); near(); }
  setStep(0);
  return Object.assign(st, { setStep, stopAuto, caps, sec, hashes: o.hashes });
}

const proc = stage({
  sec: 'process', lib: 'SteelLine', src: 'js/steel-line.js', mob: 's', eager: heroMode, numbered: true,
  names: ['전체', '전기로', '출강', '집진', 'LF 정련', '연주 · 압연', 'Al 용해', 'Al 주조'],
  hashes: ['process', 'eaf', 'tap', 'dust', 'lf', 'cc', 'al-melt', 'al-cast'],
  onLabels(layer, st) {
    layer.querySelectorAll('.sl-label').forEach(el => {
      const step = +el.dataset.step;
      if (el.classList.contains('sl-st') || el.classList.contains('sl-no')) {
        el.setAttribute('role', 'button'); el.tabIndex = 0;
        const go = () => { st.stopAuto(); st.setStep(step, true); };
        el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        return;
      }
      // 원료 · 산출 라벨: ' · '로 나눠 품목마다 따로 누르게
      el.innerHTML = el.textContent.split(' · ').map(part => {
        const k = LABEL_ITEM[part.trim()];
        return k ? `<button type="button" data-k="${k}">${esc(part)}</button>` : `<span>${esc(part)}</span>`;
      }).join('<i> · </i>');
      el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { st.stopAuto(); openItem(b.dataset.k); }));
    });
  }
});
// 공정 캡션마다 그 공정에 들어가는 원료 칩
proc.caps.forEach((c, i) => {
  const ks = STEP_ITEMS[i]; if (!ks) return;
  const d = document.createElement('div'); d.className = 'chips';
  d.innerHTML = ks.map(k => `<button type="button" data-k="${k}"><img src="media/icon/${k}.webp" alt="">${esc(ITEM[k].n)}</button>`).join('');
  d.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { proc.stopAuto(); openItem(b.dataset.k); }));
  c.appendChild(d);
});

const route = stage({
  sec: 'story', lib: 'RouteLine', src: 'js/route-line.js', mob: 'r',
  names: ['전체', '계약', '선적', '통관', '납품'],
  hashes: ['story', 'contract', 'ship', 'customs', 'delivery'],
  onLabels(layer, st) {
    layer.querySelectorAll('.sl-label').forEach(el => {
      el.setAttribute('role', 'button'); el.tabIndex = 0;
      const go = () => { st.stopAuto(); st.setStep(+el.dataset.step, true); };
      el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }
});

// ←→: 화면에 더 많이 보이는 무대의 단계를 넘긴다
addEventListener('keydown', e => {
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || modalOpen() || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const s = [proc, route].find(x => x.visible); if (!s) return;
  const n = s.caps.length; s.stopAuto(); s.setStep((s.step + (e.key === 'ArrowRight' ? 1 : n - 1)) % n, true);
});

// ── 품목 목록
document.getElementById('rows').innerHTML = ITEMS.map(([k, n, s, o], i) =>
  `<button class="row" data-k="${k}"><span class="idx">${String(i + 1).padStart(2, '0')}</span><img class="ico" src="media/icon/${k}.webp" alt="" loading="lazy"><h3>${n}</h3><span class="s">${s}</span><span class="o">${o}</span><span class="go">→</span></button>`).join('');
document.querySelectorAll('.row').forEach(r => r.addEventListener('click', () => openItem(r.dataset.k)));

// ── 품목 팝업: 실물 참고 사진 + 규격 + 투입 공정 보기
const modal = document.getElementById('panel'), scrim = document.getElementById('scrim');
const modalOpen = () => modal.classList.contains('open');
let lastFocus;
function openItem(k) {
  const d = PD[k]; if (!d) return;
  if (!modalOpen()) lastFocus = document.activeElement;
  const step = ITEM_STEP[k];
  modal.innerHTML = `<button class="x" type="button" aria-label="닫기">×</button>
    <figure${WHOLE_IMG.has(k) ? ' class="whole"' : ''}><picture>${TALL_IMG.has(k) ? `<source media="(min-width: 761px)" srcset="media/img/${ITEM[k].img}-v.jpg">` : ''}<img src="media/img/${ITEM[k].img}.jpg" alt=""></picture><figcaption>참고 이미지</figcaption></figure>
    <div class="b"><div class="hd"><img class="ico" src="media/icon/${k}.webp" alt=""><div><div class="cat">${esc(d.cat)}</div><h3>${esc(d.name)}</h3><div class="org">원산지 · ${esc(d.origin)}</div></div></div>
    <p class="desc">${esc(d.desc)}</p>
    <h4>규격</h4><dl>${d.specs.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <h4>쓰이는 곳</h4><ul>${d.apps.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
    <div class="acts">${step != null ? '<button class="see" type="button">투입 공정 보기</button>' : ''}<a class="ask" href="mailto:a1@a1kor.com?subject=${encodeURIComponent('[문의] ' + d.name)}">이 품목 문의하기</a></div></div>`;
  modal.querySelector('.x').addEventListener('click', closeItem);
  const see = modal.querySelector('.see');
  if (see) see.addEventListener('click', () => { closeItem(true); proc.stopAuto(); scrollToEl(proc.sec); proc.setStep(step, true); });
  modal.scrollTop = 0;
  modal.classList.add('open'); scrim.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
  history.replaceState(null, '', '#item-' + k);
  lenis && lenis.stop(); modal.focus();
}
function closeItem(keepHash) {
  modal.classList.remove('open'); scrim.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
  if (keepHash !== true) history.replaceState(null, '', location.pathname + location.search);
  lenis && lenis.start(); lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
}
scrim.addEventListener('click', closeItem);
addEventListener('keydown', e => { if (e.key === 'Escape' && modalOpen()) closeItem(); });

// ── 주소 공유: #lf · #ship 은 그 단계로, #item-fesi 는 품목 팝업으로
function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return;
  if (h.startsWith('item-')) { if (PD[h.slice(5)]) openItem(h.slice(5)); return; }
  for (const s of [proc, route]) {
    const i = s.hashes.indexOf(h);
    if (i >= 0) { s.stopAuto(); s.setStep(i); requestAnimationFrame(() => scrollToEl(s.sec)); return; }
  }
}
fromHash();

// 내비 앵커는 Lenis로 부드럽게
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const t = document.querySelector(a.getAttribute('href')); if (!t) return;
  e.preventDefault(); scrollToEl(t);
}));
