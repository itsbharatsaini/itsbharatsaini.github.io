const SITE_PAGES = [
  { href: 'index.html', label: 'Home', num: '01', desc: 'Intro, impact stats & featured work' },
  { href: 'projects.html', label: 'Projects', num: '02', desc: 'Case studies grouped by company' },
  { href: 'experience.html', label: 'Experience', num: '03', desc: 'Career timeline, education & stack' },
  { href: 'certifications.html', label: 'Certifications', num: '04', desc: 'Exams, courses & training' },
  { href: 'contact.html', label: 'Contact', num: '05', desc: 'Reach out, preview & download resume' }
];

let toastTimer = null;
let portfolioCache = null;
let activeAtlasCategory = 'All';
let selectedProjectId = null;
let lastFocusedEl = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrl(raw) {
  const url = String(raw ?? '').trim();
  if (!url) return '#';
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (/^[a-zA-Z0-9._/#?=&%+-]+$/.test(url) && !url.includes(':')) return url;
  return '#';
}

function showToast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast px-4 py-2 font-mono-log text-xs';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function copyText(text, successMsg) {
  const value = String(text ?? '');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(value)
      .then(() => showToast(successMsg))
      .catch(() => legacyCopy(value, successMsg));
    return;
  }
  legacyCopy(value, successMsg);
}

function legacyCopy(value, successMsg) {
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(ok ? successMsg : value);
  } catch (e) {
    showToast(value);
  }
}

function applyTheme(t) {
  const theme = t === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  const moon = document.getElementById('icon-moon');
  const sun = document.getElementById('icon-sun');
  if (moon && sun) {
    moon.classList.toggle('hidden', theme === 'dark');
    sun.classList.toggle('hidden', theme !== 'dark');
  }
  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
  try { localStorage.setItem('bs_site_theme', theme); } catch (e) {}
}

function syncBodyScroll() {
  const drawer = document.getElementById('nav-drawer');
  const modal = document.getElementById('project-modal');
  const shouldLock = Boolean(
    (drawer && drawer.classList.contains('open')) ||
    (modal && !modal.classList.contains('hidden'))
  );
  const isLocked = document.body.classList.contains('overlay-open');
  if (shouldLock === isLocked) return;

  if (shouldLock) {
    const before = document.documentElement.clientWidth;
    document.body.classList.add('overlay-open');
    const diff = document.documentElement.clientWidth - before;
    document.body.style.paddingRight = diff > 0 ? `${diff}px` : '';
  } else {
    document.body.classList.remove('overlay-open');
    document.body.style.paddingRight = '';
  }
}

function getAllProjects(data) {
  const list = [];
  (data.companies || []).forEach(c => {
    (c.projects || []).forEach(p => {
      list.push({
        ...p,
        date: p.date || p.year || c.period || 'Date TBD',
        companyId: c.id,
        companyName: c.name,
        companyShort: c.shortName || c.name,
        companyPeriod: c.period
      });
    });
  });
  return list;
}

function formatProjectSource(p) {
  const base = p.companyShort || p.companyName || '';
  return p.client ? `${base} · ${p.client}` : base;
}

function getCloudCount(data) {
  const cloudStat = (data.footprintStats || []).find(s => /cloud/i.test(s.label));
  if (cloudStat && cloudStat.value) return cloudStat.value;
  const cloudSkill = (data.skills || []).find(s => /cloud/i.test(s.category));
  return cloudSkill && Array.isArray(cloudSkill.items) ? cloudSkill.items.length : '';
}

function bindProjectCards(root = document) {
  root.querySelectorAll('[data-open-id]').forEach(el => {
    const id = el.getAttribute('data-open-id');
    if (el.tagName !== 'BUTTON' && el.tagName !== 'A') {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
    }
    el.addEventListener('click', () => openProjectModal(id, el));
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProjectModal(id, el);
      }
    });
  });
}

function renderProjectCard(p, showCloudInMeta) {
  const dateLabel = p.date || p.year || 'Date TBD';
  const metaRight = showCloudInMeta ? `${dateLabel} · ${p.cloud}` : dateLabel;
  return `
    <article data-open-id="${esc(p.id)}" aria-label="View details for ${esc(p.title)}" class="sheet sheet-hover rounded-2xl p-5 sm:p-6 space-y-2.5 cursor-pointer flex flex-col justify-between">
      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2 font-mono-log text-[11px]">
          <span class="tag-accent px-2 py-0.5 rounded-full">${esc(p.category)}</span>
          <span class="inline-flex items-center gap-1" style="color: var(--ink-subtle);">
            <i data-lucide="calendar" class="w-3 h-3"></i>
            ${esc(metaRight)}
          </span>
        </div>
        <div class="space-y-1">
          <div class="font-mono-log text-[11px] font-medium" style="color: var(--ink-subtle);">
            ${esc(formatProjectSource(p))}
          </div>
          <h3 class="font-serif-editorial text-xl font-medium">${esc(p.title)}</h3>
        </div>
        <p class="text-sm leading-relaxed" style="color: var(--ink-muted);">${esc(p.summary)}</p>
      </div>
      <div class="pt-3 border-t flex items-center justify-between gap-2 text-xs font-mono-log" style="border-color: var(--border);">
        <span style="color: var(--accent);">${esc(p.impact)}</span>
        <span class="shrink-0" style="color: var(--ink-subtle);">Details →</span>
      </div>
    </article>
  `;
}

function renderSocialIcon(platform, fallbackIcon, sizeClass) {
  const key = String(platform ?? '').toLowerCase();
  const cls = `${sizeClass} shrink-0`;
  if (key === 'linkedin') {
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`;
  }
  if (key === 'github') {
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>`;
  }
  if (key === 'linktree') {
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="#39B54A" d="m13.73635 5.85251 4.00467-4.11665 2.3248 2.3808-4.20064 4.00466h5.9085v3.30473h-5.9365l4.22865 4.10766-2.3248 2.3338L12.0005 12.099l-5.74052 5.76852-2.3248-2.3248 4.22864-4.10766h-5.9375V8.12132h5.9085L3.93417 4.11666l2.3248-2.3808 4.00468 4.11665V0h3.4727zm-3.4727 10.30614h3.4727V24h-3.4727z"/></svg>`;
  }
  if (key === 'email' || key === 'gmail') {
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M1.636 18.455V8.727L6.545 12.4v7.691H3.273a1.636 1.636 0 0 1-1.637-1.636Z"/><path fill="#34A853" d="M17.455 20.091V12.4l4.909-3.673v9.728a1.636 1.636 0 0 1-1.637 1.636h-3.272Z"/><path fill="#FBBC04" d="M17.455 5.818V12.4l4.909-3.673V6.545a2.182 2.182 0 0 0-3.491-1.745l-1.418 1.018Z"/><path fill="#EA4335" d="M6.545 12.4V5.818L12 9.909l5.455-4.091V12.4L12 16.491 6.545 12.4Z"/><path fill="#C5221F" d="M1.636 6.545v2.182L6.545 12.4V5.818L5.127 4.755a2.182 2.182 0 0 0-3.491 1.79Z"/></svg>`;
  }
  return `<i data-lucide="${esc(fallbackIcon)}" class="${cls}" style="color: var(--accent);"></i>`;
}

function renderWandererIcon(w, sizeClass) {
  const iconUrl = w && w.iconUrl ? safeUrl(w.iconUrl) : '';
  if (iconUrl && iconUrl !== '#') {
    return `
      <img src="${esc(iconUrl)}" alt="${esc(w.name)}" class="${sizeClass} rounded-sm object-contain" loading="lazy" referrerpolicy="no-referrer" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden');" />
      <i data-lucide="compass" class="${sizeClass} hidden" style="color: var(--accent);"></i>
    `;
  }
  return `<i data-lucide="compass" class="${sizeClass}" style="color: var(--accent);"></i>`;
}

function renderWordmark(wordmark, showRole) {
  return `
    <span class="inline-flex items-baseline gap-0">
      <span class="font-mono-log text-[16px] font-medium" style="color: var(--accent);">@</span><span class="font-serif-editorial text-[19px] font-semibold tracking-tight" style="color: var(--ink);">${esc(wordmark)}</span>
    </span>
    ${showRole ? `<span class="hidden sm:inline-block w-px h-3.5 mx-2.5 self-center" style="background: var(--border-strong);"></span><span class="hidden sm:inline font-mono-log text-[11px] uppercase tracking-widest self-center" style="color: var(--ink-subtle);">DevOps Engineer</span>` : ''}
  `;
}

function renderChrome(data, activeFile) {
  const headerMount = document.getElementById('site-header');
  const footerMount = document.getElementById('site-footer');
  const w = data.profile.wanderer;
  const totalProjects = getAllProjects(data).length;
  const cloudCount = getCloudCount(data);
  const statsParts = [
    `${data.profile.experienceYears} Years DevOps`,
    cloudCount ? `${cloudCount} Clouds` : '',
    `${(data.certifications || []).length} Certifications`,
    `${totalProjects} Projects`
  ].filter(Boolean);
  const statsLine = statsParts.join(' · ');

  if (headerMount) {
    headerMount.innerHTML = `
      <header class="site-header fixed top-0 inset-x-0 z-50">
        <div class="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="index.html" class="shrink-0 inline-flex items-center hover:opacity-80 transition-opacity" aria-label="${esc(data.profile.wordmark)} home">
            ${renderWordmark(data.profile.wordmark, true)}
          </a>

          <div class="flex items-center gap-2 shrink-0">
            <button id="drawer-open" type="button" aria-label="Open navigation menu" aria-expanded="false" aria-controls="nav-drawer" class="btn-secondary px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-2 cursor-pointer">
              <i data-lucide="menu" class="w-3.5 h-3.5" style="color: var(--accent);"></i>
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      <div id="nav-drawer" class="drawer-backdrop fixed inset-0 z-[60] flex items-start justify-end px-4 sm:px-6 pt-[72px] pb-4" role="dialog" aria-modal="true" aria-hidden="true" aria-label="Site navigation">
        <div class="drawer-panel rounded-2xl p-5 flex flex-col gap-4 overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--menu-border);">
            <div>
              <div class="inline-flex items-center">${renderWordmark(data.profile.wordmark, false)}</div>
              <div class="font-mono-log text-[10px] uppercase tracking-widest mt-0.5" style="color: var(--ink-subtle);">Menu</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button id="theme-toggle" type="button" aria-label="Toggle theme" class="btn-secondary w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer">
                <i data-lucide="moon" id="icon-moon" class="w-3.5 h-3.5"></i>
                <i data-lucide="sun" id="icon-sun" class="w-3.5 h-3.5 hidden"></i>
              </button>
              <button id="drawer-close" type="button" aria-label="Close menu" class="btn-secondary w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer">
                <i data-lucide="x" class="w-4 h-4"></i>
              </button>
            </div>
          </div>

          <nav aria-label="Site navigation" class="space-y-1">
            ${SITE_PAGES.map(pg => {
              const isActive = activeFile === pg.href;
              return `
                <a href="${pg.href}" ${isActive ? 'aria-current="page"' : ''} class="drawer-item ${isActive ? 'active' : ''} rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div class="flex items-start gap-3 min-w-0">
                    <span class="font-mono-log text-[11px] mt-1 shrink-0" style="color: ${isActive ? 'var(--accent)' : 'var(--ink-subtle)'};">${esc(pg.num)}</span>
                    <div class="min-w-0">
                      <div class="font-serif-editorial text-base font-medium leading-tight" style="color: ${isActive ? 'var(--accent)' : 'var(--ink)'};">${esc(pg.label)}</div>
                      <div class="text-[11px] mt-0.5 leading-snug" style="color: var(--ink-muted);">${esc(pg.desc)}</div>
                    </div>
                  </div>
                  <i data-lucide="arrow-right" class="w-3.5 h-3.5 shrink-0 ${isActive ? '' : 'opacity-40'}" style="color: ${isActive ? 'var(--accent)' : 'var(--ink-subtle)'};"></i>
                </a>
              `;
            }).join('')}
          </nav>

          <div class="pt-3 border-t flex items-center justify-center gap-2 flex-wrap" style="border-color: var(--menu-border);">
            ${data.socials.filter(s => s.platform !== 'Phone').map(s => {
              const href = safeUrl(s.url);
              return `<a href="${esc(href)}" ${href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} aria-label="${esc(s.platform)}" title="${esc(s.platform)}" class="btn-secondary w-8 h-8 rounded-full inline-flex items-center justify-center">${renderSocialIcon(s.platform, s.icon, 'w-3.5 h-3.5')}</a>`;
            }).join('')}
            <a href="${esc(safeUrl(w.url))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(w.name)}" title="${esc(w.name)}" class="btn-secondary w-8 h-8 rounded-full inline-flex items-center justify-center">
              ${renderWandererIcon(w, 'w-3.5 h-3.5')}
            </a>
          </div>
        </div>
      </div>
    `;

    const drawer = document.getElementById('nav-drawer');
    const openBtn = document.getElementById('drawer-open');
    const closeBtn = document.getElementById('drawer-close');

    function openDrawer() {
      lastFocusedEl = document.activeElement;
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      openBtn.setAttribute('aria-expanded', 'true');
      syncBodyScroll();
      closeBtn.focus();
    }

    function closeDrawer() {
      if (!drawer.classList.contains('open')) return;
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      openBtn.setAttribute('aria-expanded', 'false');
      syncBodyScroll();
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
    }

    openBtn.addEventListener('click', openDrawer);
    closeBtn.addEventListener('click', closeDrawer);
    drawer.addEventListener('click', e => { if (e.target === drawer) closeDrawer(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) {
        closeDrawer();
      }
    });
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(cur === 'light' ? 'dark' : 'light');
    });
  }

  if (footerMount) {
    footerMount.innerHTML = `
      <footer class="mt-20 border-t" style="border-color: var(--border); background: var(--bg-alt);">
        <div class="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-14 space-y-10">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            <div class="md:col-span-6 space-y-4">
              <div class="font-serif-editorial text-2xl sm:text-3xl font-medium tracking-tight" style="color: var(--ink);">
                Have a role or project in mind?
              </div>
              <p class="text-sm leading-relaxed max-w-sm" style="color: var(--ink-muted);">
                Reach out directly by email — always happy to talk cloud infrastructure, reliability, or DevOps engineering.
              </p>
              <div class="pt-1">
                <a href="mailto:${esc(data.profile.email)}" class="btn-primary px-5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-2">
                  <i data-lucide="mail" class="w-3.5 h-3.5"></i>
                  ${esc(data.profile.email)}
                </a>
              </div>
            </div>

            <div class="md:col-span-6 md:pl-8 space-y-6">
              <div class="space-y-2.5">
                <div class="font-mono-log text-[10px] uppercase tracking-widest" style="color: var(--ink-subtle);">Explore</div>
                <nav aria-label="Footer navigation" class="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium" style="color: var(--ink-muted);">
                  <a href="projects.html" class="hover:opacity-65 transition-opacity">Projects</a>
                  <a href="experience.html" class="hover:opacity-65 transition-opacity">Experience</a>
                  <a href="certifications.html" class="hover:opacity-65 transition-opacity">Certifications</a>
                  <a href="contact.html" class="hover:opacity-65 transition-opacity">Contact</a>
                </nav>
              </div>

              <div class="space-y-2.5">
                <div class="font-mono-log text-[10px] uppercase tracking-widest" style="color: var(--ink-subtle);">Profiles</div>
                <div class="flex flex-wrap items-center gap-2.5">
                  ${data.socials.filter(s => s.platform !== 'Phone').map(s => {
                    const href = safeUrl(s.url);
                    return `
                      <a href="${esc(href)}" ${href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} aria-label="${esc(s.platform)}" title="${esc(s.platform)}" class="w-9 h-9 rounded-full inline-flex items-center justify-center btn-secondary">
                        ${renderSocialIcon(s.platform, s.icon, 'w-4 h-4')}
                      </a>
                    `;
                  }).join('')}
                  <a href="${esc(safeUrl(w.url))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(w.name)}" title="${esc(w.name)}" class="w-9 h-9 rounded-full inline-flex items-center justify-center btn-secondary">
                    ${renderWandererIcon(w, 'w-4 h-4')}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div class="pt-6 border-t space-y-3" style="border-color: var(--border);">
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-mono-log" style="color: var(--ink-muted);">
              <span class="inline-flex items-center gap-1.5 font-medium" style="color: var(--accent);">
                <span class="w-2 h-2 rounded-full inline-block" style="background: var(--accent);"></span>
                All pipelines calm
              </span>
              <span style="color: var(--border-strong);">·</span>
              <span>${esc(statsLine)}</span>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs" style="color: var(--ink-subtle);">
              <span>&copy; ${new Date().getFullYear()} <strong class="font-medium" style="color: var(--ink);">${esc(data.profile.wordmark)}</strong> · Built for low drama in production</span>
              <a href="${esc(safeUrl(w.url))}" target="_blank" rel="noopener noreferrer" class="hover:opacity-75 transition-opacity w-fit" style="color: var(--accent);">
                ${esc(w.footerTagline)}
              </a>
            </div>
          </div>
        </div>
      </footer>
    `;
  }
}

/* Shared Project Detail Modal */
function closeProjectModal() {
  const wrap = document.getElementById('project-modal');
  if (!wrap || wrap.classList.contains('hidden')) return;
  wrap.classList.add('hidden');
  selectedProjectId = null;
  document.querySelectorAll('.atlas-node.selected').forEach(n => n.classList.remove('selected'));
  syncBodyScroll();
  if (window.location.hash && portfolioCache) {
    const id = window.location.hash.slice(1);
    if (getAllProjects(portfolioCache).some(p => p.id === id)) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
  }
}

function ensureModal() {
  if (document.getElementById('project-modal')) return;
  const wrap = document.createElement('div');
  wrap.id = 'project-modal';
  wrap.className = 'hidden fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-4';
  wrap.innerHTML = `
    <div class="sheet rounded-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="flex items-start justify-between gap-4">
        <div class="space-y-1.5 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span id="modal-cat" class="tag-accent px-2.5 py-0.5 rounded-full font-mono-log text-[10px] uppercase"></span>
            <span id="modal-meta" class="font-mono-log text-[11px]" style="color: var(--ink-subtle);"></span>
          </div>
          <h3 id="modal-title" class="font-serif-editorial text-2xl font-medium"></h3>
          <div id="modal-impact" class="font-mono-log text-xs font-medium" style="color: var(--accent);"></div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button id="modal-copy-link" type="button" aria-label="Copy link to this project" title="Copy direct link" class="btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer">
            <i data-lucide="link-2" class="w-4 h-4"></i>
          </button>
          <button id="modal-close" type="button" aria-label="Close" class="btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
      <div id="modal-company" class="text-xs font-mono-log pb-3 border-b" style="color: var(--ink-subtle); border-color: var(--border);"></div>
      <ul id="modal-details" class="space-y-2.5 text-sm leading-relaxed" style="color: var(--ink-muted);"></ul>
      <div id="modal-links" class="hidden flex flex-wrap gap-2"></div>
      <div id="modal-tools" class="flex flex-wrap gap-2 pt-3 border-t" style="border-color: var(--border);"></div>
    </div>
  `;
  document.body.appendChild(wrap);
  document.getElementById('modal-close').addEventListener('click', closeProjectModal);
  wrap.addEventListener('click', e => { if (e.target === wrap) closeProjectModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !wrap.classList.contains('hidden')) {
      closeProjectModal();
    }
  });
}

function openProjectModal(projectId, triggerEl) {
  if (!portfolioCache) return;
  ensureModal();
  const project = getAllProjects(portfolioCache).find(p => p.id === projectId);
  if (!project) return;
  lastFocusedEl = triggerEl || document.activeElement;
  document.getElementById('modal-cat').textContent = project.category;
  document.getElementById('modal-meta').textContent = `${project.date} · ${project.cloud}`;
  document.getElementById('modal-title').textContent = project.title;
  document.getElementById('modal-impact').textContent = project.impact;
  const clientPart = project.client ? ` · ${project.client}` : '';
  document.getElementById('modal-company').textContent = `${project.companyName}${clientPart} (${project.companyPeriod})`;
  document.getElementById('modal-details').innerHTML = (project.details || []).map(d =>
    `<li class="flex gap-2.5"><span style="color: var(--accent);">–</span><span>${esc(d)}</span></li>`
  ).join('');

  const linksWrap = document.getElementById('modal-links');
  if (Array.isArray(project.links) && project.links.length) {
    linksWrap.classList.remove('hidden');
    linksWrap.innerHTML = project.links.map(l => `
      <a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5">
        <i data-lucide="external-link" class="w-3.5 h-3.5" style="color: var(--accent);"></i>
        ${esc(l.label)}
      </a>
    `).join('');
  } else {
    linksWrap.classList.add('hidden');
    linksWrap.innerHTML = '';
  }

  document.getElementById('modal-tools').innerHTML = (project.tools || []).map(t =>
    `<span class="tag-pill px-2.5 py-1 rounded-full font-mono-log text-[11px]">${esc(t)}</span>`
  ).join('');

  const copyBtn = document.getElementById('modal-copy-link');
  copyBtn.onclick = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${project.id}`;
    copyText(shareUrl, 'Project link copied');
  };

  if (window.location.hash !== `#${project.id}`) {
    history.replaceState(null, '', `#${project.id}`);
  }

  document.getElementById('project-modal').classList.remove('hidden');
  syncBodyScroll();
  if (window.lucide) lucide.createIcons();
  document.getElementById('modal-close').focus();
}

function handleInitialHash(data) {
  const hash = window.location.hash ? window.location.hash.slice(1) : '';
  if (!hash) return;
  const matchProject = getAllProjects(data).find(p => p.id === hash);
  if (matchProject) {
    openProjectModal(matchProject.id);
    return;
  }
  const target = document.getElementById(hash);
  if (target) {
    setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 60);
  }
}

/* Home Page Renderers */
function renderAtlas(data) {
  const all = getAllProjects(data);
  const categories = ['All', ...Array.from(new Set(all.map(p => p.category)))];

  const filtersWrap = document.getElementById('atlas-filters');
  if (!filtersWrap) return;
  filtersWrap.innerHTML = categories.map(cat => `
    <button type="button" data-atlas-cat="${esc(cat)}" aria-pressed="${activeAtlasCategory === cat}" class="pill-filter ${activeAtlasCategory === cat ? 'active' : ''} px-3.5 py-1.5 rounded-full text-xs cursor-pointer">
      ${esc(cat)}
    </button>
  `).join('');

  filtersWrap.querySelectorAll('[data-atlas-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeAtlasCategory = btn.getAttribute('data-atlas-cat');
      renderAtlas(data);
      if (window.lucide) lucide.createIcons();
    });
  });

  const visible = activeAtlasCategory === 'All'
    ? all
    : all.filter(p => p.category === activeAtlasCategory);
  document.getElementById('atlas-count').textContent = activeAtlasCategory === 'All'
    ? `${visible.length} project${visible.length === 1 ? '' : 's'}`
    : `${visible.length} of ${all.length} projects`;

  const nodesWrap = document.getElementById('atlas-nodes');
  nodesWrap.innerHTML = visible.map(p => {
    const selected = p.id === selectedProjectId;
    return `
      <button type="button" data-node="${esc(p.id)}" aria-label="Open full details for ${esc(p.title)}" class="atlas-node text-left rounded-xl p-5 sm:p-6 cursor-pointer flex flex-col justify-between gap-3 ${selected ? 'selected' : ''}">
        <div class="w-full space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="tag-accent px-2 py-0.5 rounded-full font-mono-log text-[10px] uppercase tracking-wider">${esc(p.category)}</span>
            <span class="font-mono-log text-[11px] inline-flex items-center gap-1" style="color: var(--ink-subtle);">
              <i data-lucide="calendar" class="w-3 h-3"></i>${esc(p.date)}
            </span>
          </div>
          <div class="space-y-0.5">
            <div class="font-mono-log text-[11px]" style="color: var(--ink-subtle);">${esc(formatProjectSource(p))}</div>
            <div class="font-serif-editorial text-lg font-medium leading-snug" style="color: var(--ink);">${esc(p.title)}</div>
          </div>
          <p class="text-sm leading-relaxed" style="color: var(--ink-muted);">${esc(p.summary)}</p>
        </div>
        <div class="w-full pt-3 border-t flex items-center justify-between gap-3 font-mono-log text-[11px]" style="border-color: var(--border);">
          <span style="color: var(--accent);">${esc(p.impact)}</span>
          <span class="shrink-0" style="color: var(--ink-subtle);">Details →</span>
        </div>
      </button>
    `;
  }).join('');

  nodesWrap.querySelectorAll('[data-node]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-node');
      selectedProjectId = id;
      nodesWrap.querySelectorAll('[data-node]').forEach(n => {
        n.classList.toggle('selected', n.getAttribute('data-node') === id);
      });
      openProjectModal(id, btn);
    });
  });
}

function renderHomeTimeline(data) {
  const wrap = document.getElementById('home-timeline');
  if (!wrap) return;
  const entries = (data.timeline && data.timeline.length)
    ? data.timeline
    : [
        ...(data.companies || []).map(c => ({
          year: c.period,
          badge: c.current ? 'Current Role' : 'Role',
          title: `${c.role} · ${c.name}`,
          location: c.location,
          entries: c.highlights || []
        })),
        ...(data.education || []).map(e => ({
          year: e.period,
          badge: 'Education',
          title: e.degree,
          location: `${e.institution} · ${e.location}`,
          entries: []
        }))
      ];

  wrap.innerHTML = entries.map(t => `
    <div class="timeline-item">
      <span class="absolute -left-[1.5rem] top-1/2 -translate-y-1/2 z-10 w-2.5 h-2.5 rounded-full" style="background: var(--accent); box-shadow: 0 0 0 4px var(--bg);"></span>
      <div class="sheet rounded-2xl p-5 sm:p-6 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono-log text-xs font-medium" style="color: var(--accent);">${esc(t.year)}</span>
          <span class="tag-pill px-2 py-0.5 rounded-full font-mono-log text-[10px] uppercase">${esc(t.badge)}</span>
        </div>
        <div>
          <h3 class="font-serif-editorial text-lg font-medium">${esc(t.title)}</h3>
          <div class="text-xs mt-0.5" style="color: var(--ink-subtle);">${esc(t.location)}</div>
        </div>
        <ul class="space-y-1.5 text-sm pt-1" style="color: var(--ink-muted);">
          ${(t.entries || []).map(e => `<li class="flex gap-2"><span style="color: var(--accent);">–</span><span>${esc(e)}</span></li>`).join('')}
        </ul>
      </div>
    </div>
  `).join('');
}

function renderSkillsMatrix(container, skills) {
  if (!container) return;
  container.innerHTML = (skills || []).map(s => `
    <div class="sheet rounded-2xl p-5 sm:p-6 space-y-3">
      <h3 class="text-sm font-semibold" style="color: var(--ink);">${esc(s.category)}</h3>
      <div class="flex flex-wrap gap-1.5">
        ${(s.items || []).map(item => `<span class="tag-pill px-2.5 py-1 rounded-full font-mono-log text-[11px] font-medium" style="color: var(--ink);">${esc(item)}</span>`).join('')}
      </div>
    </div>
  `).join('');
}

function renderHomeSidebar(data) {
  const certList = document.getElementById('cert-list');
  if (certList) {
    certList.innerHTML = (data.certifications || []).map(c => {
      const title = typeof c === 'string' ? c : c.title;
      const issuer = typeof c === 'object' && c && c.issuer ? c.issuer : '';
      const meta = typeof c === 'object' && c ? [c.date, c.expires ? `Exp ${c.expires}` : ''].filter(Boolean).join(' · ') : '';
      const verify = typeof c === 'object' && c && c.verifyUrl ? safeUrl(c.verifyUrl) : '';
      return `
        <li class="flex items-start gap-2.5">
          <i data-lucide="award" class="w-4 h-4 shrink-0 mt-0.5" style="color: var(--accent);"></i>
          <div class="min-w-0">
            <div class="font-medium leading-snug" style="color: var(--ink);">${esc(title)}</div>
            ${issuer ? `<div class="text-xs mt-0.5" style="color: var(--ink-muted);">${esc(issuer)}</div>` : ''}
            ${meta || verify ? `
              <div class="font-mono-log text-[10px] mt-0.5 flex flex-wrap items-center gap-2" style="color: var(--ink-subtle);">
                ${meta ? `<span>${esc(meta)}</span>` : ''}
                ${verify ? `<a href="${esc(verify)}" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2" style="color: var(--accent);">Verify ↗</a>` : ''}
              </div>
            ` : ''}
          </div>
        </li>
      `;
    }).join('');
  }

  const trainingList = document.getElementById('home-training-list');
  if (trainingList) {
    trainingList.innerHTML = (data.trainings || []).map(t => `
      <li class="flex items-start justify-between gap-2">
        <span style="color: var(--ink-muted);">${esc(t.title)}</span>
        <span class="font-mono-log text-[10px] shrink-0 mt-0.5" style="color: var(--ink-subtle);">${esc(t.issuer)}</span>
      </li>
    `).join('');
  }

  renderSkillsMatrix(document.getElementById('skill-groups'), data.skills);

  const bwInterests = document.getElementById('beyond-work-interests');
  if (bwInterests) {
    const interests = (data.profile.interests || []);
    const listText = interests.length ? `${interests.join(', ')} keep things balanced away from deployments.` : 'Stepping away from deployments to recharge outdoors.';
    bwInterests.textContent = `${listText} I document the journeys over on ${data.profile.wanderer.name}.`;
  }
  const bwWanderer = document.getElementById('beyond-work-wanderer');
  if (bwWanderer) {
    const w = data.profile.wanderer;
    bwWanderer.innerHTML = `
      <a href="${esc(safeUrl(w.url))}" target="_blank" rel="noopener noreferrer" class="beyond-banner-btn pl-2.5 pr-5 py-2 rounded-full text-sm inline-flex items-center gap-2.5">
        <span class="w-7 h-7 rounded-full bg-white inline-flex items-center justify-center shrink-0 shadow-sm">
          ${renderWandererIcon(w, 'w-4 h-4')}
        </span>
        <span>Follow the trail</span>
        <i data-lucide="arrow-up-right" class="beyond-arrow w-4 h-4 shrink-0"></i>
      </a>
    `;
  }
}

function renderNextAndQueue(data) {
  const nextCards = document.getElementById('next-cards');
  if (nextCards) {
    nextCards.innerHTML = (data.whatsNext || []).map((n, idx) => `
      <div class="sheet rounded-2xl p-5 sm:p-6 space-y-3 flex flex-col justify-between">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="tag-accent px-2.5 py-0.5 rounded-full font-mono-log text-[10px] uppercase tracking-wider">${esc(n.tag)}</span>
            <span class="font-mono-log text-xs" style="color: var(--ink-subtle);">${esc(n.order || String(idx + 1).padStart(2, '0'))}</span>
          </div>
          <h3 class="font-serif-editorial text-lg font-medium leading-snug" style="color: var(--ink);">${esc(n.title)}</h3>
          <p class="text-sm leading-relaxed" style="color: var(--ink-muted);">${esc(n.desc)}</p>
        </div>
      </div>
    `).join('');
  }
}

/* Hero Terminal: Prefix types once, taglines rotate one by one */
function runHeroTerminal(prefixText, taglineList, bioText) {
  const h1 = document.getElementById('hero-headline');
  const bio = document.getElementById('hero-bio');
  if (bio) bio.textContent = bioText;
  if (!h1) return;

  const prefix = String(prefixText ?? '').trim();
  const tags = (Array.isArray(taglineList) ? taglineList : [taglineList])
    .map(s => String(s ?? '').trim())
    .filter(Boolean);
  if (!tags.length && !prefix) return;

  h1.setAttribute('aria-label', [prefix, ...tags].filter(Boolean).join(' — '));
  const longestTag = tags.reduce((a, b) => (b.length > a.length ? b : a), tags[0] || '');

  h1.innerHTML = `
    <span class="term-reserve block">
      <span class="term-reserve-ghost" aria-hidden="true">${esc(prefix)}</span>
      <span id="term-prefix-live" class="term-reserve-live" aria-hidden="true"></span>
    </span>
    <span class="term-reserve block mt-1" style="color: var(--accent);">
      <span class="term-reserve-ghost" aria-hidden="true">${esc(longestTag)}<span class="term-cursor" aria-hidden="true"></span></span>
      <span id="term-tag-live" class="term-reserve-live" aria-hidden="true"></span>
    </span>
  `;

  const prefixLive = document.getElementById('term-prefix-live');
  const tagLive = document.getElementById('term-tag-live');

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    prefixLive.textContent = prefix;
    tagLive.innerHTML = `${esc(tags[0] || '')}<span class="term-cursor" aria-hidden="true"></span>`;
    return;
  }

  let prefixIdx = 0;
  let tagIdx = 0;
  let charIdx = 0;
  let deleting = false;

  function loopTaglines() {
    if (!tags.length) return;
    const current = tags[tagIdx];
    if (!deleting) {
      charIdx += 1;
      tagLive.innerHTML = `${esc(current.slice(0, charIdx))}<span class="term-cursor" aria-hidden="true"></span>`;
      if (charIdx >= current.length) {
        deleting = true;
        setTimeout(loopTaglines, 3200);
        return;
      }
      setTimeout(loopTaglines, 34);
    } else {
      charIdx = Math.max(0, charIdx - 2);
      tagLive.innerHTML = `${esc(current.slice(0, charIdx))}<span class="term-cursor" aria-hidden="true"></span>`;
      if (charIdx === 0) {
        deleting = false;
        tagIdx = (tagIdx + 1) % tags.length;
        setTimeout(loopTaglines, 380);
        return;
      }
      setTimeout(loopTaglines, 16);
    }
  }

  function typePrefixOnce() {
    if (!prefix) {
      loopTaglines();
      return;
    }
    prefixIdx += 1;
    const done = prefixIdx >= prefix.length;
    if (done) {
      prefixLive.textContent = prefix;
      setTimeout(loopTaglines, 240);
    } else {
      prefixLive.innerHTML = `${esc(prefix.slice(0, prefixIdx))}<span class="term-cursor" aria-hidden="true"></span>`;
      setTimeout(typePrefixOnce, 42);
    }
  }

  typePrefixOnce();
}

function renderSocialCards(container, socials) {
  if (!container) return;
  container.innerHTML = (socials || []).map(s => {
    const href = safeUrl(s.url);
    return `
      <a href="${esc(href)}" ${href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="sheet sheet-hover rounded-xl px-4 py-3 flex items-center justify-between gap-3 min-w-0">
        <div class="flex items-center gap-3 min-w-0">
          ${renderSocialIcon(s.platform, s.icon, 'w-4 h-4')}
          <div class="min-w-0">
            <div class="text-sm font-medium leading-tight" style="color: var(--ink);">${esc(s.platform)}</div>
            <div class="font-mono-log text-[11px] truncate mt-0.5" style="color: var(--ink-subtle);">${esc(s.handle)}</div>
          </div>
        </div>
        <i data-lucide="arrow-up-right" class="w-3.5 h-3.5 shrink-0" style="color: var(--ink-subtle);"></i>
      </a>
    `;
  }).join('');
}

/* Page Renderers */
function renderHomePage(data) {
  const heroLinks = document.getElementById('hero-links');
  if (heroLinks) {
    const preferred = ['LinkedIn', 'GitHub', 'Email', 'Phone'];
    const items = preferred
      .map(name => (data.socials || []).find(s => s.platform === name))
      .filter(Boolean);
    renderSocialCards(heroLinks, items);
  }

  const heroPrefix = data.profile.headlinePrefix || '';
  const heroHeadlines = (Array.isArray(data.profile.headlines) && data.profile.headlines.length)
    ? data.profile.headlines
    : [data.profile.headline];
  runHeroTerminal(heroPrefix, heroHeadlines, data.profile.bio);

  document.getElementById('stats-footprint').innerHTML = data.footprintStats.map(s => `
    <div>
      <div class="font-serif-editorial text-2xl sm:text-3xl font-semibold">${esc(s.value)}</div>
      <div class="text-xs mt-0.5" style="color: var(--ink-muted);">${esc(s.label)}</div>
      ${s.detail ? `<div class="font-mono-log text-[10px] mt-0.5 leading-snug" style="color: var(--ink-subtle);">${esc(s.detail)}</div>` : ''}
    </div>
  `).join('');

  document.getElementById('stats-impact').innerHTML = data.impactStats.map(s => `
    <div>
      <div class="font-serif-editorial text-xl sm:text-2xl font-semibold" style="color: var(--accent);">${esc(s.value)}</div>
      <div class="text-[11px] sm:text-xs mt-0.5" style="color: var(--ink-muted);">${esc(s.label)}</div>
      ${s.detail ? `<div class="font-mono-log text-[10px] mt-0.5 leading-snug" style="color: var(--ink-subtle);">${esc(s.detail)}</div>` : ''}
    </div>
  `).join('');

  renderAtlas(data);
  renderHomeTimeline(data);
  renderHomeSidebar(data);
  renderNextAndQueue(data);

  const homeResumeMeta = document.getElementById('home-resume-meta');
  if (homeResumeMeta) {
    const pagesLabel = String(data.profile.resume.pagesLabel || '').replace(/Pages/i, 'page').replace(/\s+page/i, '-page');
    const parts = [
      pagesLabel ? `${pagesLabel} PDF` : 'PDF',
      data.profile.resume.sizeLabel
    ].filter(Boolean);
    homeResumeMeta.textContent = parts.join(' · ');
  }
  const homeResumeDl = document.getElementById('home-resume-dl');
  if (homeResumeDl) {
    homeResumeDl.href = safeUrl(data.profile.resume.file);
    homeResumeDl.setAttribute('download', data.profile.resume.filename);
  }
}

function renderProjectsPage(data) {
  const all = getAllProjects(data);
  const categories = ['All', ...Array.from(new Set(all.map(p => p.category)))];
  let activeCat = 'All';

  function draw() {
    document.getElementById('project-filters').innerHTML = categories.map(cat =>
      `<button type="button" data-cat="${esc(cat)}" aria-pressed="${activeCat === cat}" class="pill-filter ${activeCat === cat ? 'active' : ''} px-3.5 py-1.5 rounded-full text-xs cursor-pointer">${esc(cat)}</button>`
    ).join('');
    document.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
      activeCat = b.getAttribute('data-cat');
      draw();
    }));

    const groups = data.companies.map(c => {
      const matched = (c.projects || [])
        .map(p => ({
          ...p,
          date: p.date || p.year || c.period || 'Date TBD',
          companyId: c.id,
          companyName: c.name,
          companyShort: c.shortName || c.name,
          companyPeriod: c.period
        }))
        .filter(p => activeCat === 'All' || p.category === activeCat);
      if (!matched.length) return '';
      return `
        <section id="${esc(c.id)}" class="space-y-6 scroll-mt-24">
          <div class="pb-4 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-2" style="border-color: var(--border);">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-serif-editorial text-2xl sm:text-3xl font-medium">${esc(c.name)}</h2>
                ${c.current ? '<span class="tag-accent px-2 py-0.5 rounded-full font-mono-log text-[10px] uppercase">Current</span>' : ''}
              </div>
              <p class="text-sm mt-1" style="color: var(--ink-muted);">${esc(c.role)} · ${esc(c.location)}</p>
            </div>
            <span class="font-mono-log text-xs" style="color: var(--ink-subtle);">${esc(c.period)} · ${matched.length} project${matched.length === 1 ? '' : 's'}</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${matched.map(p => renderProjectCard(p, true)).join('')}
          </div>
        </section>
      `;
    }).join('');

    const container = document.getElementById('companies-container');
    container.innerHTML = groups || '<p class="text-sm" style="color: var(--ink-muted);">No matching projects.</p>';
    bindProjectCards(container);
    if (window.lucide) lucide.createIcons();
  }

  draw();
}

function renderExperiencePage(data) {
  const companyCards = (data.companies || []).map(c => `
    <div class="timeline-item">
      <span class="absolute -left-[1.5rem] top-1/2 -translate-y-1/2 z-10 w-2.5 h-2.5 rounded-full" style="background: var(--accent); box-shadow: 0 0 0 4px var(--bg);"></span>
      <div class="sheet rounded-2xl p-5 sm:p-6 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono-log text-xs font-medium" style="color: var(--accent);">${esc(c.period)}</span>
          ${c.current ? '<span class="tag-accent px-2 py-0.5 rounded-full font-mono-log text-[10px] uppercase">Current</span>' : ''}
        </div>
        <div>
          <h3 class="font-serif-editorial text-xl font-medium">${esc(c.role)} · ${esc(c.name)}</h3>
          <div class="text-xs mt-0.5" style="color: var(--ink-subtle);">${esc(c.location)}</div>
        </div>
        <p class="text-sm leading-relaxed" style="color: var(--ink-muted);">${esc(c.summary)}</p>
        ${(c.highlights || []).length ? `
          <ul class="space-y-1.5 text-sm pt-1" style="color: var(--ink-muted);">
            ${c.highlights.map(h => `<li class="flex gap-2"><span style="color: var(--accent);">–</span><span>${esc(h)}</span></li>`).join('')}
          </ul>
        ` : ''}
        <a href="projects.html#${esc(c.id)}" class="inline-block text-xs font-medium pt-1 underline underline-offset-4" style="color: var(--accent);">View ${(c.projects || []).length} projects at ${esc(c.name)} →</a>
      </div>
    </div>
  `);

  const eduCards = (data.education || []).map(e => `
    <div class="timeline-item">
      <span class="absolute -left-[1.5rem] top-1/2 -translate-y-1/2 z-10 w-2.5 h-2.5 rounded-full" style="background: var(--accent); box-shadow: 0 0 0 4px var(--bg);"></span>
      <div class="sheet rounded-2xl p-5 sm:p-6 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono-log text-xs font-medium" style="color: var(--accent);">${esc(e.period)}</span>
          <span class="tag-pill px-2 py-0.5 rounded-full font-mono-log text-[10px] uppercase">Education</span>
        </div>
        <div>
          <h3 class="font-serif-editorial text-xl font-medium">${esc(e.degree)}</h3>
          <div class="text-sm mt-0.5" style="color: var(--ink-muted);">${esc(e.institution)}</div>
          <div class="text-xs mt-0.5" style="color: var(--ink-subtle);">${esc(e.location)}</div>
        </div>
      </div>
    </div>
  `);

  document.getElementById('career-timeline').innerHTML = [...companyCards, ...eduCards].join('');
  renderSkillsMatrix(document.getElementById('skills-grid'), data.skills);
}

function renderCertificationsPage(data) {
  document.getElementById('certs-grid').innerHTML = (data.certifications || []).map(c => {
    const meta = [c.date, c.expires ? `Expires ${c.expires}` : '', c.credentialId ? `ID: ${c.credentialId}` : ''].filter(Boolean).join(' · ');
    const verify = c.verifyUrl ? safeUrl(c.verifyUrl) : '';
    return `
      <div class="sheet rounded-2xl p-5 sm:p-6 space-y-2.5 flex flex-col justify-between">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <i data-lucide="award" class="w-5 h-5" style="color: var(--accent);"></i>
            <span class="tag-pill px-2 py-0.5 rounded-full font-mono-log text-[10px] uppercase">${esc(c.category)}</span>
          </div>
          <h2 class="font-serif-editorial text-xl font-medium">${esc(c.title)}</h2>
          <p class="text-sm" style="color: var(--ink-muted);">${esc(c.issuer)}</p>
        </div>
        ${meta || verify ? `
          <div class="pt-3 mt-2 border-t flex flex-wrap items-center justify-between gap-2 font-mono-log text-[11px]" style="border-color: var(--border); color: var(--ink-subtle);">
            <span>${esc(meta)}</span>
            ${verify ? `<a href="${esc(verify)}" target="_blank" rel="noopener noreferrer" class="font-medium underline underline-offset-4" style="color: var(--accent);">Verify ↗</a>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  document.getElementById('trainings-list').innerHTML = (data.trainings || []).map(t => `
    <div class="sheet rounded-xl p-4 flex items-center justify-between gap-3">
      <span class="text-sm font-medium">${esc(t.title)}</span>
      <span class="font-mono-log text-xs shrink-0" style="color: var(--ink-subtle);">${esc(t.issuer)}</span>
    </div>
  `).join('');
}

function renderContactPage(data) {
  const resumeHref = safeUrl(data.profile.resume.file);
  const dl = document.getElementById('resume-download-link');
  dl.href = resumeHref;
  dl.setAttribute('download', data.profile.resume.filename);
  const openLink = document.getElementById('resume-open-link');
  if (openLink) openLink.href = resumeHref;
  document.getElementById('resume-meta').textContent = `${data.profile.resume.filename} · ${data.profile.resume.pagesLabel} · ${data.profile.resume.sizeLabel}`;
  const frame = document.getElementById('resume-preview');
  if (frame) frame.src = `${resumeHref}#view=FitH`;

  renderSocialCards(document.getElementById('socials-grid'), data.socials);
}

async function boot() {
  let saved = 'light';
  try { saved = localStorage.getItem('bs_site_theme') || 'light'; } catch (e) {}
  applyTheme(saved);

  const page = document.body.getAttribute('data-page') || 'home';
  const fileMap = {
    home: 'index.html',
    projects: 'projects.html',
    experience: 'experience.html',
    certifications: 'certifications.html',
    contact: 'contact.html',
    notfound: '404.html'
  };

  try {
    const [profRes, expRes, skillsRes, credRes] = await Promise.all([
      fetch('data/profile.json', { cache: 'no-cache' }),
      fetch('data/experience.json', { cache: 'no-cache' }),
      fetch('data/skills.json', { cache: 'no-cache' }),
      fetch('data/credentials.json', { cache: 'no-cache' })
    ]);
    for (const r of [profRes, expRes, skillsRes, credRes]) {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${r.url}`);
    }
    const [prof, exp, skills, cred] = await Promise.all([
      profRes.json(),
      expRes.json(),
      skillsRes.json(),
      credRes.json()
    ]);
    portfolioCache = { ...prof, ...exp, ...skills, ...cred };
    renderChrome(portfolioCache, fileMap[page] || 'index.html');
    applyTheme(saved);

    if (page === 'home') renderHomePage(portfolioCache);
    if (page === 'projects') renderProjectsPage(portfolioCache);
    if (page === 'experience') renderExperiencePage(portfolioCache);
    if (page === 'certifications') renderCertificationsPage(portfolioCache);
    if (page === 'contact') renderContactPage(portfolioCache);

    if (window.lucide) lucide.createIcons();
    handleInitialHash(portfolioCache);
  } catch (err) {
    const main = document.querySelector('main');
    if (main) {
      if (window.location.protocol === 'file:') {
        main.innerHTML = `
          <div class="sheet rounded-2xl p-8 max-w-xl mx-auto my-12 space-y-3">
            <h1 class="font-serif-editorial text-2xl font-medium">Run a local server to preview</h1>
            <p class="text-sm" style="color: var(--ink-muted);">
              Because this site loads content dynamically from <code>data/*.json</code>, browsers block <code>fetch()</code> when opened via <code>file://</code>.
            </p>
            <pre class="p-3 rounded-lg font-mono-log text-xs overflow-x-auto" style="background: var(--bg-alt); border: 1px solid var(--border);">python3 -m http.server 8000</pre>
            <p class="text-xs" style="color: var(--ink-subtle);">Then open <strong>http://localhost:8000</strong> in your browser.</p>
          </div>
        `;
      } else {
        main.innerHTML = `
          <div class="sheet rounded-2xl p-8 max-w-xl mx-auto my-12 space-y-3">
            <h1 class="font-serif-editorial text-2xl font-medium">Unable to load portfolio data</h1>
            <p class="text-sm" style="color: var(--ink-muted);">
              Something went wrong while fetching the site data. Please refresh the page, or download the resume PDF directly.
            </p>
            <div class="flex flex-wrap gap-3 pt-1">
              <button type="button" onclick="window.location.reload()" class="btn-primary px-4 py-2 rounded-full text-xs cursor-pointer">Reload page</button>
              <a href="assets/Bharat_Saini_5+Yr_DevOps.pdf" class="btn-secondary px-4 py-2 rounded-full text-xs">Download Resume PDF</a>
            </div>
          </div>
        `;
      }
    }
    if (window.console && console.error) console.error('Portfolio boot error:', err);
  }
}

document.addEventListener('DOMContentLoaded', boot);
