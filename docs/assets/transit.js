/* zimra-fdms — page transitions, shared by the landing page and the docs.
   Leaving: the sheet feeds up from the bottom and covers the page, lime tear on its leading edge, then we navigate.
   Arriving: the page starts covered (the inline <head> snippet adds html.transit-in before first paint) and the
   sheet feeds down to reveal it. On the landing page the preloader owns the reveal, so this only hands over. */
(() => {
  const KEY = 'zf-transit';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const html = document.documentElement;
  const EASE = 'cubic-bezier(.76,0,.24,1)';

  let arrived = false;
  try { arrived = sessionStorage.getItem(KEY) === '1'; sessionStorage.removeItem(KEY); } catch (e) {}
  window.zfTransit = { arrived };

  /* the torn edge: one zigzag polygon; the paper's copy sits 3px lower so the lime layer shows as the edge */
  const tear = dy => {
    const W = 22, A = 9, n = Math.ceil(innerWidth / W) + 2;
    let pts = '';
    for (let i = 0; i <= n; i++) pts += `${i * W}px ${(i % 2 ? A : 0) + dy}px,`;
    return `polygon(${pts}100% 100%,0 100%)`;
  };
  const sheet = () => {
    const el = document.createElement('div');
    el.className = 'tr';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i class="tr-glow"></i><i class="tr-edge"></i><i class="tr-paper"></i>';
    el.children[1].style.clipPath = tear(0);
    el.children[2].style.clipPath = tear(3);
    document.body.appendChild(el);
    return el;
  };

  /* ---------------------------------------------------------------- arriving */
  const reveal = () => {
    const pl = document.getElementById('pl');
    /* no cover left means the head script gave up waiting for this file: the page is already in view, leave it */
    if (pl || reduced || !arrived || !html.classList.contains('transit-in')) { html.classList.remove('transit-in'); return; }
    const el = sheet();
    const main = document.querySelector('main');
    html.classList.remove('transit-in');
    el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(102%)' }],
      { duration: 650, delay: 30, easing: EASE, fill: 'forwards' }).onfinish = () => el.remove();
    /* the page settles into place a beat behind the edge */
    if (main) main.animate([{ transform: 'translateY(26px)', opacity: .6 }, { transform: 'none', opacity: 1 }],
      { duration: 750, delay: 60, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
  };
  if (document.body) reveal(); else addEventListener('DOMContentLoaded', reveal);
  /* back/forward from the bfcache restores a page that may still be covered */
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    html.classList.remove('transit-in');
    document.querySelectorAll('.tr').forEach(t => t.remove());
  });

  /* ---------------------------------------------------------------- leaving */
  const internal = a => {
    if (!a || a.target || a.hasAttribute('download') || a.getAttribute('rel')?.includes('external')) return null;
    let u;
    try { u = new URL(a.href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return null;
    if (u.pathname === location.pathname && u.search === location.search) return null;   // in-page or same page
    return u;
  };
  let leaving = false;
  document.addEventListener('click', e => {
    if (leaving || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    const u = internal(a);
    if (!u) return;
    e.preventDefault();
    leaving = true;
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    if (reduced) { location.href = u.href; return; }
    document.body.classList.remove('menu-open');
    const el = sheet();
    const main = document.querySelector('main');
    el.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }],
      { duration: 420, easing: EASE, fill: 'forwards' }).onfinish = () => { location.href = u.href; };
    if (main) main.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-24px)', opacity: .5 }],
      { duration: 420, easing: EASE, fill: 'forwards' });
  });
})();
