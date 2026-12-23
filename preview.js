/* Interactive, offline-safe preview of the WhatsApp-inspired interface.
   Activated only with ?preview=1 (or ?demo=1). The real Firebase client is not loaded in this mode. */
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  if (qs.get('preview') !== '1' && qs.get('demo') !== '1') return;

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const EMOJ = window.WA_Emoji || null;
  const et = v => EMOJ ? EMOJ.html(v) : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svgUri = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const linkify = text => {
    const safe = esc(text);
    return safe.replace(/((?:https?:\/\/|www\.)[^\s<]+)/gi, u => `<a href="${u.startsWith('http') ? u : 'https://' + u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  };
  const now = Date.now(), MIN = 60000, HOUR = 3600000, DAY = 86400000;
  document.documentElement.classList.add('wa-preview', 'app-ready');

  /* ---------- palette-safe inline SVG avatars and photos (no network needed) ---------- */
  function avatar(bg1, bg2, skin, hair, shirt, kind) {
    let inner = '';
    if (kind === 'group') {
      inner = '<circle cx="35" cy="41" r="13" fill="#f5cbb6"/><path d="M16 79c2-17 11-25 23-25s20 8 22 25" fill="#8bd3c7"/><path d="M23 38c0-12 23-15 25 1-8-4-17-4-25-1Z" fill="#2d201b"/><circle cx="64" cy="38" r="15" fill="#d99b78"/><path d="M40 78c2-20 12-29 25-29s22 10 23 29" fill="#fff"/><path d="M49 34c1-17 28-18 30 2-9-7-20-7-30-2Z" fill="#2d2420"/>';
    } else if (kind === 'ai') {
      inner = '<circle cx="48" cy="48" r="31" fill="#111111" opacity=".2"/><path d="m48 20 6.8 19.2L74 46l-19.2 6.8L48 72l-6.8-19.2L22 46l19.2-6.8Z" fill="#111111"/><circle cx="67" cy="28" r="4" fill="#fff"/>';
    } else {
      inner = `<ellipse cx="48" cy="101" rx="31" ry="31" fill="${shirt}"/><path d="M43 59h10v13H43z" fill="${skin}"/><circle cx="48" cy="41" r="18" fill="${skin}"/><path d="M30 40c-1-17 9-24 20-23 11 1 18 9 16 24-4-9-11-13-21-13-5 4-10 8-15 12Z" fill="${hair}"/><circle cx="41.5" cy="42" r="1.5" fill="#2d2520"/><circle cx="54.5" cy="42" r="1.5" fill="#2d2520"/><path d="M43 50c3 2.5 7 2.5 10 0" stroke="#9b5d4c" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    }
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs><rect width="96" height="96" fill="url(#g)"/>${inner}</svg>`);
  }

  const AV = {
    me: avatar('#7dcdbb', '#279c85', '#b97955', '#211915', '#334155'),
    amina: avatar('#f7c5a8', '#e89573', '#9d5e40', '#241915', '#7c3aed'),
    thabo: avatar('#8fc5ea', '#4f8fc4', '#7d4b33', '#1c1714', '#0f766e'),
    lerato: avatar('#f6d38b', '#eaa856', '#a86645', '#2b1c18', '#db2777'),
    zanele: avatar('#d3b8f4', '#9b75dc', '#8d5538', '#211715', '#0891b2'),
    sipho: avatar('#a8dfb5', '#5bb885', '#7c4a32', '#191614', '#1e40af'),
    mum: avatar('#f5b8c9', '#dc7696', '#94593d', '#3a2620', '#c2410c'),
    josh: avatar('#c2d4f7', '#7899dc', '#d59673', '#513424', '#0e7490'),
    group: avatar('#90e0c7', '#28a882', '#d99b78', '#2d2420', '#fff', 'group'),
    family: avatar('#ffd18c', '#f0a44b', '#d99b78', '#2d2420', '#fff', 'group'),
    ai: avatar('#eeeeee', '#dddddd', '', '', '', 'ai'),
    weekend: avatar('#8de0e8', '#3ca6c4', '#d99b78', '#2d2420', '#fff', 'group')
  };

  function scenePhoto(variant) {
    const sets = [
      ['#ffcf70', '#f27e63', '#5a4268', '#26333f', '#fff3cf'],
      ['#8dd8ef', '#4ca5c8', '#3d6f78', '#183f45', '#fffbe8'],
      ['#b4a8ee', '#ee91ad', '#514b78', '#272944', '#fff4d9']
    ];
    const p = sets[variant % sets.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><rect width="640" height="420" fill="url(#s)"/><circle cx="495" cy="104" r="44" fill="${p[4]}" opacity=".92"/><path d="M0 262 115 143l57 39 64-71 139 125 77-73 188 121v136H0Z" fill="${p[2]}"/><path d="M0 295c110-24 178 15 289-3s179-30 351 5v123H0Z" fill="${p[3]}" opacity=".86"/><path d="M0 338c145-21 265 12 397-3 91-10 167-7 243 7v78H0Z" fill="#17353b"/><path d="M119 65q12-10 24 0M151 77q9-7 18 0" stroke="#4b4242" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
    return svgUri(svg);
  }
  function stickerUri(emoji, bg) {
    if (EMOJ && EMOJ.url(emoji)) return EMOJ.url(emoji);
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><circle cx="80" cy="80" r="66" fill="${bg}"/><text x="80" y="105" font-size="78" text-anchor="middle" font-family="sans-serif">${emoji}</text></svg>`);
  }

  const badge = '<svg class="verified-badge" viewBox="0 0 22 22" width="16" height="16" aria-label="Verified"><path fill="#111111" d="M11 1.7 13.3 4l3.2-.4.8 3.1 2.7 1.8-1.3 2.9 1.3 2.9-2.7 1.8-.8 3.1-3.2-.4L11 21l-2.3-2.2-3.2.4-.8-3.1L2 14.3l1.3-2.9L2 8.5l2.7-1.8.8-3.1 3.2.4Z"/><path d="m7.4 11.2 2.2 2.2 5-5" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const singleTick = '<svg viewBox="0 0 18 14" aria-hidden="true"><path d="m3 7 4 4L15 3"/></svg>';
  const doubleTick = '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="m1.5 7.5 4 4L15 2M8 11l1.7 1.6L20 2.5"/></svg>';

  const people = [
    { id: 'amina', name: 'Amina Khumalo', bio: 'Let’s make today count ✨', username: 'amina.k', av: AV.amina, online: true },
    { id: 'lerato', name: 'Lerato Ndlovu', bio: 'Coffee first. Plans later.', username: 'lerato', av: AV.lerato, online: true },
    { id: 'thabo', name: 'Thabo Mokoena', bio: 'Chasing sunsets and good football', username: 'thabom', av: AV.thabo, online: false, lastSeen: now - 26 * MIN },
    { id: 'zanele', name: 'Zanele Dube', bio: 'Product designer · Johannesburg', username: 'zanele', av: AV.zanele, online: true },
    { id: 'sipho', name: 'Sipho Ndlovu', bio: 'On my way — always 🚗', username: 'siphond', av: AV.sipho, online: false, lastSeen: now - 2 * HOUR },
    { id: 'josh', name: 'Josh Peters', bio: 'Building cool things', username: 'joshp', av: AV.josh, online: false, lastSeen: now - 4 * HOUR },
    { id: 'mum', name: 'Mum', bio: 'Family comes first ❤️', username: '', av: AV.mum, online: false, lastSeen: now - 42 * MIN }
  ];
  const peopleById = Object.fromEntries(people.map(p => [p.id, p]));
  const AI_ID = 'ai';
  const chats = [
    { id: 'amina', ts: now - 3 * MIN, unread: 2, pinned: false, messages: [
      { id: 'a1', mine: false, text: 'Hey! Are we still on for dinner on Friday? 😊', t: now - 3 * HOUR },
      { id: 'a2', mine: true, text: 'Yes! I was just about to message you. What time works?', t: now - 2.8 * HOUR, seen: true },
      { id: 'a3', mine: false, text: 'Around 6 works for me. I found this place at the waterfront — look at the view!', t: now - 2.5 * HOUR },
      { id: 'a4', mine: false, img: scenePhoto(0), caption: 'Dinner with this view? Yes please 🌅', t: now - 2.45 * HOUR, reactions: ['😍'] },
      { id: 'a5', mine: true, text: 'Oh wow, that looks amazing 😍 Let’s book it!', t: now - 48 * MIN, seen: true },
      { id: 'a6', mine: false, voice: 14, t: now - 31 * MIN, reactions: ['❤️'] },
      { id: 'a7', mine: true, quote: { who: 'Amina Khumalo', text: 'Around 6 works for me.' }, text: '6 it is — I’ll make a booking for 6:30 just in case traffic is crazy.', t: now - 12 * MIN, seen: true },
      { id: 'a8', mine: false, text: 'That sounds perfect — see you Friday! 😊', t: now - 3 * MIN }
    ] },
    { id: 'family', group: true, name: 'Family 🏡', groupSub: 'Mum, Dad, Lerato, Sipho and you', av: AV.family, ts: now - 8 * MIN, unread: 4, pinned: true, messages: [
      { id: 'f1', mine: false, sender: 'Mum', authorId: 'mum', text: 'Sundays lunch at ours this week 🥘 Everyone is invited!', t: now - 4 * HOUR, color: '#555555' },
      { id: 'f2', mine: false, sender: 'Lerato Ndlovu', authorId: 'lerato', text: 'I’m bringing dessert 🍰', t: now - 3.7 * HOUR, color: '#555555' },
      { id: 'f3', mine: true, text: 'I’ll pick up drinks and salad 🙋', t: now - 2 * HOUR, seen: true },
      { id: 'f4', mine: false, sender: 'Sipho Ndlovu', authorId: 'sipho', text: 'Perfect, I’ll help Dad with the braai 🔥', t: now - 8 * MIN, color: '#111111' }
    ] },
    { id: 'lerato', ts: now - 28 * MIN, unread: 0, messages: [
      { id: 'l1', mine: true, text: 'Did you get a chance to look at the new moodboard?', t: now - 2 * HOUR, seen: true },
      { id: 'l2', mine: false, text: 'Yes! The colours are so much warmer. Let’s keep the rounded cards.', t: now - 50 * MIN },
      { id: 'l3', mine: false, text: 'Thabo loved it too 😂 Sending you a note later.', t: now - 28 * MIN }
    ] },
    { id: AI_ID, ai: true, name: 'Haba AI', ts: now - 56 * MIN, unread: 0, messages: [
      { id: 'ai1', mine: false, text: 'Hi! I’m Haba AI 👋 Ask me to brainstorm ideas, summarize text, translate something or just plan your day.', t: now - 56 * MIN },
      { id: 'ai2', mine: true, text: 'Give me a short checklist for a relaxed weekend in Johannesburg.', t: now - 50 * MIN, seen: true },
      { id: 'ai3', mine: false, text: 'Here’s an easy weekend checklist:\n\n1. Saturday morning coffee at a local café\n2. A walk through a botanical garden\n3. Sunday lunch with friends\n4. Leave Sunday evening unplanned 😌', t: now - 50 * MIN + 3000 }
    ] },
    { id: 'thabo', ts: now - 2 * HOUR, unread: 0, messages: [
      { id: 't1', mine: false, text: 'That match yesterday was unreal! ⚽', t: now - 3 * HOUR },
      { id: 't2', mine: true, text: 'Best game of the season! We have to watch the next one together.', t: now - 2 * HOUR, seen: true }
    ] },
    { id: 'mum', ts: now - 23 * HOUR, unread: 0, messages: [
      { id: 'm1', mine: false, text: 'Don’t forget lunch on Sunday ❤️', t: now - 23 * HOUR },
      { id: 'm2', mine: true, text: 'Wouldn’t miss it, Mom ❤️', t: now - 22.5 * HOUR, seen: true }
    ] },
    { id: 'sipho', ts: now - 26 * HOUR, unread: 0, messages: [
      { id: 's1', mine: false, voice: 24, t: now - 26 * HOUR },
      { id: 's2', mine: true, text: 'Got it — meet you there at 5!', t: now - 25.8 * HOUR, seen: true }
    ] },
    { id: 'bookclub', group: true, archived: true, name: 'Book Club 📚', groupSub: '8 members', av: AV.group, ts: now - 5 * DAY, unread: 0, messages: [
      { id: 'bc1', mine: false, sender: 'Zanele Dube', authorId: 'zanele', text: 'Our next book is here: Half of a Yellow Sun 📖', t: now - 5 * DAY, color: '#555555' },
      { id: 'bc2', mine: true, text: 'Adding it to my list now!', t: now - 4.9 * DAY, seen: true }
    ] }
  ];
  const chatById = id => chats.find(c => c.id === id);

  const stories = [
    { uid: 'amina', items: [{ bg: 'linear-gradient(145deg,#ffffff,#f0f0f0)', text: 'Friday plans loading… 🌅✨', time: now - 45 * MIN, cap: 'Can’t wait!' }] },
    { uid: 'lerato', items: [{ bg: 'linear-gradient(145deg,#fafafa,#e5e5e5)', text: 'Coffee first, inbox later ☕', time: now - 2 * HOUR, cap: 'Morning ritual' }] },
    { uid: 'thabo', items: [{ img: scenePhoto(1), bg: '#f4f4f4', text: '', time: now - 3.5 * HOUR, cap: 'What a view today 🙌' }] },
    { uid: 'zanele', items: [{ bg: 'linear-gradient(145deg,#f5f5f5,#dddddd)', text: 'Small steps.\nBig changes. 🌱', time: now - 7 * HOUR, cap: 'Seen at the studio' }] },
    { uid: 'mum', items: [{ img: scenePhoto(2), bg: '#f4f4f4', text: '', time: now - 16 * HOUR, cap: 'Sunset from home 💜' }] }
  ];
  let myStories = [];
  const seenStories = new Set();

  const channels = [
    { id: 'tech', name: 'TechZA Daily', category: 'Technology', about: 'South Africa’s tech news, startups and gadgets — in your feed.', followers: 28410, verified: true, follow: true, unread: 2, color1: '#f5f5f5', color2: '#e5e5e5', initials: 'TZ', last: 'New: SA developers are building world-class fintech tools', ts: now - 11 * MIN, posts: [
      { text: 'Good morning 👋 Here’s what’s happening in South African tech today.', t: now - 3 * HOUR, rx: ['👍 42', '❤️ 19'] },
      { text: 'New: SA developers are building world-class fintech tools — a look inside three startups making payments simpler across Africa.', t: now - 11 * MIN, rx: ['🔥 56', '👍 23'] }
    ] },
    { id: 'local', name: 'Johannesburg Weekend', category: 'Local life', about: 'Markets, live music, food spots and things to do around Jozi.', followers: 19280, verified: false, follow: true, unread: 0, color1: '#f5f5f5', color2: '#e5e5e5', initials: 'JW', last: 'Saturday market guide: 8 spots worth waking up early for', ts: now - 45 * MIN, posts: [
      { img: scenePhoto(0), text: 'Weekend plans? Save this list.', t: now - 4 * HOUR, rx: ['😍 31'] },
      { text: 'Saturday market guide: 8 spots worth waking up early for — from fresh sourdough to handmade ceramics.', t: now - 45 * MIN, rx: ['❤️ 28', '🔥 12'] }
    ] },
    { id: 'music', name: 'Mzansi Sounds', category: 'Music', about: 'New drops, rising artists and playlists from Mzansi.', followers: 64100, verified: true, follow: false, color1: '#f5f5f5', color2: '#e5e5e5', initials: 'MS', last: 'Friday playlist: amapiano essentials 🎶', ts: now - 2 * HOUR, posts: [
      { text: 'Friday playlist: amapiano essentials 🎶 Five tracks to start the weekend right.', t: now - 2 * HOUR, rx: ['🔥 120', '❤️ 89'] }
    ] },
    { id: 'sport', name: 'Bafana Nation', category: 'Sports', about: 'Match updates, fixtures and supporter stories.', followers: 42800, verified: true, follow: false, color1: '#f5f5f5', color2: '#e5e5e5', initials: 'BN', last: 'Starting XI announced for Saturday’s match', ts: now - 6 * HOUR, posts: [
      { text: 'Starting XI announced for Saturday’s match. Drop your predictions below 👇', t: now - 6 * HOUR, rx: ['⚽ 75'] }
    ] },
    { id: 'food', name: 'Mzanzi Kitchen', category: 'Food', about: 'Home recipes with bold local flavour.', followers: 15620, verified: false, follow: false, color1: '#f5f5f5', color2: '#e5e5e5', initials: 'MK', last: 'The crispiest braai broodjie — three ways', ts: now - 20 * HOUR, posts: [
      { text: 'The crispiest braai broodjie — three ways. Save this for Saturday 🔥', t: now - 20 * HOUR, rx: ['😍 41'] }
    ] },
    { id: 'travel', name: 'Explore Mzansi', category: 'Travel', about: 'Hidden gems, road trips and weekend escapes.', followers: 33750, verified: true, follow: false, color1: '#f5f5f5', color2: '#e5e5e5', initials: 'EM', last: '5 coastal drives you need to take this summer', ts: now - 30 * HOUR, posts: [
      { img: scenePhoto(1), text: '5 coastal drives you need to take this summer 🌊', t: now - 30 * HOUR, rx: ['😍 67', '🔥 14'] }
    ] }
  ];

  /* ---------- UI primitives ---------- */
  const escUid = uid => esc(uid);
  const personById = id => peopleById[id] || (chatById(id) && { name: chatById(id).name, av: chatById(id).av }) || { name: id === AI_ID ? 'Haba AI' : 'Contact', av: AV.group };
  const chatAv = c => c.ai ? AV.ai : (c.av || personById(c.id).av);
  const fmtTime = ts => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  function fmtListTime(ts) {
    const d = new Date(ts), n = new Date(), y = new Date(now - DAY);
    if (d.toDateString() === n.toDateString()) return fmtTime(ts);
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }
  function fmtRowTime(ts) {
    const d = new Date(ts); if (isNaN(d.getTime())) return '';
    const n = new Date(), y = new Date(now - DAY);
    if (d.toDateString() === n.toDateString()) {
      const h24 = d.getHours(), h12 = h24 % 12 || 12;
      return String(h12).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + (h24 < 12 ? 'am' : 'pm');
    }
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }
  function dayLabel(ts) {
    const d = new Date(ts), n = new Date(), y = new Date(now - DAY);
    if (d.toDateString() === n.toDateString()) return 'Today';
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function ago(ts) {
    const m = Math.max(1, Math.floor((now - ts) / MIN));
    if (m < 60) return m + 'm ago';
    const h = Math.floor(m / 60);
    if (h < 24) return (new Date(ts).toDateString() === new Date(now).toDateString() ? 'Today, ' : 'Yesterday, ') + fmtTime(ts);
    return fmtListTime(ts);
  }

  let toastTimer = 0;
  function toast(msg, action) {
    const t = $('#toast'), a = $('#toast-a');
    $('#toast-t').textContent = msg;
    if (action) { a.textContent = action.label; a.classList.remove('hidden'); a.onclick = () => { t.classList.remove('show'); action.fn(); }; }
    else { a.classList.add('hidden'); a.onclick = null; }
    t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2600);
  }
  function modal(html) {
    closeMenu();
    const root = $('#modal-root');
    root.innerHTML = `<div class="overlay"><div class="sheet">${html}</div></div>`;
    const ov = root.firstElementChild;
    ov.addEventListener('click', e => { if (e.target === ov) closeModal(); });
    return ov;
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  function showMenu(x, y, items) {
    const m = $('#menu');
    m.innerHTML = '';
    items.forEach(([label, fn, danger]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      if (danger) b.classList.add('danger');
      b.onclick = e => { e.stopPropagation(); closeMenu(); fn(); };
      m.appendChild(b);
    });
    m.classList.remove('hidden');
    m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
  }
  function closeMenu() { $('#menu').classList.add('hidden'); }
  document.addEventListener('click', e => { if (!e.target.closest('#menu')) closeMenu(); });

  /* ---------- Navigation and right-hand welcome panels ---------- */
  const SCREENS = ['updates', 'pages', 'settings', 'contacts', 'groups'];
  let currentTab = 'chats', sectionTab = '';
  function syncBottom(tab) {
    $$('#bnav button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  }
  function hideScreens(except) {
    SCREENS.forEach(k => { if (k !== except) $('#' + k).classList.add('hidden'); });
    closeMenu();
  }
  function setSectionPane(kind) {
    const el = $('#section-empty');
    if (!el) return;
    sectionTab = kind || '';
    el.classList.toggle('hidden', !kind || innerWidth <= 760);
    document.body.classList.toggle('wa-section-pane', !!kind && innerWidth <= 760);
    if (!kind) return;
    const info = kind === 'updates'
      ? { icon: '<circle cx="90" cy="70" r="54" stroke-dasharray="8 7"/><circle cx="90" cy="70" r="24" opacity=".28" fill="currentColor"/>', title: 'Share your moments', text: 'See what friends and contacts are sharing. Status updates disappear after 24 hours.', foot: 'Status updates are end-to-end encrypted' }
      : { icon: '<path d="M55 42h52a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14H77l-18 13 3-13h-7a14 14 0 0 1-14-14V56a14 14 0 0 1 14-14Z" opacity=".22" fill="currentColor"/><path d="M55 42h52a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14H77l-18 13 3-13h-7a14 14 0 0 1-14-14V56a14 14 0 0 1 14-14Z"/><path d="M60 66h42M60 82h28"/>', title: 'Discover channels you love', text: 'Follow brands, creators and communities and get their updates in a calm, broadcast-only feed.', foot: 'Channels are private and end-to-end encrypted for your identity' };
    el.innerHTML = `<svg class="wa-empty-illo" viewBox="0 0 180 150" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${info.icon}</svg><h2>${info.title}</h2><p class="wa-placeholder-copy">${info.text}</p><div class="wa-e2e-foot"><svg viewBox="0 0 24 24" width="14" height="14"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>${info.foot}</span></div>`;
  }
  function showTab(tab) {
    closeModal(); closeMenu();
    if (tab !== 'chats') closeChatSearch();
    currentTab = tab;
    if (tab === 'chats') {
      hideScreens(); setSectionPane(''); syncBottom('chats'); renderChatList();
    } else if (tab === 'updates') {
      hideScreens('updates'); $('#updates').classList.remove('hidden');
      if (!activeId || innerWidth > 760) setSectionPane('updates'); else setSectionPane('');
      renderUpdates(); syncBottom('updates');
      localStorage.setItem('wa-preview-upd-seen', '1'); $('#nd-upd').classList.add('hidden');
    } else if (tab === 'pages') {
      hideScreens('pages'); $('#pages').classList.remove('hidden');
      if (!curChannel) setSectionPane('pages'); else setSectionPane('');
      renderChannels(); syncBottom('pages');
    } else if (tab === 'settings') {
      hideScreens('settings'); $('#settings').classList.remove('hidden');
      setSectionPane(''); renderSettings(); syncBottom('settings');
    }
  }

  /* ---------- Chat list, archive and filters ---------- */
  let chatFilter = 'all', archiveOpen = false, pinnedSet = new Set(['family']), favSet = new Set(['amina', 'family']);
  function chatUnreadCount() { return chats.filter(c => !c.archived).reduce((n, c) => n + (c.unread || 0), 0); }
  function syncPvFilterUI() {
    $$('#pills .pill').forEach(x => x.classList.toggle('on', !archiveOpen && x.dataset.f === chatFilter));
    const pa = $('#pill-add'); if (pa) pa.classList.toggle('on', !archiveOpen && chatFilter === 'online');
    syncPvSegUI();
  }
  const PV_FILTER_LABELS = { unread: 'Unread chats', fav: 'Favourites', online: 'Online contacts' };
  function syncPvSegUI() {
    const comm = !archiveOpen && chatFilter === 'groups';
    const sc = $('#seg-chats'), sg = $('#seg-comm');
    if (sc) { sc.classList.toggle('on', !comm); sc.setAttribute('aria-selected', comm ? 'false' : 'true'); }
    if (sg) { sg.classList.toggle('on', comm); sg.setAttribute('aria-selected', comm ? 'true' : 'false'); }
    const fb = $('#subfilter-bar');
    if (fb) {
      const lbl = archiveOpen ? 'Archived chats' : PV_FILTER_LABELS[chatFilter];
      fb.classList.toggle('hidden', !lbl);
      fb.innerHTML = lbl ? `<span>${lbl}</span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>` : '';
    }
  }
  const PV_FILTERS = ['all', 'unread', 'fav', 'groups', 'online'];
  function applyPvFilter(f){
    f = PV_FILTERS.includes(f) ? f : 'all';
    chatFilter = f; archiveOpen = false;
    if (f === 'all') { const fi = $('#filter'); if (fi) fi.value = ''; }
    renderChatList();
  }
  function openArchivePv(){ archiveOpen = true; chatFilter = 'all'; const fi = $('#filter'); if (fi) fi.value = ''; renderChatList(); }
  function previewText(c) {
    const last = c.messages.filter(m => !m.deleted).slice(-1)[0];
    if (!last) return 'No messages yet';
    const raw = last.img ? '📷 Photo' + (last.caption ? ': ' + last.caption : '') : last.voice ? '🎤 Voice message (' + last.voice + 's)' : last.sticker ? 'Sticker' : last.text || '';
    const prefix = c.group && !last.mine && last.sender ? last.sender.split(' ')[0] + ': ' : last.mine ? '' : '';
    return { text: (last.mine ? '✓✓ ' : prefix) + raw, clean: raw, own: !!last.mine };
  }
  function renderChatList() {
    if (!PV_FILTERS.includes(chatFilter)) chatFilter = 'all';
    archiveOpen = !!archiveOpen;
    syncPvFilterUI();
    const q = ($('#filter').value || '').trim().toLowerCase();
    $('#search-clear').classList.toggle('hidden', !q);
    const totalUnreadChats = chats.filter(c => !c.archived && c.unread > 0).length;
    $('#pills [data-f="unread"] span').textContent = totalUnreadChats ? 'Unread ' + totalUnreadChats : 'Unread';
    const nb = $('#nb-chats');
    nb.textContent = totalUnreadChats > 99 ? '99+' : String(totalUnreadChats);
    nb.classList.toggle('hidden', !totalUnreadChats);
    const archCount = chats.filter(c => c.archived).length;
    const ar = $('#archive-row');
    ar.classList.toggle('hidden', chatFilter !== 'all' || (!!q && !archiveOpen) || (!archCount && !archiveOpen));
    ar.classList.toggle('on', archiveOpen);
    ar.innerHTML = archiveOpen
      ? '<svg viewBox="0 0 24 24"><path d="M19 12H5M11 18l-6-6 6-6"/></svg><span>Archived chats</span><b>Back</b>'
      : `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/></svg><span>Archived</span><b>${archCount || ''}</b>`;

    const base = chats.filter(c => archiveOpen ? c.archived : !c.archived)
      .filter(c => {
        const name = (c.name || personById(c.id).name).toLowerCase();
        return !q || name.includes(q);
      }).filter(c => archiveOpen || chatFilter === 'all' || (chatFilter === 'unread' ? c.unread > 0 : chatFilter === 'online' ? !c.group && personById(c.id).online : chatFilter === 'groups' ? !!c.group : chatFilter === 'fav' ? favSet.has(c.id) : true))
      .sort((a, b) => Number(pinnedSet.has(b.id)) - Number(pinnedSet.has(a.id)) || b.ts - a.ts);

    const el = $('#chatlist');
    try { renderHeroStripPv(); } catch {}
    const plus = '<svg viewBox="0 0 24 24" width="22" height="22" style="stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round"><path d="M12 5v14M5 12h14"/></svg>';
    const meg = '<svg viewBox="0 0 24 24" width="21" height="21" style="stroke:currentColor;fill:none;stroke-width:2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5.5v13l-9.5-3.5H5a1.5 1.5 0 0 1-1.5-1.5v-3A1.5 1.5 0 0 1 5 9h4.5L19 5.5Z"/></svg>';
    const groupActions = !archiveOpen && chatFilter === 'groups' && !q
      ? `<div class="ci" data-gact="new"><div class="pgav">${plus}</div><div class="mid"><div class="top"><span class="name">New group</span></div><div class="prev"><span>Create a group to chat together</span></div></div></div>`
        + `<div class="ci" data-gact="channels"><div class="pgav">${meg}</div><div class="mid"><div class="top"><span class="name">Explore Channels</span></div><div class="prev"><span>Follow updates from communities and creators</span></div></div></div>`
      : '';
    if (!base.length && !groupActions) {
      const plainEmpty = !archiveOpen && !q && chatFilter === 'all';
      el.innerHTML = `<div class="es"><div style="font-size:44px;margin-bottom:10px;opacity:.55">${archiveOpen ? '🗄️' : '💬'}</div><h3>${archiveOpen ? 'No archived chats' : plainEmpty ? 'No conversations yet' : 'No chats found'}</h3><p>${archiveOpen ? 'Chats you archive will appear here.' : plainEmpty ? 'Start a chat with a friend.' : 'Try a different name or filter.'}</p></div>`;
      return;
    }
    const listHtml = base.map(c => {
      const name = c.name || personById(c.id).name;
      const p = previewText(c), last = c.messages.filter(m => !m.deleted).slice(-1)[0] || { t: c.ts };
      const online = !c.group && personById(c.id).online;
      const hasSt = stories.some(s => s.uid === c.id);
      const ringOn = hasSt;
      return `<div class="ci${activeId === c.id ? ' active' : ''}${c.unread ? ' unread' : ''}" data-uid="${escUid(c.id)}" data-group="${c.group ? 1 : 0}">
        <div class="av${hasSt ? ' hasst' : ''}${ringOn ? ' hasring' : ''}" style="background-image:url('${chatAv(c)}')">
          ${hasSt ? `<svg class="stg" viewBox="0 0 58 58"><circle cx="29" cy="29" r="26" fill="none" stroke="#000000" stroke-width="3"/></svg>` : ''}
          
        </div>
        <div class="mid">
          <div class="top"><span class="name">${et(name)}${c.ai ? badge : ''}</span></div>
          <div class="prev"><span>${typingPreviewId === c.id ? '<span class="tp">typing…</span>' : (p.own && !c.group ? '<span class="prev-tick"><svg viewBox="0 0 22 14">' + doubleTickInner() + '</svg></span>' : '') + et(p.clean)}</span></div>
        </div>
        <div class="ci-end">${c.unread ? `<div class="badge">${c.unread}</div>` : ''}<span class="time">${pinnedSet.has(c.id) ? '<svg class="pin-ico" viewBox="0 0 24 24"><path d="m9 4 11 7-3 1-3 4-1 3-7-8 2-4Z"/><path d="m4 20 5-5"/></svg>' : ''}<span>${fmtRowTime(last.t || c.ts)}</span></span></div>
      </div>`;
    }).join('');
    const intro = !base.length && groupActions ? `<div style="padding:12px 26px 6px;color:var(--muted);font-size:13.5px;line-height:1.45">Communities and groups you join appear here.</div>` : '';
    el.innerHTML = intro + listHtml + groupActions;
  }
  function doubleTickInner() { return '<path d="m1.5 7.5 4 4L15 2M8 11l1.7 1.6L20 2.5"/>'; }

  /* ---------- Conversation view ---------- */
  let activeId = null, activeIsGroup = false, replyDraft = null, typingPreviewId = '', typingTimer = 0, replyTimer = 0;
  const $input = $('#input');

  function autoGrow() {
    $input.style.height = 'auto';
    $input.style.height = Math.min($input.scrollHeight || 40, 128) + 'px';
    const has = $input.value.trim().length > 0;
    $('#send').classList.toggle('hidden', !has);
    $('#btn-mic').classList.toggle('hidden', has);
  }

  function openChat(id) {
    const c = chatById(id) || (() => {
      const person = personById(id);
      const n = { id, name: person.name, ts: Date.now(), unread: 0, messages: [] }; chats.push(n); return n;
    })();
    hideScreens(); setSectionPane('');
    $('#side').querySelector('#filter').blur();
    activeId = id; activeIsGroup = !!c.group;
    c.unread = 0;
    $('#placeholder').classList.add('hidden');
    $('#thread').classList.remove('hidden');
    $('#app').classList.add('chat-open');
    $('#input').value = ''; replyDraft = null; $('#replybar').classList.add('hidden');
    $('#emopanel').classList.add('hidden'); $('#composer').classList.remove('emo-mode', 'ai');
    $('#composer').classList.toggle('ai', !!c.ai);
    $('#blocked').classList.add('hidden');
    autoGrow(); closeChatSearch(); paintHeader(); renderMessages(true); renderChatList();
    currentTab = 'chats'; syncBottom('chats');
    if (matchMedia('(max-width:760px)').matches) $('#input').blur();
  }

  function closeMobileChat() {
    activeId = null; activeIsGroup = false; closeChatSearch();
    $('#thread').classList.add('hidden'); $('#placeholder').classList.remove('hidden');
    $('#app').classList.remove('chat-open');
    $('#emopanel').classList.add('hidden');
    renderChatList();
  }

  function paintHeader() {
    const c = chatById(activeId) || {};
    const person = personById(activeId);
    $('#th-av').style.backgroundImage = `url('${chatAv(c)}')`;
    $('#th-name').innerHTML = et(c.name || personById(activeId).name) + (c.ai ? badge : '');
    let st = c.group ? (c.groupSub || 'Group conversation') : c.ai ? 'Always here to help' : (person.online ? 'online' : person.lastSeen ? 'last seen ' + fmtListTime(person.lastSeen).replace('Yesterday', 'yesterday') : 'online');
    if (typingPreviewId === activeId) st = c.group ? (c.typingWho || 'Someone') + ' is typing…' : 'typing…';
    $('#th-status').textContent = st;
  }

  function renderMessages(scrollBottom) {
    const box = $('#msgs'), c = chatById(activeId);
    if (!c) return;
    const prevH = box.scrollHeight, prevTop = box.scrollTop, near = scrollBottom || box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    let html = c.ai
      ? '<div class="sys">Haba AI replies come from Haba’s AI service. AI chats aren’t end-to-end encrypted.</div>'
      : '<div class="wa-e2e"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>Messages and voice notes are end-to-end encrypted. Not even Haba can read, listen to, or share them.</span></div>';
    let day = '', prevSender = '', lastDayKey = '', lastDayLabel = '';
    c.messages.filter(m => !m.deleted).forEach((m, i, arr) => {
      const d = new Date(m.t || now).toDateString();
      if (d !== day) { day = d; lastDayLabel = dayLabel(m.t); html += `<div class="day">${lastDayLabel}</div>`; lastDayKey = d; prevSender = ''; }
      const out = !!m.mine;
      const whoKey = m.authorId || (out ? 'me' : c.id);
      const firstRun = !prevSender || prevSender !== whoKey || !lastDayKey || dayLabel(m.t) !== lastDayLabel;
      prevSender = whoKey;
      const nameHtml = c.group && !out ? `<div class="gname" style="color:${m.color || '#555555'}">${esc(m.sender || personById(m.authorId).name)}</div>` : '';
      let inner = nameHtml;
      if (m.quote) inner += `<div class="quote"><b>${esc(m.quote.who)}</b>${et(m.quote.text)}</div>`;
      if (m.img) inner += `<span class="iw" data-img="${m.id}"><img src="${m.img}" alt="Photo shared in chat" style="min-height:0;background:#f4f4f4"></span>`;
      if (m.sticker) inner += `<img class="stk-img" src="${m.sticker}" alt="Sticker">`;
      if (m.voice) {
        const heights = [32, 50, 78, 44, 92, 64, 40, 88, 56, 34, 70, 95, 54, 30, 64, 84, 48, 72, 90, 40, 62, 76, 36, 55, 88, 48, 68, 38, 74, 52];
        inner += `<div class="vn" data-vn="${m.id}"><button class="vn-play" type="button" aria-label="Play voice message"><svg class="pl" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg><svg class="pa" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg></button><div class="vn-mid"><div class="vn-wave">${heights.map(h => `<i style="height:${h}%"></i>`).join('')}</div><div class="vn-row"><span class="vn-time">${'0:' + String(m.voice).padStart(2, '0')}</span><span class="vn-spd" style="display:none">1×</span></div></div></div>`;
      }
      if (m.text) inner += `<div class="t">${EMOJ ? EMOJ.rich(m.text) : linkify(m.text)}</div>`;
      const tick = m.mine ? `<span class="tick ${m.seen ? 'seen' : ''}">${m.seen ? doubleTick.replace('viewBox="0 0 22 14"', 'viewBox="0 0 22 14"') : singleTick}</span>` : '';
      html += `<div class="b ${out ? 'out' : 'in'} ${firstRun ? 'tail' : 'cont'}${m.sticker ? ' stk' : ''}${m.reactions && m.reactions.length ? ' hasrx' : ''}" data-key="${m.id}">${inner}<div class="meta">${m.edited ? 'edited · ' : ''}${fmtTime(m.t)} ${tick}</div>${m.reactions && m.reactions.length ? `<div class="rx">${et(m.reactions.slice(0, 3).join(' '))}</div>` : ''}<button type="button" class="b-chev" data-chev="${m.id}" aria-label="Message options"><svg viewBox="0 0 24 24" width="17" height="17"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>`;
    });
    box.innerHTML = html;
    if (near) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
    else box.scrollTop = prevTop + (box.scrollHeight - prevH);
    if (!$('#chat-searchbar').classList.contains('hidden') && $('#chat-search-input').value.trim()) runChatSearch(0, true);
  }

  /* Fake, clearly local preview replies so sending feels immediate and alive. */
  const replyPool = [
    'Love that! 😊', 'Sounds good to me 👍', 'Yes! Let’s do it.', 'Haha exactly 😂', 'On it — thanks for letting me know!', 'That works perfectly for me.'
  ];
  function simulateReply(text) {
    const uid = activeId; if (!uid) return;
    clearTimeout(typingTimer); clearTimeout(replyTimer);
    typingTimer = setTimeout(() => {
      if (activeId !== uid) return;
      typingPreviewId = uid; paintHeader(); renderChatList();
    }, 650);
    replyTimer = setTimeout(() => {
      const c = chatById(uid); if (!c) return;
      typingPreviewId = '';
      let txt = replyPool[Math.floor(Math.random() * replyPool.length)];
      if (uid === AI_ID) txt = `Here’s a quick way to think about that:\n\n• Start with the smallest useful first step\n• Keep it simple and clear\n• Build on what you already like\n\nFor “${(text || '').slice(0, 55)}”, I’d start with one small goal today and make a plan for tomorrow.`;
      else if (/friday|dinner|book/i.test(text)) txt = 'Sounds great — 6:30 is booked! I’ll share the details here. 😊';
      const m = { id: 'r' + Date.now(), mine: false, text: txt, t: Date.now(), authorId: uid, sender: personById(uid).name, color: '#555555' };
      c.messages.push(m); c.ts = m.t;
      if (activeId === uid) { renderMessages(true); paintHeader(); } else c.unread = (c.unread || 0) + 1;
      renderChatList();
    }, 2350);
  }

  function sendText() {
    const text = $input.value.trim(); if (!text || !activeId) return;
    const c = chatById(activeId); if (!c) return;
    const m = { id: 'm' + Date.now(), mine: true, text, t: Date.now(), seen: false, quote: replyDraft ? { who: replyDraft.who, text: replyDraft.text } : null };
    c.messages.push(m); c.ts = m.t; c.pinned = pinnedSet.has(c.id);
    replyDraft = null; $('#replybar').classList.add('hidden');
    $input.value = ''; autoGrow(); $('#emopanel').classList.add('hidden');
    renderMessages(true); renderChatList();
    if (c.archived) { c.archived = false; renderChatList(); }
    setTimeout(() => { m.seen = true; if (activeId === c.id) renderMessages(false); }, 900);
    simulateReply(text);
  }

  /* Message hover chevron, long-press, context menu and reactions. */
  const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
  let lpTimer = 0, lpPos = null, lpSuppress = false;
  function openMsgActions(key, anchor) {
    const c = chatById(activeId); if (!c) return;
    const m = c.messages.find(x => x.id === key); if (!m) return;
    closeMenu();
    const root = $('#rx-root');
    root.innerHTML = '<div class="rx-ov"><div class="rx-bar">' + REACTIONS.map(e => `<button type="button">${EMOJ ? `<img src="${EMOJ.url(e)}" alt="${e}" style="width:28px;height:28px">` : e}</button>`).join('') + '<button type="button" class="plus" title="More">+</button></div><div class="rx-menu"></div></div>';
    const ov = root.firstElementChild, bar = ov.querySelector('.rx-bar'), menu = ov.querySelector('.rx-menu');
    const close = () => { root.innerHTML = ''; };
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    bar.querySelectorAll('button').forEach((b, i) => b.onclick = () => {
      close();
      if (i < REACTIONS.length) {
        m.reactions = [REACTIONS[i]];
        renderMessages(false);
      } else toast('Pick a reaction from the six quick choices above');
    });
    const items = [
      ['Reply', () => startReply(m)],
      ...(!m.text ? [] : [['Copy text', () => { navigator.clipboard && navigator.clipboard.writeText(m.text).catch(() => {}); toast('Copied'); }]]),
      ...(m.mine ? [['Edit', () => { $input.value = m.text || ''; m._editing = m; autoGrow(); $input.focus(); toast('Edit and send as a new message in preview'); }]] : []),
      ['Forward', () => openForwardPicker(m)],
      ['Delete for me', () => { m.deleted = true; renderMessages(false); const last = c.messages.filter(x => !x.deleted).slice(-1)[0]; c.ts = last ? last.t : c.ts; renderChatList(); toast('Message deleted'); }, true]
    ];
    items.forEach(([label, fn, danger]) => {
      const b = document.createElement('button'); b.textContent = label; if (danger) b.className = 'danger';
      b.onclick = () => { close(); fn(); }; menu.appendChild(b);
    });
    const r = anchor.getBoundingClientRect(), mw = 216;
    const bw = bar.offsetWidth, bh = bar.offsetHeight, mh = menu.offsetHeight;
    let bt, mt;
    if (r.top >= bh + 20) { bt = r.top - bh - 8; mt = Math.max(r.bottom + 8, bt + bh + 8); if (mt + mh > innerHeight - 8) mt = Math.min(innerHeight - mh - 8, bt + bh + 8); if (mt < bt + bh + 4) { mt = Math.max(8, innerHeight - mh - 8); bt = Math.max(8, mt - bh - 8); } }
    else { mt = Math.max(8, Math.min(r.bottom + 8, innerHeight - mh - 8)); bt = Math.max(8, mt - bh - 8); }
    bar.style.left = Math.max(10, Math.min(r.left + r.width / 2 - bw / 2, innerWidth - bw - 10)) + 'px';
    bar.style.top = bt + 'px';
    menu.style.left = Math.max(10, Math.min(r.left, innerWidth - mw - 10)) + 'px';
    menu.style.top = mt + 'px';
  }
  function startReply(m) {
    const who = m.mine ? 'You' : m.sender || personById(activeId).name;
    const text = m.text || (m.voice ? 'Voice message' : 'Photo');
    replyDraft = { who, text };
    $('#reply-q').innerHTML = `<span style="color:var(--primary);font-weight:600">${esc(who)}</span> · ${esc(text).slice(0, 110)}`;
    $('#replybar').classList.remove('hidden'); $input.focus();
  }
  function openForwardPicker(m) {
    const list = chats.filter(c => !c.archived && c.id !== activeId).slice(0, 8);
    const ov = modal(`<h3>Forward to…</h3>${list.map(c => `<div class="res" data-fwd="${c.id}"><div class="av sm" style="background-image:url('${chatAv(c)}')"></div><div class="mid" style="flex:1"><b>${esc(c.name || personById(c.id).name)}</b></div></div>`).join('')}<button class="btn ghost" id="fw-x" style="width:100%;margin-top:6px">Cancel</button>`);
    ov.querySelector('#fw-x').onclick = closeModal;
    ov.querySelectorAll('[data-fwd]').forEach(el => el.onclick = () => {
      const dest = chatById(el.dataset.fwd);
      dest.messages.push({ id: 'fw' + Date.now(), mine: true, text: m.text || '', img: m.img || '', t: Date.now(), seen: true });
      dest.ts = Date.now(); closeModal(); renderChatList(); toast('Forwarded to ' + (dest.name || personById(dest.id).name));
    });
  }

  $('#msgs').addEventListener('click', e => {
    const ch = e.target.closest('[data-chev]'); if (ch) { e.stopPropagation(); openMsgActions(ch.dataset.chev, ch.closest('.b')); return; }
    const im = e.target.closest('[data-img]'); if (im) { openImageViewer(im.querySelector('img').src); return; }
    const vn = e.target.closest('.vn'); if (vn) { toggleVoice(vn); return; }
  });
  $('#msgs').addEventListener('contextmenu', e => { const b = e.target.closest('.b[data-key]'); if (!b) return; e.preventDefault(); openMsgActions(b.dataset.key, b); });
  $('#msgs').addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || e.target.closest('button,a,.vn')) return;
    const b = e.target.closest('.b[data-key]'); if (!b) return;
    lpPos = { x: e.clientX, y: e.clientY }; lpSuppress = false; clearTimeout(lpTimer);
    lpTimer = setTimeout(() => { lpSuppress = true; openMsgActions(b.dataset.key, b); }, 480);
  });
  $('#msgs').addEventListener('pointermove', e => { if (lpPos && Math.hypot(e.clientX - lpPos.x, e.clientY - lpPos.y) > 9) clearTimeout(lpTimer); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => $('#msgs').addEventListener(ev, () => clearTimeout(lpTimer)));

  let voiceInt = 0;
  function toggleVoice(el) {
    const wasPlaying = el.classList.contains('playing');
    clearInterval(voiceInt);
    document.querySelectorAll('.vn.playing').forEach(x => x.classList.remove('playing'));
    if (wasPlaying) return;
    el.classList.add('playing');
    const bars = [...el.querySelectorAll('.vn-wave i')], label = el.querySelector('.vn-time'), c = chatById(activeId);
    const m = c && c.messages.find(x => x.id === el.dataset.vn), total = (m && m.voice) || 14;
    let sec = 0;
    voiceInt = setInterval(() => {
      sec++; bars.forEach((b, i) => b.classList.toggle('on', i < Math.round(sec / total * bars.length)));
      label.textContent = '0:' + String(sec).padStart(2, '0');
      if (sec >= total) { clearInterval(voiceInt); el.classList.remove('playing'); label.textContent = '0:' + String(total).padStart(2, '0'); bars.forEach(b => b.classList.remove('on')); }
    }, 1000);
  }

  function openImageViewer(src) {
    const v = $('#viewer'); v.classList.remove('hidden');
    $('#v-name').textContent = activeId ? (chatById(activeId)?.name || personById(activeId).name) : 'Photo';
    $('#v-time').textContent = 'Today at ' + fmtTime(Date.now());
    $('#v-dl').href = src; $('#v-dl').download = 'photo.svg';
    $('#v-stage').innerHTML = `<img src="${src}" alt="Full size photo">`;
  }
  $('#v-close').onclick = () => $('#viewer').classList.add('hidden');

  $('#reply-x').onclick = () => { replyDraft = null; $('#replybar').classList.add('hidden'); };
  $('#btn-back').onclick = closeMobileChat;
  $('#th-av').onclick = () => openContactInfo(activeId);
  $('#th-info').onclick = () => openContactInfo(activeId);

  /* ---------- Sending controls: emoji, stickers, attachment and voice ---------- */
  const EMOJI = EMOJ ? EMOJ.PANEL : ['😀','😂','😍','👍','❤️','🔥'];
  let emojiTab = 'emoji';
  const gridImg = e => EMOJ ? `<img src="${EMOJ.url(e)}" alt="${e}" style="width:29px;height:29px">` : e;
  function renderEmojiGrid() {
    $$('#emopanel .emotabs button').forEach(b => b.classList.toggle('on', b.dataset.t === emojiTab));
    const grid = $('#emogrid'); grid.classList.toggle('stk', emojiTab === 'stk');
    if (emojiTab === 'emoji') {
      let recent = []; try { recent = JSON.parse(localStorage.getItem('wa-prev-em') || '[]'); } catch {}
      if (!recent.length) recent = ['😂', '❤️', '😍', '👍', '🙏', '😊', '🔥', '🎉', '🥳', '✨', '💯', '🤔'];
      grid.innerHTML = '<div class="lbl">Frequently used</div>' + recent.map(e => `<button type="button" data-e="${e}">${gridImg(e)}</button>`).join('') + '<div class="lbl">All emoji</div>' + EMOJI.map(e => `<button type="button" data-e="${e}">${gridImg(e)}</button>`).join('');
    } else {
      grid.innerHTML = ['🥳', '😍', '🔥', '💯', '👏', '❤️', '😂', '🙌', '😎', '🤩', '💪', '🎉'].map((e, i) => `<button type="button" data-stk="${i}" style="height:84px"><img src="${EMOJ ? EMOJ.url(e) : stickerUri(e, '#fef08a')}" alt="${e}" style="width:66px;height:66px"></button>`).join('');
    }
  }
  $('#btn-emoji').onclick = e => {
    e.preventDefault(); e.stopPropagation();
    const p = $('#emopanel'), opening = p.classList.contains('hidden');
    p.classList.toggle('hidden', !opening); $('#composer').classList.toggle('emo-mode', opening); $('#btn-emoji').setAttribute('aria-expanded', String(opening));
    if (opening) renderEmojiGrid();
  };
  $$('#emopanel .emotabs button').forEach(b => b.onclick = () => { emojiTab = b.dataset.t; renderEmojiGrid(); });
  $('#emogrid').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.e) {
      $input.value += b.dataset.e; $input.dispatchEvent(new Event('input', { bubbles: true }));
      try { const r = JSON.parse(localStorage.getItem('wa-prev-em') || '[]').filter(x => x !== b.dataset.e); r.unshift(b.dataset.e); localStorage.setItem('wa-prev-em', JSON.stringify(r.slice(0, 16))); } catch {}
    } else if (b.dataset.stk !== undefined) {
      const list = ['🥳', '😍', '🔥', '💯', '👏', '❤️', '😂', '🙌', '😎', '🤩', '💪', '🎉'];
      const em = list[Number(b.dataset.stk)] || '👍';
      sendLocalMedia({ sticker: EMOJ ? EMOJ.url(em) : stickerUri(em, '#fef08a') });
      $('#emopanel').classList.add('hidden'); $('#composer').classList.remove('emo-mode');
    }
  });
  document.addEventListener('pointerdown', e => { if (!$('#emopanel').classList.contains('hidden') && !e.target.closest('#emopanel,#btn-emoji')) { $('#emopanel').classList.add('hidden'); $('#composer').classList.remove('emo-mode'); } });

  $input.addEventListener('input', autoGrow);
  $input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && localStorage.getItem('hm-preview-enter') !== 'off' && !/Mobi|Android/i.test(navigator.userAgent)) { e.preventDefault(); sendText(); } });
  $('#send').onclick = sendText;

  function sendLocalMedia(extra) {
    const c = chatById(activeId); if (!c) return;
    const capEl = extra.cap || '', m = { id: 'md' + Date.now(), mine: true, t: Date.now(), seen: true, ...extra };
    if (extra.sticker) delete m.text;
    c.messages.push(m); c.ts = m.t; if (c.archived) c.archived = false;
    renderMessages(true); renderChatList(); toast('Sent');
  }
  $('#btn-attach').onclick = e => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    showMenu(r.left, r.top - 120, [
      ['Photos & videos', () => $('#file-img').click()],
      ['Sticker', () => openStickerPicker()],
      ['Quick emoji photo', () => sendLocalMedia({ img: scenePhoto(2), caption: 'Sharing a little sunshine today ✨' })]
    ]);
  };
  function openStickerPicker() {
    const opts = [['🥳', '#fef08a'], ['❤️', '#fbcfe8'], ['👏', '#bbf7d0'], ['🔥', '#fed7aa'], ['😍', '#ddd6fe'], ['💯', '#bae6fd']];
    const ov = modal(`<h3>Send a sticker</h3><div class="skg">${opts.map(([e, b], i) => `<button class="skn" data-si="${i}" style="font-size:0"><img src="${stickerUri(e, b)}" style="width:76px;height:76px" alt="${e}"></button>`).join('')}</div>`);
    ov.querySelectorAll('[data-si]').forEach(b => b.onclick = () => { const o = opts[Number(b.dataset.si)]; closeModal(); sendLocalMedia({ sticker: stickerUri(o[0], o[1]) }); });
  }
  $('#file-img').addEventListener('change', e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f || !activeId) return;
    const url = URL.createObjectURL(f);
    if (f.type.startsWith('video/')) {
      modal(`<h3>Video preview</h3><video src="${url}" controls playsinline style="width:100%;border-radius:12px;margin-bottom:12px"></video><p style="font-size:13px;color:var(--muted)">${esc(f.name)}</p><button class="btn" id="vs-ok" style="width:100%">Send as preview bubble</button>`).querySelector('#vs-ok').onclick = () => { closeModal(); sendLocalMedia({ text: '🎥 Video: ' + f.name }); };
    } else sendLocalMedia({ img: url, text: '' });
  });
  $('#stk-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) sendLocalMedia({ img: URL.createObjectURL(f) }); });

  // Hold to record an expressive local voice note.
  let recHold = null;
  const mic = $('#btn-mic');
  mic.addEventListener('pointerdown', e => {
    e.preventDefault(); mic.setPointerCapture && mic.setPointerCapture(e.pointerId);
    recHold = { t: Date.now(), sec: 0, cancelled: false };
    $('#composer').classList.add('recording'); $('#rec-time').textContent = '0:00';
    recHold.int = setInterval(() => { if (!recHold) return; recHold.sec = Math.floor((Date.now() - recHold.t) / 1000); $('#rec-time').textContent = '0:' + String(recHold.sec).padStart(2, '0'); }, 200);
  });
  function finishRec(cancel) {
    if (!recHold) return;
    const r = recHold; clearInterval(r.int); recHold = null;
    $('#composer').classList.remove('recording'); $('#rec-hint').textContent = '‹ Slide to cancel';
    if (cancel || r.cancelled) { toast('Voice message cancelled'); return; }
    const dur = Math.max(1, Math.round((Date.now() - r.t) / 1000));
    if (Date.now() - r.t < 700) { toast('Hold the microphone to record'); return; }
    sendLocalMedia({ voice: dur });
  }
  mic.addEventListener('pointermove', e => { if (recHold && e.clientX < mic.getBoundingClientRect().left - 90) { $('#rec-hint').textContent = 'Release to cancel'; recHold.cancelled = true; } else if (recHold) { $('#rec-hint').textContent = '‹ Slide to cancel'; recHold.cancelled = false; } });
  mic.addEventListener('pointerup', () => finishRec(false));
  mic.addEventListener('pointercancel', () => finishRec(true));
  $('#rec-cancel').onclick = () => finishRec(true);

  /* ---------- Search within a conversation ---------- */
  let csMatches = [], csIndex = -1;
  function runChatSearch(step, keep) {
    const q = $('#chat-search-input').value.trim().toLowerCase();
    $$('#msgs .b').forEach(b => b.classList.remove('search-hit', 'search-current'));
    csMatches = q ? $$('#msgs .b[data-key]').filter(b => (b.querySelector('.t')?.textContent || '').toLowerCase().includes(q)) : [];
    if (!q || !csMatches.length) { csIndex = -1; $('#chat-search-count').textContent = q ? '0/0' : ''; return; }
    if (!keep || csIndex < 0) csIndex = step > 0 ? (csIndex + 1) % csMatches.length : step < 0 ? (csIndex - 1 + csMatches.length) % csMatches.length : csMatches.length - 1;
    csIndex = Math.min(csIndex, csMatches.length - 1);
    csMatches.forEach(b => b.classList.add('search-hit'));
    csMatches[csIndex].classList.add('search-current');
    csMatches[csIndex].scrollIntoView({ block: 'center', behavior: 'smooth' });
    $('#chat-search-count').textContent = `${csIndex + 1}/${csMatches.length}`;
  }
  function closeChatSearch() {
    $('#chat-searchbar').classList.add('hidden'); $('#chat-search-input').value = ''; $('#chat-search-count').textContent = '';
    $$('#msgs .b').forEach(b => b.classList.remove('search-hit', 'search-current')); csMatches = []; csIndex = -1;
  }
  $('#btn-chat-search').onclick = () => { const b = $('#chat-searchbar'); if (b.classList.contains('hidden')) { b.classList.remove('hidden'); $('#chat-search-input').focus(); } else closeChatSearch(); };
  $('#chat-search-input').addEventListener('input', () => { csIndex = -1; runChatSearch(1, false); });
  $('#chat-search-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runChatSearch(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') closeChatSearch(); });
  $('#cs-prev').onclick = () => runChatSearch(-1);
  $('#cs-next').onclick = () => runChatSearch(1);
  $('#cs-close').onclick = closeChatSearch;

  /* ---------- Contact info & New chat ---------- */
  function openContactInfo(id) {
    const c = chatById(id); if (!c) return;
    const person = personById(id), name = c.name || person.name;
    const ov = modal(`<div style="text-align:center"><div class="av" style="width:112px;height:112px;margin:0 auto 14px;background-image:url('${chatAv(c)}')"></div><h3 style="margin:0 0 4px;font-size:22px">${esc(name)}${c.ai ? badge : ''}</h3><div style="color:var(--muted);font-size:13px">${c.group ? esc(c.groupSub || 'Group') : person.online ? 'online' : person.bio ? esc(person.bio) : ''}</div><div class="info-card" style="text-align:left;background:var(--input);border-radius:12px;padding:14px;margin:18px 0;font-size:14px;line-height:1.45">${c.ai ? 'Your friendly AI assistant inside Haba Messenger.' : person.bio ? esc(person.bio) : esc(name)}<div style="color:var(--muted);font-size:12px;margin-top:5px">${c.group ? 'Group description' : 'About'}</div></div></div><button class="btn" id="ci-msg" style="width:100%">Message</button>${c.group || c.ai ? '' : '<button class="btn ghost" id="ci-arch" style="width:100%;margin-top:6px">' + (c.archived ? 'Unarchive chat' : 'Archive chat') + '</button>'}<button class="btn ghost" id="ci-close" style="width:100%;margin-top:4px">Close</button>`);
    ov.querySelector('#ci-msg').onclick = () => { closeModal(); openChat(id); };
    ov.querySelector('#ci-close').onclick = closeModal;
    const a = ov.querySelector('#ci-arch'); if (a) a.onclick = () => { c.archived = !c.archived; closeModal(); renderChatList(); };
  }
  function openContactsList() {
    hideScreens('contacts'); $('#contacts').classList.remove('hidden');
    $('#ct-sw').classList.add('hidden'); $('#ct-q').value = ''; renderContacts(); syncBottom('chats');
  }
  function renderContacts() {
    const q = $('#ct-q').value.trim().toLowerCase();
    $('#ct-count').textContent = people.length + ' contacts on Haba';
    let rows = '';
    if (!q) {
      rows += `<div class="crow" data-act="newg"><div class="cic"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg></div><div class="mid"><b>New group</b><span>Create a group conversation</span></div></div>`;
      rows += `<div class="crow" data-act="newc"><div class="cic" style="background:var(--chip-on-bg);color:var(--primary)"><svg viewBox="0 0 24 24" width="22" height="22" style="stroke:currentColor;fill:none"><circle cx="10" cy="7" r="4"/><path d="M3 21v-2a7 7 0 0 1 14 0v2M19 8v6M16 11h6"/></svg></div><div class="mid"><b>New contact</b><span>Add someone by name</span></div></div>`;
      rows += `<div class="crow" data-uid="${AI_ID}"><div class="av" style="background-image:url('${AV.ai}')"></div><div class="mid"><b>Haba AI ${badge}</b><span>Ask me anything, brainstorm or plan</span></div></div>`;
    }
    rows += '<div class="csec">Contacts on Haba</div>';
    const found = people.filter(p => !q || p.name.toLowerCase().includes(q) || (p.username || '').toLowerCase().includes(q));
    rows += found.map(p => `<div class="crow" data-uid="${p.id}"><div class="av" style="background-image:url('${p.av}')"></div><div class="mid"><b>${esc(p.name)}</b><span>${esc(p.bio || '')}</span></div></div>`).join('');
    if (!found.length && q) rows += '<div class="empty">No contacts match your search.</div>';
    $('#ct-list').innerHTML = rows;
  }
  $('#contacts').addEventListener('click', e => {
    const r = e.target.closest('.crow'); if (!r) return;
    if (r.dataset.act === 'newg') return openNewGroupModal();
    if (r.dataset.act === 'newc') return openNewContactModal();
    if (r.dataset.uid) { hideScreens(); openChat(r.dataset.uid); }
  });
  $('#ct-back').onclick = () => { hideScreens(); setSectionPane(''); };
  $('#ct-searchbtn').onclick = () => { $('#ct-sw').classList.toggle('hidden'); $('#ct-q').focus(); };
  $('#ct-q').addEventListener('input', renderContacts);
  $('#fab').onclick = openContactsList;

  function openNewGroupModal() {
    const choices = people.slice(0, 6);
    const ov = modal(`<h3>New group</h3><input class="field" id="ng-name" placeholder="Group subject" maxlength="50"><div class="grpick" style="margin-top:8px">${choices.map(p => `<label class="res"><div class="av sm" style="background-image:url('${p.av}')"></div><span class="mid" style="flex:1"><b>${esc(p.name)}</b></span><input type="checkbox" value="${p.id}" style="accent-color:var(--accent)"></label>`).join('')}</div><button class="btn" id="ng-go" style="width:100%;margin-top:12px">Create group</button>`);
    ov.querySelector('#ng-go').onclick = () => {
      const name = ov.querySelector('#ng-name').value.trim(); if (!name) return toast('Enter a group subject');
      const picked = [...ov.querySelectorAll('input:checked')].map(i => i.value);
      const id = 'grp' + Date.now();
      chats.unshift({ id, group: true, name, av: AV.group, groupSub: (picked.map(k => personById(k).name.split(' ')[0]).join(', ') || 'Just you') + ' and you', ts: Date.now(), unread: 0, messages: [{ id: 'sys' + Date.now(), mine: true, text: 'You created group “' + name + '”', systemLike: true, t: Date.now() }] });
      closeModal(); hideScreens(); archiveOpen = false; openChat(id); toast('Group created');
    };
  }
  function openNewContactModal() {
    const ov = modal('<h3>New contact</h3><input class="field" id="nc-name" placeholder="Full name" autocomplete="off"><input class="field" id="nc-phone" placeholder="Phone number (optional)" inputmode="tel"><button class="btn" id="nc-go" style="width:100%;margin-top:6px">Save and chat</button>');
    ov.querySelector('#nc-go').onclick = () => {
      const name = ov.querySelector('#nc-name').value.trim(); if (!name) return toast('Enter a contact name');
      const id = 'ct' + Date.now();
      peopleById[id] = { id, name, bio: 'Available', av: AV.josh, online: false };
      people.push(peopleById[id]); chatById(id) || chats.push({ id, name, av: AV.josh, ts: Date.now(), unread: 0, messages: [] });
      closeModal(); hideScreens(); openChat(id);
    };
  }

  $('#btn-ai').onclick = () => { chatById(AI_ID) || chats.push({ id: AI_ID, ai: true, name: 'Haba AI', av: AV.ai, ts: Date.now(), unread: 0, messages: [] }); openChat(AI_ID); };
  $('#btn-settings').onclick = e => {
    e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect();
    showMenu(r.right - 228, r.bottom + 6, [
      ['New chat', openContactsList],
      ['New group', openNewGroupModal],
      ['Unread chats', () => applyPvFilter('unread')],
      ['Favourites', () => applyPvFilter('fav')],
      ['Online contacts', () => applyPvFilter('online')],
      ['Haba AI', () => $('#btn-ai').click()],
      ['Channels', () => showTab('pages')],
      ['Photo status', () => { const c = $('#up-cam'); if (c) c.click(); }],
      ['Archived', openArchivePv],
      ['Settings', () => showTab('settings')],
      ['Exit preview & sign in', () => { location.href = location.pathname; }]
    ]);
  };

  /* Hero story cards, Chats | Communities segments and search reveal (preview mode).
     This mirrors the production redesign markup while using the offline demo data. */
  const HS_ADD_PLUS_PV = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const pvCssUrl = value => String(value || '').replace(/['"()\\\s]/g, c => encodeURIComponent(c));
  const pvSafeBg = value => (typeof value === 'string' && /^(#[0-9a-f]{3,8}|linear-gradient\([#0-9a-zA-Z(),.% -]+\))$/i.test(value)) ? value : '#f4f4f4';
  function pvStoryVisual(uid, items) {
    const person = personById(uid);
    const avatarUrl = uid === 'me' ? AV.me : (person.av || AV.group);
    const avatarStyle = `background-image:url('${pvCssUrl(avatarUrl)}')`;
    const latest = items && items.length ? items[items.length - 1] : null;
    let cover = avatarStyle, initial = '';
    if (latest && latest.img) cover = `background-image:url('${pvCssUrl(latest.img)}')`;
    else if (latest && latest.video) cover = 'background:#f4f4f4';
    else if (latest && latest.text) {
      cover = `background:${pvSafeBg(latest.bg)}`;
      initial = `<span class="hs-init">${esc(Array.from(String(latest.text).trim()).slice(0, 2).join('') || 'Aa')}</span>`;
    }
    const videoBadge = latest && latest.video
      ? '<span class="hs-video-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>' : '';
    return { avatarStyle, cover, initial, videoBadge };
  }
  function renderHeroStripPv() {
    const box = $('#hero-strip'); if (!box) return;
    try {
      const all = stories.filter(s => s && s.items && s.items.length).map(s => s.uid).filter((v, i, a) => a.indexOf(v) === i);
      const sl = box.scrollLeft;
      const mine = pvStoryVisual('me', myStories), addVisual = pvStoryVisual('me', []);
      let html = `<button type="button" class="hs-item hs-add" data-hs-add="1" title="Add status update" aria-label="Add status update"><span class="hs-cover" style="${addVisual.cover}"></span><span class="hs-av hs-add-av">${HS_ADD_PLUS_PV}</span><span class="hs-name">Create story</span></button>`;
      if (myStories.length) {
        html += `<button type="button" class="hs-item hs-story hs-mine" data-hs-uid="me" title="My status" aria-label="View my status"><span class="hs-cover" style="${mine.cover}">${mine.initial}</span><span class="hs-av" style="${mine.avatarStyle}"><i class="hs-pic" style="${mine.avatarStyle}"></i>${mine.videoBadge}</span><span class="hs-name">My story</span></button>`;
      }
      html += all.map(uid => {
        const person = personById(uid), name = String(person.name || uid), first = name.trim().split(/\s+/)[0] || name;
        const items = (stories.find(s => s.uid === uid) || {}).items || [];
        const visual = pvStoryVisual(uid, items);
        return `<button type="button" class="hs-item hs-story" data-hs-uid="${esc(uid)}" title="${esc(name)}" aria-label="Status: ${esc(name)}"><span class="hs-cover" style="${visual.cover}">${visual.initial}</span><span class="hs-av" style="${visual.avatarStyle}"><i class="hs-pic" style="${visual.avatarStyle}"></i>${visual.videoBadge}</span><span class="hs-name">${esc(first)}</span></button>`;
      }).join('');
      const sig = html;
      if (box.dataset.sig !== sig || !box.firstElementChild) { box.dataset.sig = sig; box.innerHTML = html; }
      box.scrollLeft = sl;
    } catch {}
  }
  function closePvSearch(reset) {
    const side = $('#side'); if (side) side.classList.remove('search-open');
    const hb = $('#btn-hero-search'); if (hb) hb.setAttribute('aria-expanded', 'false');
    if (reset) { const f = $('#filter'); if (f) { f.value = ''; try { f.blur(); } catch {} } }
  }
  $('#seg-chats') && ($('#seg-chats').onclick = () => { closePvSearch(true); applyPvFilter('all'); });
  $('#seg-comm') && ($('#seg-comm').onclick = () => { closePvSearch(true); applyPvFilter('groups'); });
  $('#subfilter-bar') && ($('#subfilter-bar').onclick = () => applyPvFilter('all'));
  $('#btn-hero-search') && ($('#btn-hero-search').onclick = () => {
    const side = $('#side'); if (!side) return;
    const open = !side.classList.contains('search-open');
    side.classList.toggle('search-open', open);
    $('#btn-hero-search').setAttribute('aria-expanded', open ? 'true' : 'false');
    const f = $('#filter');
    if (open) { if (f) setTimeout(() => { try { f.focus(); } catch {} }, 25); }
    else { if (f) { f.value = ''; try { f.blur(); } catch {} } chatFilter = 'all'; archiveOpen = false; renderChatList(); }
  });
  $('#filter') && $('#filter').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closePvSearch(true); renderChatList(); } });
  $('#hero-strip') && $('#hero-strip').addEventListener('click', e => {
    if (e.target.closest('[data-hs-add]')) { e.stopPropagation(); openTextStatus(); return; }
    const it = e.target.closest('[data-hs-uid]'); if (!it) return;
    openStory(it.dataset.hsUid);
  });
  $('#rail-profile') && $('#rail-profile').addEventListener('click', e => {
    if (innerWidth > 760) return;
    e.stopPropagation();
    const r = $('#rail-profile').getBoundingClientRect();
    showMenu(r.right - 216, r.top - 12, [
      ['New chat', () => openContactsList()],
      ['Settings', () => showTab('settings')]
    ]);
  }, true);

  /* Search, filters, pin/archive and thread context sheet */
  $('#filter').addEventListener('input', () => { archiveOpen = false; chatFilter = 'all'; renderChatList(); });
  $('#filter').addEventListener('search', () => { archiveOpen = false; if (!$('#filter').value.trim()) chatFilter = 'all'; renderChatList(); });
  $('#search-clear').onclick = () => { $('#filter').value = ''; archiveOpen = false; chatFilter = 'all'; renderChatList(); $('#filter').focus(); };
  $('#archive-row').onclick = () => { archiveOpen = !archiveOpen; chatFilter = 'all'; $('#filter').value = ''; renderChatList(); };
  $('#pill-add').onclick = e => {
    e.stopPropagation();
    const r = $('#pill-add').getBoundingClientRect();
    showMenu(Math.max(8, r.left - 150), r.bottom + 8, [
      ['Online contacts', () => { applyPvFilter('online'); toast('Showing online chats · tap All to show all chats'); }],
      ['Unread chats', () => applyPvFilter('unread')],
      ['Archived', openArchivePv],
      ['New group', openNewGroupModal],
      ['New chat', openContactsList]
    ]);
  };
  $('#btn-cam').onclick = () => $('#up-cam').click();
  $('#pills').addEventListener('click', e => {
    const b = e.target.closest('#pills .pill[data-f]'); if (!b) return;
    applyPvFilter(b.dataset.f);
  });
  let listLp = 0;
  $('#chatlist').addEventListener('click', e => {
    if (lpSuppress) { lpSuppress = false; return; }
    const act = e.target.closest('.ci[data-gact]');
    if (act) { if (act.dataset.gact === 'new') openNewGroupModal(); else if (act.dataset.gact === 'channels') showTab('pages'); return; }
    const ci = e.target.closest('.ci[data-uid]'); if (!ci) return;
    if (e.target.closest('.av.hasst')) return openStory(ci.dataset.uid);
    openChat(ci.dataset.uid);
  });
  $('#chatlist').addEventListener('pointerdown', e => {
    const ci = e.target.closest('.ci[data-uid]'); if (!ci || e.pointerType === 'mouse') return;
    clearTimeout(listLp); listLp = setTimeout(() => { lpSuppress = true; openChatSheet(ci.dataset.uid); }, 470);
  });
  ['pointerup', 'pointerleave', 'pointermove', 'pointercancel'].forEach(ev => $('#chatlist').addEventListener(ev, () => clearTimeout(listLp)));
  $('#chatlist').addEventListener('contextmenu', e => { const ci = e.target.closest('.ci[data-uid]'); if (!ci) return; e.preventDefault(); openChatSheet(ci.dataset.uid); });

  function openChatSheet(uid) {
    const c = chatById(uid); if (!c) return;
    const ov = modal(`<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><div class="av sm" style="background-image:url('${chatAv(c)}')"></div><b style="font-size:16px;font-weight:500">${esc(c.name || personById(uid).name)}</b></div>
      <button class="sh hasic" id="sh-pin">${pinnedSet.has(c.id) ? 'Unpin chat' : 'Pin chat'}</button>
      <button class="sh hasic" id="sh-fav">${favSet.has(c.id) ? 'Remove from favourites' : 'Add to favourites'}</button>
      <button class="sh hasic" id="sh-arch">${c.archived ? 'Unarchive chat' : 'Archive chat'}</button>
      <button class="sh hasic" id="sh-read">${c.unread ? 'Mark as read' : 'Mark as unread'}</button>
      <button class="sh hasic" id="sh-info">View contact</button>
      <button class="sh hasic danger" id="sh-del">Delete chat</button>`);
    ov.querySelector('#sh-pin').onclick = () => { pinnedSet.has(c.id) ? pinnedSet.delete(c.id) : pinnedSet.add(c.id); closeModal(); renderChatList(); };
    ov.querySelector('#sh-fav').onclick = () => { favSet.has(c.id) ? favSet.delete(c.id) : favSet.add(c.id); closeModal(); renderChatList(); toast(favSet.has(c.id) ? 'Added to Favourites' : 'Removed from Favourites'); };
    ov.querySelector('#sh-arch').onclick = () => { c.archived = !c.archived; closeModal(); renderChatList(); toast(c.archived ? 'Chat archived' : 'Chat unarchived'); };
    ov.querySelector('#sh-read').onclick = () => { c.unread = c.unread ? 0 : 1; closeModal(); renderChatList(); };
    ov.querySelector('#sh-info').onclick = () => { closeModal(); openContactInfo(c.id); };
    ov.querySelector('#sh-del').onclick = () => {
      const i = chats.indexOf(c); if (i >= 0) chats.splice(i, 1);
      closeModal(); if (activeId === c.id) closeMobileChat(); renderChatList(); toast('Chat deleted');
    };
  }

  $('#btn-thread-menu').onclick = e => {
    e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(), c = chatById(activeId); if (!c) return;
    showMenu(r.right - 224, r.bottom + 4, [
      ['Search in chat', () => $('#btn-chat-search').click()],
      ...(c.archived ? [['Unarchive chat', () => { c.archived = false; renderChatList(); toast('Chat moved to Chats'); }]] : [['Archive chat', () => { c.archived = true; if (innerWidth <= 760) closeMobileChat(); renderChatList(); toast('Chat archived'); }]]),
      ['Disappearing messages', () => toast('Disappearing messages: Off · tap settings in a signed-in account')],
      ['View contact info', () => openContactInfo(c.id)],
      ['Close chat', closeMobileChat]
    ]);
  };

  /* ---------- Updates / Status ---------- */
  function ringHtml(unseenCount) {
    const color = unseenCount ? '#111111' : '#777777';
    return `<div class="ring"><svg viewBox="0 0 58 58"><circle cx="29" cy="29" r="26" fill="none" stroke="${color}" stroke-width="3"/></svg>`;
  }
  function renderUpdates() {
    try { renderHeroStripPv(); } catch {}
    const ndu = $('#nd-upd'); if (ndu) ndu.classList.toggle('hidden', !stories.some(s => !seenStories.has(s.uid)) || localStorage.getItem('wa-preview-upd-seen') === '1');
    const others = stories.map(s => {
      const p = personById(s.uid), last = s.items[s.items.length - 1];
      return `<div class="crow urow" data-uid="${s.uid}">${ringHtml(seenStories.has(s.uid) ? 0 : 1)}<div class="av" style="background-image:url('${p.av || AV.group}')"></div></div><div class="mid"><b>${esc(p.name)}${s.uid === AI_ID ? badge : ''}</b><span>${ago(last.time)}</span></div></div>`;
    }).join('');
    const my = myStories.length
      ? `<div class="crow urow" data-my="1">${ringHtml(1)}<div class="av" style="background-image:url('${AV.me}')"></div></div><div class="mid"><b>My status</b><span>${ago(myStories[myStories.length - 1].time)} · ${myStories.length} update${myStories.length > 1 ? 's' : ''}</span></div><button class="uadd" data-add="1" title="Add status">+</button></div>`
      : `<div class="crow urow" data-add="1">${ringHtml(0)}<div class="av" style="background-image:url('${AV.me}')"></div><span class="plus">+</span></div><div class="mid"><b>My status</b><span>Tap to add status update</span></div></div>`;
    $('#up-list').innerHTML = my + '<div class="csec">Recent updates</div>' + others
      + '<div class="chhero" style="margin-top:20px"><h3>Updates from your world</h3><p>Status updates disappear after 24 hours. Want to share? Tap the camera button below.</p></div>';
  }
  $('#up-list').addEventListener('click', e => {
    if (e.target.closest('[data-add]')) {
      if (myStories.length) return openStory('me');
      return openTextStatus();
    }
    const row = e.target.closest('.crow[data-uid],.crow[data-my]'); if (!row) return;
    openStory(row.dataset.my ? 'me' : row.dataset.uid);
  });

  $('#updates .bar') && ($('#updates .bar').innerHTML = '<div class="grow" style="font-size:22px;font-weight:500;letter-spacing:-.2px">Updates</div><button class="icon" id="up-search-info" title="Status privacy" style="color:var(--muted)"><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6Z"/><path d="m9 12 2 2 4-4"/></svg></button>');
  setTimeout(() => { const b = $('#up-search-info'); if (b) b.onclick = () => toast('Status privacy: My contacts (preview)'); }, 0);

  $('#up-text').onclick = openTextStatus;
  $('#up-cam').onclick = () => $('#up-file').click();
  function openTextStatus() {
    const bgs = ['#ffffff', '#fafafa', '#f5f5f5', '#f0f0f0', '#eeeeee', '#e5e5e5'];
    let bg = bgs[0];
    const s = $('#stx'); s.classList.remove('hidden'); s.style.background = bg;
    $('#stx-input').value = ''; $('#stx-input').style.fontFamily = 'inherit';
    $('#stx-sw').innerHTML = bgs.map((c, i) => `<i data-bg="${c}" class="${i === 0 ? 'on' : ''}" style="background:${c};cursor:pointer"></i>`).join('');
    $('#stx-fonts').innerHTML = [['Sans', 'inherit', '700'], ['Serif', 'Georgia,serif', '600'], ['Mono', 'monospace', '600'], ['BOLD', 'Impact,sans-serif', '400']].map(([n, f, w], i) => `<button data-f="${f}" data-w="${w}" class="${i === 0 ? 'on' : ''}" style="font-family:${f};font-weight:${w};cursor:pointer">${n}</button>`).join('');
    $('#stx-sw').querySelectorAll('i').forEach(x => x.onclick = () => { bg = x.dataset.bg; s.style.background = bg; $('#stx-sw').querySelectorAll('i').forEach(y => y.classList.toggle('on', y === x)); });
    $('#stx-fonts').querySelectorAll('button').forEach(x => x.onclick = () => { $('#stx-input').style.fontFamily = x.dataset.f; $('#stx-input').style.fontWeight = x.dataset.w; $('#stx-fonts').querySelectorAll('b,button').forEach(y => y.classList.toggle('on', y === x)); });
    setTimeout(() => $('#stx-input').focus(), 80);
  }
  $('#stx-close').onclick = () => $('#stx').classList.add('hidden');
  $('#stx-post').onclick = () => {
    const text = $('#stx-input').value.trim(); if (!text) return toast('Type a status update first');
    myStories.push({ bg: $('#stx').style.background || '#f0f0f0', text, t: Date.now(), time: Date.now(), cap: '' });
    $('#stx').classList.add('hidden'); renderUpdates(); toast('Status shared');
  };
  $('#up-file').addEventListener('change', e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const url = URL.createObjectURL(f), isVideo = f.type.startsWith('video/');
    myStories.push({ img: isVideo ? '' : url, video: isVideo ? url : '', bg: '#f0f0f0', text: '', t: Date.now(), time: Date.now(), cap: '' });
    renderUpdates(); toast(isVideo ? 'Video status shared' : 'Photo status shared');
  });

  let svState = null, svTimer = 0;
  function openStory(uid) {
    const list = uid === 'me' ? myStories : (stories.find(s => s.uid === uid) || {}).items || [];
    if (!list.length) return toast('No status updates from this contact');
    seenStories.add(uid);
    svState = { uid, list, i: 0 };
    $('#sv').classList.remove('hidden'); renderStoryItem();
  }
  function renderStoryItem() {
    clearInterval(svTimer);
    const st = svState; if (!st) return;
    const item = st.list[st.i], p = st.uid === 'me' ? { name: 'My status', av: AV.me } : personById(st.uid);
    $('#sv-bars').innerHTML = st.list.map((_, i) => `<i><b style="width:${i < st.i ? '100%' : '0%'}"></b></i>`).join('');
    $('#sv-av').style.backgroundImage = `url('${p.av}')`;
    $('#sv-name').textContent = p.name; $('#sv-time').textContent = ago(item.time || item.t || now);
    const stage = $('#sv-stage');
    if (item.video) stage.innerHTML = `<video src="${item.video}" alt="Status video" controls playsinline></video>`;
    else if (item.img) stage.innerHTML = `<img src="${item.img}" alt="Status photo">`;
    else { stage.innerHTML = `<div class="svt" style="font-family:inherit">${et(item.text || '')}</div>`; }
    stage.style.background = item.bg || '#f0f0f0'; stage.style.padding = (item.img || item.video) ? '0' : '28px';
    $('#sv-cap').textContent = item.cap || ''; $('#sv-cap').classList.toggle('hidden', !item.cap);
    $('#sv-cc').textContent = st.uid === 'me' ? 'Seen by ' + (18 + st.list.length * 7) + ' contacts' : 'Reply to ' + p.name.split(' ')[0];
    $('#sv-like').classList.toggle('hidden', st.uid === 'me'); $('#sv-cm').classList.toggle('hidden', false);
    const bar = $('#sv-bars').children[st.i]?.querySelector('b'); let pct = 0;
    svTimer = setInterval(() => { pct += 2; if (bar) bar.style.width = Math.min(100, pct) + '%'; if (pct >= 100) { if (st.i < st.list.length - 1) { st.i++; renderStoryItem(); } else closeStory(); } }, 90);
  }
  function closeStory() { clearInterval(svTimer); svState = null; $('#sv').classList.add('hidden'); renderUpdates(); }
  $('#sv-close').onclick = closeStory;
  $('#sv-more').onclick = e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); showMenu(r.left - 130, r.bottom + 6, [['Forward to chat', () => toast('Open a chat to share this update')], ['Close', closeStory]]); };
  $('#sv-hit').onclick = e => {
    if (!svState) return;
    const goNext = e.clientX > innerWidth * .36;
    if (goNext && svState.i < svState.list.length - 1) { svState.i++; renderStoryItem(); }
    else if (!goNext && svState.i > 0) { svState.i--; renderStoryItem(); }
    else if (goNext) closeStory();
  };
  $('#sv-like').onclick = e => { e.currentTarget.style.color = '#111111'; e.currentTarget.style.transform = 'scale(1.2)'; setTimeout(() => e.currentTarget.style.transform = '', 200); toast('Reaction sent'); };
  $('#sv-cm').onclick = () => {
    if (!svState) return;
    if (svState.uid === 'me') return toast($('#sv-cc').textContent);
    const uid = svState.uid, p = personById(uid); closeStory();
    const ov = modal(`<h3>Reply to ${esc(p.name)}</h3><input class="field" id="sr-in" placeholder="Send a reply…" autocomplete="off"><button class="btn" id="sr-go" style="width:100%">Send</button>`);
    const send = () => {
      const text = ov.querySelector('#sr-in').value.trim(); if (!text) return;
      let c = chatById(uid); if (!c) { c = { id: uid, name: p.name, ts: Date.now(), unread: 0, messages: [] }; chats.push(c); }
      c.messages.push({ id: 'st' + Date.now(), mine: true, text, t: Date.now(), seen: true, quote: { who: p.name + ' (status)', text: 'Status update' } });
      c.ts = Date.now(); closeModal(); openChat(uid); toast('Status reply sent');
    };
    ov.querySelector('#sr-go').onclick = send;
    ov.querySelector('#sr-in').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  };

  /* ---------- Channels ---------- */
  let pgTab = 'fol', curChannel = null, channelQuery = '', pgCategory = 'all';
  function channelAvHtml(ch, size) {
    return `<div class="pgav" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .33)}px;background:linear-gradient(135deg,${ch.color1},${ch.color2})">${esc(ch.initials)}</div>`;
  }
  function renderChannels() {
    const root = $('#pages'), body = $('#pg-body'), cur = channels.find(c => c.id === curChannel);
    root.classList.toggle('chan', !!cur); document.body.classList.toggle('pg-chat', !!cur);
    $('#pg-back').classList.toggle('hidden', !cur); $('#pg-tabs').classList.toggle('hidden', !!cur);
    $('#pg-new').classList.toggle('hidden', !!cur); $('#pg-more').classList.toggle('hidden', !cur);
    $('#pg-search').classList.toggle('hidden', !!cur);
    $$('#pg-tabs .pill').forEach(b => b.classList.toggle('on', b.dataset.t === pgTab));
    if (cur) {
      setSectionPane('');
      $('#pg-title').innerHTML = `<div class="ch-hd" style="display:flex;align-items:center;gap:10px"><div style="display:flex;align-items:center;gap:10px;cursor:pointer">${channelAvHtml(cur, 40)}<div style="line-height:1.25"><div style="font-size:15px;font-weight:500;color:var(--text)">${esc(cur.name)}${cur.verified ? badge : ''}</div><div style="font-size:12px;color:var(--muted)">${cur.followers.toLocaleString()} followers</div></div></div></div>`;
      body.innerHTML = `<div class="ch-info" style="text-align:center">${channelAvHtml(cur, 88)}<h2>${esc(cur.name)}${cur.verified ? badge : ''}</h2><div class="meta">${esc(cur.category)} · ${cur.followers.toLocaleString()} followers · ${cur.posts.length} updates</div><p>${esc(cur.about)}</p></div><div id="pg-posts">` + cur.posts.map((p, i) => `<div class="ch-post"><div class="ch-card">${p.img ? `<img class="ph" src="${p.img}" alt="Channel media">` : ''}<div class="tx">${EMOJ ? EMOJ.rich(p.text) : linkify(p.text)}</div><span class="tm">${fmtTime(p.t)}</span></div><div class="ch-rx">${(p.rx || []).map(r => `<button type="button" class="ch-chip" data-rx="${i}">${et(r)}</button>`).join('')}</div></div>`).join('') + `</div><div id="ch-bar"><div style="flex:1;display:flex;justify-content:center"><button class="ch-fbtn ${cur.follow ? '' : 'solid'}" id="pg-follow-main" style="padding:10px 34px;border-radius:24px;font-weight:600">${cur.follow ? 'Following' : 'Follow channel'}</button></div></div>`;
      const fb = $('#pg-follow-main'); if (fb) fb.onclick = () => { toggleFollow(cur); renderChannels(); };
      const mi = $('#pg-title .ch-hd'); if (mi) mi.onclick = () => { $('#pg-body').scrollTop = 0; };
    } else {
      $('#pg-title').textContent = 'Channels';
      const hit = p => (!channelQuery || (p.name + ' ' + p.category).toLowerCase().includes(channelQuery.toLowerCase())) && (!curChannel && true);
      if (pgTab === 'fol') {
        const list = channels.filter(c => c.follow && hit(c)).sort((a, b) => b.ts - a.ts);
        body.innerHTML = list.length ? list.map(p => `<div class="ci" data-pid="${p.id}">${channelAvHtml(p, 50)}<div class="mid"><div class="top"><span class="name">${esc(p.name)}${p.verified ? badge : ''}</span><span class="time">${fmtListTime(p.ts)}</span></div><div class="prev"><span${p.unread ? ' class="un"' : ''}>${esc(p.last)}</span>${p.unread ? `<div class="badge">${p.unread}</div>` : ''}</div></div></div>`).join('') : '<div class="empty">No channels here yet. Explore and follow a channel!</div>';
      } else if (pgTab === 'discover') {
        const cats = ['all', ...new Set(channels.map(c => c.category))];
        const list = channels.filter(c => (pgCategory === 'all' || c.category === pgCategory) && hit(c));
        body.innerHTML = `<div class="chhero"><h3>Channels for you</h3><p>Stay up to date with people, brands and communities that matter to you.</p></div><div class="cchips">${cats.map(c => `<button class="cchip${pgCategory === c ? ' on' : ''}" data-cat="${esc(c)}">${c === 'all' ? 'All' : esc(c)}</button>`).join('')}</div>` + list.map(p => `<div class="chc" data-pid="${p.id}">${channelAvHtml(p, 52)}<div class="mid">${esc(p.name)}${p.verified ? badge : ''}<span class="cat">${esc(p.category)} · ${p.followers.toLocaleString()} followers</span><p>${esc(p.about)}</p></div><button class="ch-fbtn${p.follow ? ' on' : ''}" data-fol="${p.id}">${p.follow ? 'Following' : 'Follow'}</button></div>`).join('');
      } else {
        body.innerHTML = `<div class="chc cta" data-act="pgnew"><div class="pgav" style="width:50px;height:50px;background:var(--chip-on-bg);color:var(--primary);font-size:24px">+</div><div class="mid"><b>Create a channel</b><small>Share updates with people who follow your ideas</small></div></div><div class="empty" style="padding:26px 24px">Channels you create appear here. Follow channels to get their updates in Following.</div>`;
      }
      setSectionPane('pages');
    }
  }
  function toggleFollow(p) {
    p.follow = !p.follow; if (p.follow) { p.followers++; toast('Following ' + p.name); } else { p.followers--; toast('Unfollowed'); }
  }
  $('#pg-tabs').addEventListener('click', e => { const b = e.target.closest('.pill'); if (!b) return; pgTab = b.dataset.t; renderChannels(); });
  $('#pg-q').addEventListener('input', e => { channelQuery = e.target.value; renderChannels(); });
  $('#pg-back').onclick = () => { curChannel = null; renderChannels(); setSectionPane('pages'); };
  $('#pg-new').onclick = () => {
    const ov = modal('<h3>Create a channel</h3><input class="field" id="pc-nm" placeholder="Channel name" maxlength="60"><input class="field" id="pc-ab" placeholder="Tell followers what you’ll share" maxlength="180"><button class="btn" id="pc-save" style="width:100%">Create channel</button>');
    ov.querySelector('#pc-save').onclick = () => {
      const name = ov.querySelector('#pc-nm').value.trim(); if (!name) return toast('Give your channel a name');
      const ch = { id: 'ch' + Date.now(), name, about: ov.querySelector('#pc-ab').value.trim() || 'A new channel on Haba', category: 'Community', followers: 1, verified: false, follow: true, unread: 0, color1: '#f5f5f5', color2: '#e5e5e5', initials: name.slice(0, 2).toUpperCase(), last: 'Channel created', ts: Date.now(), posts: [{ text: 'Welcome! This channel is now live 🎉', t: Date.now(), rx: ['🎉 1'] }] };
      channels.unshift(ch); pgTab = 'fol'; curChannel = ch.id; closeModal(); showTab('pages'); renderChannels();
    };
  };
  $('#pg-more').onclick = e => {
    if (!curChannel) return; e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(), cur = channels.find(c => c.id === curChannel);
    showMenu(r.right - 190, r.bottom + 4, [['Copy channel link', () => toast('Channel link copied')], [cur.follow ? 'Unfollow channel' : 'Follow channel', () => { toggleFollow(cur); renderChannels(); }], ['Close channel', () => $('#pg-back').click()]]);
  };
  $('#pg-body').addEventListener('click', e => {
    const f = e.target.closest('[data-fol]'); if (f) { e.stopPropagation(); const p = channels.find(x => x.id === f.dataset.fol); if (p) toggleFollow(p); renderChannels(); return; }
    const cat = e.target.closest('[data-cat]'); if (cat) { pgCategory = cat.dataset.cat; renderChannels(); return; }
    const act = e.target.closest('[data-act="pgnew"]'); if (act) { $('#pg-new').click(); return; }
    const row = e.target.closest('[data-pid]'); if (row && !e.target.closest('button')) {
      curChannel = row.dataset.pid; const p = channels.find(x => x.id === curChannel); if (p) { p.unread = 0; } renderChannels(); $('#pg-body').scrollTop = $('#pg-body').scrollHeight;
    }
    const rx = e.target.closest('[data-rx]'); if (rx) { const items = rx.parentElement.querySelectorAll('.ch-chip'); items.forEach(x => x.classList.remove('on')); rx.classList.add('on'); }
  });

  /* ---------- Settings ---------- */
  function renderSettings() {
    const dark = document.documentElement.dataset.theme === 'dark', on = k => localStorage.getItem(k) !== 'off';
    const ic = p => `<svg viewBox="0 0 24 24" style="stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round">${p}</svg>`;
    const icMap = {
      user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
      shield: ic('<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6Z"/><path d="m9 12 2 2 4-4"/>'),
      lock: ic('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
      bell: ic('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 20h4"/>'),
      eye: ic('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
      palette: ic('<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><path d="M12 3a4 4 0 0 0 0 8h2a2 2 0 0 1 0 4h-2"/>'),
      text: ic('<path d="M4 6V4h16v2M9 20h6M12 4v16"/>'),
      phone: ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>'),
      info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>')
    };
    const row = (a, i, t, sub, sw) => `<div class="srow" data-act="${a}" role="button" tabindex="0">${icMap[i] || icMap.info}<div class="st"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>${sw === undefined ? '' : `<div class="sw ${sw ? 'on' : ''}"></div>`}</div>`;
    const label = t => `<div class="settings-label">${t}</div>`;
    $('#settings').innerHTML = `<div class="settings-top"><button class="icon" id="set-back" title="Back"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><div class="stitle">Settings</div></div>
      <div class="settings-profile" data-profile><div class="av" style="background-image:url('${AV.me}')"></div><div class="sp-mid"><div class="sname"><span>You</span></div><div class="sabout">Available · Exploring the WhatsApp-style interface</div><div class="suser">Interactive preview account</div></div></div>
      <div class="body"><div class="wrap">
        ${label('Account')}${row('account', 'user', 'Account', 'Preview profile and status')}${row('twostep', 'shield', 'Two-step verification', 'Extra security for your account')}
        ${label('Privacy')}${row('receipts', 'eye', 'Read receipts', 'Show blue double ticks when messages are read', on('hm-receipts'))}${row('online', 'user', 'Online status', 'Show contacts when you are online', on('hm-online'))}${row('lock', 'lock', 'App lock', 'Unlock with your device PIN or fingerprint')}${row('privacy', 'shield', 'Privacy checkup', 'Control who can see your info')}
        ${label('Notifications')}${row('notif', 'bell', 'Message notifications', 'Show notifications for new messages', on('hm-notif'))}${row('sound', 'bell', 'Sound', 'Play sound for incoming messages', on('hm-sound'))}
        ${label('Chats')}${row('wallpaper', 'palette', 'Wallpaper', 'Change the chat background')}${row('size', 'text', 'Font size', 'Adjust message bubble text size')}${row('bav', 'text', 'Enter is send', 'Press Enter to send messages', localStorage.getItem('hm-preview-enter') !== 'off')}
        ${label('Appearance')}${row('theme', 'palette', 'App theme', 'White · always on')}
        ${row('about', 'info', 'About', 'Haba Messenger · WhatsApp-inspired interface')}${row('exit', 'info', 'Exit preview & sign in', 'Return to your real account login')}
      </div></div>`;
  }
  $('#settings').addEventListener('click', e => {
    if (e.target.closest('#set-back')) return showTab('chats');
    if (e.target.closest('[data-profile]') || e.target.closest('[data-act="account"]')) return toast('Profile is shown as a local demo account');
    const r = e.target.closest('.srow'); if (!r) return;
    const a = r.dataset.act, flip = k => { const v = localStorage.getItem(k) !== 'off'; localStorage.setItem(k, v ? 'off' : 'on'); };
    if (a === 'theme') {
      document.documentElement.dataset.theme = 'light'; localStorage.setItem('hm-theme', 'light');
      $('meta[name="theme-color"]').setAttribute('content', '#ffffff');
      applyPreviewWall(); renderSettings(); toast('White theme is always on');
    } else if (a === 'receipts') flip('hm-receipts'), renderSettings();
    else if (a === 'online') flip('hm-online'), renderSettings();
    else if (a === 'notif') flip('hm-notif'), renderSettings();
    else if (a === 'sound') flip('hm-sound'), renderSettings();
    else if (a === 'bav') { const v = localStorage.getItem('hm-preview-enter') !== 'off'; localStorage.setItem('hm-preview-enter', v ? 'off' : 'on'); renderSettings(); }
    else if (a === 'size') {
      const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--msgsz')) || 14.2, next = cur < 13 ? 14.2 : cur < 16 ? 16.5 : 12.5;
      document.documentElement.style.setProperty('--msgsz', next + 'px'); toast('Message font size: ' + (next === 12.5 ? 'Small' : next === 16.5 ? 'Large' : 'Medium'));
    } else if (a === 'wallpaper') openWallpaperSheet();
    else if (a === 'exit') location.href = location.pathname;
    else toast('This preference is ready to connect to your signed-in account');
  });
  function applyPreviewWall() {
    const map = { wa: '#ffffff', sand: '#fafafa', sage: '#f7f7f7', sky: '#f5f5f5' };
    const color = map[localStorage.getItem('hm-wall') || 'wa'] || map.wa;
    document.documentElement.style.setProperty('--wa-bg', color, 'important');
  }
  function openWallpaperSheet() {
    const opts = [['wa', 'White', '#ffffff'], ['sand', 'Paper', '#fafafa'], ['sage', 'Cloud', '#f7f7f7'], ['sky', 'Silver', '#f5f5f5']];
    const cur = localStorage.getItem('hm-wall') || 'wa';
    const ov = modal(`<h3>Wallpaper</h3><div class="wall-grid">${opts.map(([id, n, color]) => `<button class="wall-opt ${cur === id ? 'on' : ''}" data-wall="${id}" data-l="${color}" style="--wc:${color};--in-bg:#f4f4f4;--ob:#eeeeee;--out-bg:#f0f0f0"><div class="wall-thumb" style="--ib:#f4f4f4"><i style="background:#ffffff"></i><i class="o" style="background:${color}"></i></div><span>${n}</span></button>`).join('')}</div><button class="btn ghost" id="wp-x" style="width:100%">Done</button>`);
    ov.querySelectorAll('[data-wall]').forEach(b => b.onclick = () => {
      localStorage.setItem('hm-wall', b.dataset.wall);
      document.documentElement.style.setProperty('--wa-bg', b.dataset.l, 'important');
      closeModal(); renderSettings(); toast('Wallpaper updated');
    });
    ov.querySelector('#wp-x').onclick = closeModal;
  }
  $('#rail-profile').onclick = () => { showTab('settings'); };

  /* Bottom navigation + touch tab swiping */
  $$('#bnav button[data-tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  (() => {
    let sx = 0, sy = 0, st = 0;
    document.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    document.addEventListener('touchend', e => {
      if (innerWidth > 760 || Date.now() - st > 550 || activeId && $('#app').classList.contains('chat-open') && !$('#updates').classList.contains('hidden')) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 85 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (e.target.closest('input,textarea,#msgs,#pages.chan')) return;
      const order = ['chats', 'updates', 'pages', 'settings'], i = order.indexOf(currentTab) + (dx < 0 ? 1 : -1);
      if (i >= 0 && i < order.length) showTab(order[i]);
    }, { passive: true });
  })();

  /* Escape/back keyboard affordances */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('#modal-root').children.length) return closeModal();
    if (!$('#menu').classList.contains('hidden')) return closeMenu();
    if (!$('#sv').classList.contains('hidden')) return closeStory();
    if (!$('#viewer').classList.contains('hidden')) return $('#viewer').classList.add('hidden');
    if (!$('#stx').classList.contains('hidden')) return $('#stx').classList.add('hidden');
    if ($('#app').classList.contains('chat-open') && innerWidth <= 760) return closeMobileChat();
    if (currentTab !== 'chats') showTab('chats');
  });
  window.addEventListener('popstate', () => {
    if (innerWidth <= 760 && $('#app').classList.contains('chat-open')) closeMobileChat();
  });

  /* Keep layout sensible on desktop/mobile transitions and keyboard viewport changes. */
  window.addEventListener('resize', () => {
    if (innerWidth > 760) { $('#main').style.top = ''; if (activeId) { $('#thread').classList.remove('hidden'); $('#placeholder').classList.add('hidden'); } else { $('#thread').classList.add('hidden'); $('#placeholder').classList.remove('hidden'); } }
    if (currentTab === 'updates') setSectionPane('updates'); else if (currentTab === 'pages' && !curChannel) setSectionPane('pages');
  });

  /* ---------- Initial state ---------- */
  $('#auth-loading').classList.add('hidden');
  $('#auth').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#nav-av').style.backgroundImage = `url('${AV.me}')`;
  applyPreviewWall();
  renderChatList(); renderUpdates(); renderChannels();
  const requestedTab = qs.get('tab');
  const defaultDesktop = innerWidth > 760;
  if (requestedTab && ['updates', 'pages', 'settings'].includes(requestedTab)) {
    showTab(requestedTab);
  } else {
    showTab('chats');
    if (qs.get('chat')) openChat(qs.get('chat'));
    else if (defaultDesktop) openChat('amina');
  }
})();
