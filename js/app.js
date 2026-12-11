/* ============================================================
   AlterTeams — site behaviour
   No dependencies. Everything degrades gracefully:
   if the Twitch stats API is unreachable, the page keeps the
   static values that are already in the HTML.
   ============================================================ */

const CONFIG = {
  login: 'alterteams',
  name: 'AlterTeams',
  created: '2025-09-20T18:17:29Z',
  twitch: 'https://www.twitch.tv/alterteams',
  schedule: 'https://www.twitch.tv/alterteams/schedule',
  telegram: 'https://t.me/alterteams1',
  tiktok: 'https://www.tiktok.com/@alterteams',
  donate: 'https://www.donationalerts.com/r/alter7ego',
  // Public read-only endpoints with open CORS (decapi proxies the Twitch API).
  // If they are unreachable the static markup simply stays as is.
  api: {
    followers: 'https://decapi.me/twitch/followcount/alterteams',
    uptime: 'https://decapi.me/twitch/uptime/alterteams',
    title: 'https://decapi.me/twitch/title/alterteams',
    streamTitle: 'https://decapi.me/twitch/streamtitle/alterteams',
    viewers: 'https://decapi.me/twitch/viewercount/alterteams'
  },
  cacheKey: 'alterteams:stats:v2',
  cacheTtl: 300000
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------------------------------------------------------- nav */

const nav = $('#nav');
const burger = $('#burger');
const navLinks = $('#navLinks');
const progress = $('#progress');

const onScroll = () => {
  nav.classList.toggle('is-scrolled', window.scrollY > 24);

  if (progress) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    progress.style.transform = `scaleX(${ratio})`;
  }
};

window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const closeMenu = () => {
  document.body.classList.remove('nav-open');
  burger.setAttribute('aria-expanded', 'false');
  burger.setAttribute('aria-label', 'Открыть меню');
};

burger?.addEventListener('click', () => {
  const open = document.body.classList.toggle('nav-open');
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
});

$$('a', navLinks).forEach((link) => link.addEventListener('click', closeMenu));

document.addEventListener('click', (e) => {
  if (!document.body.classList.contains('nav-open')) return;
  if (!nav.contains(e.target)) closeMenu();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
});

/* ------------------------------------------------- reveal on scroll */

const revealEls = $$('.reveal');

if (reduceMotion || !('IntersectionObserver' in window)) {
  revealEls.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
  );
  revealEls.forEach((el) => io.observe(el));
}

/* ------------------------------------------------- card light follow */

if (finePointer && !reduceMotion) {
  $$('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
}

/* ------------------------------------------------- ambient cursor */

const spotlight = $('.spotlight');

if (finePointer && !reduceMotion && spotlight) {
  let raf = null;
  let x = 0;
  let y = 0;

  document.body.classList.add('has-pointer');

  window.addEventListener(
    'pointermove',
    (e) => {
      x = e.clientX;
      y = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        spotlight.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        raf = null;
      });
    },
    { passive: true }
  );
}

/* ------------------------------------------------- avatar parallax */

const avatarWrap = $('#avatarWrap');

if (finePointer && !reduceMotion && avatarWrap) {
  const hero = $('.hero');
  hero?.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    avatarWrap.style.transform = `translate3d(${px * 14}px, ${py * 12}px, 0)`;
  });
  hero?.addEventListener('pointerleave', () => {
    avatarWrap.style.transform = '';
  });
}

/* ------------------------------------------------- live status */

const els = {
  pill: $('#livePill'),
  pillText: $('#livePillText'),
  avatarLive: $('.avatar-tag--live'),
  avatarLiveText: $('#avatarLiveText'),
  followers: $('#followers'),
  badge: $('#liveStateBadge'),
  since: $('#lastStream'),
  title: $('#liveTitle'),
  desc: $('#liveDesc')
};

// Shared channel state. `live` stays null until the first answer arrives.
const state = { live: null, lastTitle: '' };

// Assigned in the player section; no-op until then (a cached answer can
// arrive before the player code below is initialised).
let syncChrome = () => {};

const animateNumber = (el, to) => {
  if (!el || !Number.isFinite(to)) return;
  const from = Number(el.textContent.replace(/\D/g, '')) || 0;
  if (from === to) return;
  if (reduceMotion) {
    el.textContent = String(to);
    return;
  }
  const start = performance.now();
  const dur = 900;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = String(Math.round(from + (to - from) * eased));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const cleanTitle = (raw) =>
  (raw || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/поддержка:?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-–—|·]+|[\s\-–—|·]+$/g, '')
    .trim();

const getText = async (url) => {
  try {
    // A timestamp query keeps proxies from serving a stale status without
    // adding request headers (custom headers would trigger a CORS preflight).
    const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}`);
    if (!res.ok) return null;
    const text = (await res.text()).trim();
    return text || null;
  } catch {
    return null;
  }
};

const formatUptime = (raw) => {
  if (!raw) return '';
  const hours = /(\d+)\s*hour/i.exec(raw);
  const minutes = /(\d+)\s*minute/i.exec(raw);
  const out = [];
  if (hours) out.push(`${hours[1]} ч`);
  if (minutes) out.push(`${minutes[1]} мин`);
  return out.join(' ');
};

const setOffline = (lastTitle) => {
  if (els.pill) els.pill.dataset.state = 'offline';
  if (els.pillText) els.pillText.textContent = 'Офлайн · почти каждый день в эфире';
  if (els.avatarLive) els.avatarLive.classList.add('is-offline');
  if (els.avatarLiveText) els.avatarLiveText.textContent = 'OFFLINE';
  if (els.badge) {
    els.badge.textContent = 'Офлайн';
    els.badge.classList.remove('is-live');
  }
  if (els.since) els.since.textContent = 'Последний эфир';
  if (els.title) els.title.textContent = lastTitle ? `«${lastTitle}»` : 'Канал сейчас отдыхает';
};

const setLive = ({ uptime, title, viewers }) => {
  const uptimeLabel = formatUptime(uptime);

  if (els.pill) els.pill.dataset.state = 'live';
  if (els.pillText) {
    els.pillText.textContent = viewers ? `В эфире · ${viewers} смотрят` : 'В эфире · прямо сейчас';
  }
  if (els.avatarLive) els.avatarLive.classList.remove('is-offline');
  if (els.avatarLiveText) els.avatarLiveText.textContent = 'LIVE';
  if (els.badge) {
    els.badge.textContent = 'В эфире';
    els.badge.classList.add('is-live');
  }
  if (els.since) els.since.textContent = uptimeLabel ? `идёт ${uptimeLabel}` : 'прямой эфир';
  if (els.title) els.title.textContent = title || 'Прямой эфир';
  if (els.desc) {
    els.desc.textContent =
      'Смотри CS2 вживую: плеер откроется прямо здесь. Чат, донаты и всё остальное — на Twitch.';
  }
};

const renderStats = (data) => {
  if (!data) return;

  state.live = data.live === true;
  state.lastTitle = data.lastTitle || '';

  if (Number.isFinite(data.followers)) animateNumber(els.followers, data.followers);
  if (data.live) setLive(data);
  else setOffline(data.lastTitle);

  syncChrome();
};

const readCache = () => {
  try {
    const raw = localStorage.getItem(CONFIG.cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.d) return null;
    return parsed;
  } catch {
    return null;
  }
};

const writeCache = (d) => {
  try {
    localStorage.setItem(CONFIG.cacheKey, JSON.stringify({ t: Date.now(), d }));
  } catch {
    /* storage can be blocked — ignore */
  }
};

const loadStats = async () => {
  const cached = readCache();
  if (cached) {
    // Show the last known state instantly, then refresh it in the background.
    renderStats(cached.d);
    if (Date.now() - cached.t < CONFIG.cacheTtl) return;
  }

  // Sequential on purpose: the public proxy rate-limits parallel hits.
  const uptimeRaw = await getText(CONFIG.api.uptime);
  const followersRaw = await getText(CONFIG.api.followers);
  const lastTitleRaw = await getText(CONFIG.api.title);

  if (followersRaw === null && uptimeRaw === null) return; // API blocked — keep static markup

  const live = Boolean(uptimeRaw) && !/offline/i.test(uptimeRaw);
  const data = {
    followers: followersRaw && /^\d+$/.test(followersRaw) ? Number(followersRaw) : undefined,
    live,
    uptime: live ? uptimeRaw : null,
    lastTitle: cleanTitle(lastTitleRaw)
  };

  if (live) {
    data.title = cleanTitle(await getText(CONFIG.api.streamTitle));
    const viewers = await getText(CONFIG.api.viewers);
    data.viewers = viewers && /^\d+$/.test(viewers) ? viewers : null;
  }

  renderStats(data);
  writeCache(data);
};

/* ------------------------------------------------- player */

const modal = $('#modal');
const modalPlayer = $('#modalPlayer');
const playerFrame = $('#playerFrame');
const playerEmbed = $('#playerEmbed');
const playerOffline = $('#playerOffline');
const playerHint = $('.player-frame__hint');
const playerLabel = $('#playerLabel');
let lastFocused = null;

const embedParent = () => encodeURIComponent(window.location.hostname || 'localhost');

const playerSrc = () =>
  `https://player.twitch.tv/?channel=${CONFIG.login}&parent=${embedParent()}&autoplay=true`;

const iframeHTML = () =>
  `<iframe src="${playerSrc()}" title="Стрим ${CONFIG.name} на Twitch" allowfullscreen allow="autoplay; fullscreen; picture-in-picture"></iframe>`;

const isOffline = () => state.live === false;

// Dark, on-brand stand-in for Twitch's white offline screen.
const offlineCardHTML = () => {
  const last = state.lastTitle ? `Последний эфир — «${state.lastTitle}». ` : '';
  return `
  <div class="player-offline">
    <div class="player-offline__inner">
      <p class="player-offline__eyebrow"><span class="dot" aria-hidden="true"></span> сейчас офлайн</p>
      <p class="player-offline__title">AlterTeams не в сети</p>
      <p class="player-offline__text">${last}Следующий эфир — по расписанию на Twitch. Обычно выходит почти каждый день.</p>
      <div class="player-offline__actions">
        <a class="btn btn--primary" href="${CONFIG.twitch}" target="_blank" rel="noopener">Открыть Twitch</a>
        <a class="btn btn--quiet" href="${CONFIG.telegram}" target="_blank" rel="noopener">Telegram</a>
        <a class="btn btn--quiet" href="${CONFIG.schedule}" target="_blank" rel="noopener">Расписание</a>
      </div>
      <button class="player-offline__force" type="button" data-force-player>Всё равно загрузить плеер</button>
    </div>
  </div>`;
};

const mountIframe = (host) => {
  host.innerHTML = iframeHTML();
};

const mountOffline = (host, onForce) => {
  host.innerHTML = offlineCardHTML();
  host.querySelector('[data-force-player]')?.addEventListener('click', () => {
    if (onForce) onForce();
    else mountIframe(host);
  });
};

syncChrome = () => {
  if (playerLabel) {
    const offline = isOffline();
    playerLabel.textContent = offline
      ? 'офлайн · CS2'
      : state.live === true
        ? 'в эфире · CS2'
        : 'прямой эфир · CS2';
    playerLabel.classList.toggle('is-offline', offline);
  }
  if (playerHint) {
    playerHint.textContent = isOffline()
      ? 'Нажми, чтобы узнать про следующий эфир'
      : 'Нажми, чтобы открыть плеер';
  }
};

const openModal = () => {
  if (!modal || !modalPlayer) return;
  lastFocused = document.activeElement;
  modal.hidden = false;
  modal.classList.toggle('is-offline', isOffline());
  document.body.classList.add('modal-open');

  if (isOffline()) {
    mountOffline(modalPlayer);
  } else {
    mountIframe(modalPlayer);
  }

  $('.modal__close', modal)?.focus();
};

const closeModal = () => {
  if (!modal) return;
  modal.hidden = true;
  modal.classList.remove('is-offline');
  document.body.classList.remove('modal-open');
  if (modalPlayer) modalPlayer.innerHTML = '';
  if (lastFocused instanceof HTMLElement) lastFocused.focus();
};

$('#watchBtn')?.addEventListener('click', openModal);
$$('[data-close]', modal ?? document).forEach((el) => el.addEventListener('click', closeModal));

document.addEventListener('keydown', (e) => {
  if (!modal || modal.hidden) return;

  if (e.key === 'Escape') {
    closeModal();
    return;
  }

  if (e.key !== 'Tab') return;

  const focusable = $$('button, a[href], iframe, [tabindex]:not([tabindex="-1"])', modal).filter(
    (el) => !el.hasAttribute('disabled')
  );
  if (!focusable.length) return;

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

/* ------------------------------------------------- inline player */

const loadInlinePlayer = () => {
  if (!playerEmbed) return;
  mountIframe(playerEmbed);
  playerEmbed.hidden = false;
  if (playerOffline) {
    playerOffline.hidden = true;
    playerOffline.innerHTML = '';
  }
};

playerFrame?.addEventListener('click', () => {
  if (!playerEmbed || !playerOffline) return;

  if (isOffline()) {
    mountOffline(playerOffline, loadInlinePlayer);
    playerOffline.hidden = false;
  } else {
    loadInlinePlayer();
  }

  playerFrame.hidden = true;
});

/* ------------------------------------------------- misc */

const yearEl = $('#year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

// "Дней на Twitch" — считается от реальной даты создания канала.
const daysEl = $('#daysOnTwitch');
if (daysEl) {
  const created = Date.parse(CONFIG.created);
  if (!Number.isNaN(created)) {
    const days = Math.max(1, Math.floor((Date.now() - created) / 86400000));
    daysEl.textContent = String(days);
  }
}

// Last, so the player chrome and cache rendering are fully wired up.
loadStats();
