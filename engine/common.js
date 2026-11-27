/* English Hub: small shared helpers for every page.
   Load after config.js. Exposes window.EH. Nothing here talks to any other website. */
(() => {
  const CFG = window.EH_CONFIG || { SHOW_UNREVIEWED: false };
  const cache = {};
  let unreviewedShown = false;

  const EH = window.EH = {
    // Reads a data file (relative to the page). Files are cached by the service worker for offline use.
    async load(url) {
      if (!cache[url]) cache[url] = fetch(url, { cache: 'no-cache' }).then(r => {
        if (!r.ok) throw new Error(`Could not load ${url}`);
        return r.json();
      });
      return cache[url];
    },
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    cap: s => s ? s[0].toUpperCase() + s.slice(1) : s,

    // Reviewed filter. Every item has "reviewed". Unreviewed items show only while SHOW_UNREVIEWED is true.
    visible(item) {
      if (item.reviewed === true) return true;
      if (CFG.SHOW_UNREVIEWED) { unreviewedShown = true; EH.banner(); return true; }
      return false;
    },
    banner() {
      if (!unreviewedShown || document.getElementById('eh-unreviewed')) return;
      const b = document.createElement('div');
      b.id = 'eh-unreviewed'; b.className = 'banner'; b.setAttribute('role', 'note');
      b.textContent = '⚠ Unreviewed content is showing. A teacher still needs to check some of this page.';
      const main = document.querySelector('main');
      (main || document.body).prepend(b);
    },

    // localStorage that never throws (private windows, blocked storage)
    store: {
      get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
      remove(k) { try { localStorage.removeItem(k); } catch (e) {} },
    },

    reducedMotion: () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches,
    confetti(n = 24) {
      if (EH.reducedMotion()) return;
      const em = ['⭐', '🌟', '✨', '🎉'];
      for (let i = 0; i < n; i++) {
        const s = document.createElement('span'); s.className = 'confetti'; s.textContent = em[i % em.length];
        s.setAttribute('aria-hidden', 'true');
        s.style.left = `${Math.random() * 100}vw`; s.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
        document.body.appendChild(s); setTimeout(() => s.remove(), 3500);
      }
    },

    // A simple modal. buttons: [{ label, cls, onClick }]. Returns a close function.
    modal({ tab, title, html, buttons }) {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="eh-modal-title">
        ${tab ? `<span class="tab">${EH.esc(tab)}</span>` : ''}<h2 id="eh-modal-title">${EH.esc(title)}</h2>${html}
        <div class="actions"></div></div>`;
      const prev = document.activeElement;
      const close = () => { back.remove(); document.removeEventListener('keydown', key); if (prev && prev.focus) prev.focus(); };
      const key = e => { if (e.key === 'Escape') close(); };
      const actions = back.querySelector('.actions');
      (buttons || [{ label: 'Close', cls: 'primary' }]).forEach(b => {
        const btn = document.createElement(b.href ? 'a' : 'button');
        btn.className = `btn ${b.cls || ''}`; btn.textContent = b.label;
        if (b.href) btn.href = b.href; else btn.type = 'button';
        btn.addEventListener('click', () => { if (!b.href) close(); if (b.onClick) b.onClick(); });
        actions.appendChild(btn);
      });
      back.addEventListener('click', e => { if (e.target === back) close(); });
      document.addEventListener('keydown', key);
      document.body.appendChild(back);
      (actions.lastElementChild || back.querySelector('.modal')).focus();
      return close;
    },

    // Offline support: registers the service worker and reports in #offline-status
    offline(swPath) {
      if (!('serviceWorker' in navigator) || !window.caches) return;
      addEventListener('load', () => navigator.serviceWorker.register(swPath).catch(() => {}));
      const status = document.getElementById('offline-status');
      if (!status) return;
      let tries = 0;
      const check = () => navigator.serviceWorker.getRegistration(swPath).then(reg => {
        if (!reg) { if (tries++ < 30) setTimeout(check, 1000); return; }
        caches.match(new URL('__ready', reg.scope).href).then(hit => {
          status.hidden = false;
          if (hit) { status.textContent = '✓ Saved on this device: it works without internet.'; status.className = 'small ready'; }
          else { status.textContent = 'Saving for offline use…'; if (tries++ < 80) setTimeout(check, 1500); }
        });
      }).catch(() => {});
      addEventListener('load', () => setTimeout(check, 800));
    },
  };
})();
