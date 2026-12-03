/* Thorn · site script. One file for every page. No libraries. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  root.classList.remove('no-js');
  window.dataLayer = window.dataLayer || [];
  const track = (event, params = {}) => window.dataLayer.push({ event, ...params });
  const qs = new URLSearchParams(location.search);

  /* ---------- Miami time + hours ---------- */
  // Sun–Thu 11:30 AM–11 PM, Fri–Sat 11:30 AM–1 AM. Minutes after midnight; 25:00 = 1 AM next day.
  const OPEN = 690, CLOSE = [1380, 1380, 1380, 1380, 1380, 1500, 1500];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function miamiNow() {
    if (qs.get('at')) {                                         // ?at=2026-12-03T17:30 previews any hour
      const [d, t] = qs.get('at').split('T'), [Y, M, D] = d.split('-').map(Number), [h, m] = (t || '12:00').split(':').map(Number);
      const dt = new Date(Y, M - 1, D);
      return { day: dt.getDay(), min: h * 60 + m, date: D, month: M - 1, year: Y };
    }
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', day: 'numeric', month: 'numeric', year: 'numeric' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: (+p.hour % 24) * 60 + +p.minute, date: +p.day, month: +p.month - 1, year: +p.year };
  }
  const fmt = m => { m %= 1440; const h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM', hh = h % 12 || 12; return mm ? `${hh}:${String(mm).padStart(2, '0')} ${ap}` : `${hh} ${ap}`; };
  function status(now) {
    const prev = (now.day + 6) % 7;
    if (now.min < CLOSE[prev] - 1440) return { open: true, until: CLOSE[prev] - 1440, soon: CLOSE[prev] - 1440 - now.min <= 60 };
    if (now.min >= OPEN && now.min < CLOSE[now.day]) return { open: true, until: CLOSE[now.day], soon: CLOSE[now.day] - now.min <= 60 };
    return { open: false, opens: now.min < OPEN ? 'today' : 'tomorrow' };
  }
  const now = miamiNow();
  if (occurs('last:0', now.year, now.month, now.date)) CLOSE[0] = 1440;   // karaoke night: open an extra hour
  const st = status(now);
  $$('[data-open]').forEach(el => {
    el.classList.add(st.open ? 'is-open' : 'is-closed');
    const t = $('span', el) || el;
    const long = st.open ? (st.soon ? `Closing soon · ${fmt(st.until)}` : `Open now · until ${fmt(st.until)}`) : `Closed · opens ${st.opens} 11:30 AM`;
    if (!el.classList.contains('open-pill')) { t.textContent = long; return; }
    /* the header pill also gets a short label, shown on narrow phones so the menu button stays on screen */
    const short = st.open ? (st.soon ? `Closing ${fmt(st.until)}` : `Open · until ${fmt(st.until)}`) : `Opens ${st.opens === 'today' ? '' : 'tomorrow '}11:30 AM`;
    t.textContent = '';
    [['pl', long], ['ps', short]].forEach(([c, txt]) => { const s = document.createElement('span'); s.className = c; s.textContent = txt; t.appendChild(s); });
  });
  $$('.hours tr[data-day]').forEach(tr => { if (+tr.dataset.day === now.day) tr.classList.add('today'); });

  /* ---------- header, menus, sheets ---------- */
  const hdr = $('.hdr'), mnav = $('.mnav'), burger = $('.burger');
  const onScroll = () => hdr && hdr.classList.toggle('solid', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (burger) burger.addEventListener('click', () => {
    const open = !hdr.classList.contains('open-nav');
    hdr.classList.toggle('open-nav', open); mnav.classList.toggle('show', open);
    burger.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('.nav > li > button').forEach(b => b.addEventListener('click', () => {
    const li = b.parentElement, on = !li.classList.contains('show');
    $$('.nav > li.show').forEach(x => x.classList.remove('show'));
    li.classList.toggle('show', on); b.setAttribute('aria-expanded', on);
  }));
  document.addEventListener('click', e => { if (!e.target.closest('.nav')) $$('.nav > li.show').forEach(x => x.classList.remove('show')); });
  const sheet = $('#hours-sheet');
  $$('[data-hours]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); sheet.classList.add('show'); $('.x', sheet).focus(); track('hours_open'); }));
  if (sheet) {
    sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('.x')) sheet.classList.remove('show'); });
    addEventListener('keydown', e => { if (e.key === 'Escape') sheet.classList.remove('show'); });
  }

  /* ---------- recurring events: next date ---------- */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function occurs(rule, y, m, d) {                          // does rule fall on this date?
    const dt = new Date(y, m, d), wd = dt.getDay(), last = new Date(y, m + 1, 0).getDate();
    const [kind, a, b] = rule.split(':');
    if (kind === 'weekly') return wd === +a;
    if (kind === 'weekdays') return wd >= 1 && wd <= 5;
    if (kind === 'weekend') return wd === 0 || wd === 6;
    if (kind === 'nth') return wd === +b && Math.ceil(d / 7) === +a;
    if (kind === 'last') return wd === +a && d + 7 > last;
    return false;
  }
  function nextDate(rule, endMin) {
    for (let i = 0; i < 70; i++) {
      const dt = new Date(now.year, now.month, now.date + i);
      if (occurs(rule, dt.getFullYear(), dt.getMonth(), dt.getDate())) {
        if (i === 0 && endMin && now.min >= endMin) continue;
        return { dt, i };
      }
    }
  }
  $$('[data-next]').forEach(el => {
    const n = nextDate(el.dataset.next, +el.dataset.end || 0); if (!n) return;
    const label = n.i === 0 ? 'Tonight' : n.i === 1 ? 'Tomorrow' : `${DAYS[n.dt.getDay()].slice(0, 3)}, ${MON[n.dt.getMonth()]} ${n.dt.getDate()}`;
    if (el.dataset.style === 'badge') { $('b', el).textContent = n.dt.getDate(); $('span', el).textContent = `${DAYS[n.dt.getDay()].slice(0, 3)} · ${MON[n.dt.getMonth()]}`; }
    else el.textContent = (el.dataset.prefix ?? 'Next: ') + label;
  });
  $$('.cal .c[data-date]').forEach(c => { const [y, m, d] = c.dataset.date.split('-').map(Number); if (y === now.year && m - 1 === now.month && d === now.date) c.classList.add('today'); });

  /* ---------- what's on today (home) ---------- */
  const tonight = $('[data-tonight]');
  if (tonight) {
    const on = [];
    const t = (r) => occurs(r, now.year, now.month, now.date);
    if (t('nth:2:0')) on.push(['Today · 1–4 PM', 'Salsero Sunday', 'DJ Miami Nights and free salsa lessons with Erica Menezes, with the brunch menu.', '/thorn-miami-preview/events/salsero-sunday/']);
    if (t('last:0')) on.push(['Tonight · 8 PM–midnight', 'Karaoke Night', 'Grab the mic. We stay open an extra hour.', '/thorn-miami-preview/events/karaoke-night/']);
    if (t('nth:1:2')) on.push(['Tonight · 8–10 PM', 'Tuesday Night Comedy', 'Local comedians hosted by Dade County Comedy.', '/thorn-miami-preview/events/comedy-night/']);
    if (t('weekly:4')) on.push(['Tonight · 6–9 PM', 'Ladies Night', 'Drink specials and a DJ spinning throwbacks.', '/thorn-miami-preview/events/ladies-night/']);
    if (t('weekend') && !t('nth:2:0')) on.push(['Today · 11:30 AM–3 PM', 'Weekend Brunch', now.day === 0 ? 'Mimosas from $10, and a DJ from 1 to 4 PM.' : 'Mimosas from $10, a bottle for $25.', '/thorn-miami-preview/brunch/']);
    if (t('weekdays') && !t('weekly:4')) on.push(['Today · 4–7 PM', 'Happy Hour', 'Specialty cocktails $12, wells $10, a shot and a beer $7.', '/thorn-miami-preview/happy-hour/']);
    if (on[0]) {
      const [w, h, s, u] = on[0];
      $('.when', tonight).textContent = w; $('.what', tonight).innerHTML = `${h}<small>${s}</small>`; (tonight.tagName === 'A' ? tonight : $('a', tonight)).href = u;
    }
  }

  /* ---------- the hour-aware pop-up ---------- */
  const pop = $('#pop');
  if (pop && !document.body.hasAttribute('data-nopop')) {
    const d = now.day, m = now.min, wk = d >= 1 && d <= 5;
    const T = (r) => occurs(r, now.year, now.month, now.date);
    let k = null;
    if (!st.open) k = 'closed';
    else if (m < 120) k = 'late';                                // after midnight on Fri and Sat
    else if (T('last:0') && m >= 1020) k = 'karaoke';
    else if (T('nth:1:2') && m >= 1020 && m < 1290) k = 'comedy';
    else if (d === 4 && m >= 1020 && m < 1260) k = 'ladies';
    else if (wk && m >= 900 && m < 1140) k = 'happy';
    else if (wk && m < 900) k = 'lunch';
    else if (!wk && m < 900) k = T('nth:2:0') ? 'salsa' : 'brunch';
    else if (d <= 4 && m >= 1320) k = 'late';                    // Sad Hour: Sun–Thu from 10 PM, Fri–Sat from midnight
    else k = 'dinner';
    if (qs.get('pop')) k = qs.get('pop');
    const P = {
      lunch:   ['Weekdays · from 11:30 AM', 'Lunch, ready to go.', 'Order ahead and skip the wait, or stay and we’ll hold a table. Lunch specials until 3.', ['Order pickup', '/thorn-miami-preview/order/', 'lime'], ['Lunch menu', '/thorn-miami-preview/lunch/'], 'sections_left'],
      happy:   ['Mon–Fri · 4–7 PM', m < 960 ? 'Happy hour starts at 4.' : 'Happy hour is on until 7.', 'Specialty cocktails $12, well cocktails $10, a shot and a beer $7.', ['See happy hour', '/thorn-miami-preview/happy-hour/', 'lime'], ['Directions', '/thorn-miami-preview/visit/'], 'about_us_left'],
      ladies:  ['Tonight · 6–9 PM', 'Ladies Night starts at 6.', 'Drink specials and a DJ spinning throwbacks. Come hungry, bring your girls.', ['Ladies Night', '/thorn-miami-preview/events/ladies-night/', 'lime'], ['Order pickup', '/thorn-miami-preview/order/'], 'about_us_left'],
      brunch:  ['Sat & Sun · 11:30 AM–3 PM', 'Brunch is on.', 'Mimosas from $10 or a bottle for $25, croissant money bread, B.E.C. loaded fries.', ['Brunch menu', '/thorn-miami-preview/brunch/', 'lime'], ['Directions', '/thorn-miami-preview/visit/'], 'sections_right'],
      salsa:   ['Today · 1–4 PM', 'It’s Salsero Sunday.', 'DJ Miami Nights and a free salsa lesson with Erica Menezes, with brunch.', ['Salsero Sunday', '/thorn-miami-preview/events/salsero-sunday/', 'lime'], ['Brunch menu', '/thorn-miami-preview/brunch/'], 'events_page_back'],
      karaoke: ['Tonight · 8 PM–midnight', 'Karaoke Night.', 'Last Sunday of the month. Grab the mic, we stay open an extra hour.', ['Karaoke Night', '/thorn-miami-preview/events/karaoke-night/', 'lime'], ['Directions', '/thorn-miami-preview/visit/'], 'drinks_back'],
      comedy:  ['Tonight · 8–10 PM', 'Comedy night.', 'Local comedians hosted by Dade County Comedy. Grab a drink and a seat.', ['Comedy night', '/thorn-miami-preview/events/comedy-night/', 'lime'], ['Directions', '/thorn-miami-preview/visit/'], 'drinks_back'],
      dinner:  ['Open until ' + fmt(st.until || 1380), 'Dinner, your way.', 'Order pickup from the full menu, or come in. Walk-ins welcome.', ['Order pickup', '/thorn-miami-preview/order/', 'lime'], ['The menu', '/thorn-miami-preview/menu/'], 'food_back'],
      late:    ['Late night · Sad Hour', 'The late menu is on.', 'Smash burgers, fancy fries and wings, until close.', ['Late-night menu', '/thorn-miami-preview/late-night/', 'lime'], ['Directions', '/thorn-miami-preview/visit/'], 'sections_left'],
      closed:  ['We open at 11:30 AM', 'See you ' + (st.opens || 'tomorrow') + '.', 'Plan ahead: the menu, this week’s events and a table for your group.', ['The menu', '/thorn-miami-preview/menu/', 'lime'], ['Events', '/thorn-miami-preview/events/'], 'video_poster_v1'],
    }[k];
    if (P && !sessionStorage.getItem('thorn-pop')) {
      const [kk, h, p, a, b, img] = P;
      const glue = t => t.split(' · ').map(x => /\d/.test(x) && x.length <= 15 ? `<span class="nw">${x}</span>` : x).join('\u00a0· ');   // '6–9 PM' stays on one line
      pop.innerHTML = `<img src="/thorn-miami-preview/assets/img/${img}-400.webp" alt="" width="200" height="300"><div class="bd"><div class="k">${glue(kk)}</div><h3>${h}</h3><p>${p}</p>
        <div class="row"><a class="btn sm ${a[2] || ''}" href="${a[1]}?src=popup-${k}">${a[0]}</a><a class="btn sm" href="${b[1]}?src=popup-${k}">${b[0]}</a></div></div>
        <button class="no" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
      setTimeout(() => { pop.classList.add('show'); track('popup_view', { popup: k }); }, qs.get('pop') ? 50 : 6000);
      pop.addEventListener('click', e => {
        if (e.target.closest('.no')) { pop.classList.remove('show'); track('popup_close', { popup: k }); }
        if (e.target.closest('a')) track('popup_click', { popup: k });
        sessionStorage.setItem('thorn-pop', '1');
      });
    }
  }

  /* ---------- menu tabs: mark the section in view ---------- */
  const anchors = $$('.mtabs a.anchor');
  if (anchors.length && 'IntersectionObserver' in window) {
    const map = new Map(anchors.map(a => [a.hash.slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { anchors.forEach(a => a.removeAttribute('aria-current')); const a = map.get(e.target.id); if (a) { a.setAttribute('aria-current', 'true'); a.scrollIntoView({ block: 'nearest', inline: 'center' }); } }
    }), { rootMargin: '-30% 0px -60% 0px' });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- forms: check, then send (endpoint if set, email otherwise) ---------- */
  $$('form[data-form]').forEach(f => {
    f.noValidate = true;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      let ok = true;
      $$('[required]', f).forEach(i => {
        const bad = i.type === 'email' ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value) : !i.value.trim();
        const fl = i.closest('.field'); if (fl) fl.classList.toggle('bad', bad); if (bad && ok) { i.focus(); ok = false; }
      });
      $$('.checks[data-required]', f).forEach(g => { const bad = !$$('input:checked', g).length; g.closest('.field').classList.toggle('bad', bad); if (bad) ok = false; });
      if (!ok) return;
      const data = {}; new FormData(f).forEach((v, k) => { data[k] = data[k] ? data[k] + ', ' + v : v; });
      const kind = f.dataset.form;
      track('generate_lead', { form: kind });
      if (f.dataset.endpoint) {
        try { await fetch(f.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ form: kind, page: location.pathname, ...data }) }); } catch (_) {}
      } else if (f.dataset.mailto) {
        const body = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join('\n');
        location.href = `mailto:${f.dataset.mailto}?subject=${encodeURIComponent(f.dataset.subject || 'Website inquiry')}&body=${encodeURIComponent(body)}`;
      }
      const w = f.closest('.form-wrap');
      if (w) { w.classList.add('sent'); w.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      else f.innerHTML = '<span class="small" style="color:var(--lime)">Thanks, you’re on the list.</span>';
    });
  });

  /* ---------- tracking for the actions that make money ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    const h = a.getAttribute('href') || '';
    if (h.startsWith('tel:')) track('call_click', { where: a.dataset.where || location.pathname });
    else if (h.includes('toasttab.com/online')) track('order_click', { channel: 'toast_pickup' });
    else if (h.includes('ubereats.com')) track('order_click', { channel: 'uber_eats' });
    else if (h.includes('egiftcards')) track('giftcard_click');
    else if (h.includes('google.com/maps')) track('directions_click', { from: a.dataset.from || '' });
  });

  /* ---------- reveal on scroll ---------- */
  const rv = $$('.rv');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(el => el.classList.add('in'));

  /* ---------- the pour: scroll plays a 150-frame render on a canvas ---------- */
  $$('.pour[data-frames]').forEach(section => {
    const FRAMES = +section.dataset.count || 150, base = section.dataset.frames;
    const canvas = $('canvas', section), ctx = canvas.getContext('2d', { alpha: false });
    const cue = $('.cue', section), bar = $('.prog b', section);
    const beats = $$('.beat', section).map(el => ({ el, a: +el.dataset.in, b: +el.dataset.hold, c: +el.dataset.out }));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const set = innerWidth <= 760 ? 'm' : 'd';
    const ext = section.dataset.ext || 'webp';
    const AX = section.dataset.ax !== undefined ? +section.dataset.ax : 0.5;      // where the glass sits across a wide screen (0.5 = centre)
    const BOX = +section.dataset.box || 0.66, BG = /^#[0-9a-f]{6}$/i.test(section.dataset.bg || '') ? section.dataset.bg : '#000000';
    const UNDER = section.dataset.belowHeader !== undefined, hdr = $('.hdr');   // data-below-header: the frame starts under the header bar, so nothing at its top edge hides behind it
    // data-content: where the drink sits inside a frame (left top right bottom, 0-1), so it can be kept clear of the words and the phone's bottom bar
    const [CL, CT, CR, CB] = (section.dataset.content || '0 0 1 1').split(' ').map(Number), mbar = $('.mbar');
    let Z = null;
    const measure = () => {     // in canvas pixels: the line the drink must stay above, and the left/right edges it must stay between
      const k = canvas.width / (canvas.clientWidth || canvas.width), W = canvas.width, H = canvas.height, pad = 16 * k;
      let floor = H, left = 0, right = W;
      const mb = mbar && getComputedStyle(mbar).display !== 'none' ? mbar.offsetHeight * k : 0;
      if (mb) floor = H - mb - pad;
      for (const { el } of beats) {
        const bw = el.offsetWidth * k, bl = el.offsetLeft * k, bt = el.offsetTop * k;
        if (!bw) continue;
        if (bw > W * 0.6) floor = Math.min(floor, bt - pad);                    // words across the screen: the drink stays above them
        else if (bl + bw / 2 < W / 2) left = Math.max(left, bl + bw + pad);   // words on the left: the drink stays to their right
        else right = Math.min(right, bl - pad);                                // words on the right: the drink stays to their left
      }
      return { k, floor, left, right };
    };
    const zone = (nw, nh) => {
      // words on both sides with too little room between them for the drink: all the words go to the left (class one-side) and the drink sits right of them
      section.classList.remove('one-side');
      let z = measure();
      const W = canvas.width, H = canvas.height, need = (CR - CL) * nw * Math.min(W / nw, H / nh) * 0.8;
      if (z.right < W && z.right - z.left < need) { section.classList.add('one-side'); z = measure(); }
      return z;
    };
    const imgs = new Array(FRAMES), ok = new Uint8Array(FRAMES);
    let cur = 0, drawn = -1, dirty = true, started = false, visible = false;
    const order = [], seen = new Set();
    for (const step of [FRAMES, 32, 16, 8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    if (!seen.has(FRAMES - 1)) order.splice(1, 0, FRAMES - 1); else { order.splice(order.indexOf(FRAMES - 1), 1); order.splice(1, 0, FRAMES - 1); }
    // data-defer: until the visitor scrolls, touches or types (or 5 s pass) only the first frame loads, so the first screen stays light
    let next = 0, gate = section.dataset.defer !== undefined ? 1 : Infinity;
    const pump = () => {
      if (next >= order.length || next >= gate) return;
      const i = order[next++], im = new Image();
      im.decoding = 'async';
      im.onload = () => { ok[i] = 1; dirty = true; pump(); };
      im.onerror = pump;
      im.src = `${base}/${set}/${String(i + 1).padStart(4, '0')}.${ext}`;
      imgs[i] = im;
    };
    const start = () => { if (started) return; started = true; for (let k = 0; k < 6; k++) pump(); };
    if (gate !== Infinity) {
      const EV = ['scroll', 'wheel', 'touchstart', 'keydown', 'pointerdown'];
      const release = () => { if (gate === Infinity) return; gate = Infinity; EV.forEach(ev => removeEventListener(ev, release)); if (started) for (let k = 0; k < 6; k++) pump(); };
      EV.forEach(ev => addEventListener(ev, release, { passive: true }));
      setTimeout(release, 5000);
    }
    if (section.dataset.eager !== undefined) start();
    new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) start(); }), { rootMargin: '150% 0px' }).observe(section);
    const nearest = i => { for (let d = 0; d < FRAMES; d++) { if (i - d >= 0 && ok[i - d]) return i - d; if (i + d < FRAMES && ok[i + d]) return i + d; } return -1; };
    const size = () => { const dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = Math.round(canvas.clientWidth * dpr); canvas.height = Math.round(canvas.clientHeight * dpr); Z = null; drawn = -1; dirty = true; };
    if (document.fonts) document.fonts.ready.then(size);       // the words' size settles once the fonts are in
    const draw = i => {
      const im = imgs[i], W = canvas.width, H = canvas.height, tall = W / H < 0.9, nw = im.naturalWidth, nh = im.naturalHeight;
      const z = Z || (Z = zone(nw, nh)), top = UNDER && hdr ? hdr.offsetHeight * z.k : 0, boxH = (tall ? H * BOX : H) - top;
      const fit = Math.min((z.floor - top) / ((CB - CT) * nh), (z.right - z.left) / ((CR - CL) * nw));
      const s = Math.max(0.05, Math.min(W / nw, boxH / nh, fit)), w = nw * s, h = nh * s;
      let x = tall ? (W - w) / 2 : (W - w) * AX, y = top + (tall ? Math.max(0, boxH - h) : (boxH - h) / 2);
      x = Math.min(Math.max(x, z.left - CL * w), z.right - CR * w);
      y = Math.min(y, z.floor - CB * h);
      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, x, y, w, h);
      if (y > 1 && !UNDER) { const g = ctx.createLinearGradient(0, y, 0, y + h * .12); g.addColorStop(0, BG); g.addColorStop(1, BG + '00'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h * .12); }
    };
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = t => t * t * (3 - 2 * t);
    const progress = () => { const r = section.getBoundingClientRect(), run = section.offsetHeight - innerHeight; return run > 0 ? clamp(-r.top / run, 0, 1) : 1; };
    const tick = () => {
      if (visible || dirty) {
        const p = still ? 1 : progress(), target = p * (FRAMES - 1);
        cur += (target - cur) * (still ? 1 : 0.14); if (Math.abs(target - cur) < .01) cur = target;
        const want = nearest(Math.round(cur));
        if (want >= 0 && (want !== drawn || dirty)) { draw(want); drawn = want; dirty = false; }
        for (const { el, a, b, c } of beats) {
          const fin = a < 0 ? 1 : clamp((p - a) / (b - a), 0, 1), fout = 1 - clamp((p - c) / .07, 0, 1), o = still ? (el === beats[0].el ? 1 : 0) : ease(fin) * ease(fout);
          el.style.opacity = o.toFixed(3); el.style.transform = `translateY(${((1 - ease(fin)) * 18 - (1 - ease(fout)) * 12).toFixed(1)}px)`; el.style.pointerEvents = o > .5 ? 'auto' : 'none';
        }
        if (cue) cue.style.opacity = (1 - clamp(p / .03, 0, 1)).toFixed(3);
        if (bar) bar.style.transform = `scaleY(${p.toFixed(4)})`;
      }
      requestAnimationFrame(tick);
    };
    addEventListener('resize', size); size(); requestAnimationFrame(tick);
  });

  /* ---------- the reel: plays muted while on screen, with a pause button; nothing loads until it is near ---------- */
  $$('.reel').forEach(box => {
    const v = $('video', box), btn = $('.reel-btn', box);
    if (!v) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const src = innerWidth <= 760 ? (v.dataset.m || v.dataset.d) : (v.dataset.d || v.dataset.m);
    let loaded = false, paused = still, played = false, onscreen = false;
    const load = () => { if (loaded) return; loaded = true; v.src = src; v.load(); };
    const show = () => {
      box.classList.toggle('paused', paused);
      if (btn) { btn.setAttribute('aria-pressed', String(!paused)); btn.setAttribute('aria-label', paused ? 'Play the video' : 'Pause the video'); }
    };
    const play = () => {
      load(); const pr = v.play(); if (pr && pr.catch) pr.catch(() => { paused = true; show(); });
      if (!played) { played = true; track('video_play', { video_title: v.dataset.title || 'Thorn reel' }); }
    };
    new IntersectionObserver(es => es.forEach(e => {
      onscreen = e.isIntersecting;
      if (onscreen && !paused) play(); else if (!onscreen) v.pause();
    }), { threshold: 0.35 }).observe(box);
    new IntersectionObserver(es => es.forEach(e => {                     // poster and video load as the visitor gets close
      if (!e.isIntersecting) return;
      if (v.dataset.poster && !v.getAttribute('poster')) v.poster = v.dataset.poster;
      if (!still) load();
    }), { rootMargin: '60% 0px' }).observe(box);
    if (btn) btn.addEventListener('click', () => { paused = !paused; show(); if (paused) v.pause(); else play(); });
    show();
  });
})();
