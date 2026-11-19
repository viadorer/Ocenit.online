/**
 * Měření návštěvnosti ocenit.online v CRM PTF reality (Marketing → Návštěvnost).
 *
 * Stejný anonymní pixel jako ptf.cz a odhad.online (frontend/src/components/LandingPing.tsx v PTF):
 * značka `ocenit-online` (podstránky `ocenit-online/<cesta>`), cesta stránky bez dotazu,
 * anonymní id návštěvníka v cookie `ptf_vid`, odkud návštěva přišla a doba na stránce se scrollem.
 * Žádné osobní údaje, IP se neukládá, proto běží bez souhlasu s cookies (první strana).
 * Prohlížeč označený jako interní (cookie `ptf_internal=1`) se jen označí a statistiky ho vyřadí.
 *
 * Obrázek místo fetch: pixel nepodléhá CORS. Měření nikdy nesmí shodit stránku.
 */
(function () {
  'use strict';
  var API = 'https://ptf-production.up.railway.app';
  var ZNACKA = 'ocenit-online';
  var NAS_WEB = /(^|\.)(ptf\.cz|ptfreality\.cz|odhad\.online|ocenit\.online|davidchoc\.cz)$/;
  var PARAMETRY = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'sznclid'];
  var VSTUP_KEY = 'ptf_vstup';
  var ROK = 365 * 24 * 3600;

  function nahodne(n) { return Date.now().toString(36) + Math.random().toString(36).slice(2, 2 + n); }
  function secure() { return location.protocol === 'https:' ? '; Secure' : ''; }
  function cookie(jmeno) {
    var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + jmeno + '=([^;]+)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  /** Id návštěvníka: cookie, jinak převzaté z odkazu z naší druhé domény (?vid=), jinak nové. */
  function visitorId() {
    try {
      var url = new URL(location.href);
      var z = url.searchParams.get('vid');
      if (z !== null) {
        url.searchParams.delete('vid');
        history.replaceState(history.state, '', url.pathname + (url.search || '') + url.hash);
      }
      var c = cookie('ptf_vid');
      if (c) return c;
      var id = z && /^[a-z0-9]{8,32}$/.test(z) ? z : nahodne(8);
      document.cookie = 'ptf_vid=' + encodeURIComponent(id) + '; Max-Age=' + ROK + '; Path=/; SameSite=Lax' + secure();
      return id;
    } catch (e) { return ''; }
  }

  /** Odkud návštěva přišla; platí pro celou návštěvu (sessionStorage), obnovení stránky ji nezakládá znovu. */
  function vstup() {
    var ref = document.referrer || '';
    var refUrl = null;
    try { refUrl = ref ? new URL(ref) : null; } catch (e) { /* nevalidní */ }
    var nas = !!refUrl && NAS_WEB.test(refUrl.hostname.replace(/^www\./, ''));
    var pp = nas && refUrl.hostname === location.hostname ? refUrl.pathname : null;
    var typ = '';
    try { typ = (performance.getEntriesByType('navigation')[0] || {}).type || ''; } catch (e) { /* starý prohlížeč */ }
    var q = new URLSearchParams();
    var akt = new URLSearchParams(location.search);
    PARAMETRY.forEach(function (k) { var v = akt.get(k); if (v) q.set(k, v.slice(0, 120)); });
    var ulozeny = null;
    try { ulozeny = JSON.parse(sessionStorage.getItem(VSTUP_KEY) || 'null'); } catch (e) { /* soukromý režim */ }
    var novy = typ !== 'reload' && typ !== 'back_forward' && (q.toString() !== '' || (!nas && !!ref) || !ulozeny);
    if (!novy && ulozeny) return { v: ulozeny, prvni: false, pp: pp };
    var v = { er: nas ? '' : ref.slice(0, 500), eq: q.toString().slice(0, 500) };
    try { sessionStorage.setItem(VSTUP_KEY, JSON.stringify(v)); } catch (e) { /* soukromý režim */ }
    return { v: v, prvni: true, pp: pp };
  }

  /** Odkaz na jinou naši doménu nese ?vid=, ať se návštěvník nezaloží znovu. */
  function predejVid(e) {
    try {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      var vid = cookie('ptf_vid');
      if (!a || !vid) return;
      var u = new URL(a.href);
      var host = u.hostname.replace(/^www\./, '');
      if (!/^https?:$/.test(u.protocol) || !NAS_WEB.test(host) || host === location.hostname.replace(/^www\./, '')) return;
      u.searchParams.set('vid', vid);
      a.href = u.toString();
    } catch (err) { /* měření nesmí rozbít odkaz */ }
  }

  try {
    if (/^(localhost|127\.|\[?::1)/.test(location.hostname)) return;
    document.addEventListener('click', predejVid, true);
    document.addEventListener('auxclick', predejVid, true);

    // Cesta bez .html a index; článek z blogu (detail.html?post=<slug>) jako blog/<slug>, ať se články nesečtou do jedné stránky.
    var cesta = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '').replace(/^\/+|\/+$/g, '').toLowerCase();
    var dotaz = new URLSearchParams(location.search);
    var clanek = (dotaz.get('post') || '').toLowerCase();
    if (cesta === 'blog/detail' && /^[a-z0-9-]{1,150}$/.test(clanek)) { cesta = 'blog/' + clanek; dotaz.delete('post'); }
    var znacka = cesta ? ZNACKA + '/' + cesta : ZNACKA;
    var dotazText = dotaz.toString();
    var stranka = location.origin + '/' + cesta + (dotazText ? '?' + dotazText : '');
    var vs = vstup();
    var interni = cookie('ptf_internal') === '1';
    var klic = nahodne(10);
    var zarizeni = '';
    if (!interni) {
      try {
        zarizeni = '&sw=' + screen.width + '&sh=' + screen.height + '&vw=' + innerWidth + '&vh=' + innerHeight
          + '&dpr=' + (devicePixelRatio || 1) + '&lg=' + encodeURIComponent(navigator.language || '')
          + '&tz=' + encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || '')
          + '&to=' + new Date().getTimezoneOffset();
      } catch (e) { /* bez zařízení */ }
    }
    var vid = visitorId();
    var img = new Image();
    img.src = API + '/api/track/l.gif?p=' + encodeURIComponent(znacka)
      + '&k=' + klic
      + '&u=' + encodeURIComponent(stranka)
      + (vid ? '&v=' + encodeURIComponent(vid) : '')
      + '&er=' + encodeURIComponent(vs.v.er || '') + '&eq=' + encodeURIComponent(vs.v.eq || '')
      + (vs.prvni ? '&e=1' : '')
      + (vs.pp && vs.pp !== location.pathname ? '&pp=' + encodeURIComponent(vs.pp) : '')
      + (interni ? '&i=1' : '')
      + zarizeni;

    // Doba na stránce (jen když je vidět) a hloubka scrollu; server si nechá vyšší hodnotu.
    var ms = 0;
    var videtOd = document.visibilityState === 'visible' ? Date.now() : null;
    var scroll = 0;
    function hloubka() {
      var h = document.documentElement.scrollHeight;
      return h ? Math.min(100, Math.round(((scrollY + innerHeight) / h) * 100)) : 0;
    }
    function konec() {
      try {
        var celkem = ms + (videtOd !== null ? Date.now() - videtOd : 0);
        scroll = Math.max(scroll, hloubka());
        var telo = 'k=' + klic + '&d=' + Math.round(celkem / 1000) + '&s=' + scroll;
        var url = API + '/api/track/l-konec';
        if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([telo], { type: 'text/plain' }))) return;
        fetch(url, { method: 'POST', body: telo, keepalive: true, mode: 'no-cors', headers: { 'Content-Type': 'text/plain' } });
      } catch (e) { /* měření nesmí shodit stránku */ }
    }
    addEventListener('scroll', function () { scroll = Math.max(scroll, hloubka()); }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        if (videtOd !== null) { ms += Date.now() - videtOd; videtOd = null; }
        konec();
      } else if (videtOd === null) {
        videtOd = Date.now();
      }
    });
    addEventListener('pagehide', konec);
  } catch (e) { /* pixel nikdy nesmí shodit stránku */ }
})();
