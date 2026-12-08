/* pulse-data.js — c772 (Mike 8.12.2026, GDPR: «Pulse-dataene skal ikke kunne leses offentlig – uten nedetid»).
 * Datafilene Pulse leser hentes fra Minien bak innloggingen (GET <PA_MINI_BASE>/data/<fil>, godkjent enhet), ikke fra Pages.
 * Sidene og fanene henter som før (fetch('peasy-cars.json?...')); denne fila sender kallet riktig vei.
 * Rekkefølge: 1) Minien. 2) Fila på Pages, så lenge den ligger der (overgangen). 3) Sist hentede kopi på denne enheten.
 * Lastes rett etter mini-adresse.js (og etter den innebygde X-QA-Enhet-koden i peasy-pulse.html). */
(function(){
  if (window._pulseData) return;
  var FILER = {
    'auto-score.json':1, 'peasy-cars.json':1, 'treffkart.json':1, 'easy-overrides.jsonl':1, 'fsd-bm-bud.json':1, 'bud-fossefall.json':1,
    'innsikt-uke.json':1, 'peasy-cells.json':1, 'peasy-brackets.json':1, 'peasy-config.json':1, 'laering-agg.json':1, 'ads-spend.json':1,
    'meta-effekt.json':1, 'helse.json':1, 'pulse-status.json':1, 'omregistrert.json':1, 'retur-snapshot.json':1,
    'v2-measurements.jsonl':1, 'v3g-measurements.jsonl':1, 'bot4-measurements.jsonl':1, 'loop2-measurements.jsonl':1
  };
  /* Store filer: lengre tidsgrense, og ingen kopi på enheten. */
  var STORE = { 'v2-measurements.jsonl':1, 'v3g-measurements.jsonl':1, 'bot4-measurements.jsonl':1, 'loop2-measurements.jsonl':1 };
  var VERTER = { 'mikeljungbergtvedt.github.io':1, 'raw.githubusercontent.com':1, 'cdn.jsdelivr.net':1 };
  var LAGER = 'pulse-data-v1';
  var GRENSE = 10000, GRENSE_STOR = 45000, PAUSE = 60000;
  var _f = window.fetch.bind(window);
  var _nedeTil = 0;           /* Minien svarte ikke: hopp rett til neste kilde i ett minutt */
  var _gammel = {};           /* filer som akkurat nå vises fra sist hentede kopi → tidspunkt */

  function mini(){ try { return (typeof PA_MINI_BASE === 'string' && PA_MINI_BASE) ? PA_MINI_BASE : ''; } catch(e){ return ''; } }
  function enhet(){ try { return localStorage.getItem('peasyQaEnhet') || ''; } catch(e){ return ''; } }
  function lager(){ try { return (window.caches && caches.open) ? caches.open(LAGER) : Promise.resolve(null); } catch(e){ return Promise.resolve(null); } }
  function nokkel(navn){ return location.origin + '/__pulse-data/' + navn; }
  function tomLager(){ try { if (window.caches && caches.delete) caches.delete(LAGER); } catch(e){} }

  /* Filnavnet når kallet gjelder en av datafilene (på denne siden, eller på Pages/raw/jsdelivr). Ellers ''. */
  function dataNavn(input, init){
    try {
      var metode = String((init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET').toUpperCase();
      if (metode !== 'GET') return '';
      var url = (typeof input === 'string') ? input : ((input && input.url) || String(input || ''));
      var m = mini();
      if (!url || (m && url.indexOf(m) === 0)) return '';
      var u = new URL(url, location.href);
      if (u.origin !== location.origin && !VERTER[u.hostname]) return '';
      var navn = u.pathname.split('/').pop();
      if (!FILER[navn]) return '';
      /* På egen side: bare filer i samme mappe som siden (ikke en annen fil med samme navn dypere nede). */
      if (u.origin === location.origin) {
        var mappe = location.pathname.replace(/[^\/]*$/, '');
        if (u.pathname !== mappe + navn) return '';
      }
      return navn;
    } catch(e){ return ''; }
  }

  function husk(navn, blob, type){
    if (STORE[navn]) return;
    try {
      lager().then(function(c){
        if (!c) return;
        return c.put(nokkel(navn), new Response(blob, { status: 200, headers: {
          'Content-Type': type || 'application/json',
          'X-Pulse-Hentet': new Date().toISOString(),
          'X-Pulse-Enhet': enhet().slice(0, 8)
        } }));
      }).catch(function(){});
    } catch(e){}
  }
  function sist(navn){
    if (STORE[navn] || !enhet()) return Promise.resolve(null);
    return lager().then(function(c){ return c ? c.match(nokkel(navn)) : null; }).then(function(r){
      if (!r) return null;
      /* Kopien hører til enheten som hentet den. Ny innlogging på samme nettleser får ikke den gamle. */
      if ((r.headers.get('X-Pulse-Enhet') || '') !== enhet().slice(0, 8)) return null;
      _gammel[navn] = r.headers.get('X-Pulse-Hentet') || '';
      stripe();
      return r;
    }).catch(function(){ return null; });
  }

  /* Liten stripe nederst når Pulse viser sist hentede kopi. Forsvinner når Minien svarer igjen. */
  function stripe(){
    try {
      var eldst = '', n = 0, k;
      for (k in _gammel) { if (_gammel[k]) { n++; if (!eldst || _gammel[k] < eldst) eldst = _gammel[k]; } }
      var el = document.getElementById('pulse-data-stripe');
      if (!n) { if (el) el.remove(); return; }
      if (!document.body) return;
      if (!el) {
        el = document.createElement('div'); el.id = 'pulse-data-stripe';
        el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99990;background:#8a5a00;color:#fff;font:600 12px/1.4 system-ui,sans-serif;padding:6px 12px;text-align:center';
        document.body.appendChild(el);
      }
      var d = new Date(eldst), tid = isNaN(d) ? '' : d.toLocaleString('nb-NO', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
      el.textContent = 'Får ikke kontakt med Minien. Viser data som ble hentet ' + (tid || 'tidligere') + '.';
    } catch(e){}
  }
  function fersk(navn){ if (_gammel[navn]) { delete _gammel[navn]; stripe(); } }

  /* Henter hele fila fra Minien innen tidsgrensen (hode og innhold), så en hengende tunnel ikke henger Pulse.
     Gir et ferdig svar med innholdet, eller Miniens svar når det ikke er 200. */
  function fraMini(navn){
    var m = mini(), e = enhet();
    if (!m || !e) return Promise.reject(new Error('ingen_mini'));
    if (Date.now() < _nedeTil) return Promise.reject(new Error('mini_pause'));
    var stopp = null, tid = null, init = { headers: { 'X-QA-Enhet': e }, cache: 'no-cache' };
    try { stopp = new AbortController(); init.signal = stopp.signal; tid = setTimeout(function(){ try { stopp.abort(); } catch(x){} }, STORE[navn] ? GRENSE_STOR : GRENSE); } catch(x){}
    function ferdig(){ if (tid) clearTimeout(tid); }
    return _f(m + '/data/' + navn, init).then(function(r){
      if (!r.ok) { ferdig(); return r; }
      var type = r.headers.get('Content-Type') || 'application/json';
      return r.blob().then(function(b){
        ferdig();
        husk(navn, b, type);
        return new Response(b, { status: 200, headers: { 'Content-Type': type, 'X-Pulse-Kilde': 'mini' } });
      });
    }).catch(function(err){
      ferdig();
      _nedeTil = Date.now() + PAUSE;
      throw err;
    });
  }

  function hent(navn, input, init){
    var miniSvar = null;
    return fraMini(navn).then(function(r){
      if (r.ok) { fersk(navn); return r; }
      miniSvar = r;
      if (r.status === 401 || r.status === 403) { tomLager(); try { if (r.status === 401 && window.paSjekkEnhet) window.paSjekkEnhet(); } catch(x){} }
      throw new Error('mini_' + r.status);
    }).catch(function(miniFeil){
      /* Overgangen: fila ligger fortsatt på Pages. Etter at den er fjernet svarer Pages 404, og vi går videre. */
      return _f(input, init).then(function(r){
        if (r && r.ok) { fersk(navn); return r; }
        return etter(navn, miniSvar, r, miniFeil);
      }, function(sideFeil){
        return etter(navn, miniSvar, null, sideFeil);
      });
    });
  }
  /* Verken Minien eller Pages ga fila. */
  function etter(navn, miniSvar, sideSvar, feil){
    /* Minien sa nei (enheten er ikke godkjent): aldri gammel kopi. */
    if (miniSvar && (miniSvar.status === 401 || miniSvar.status === 403)) return miniSvar;
    return sist(navn).then(function(r){
      if (r) return r;
      if (miniSvar) return miniSvar;
      if (sideSvar) return sideSvar;
      throw feil;
    });
  }

  window.fetch = function(input, init){
    var navn = dataNavn(input, init);
    if (!navn) return _f(input, init);
    if (!enhet()) { tomLager(); return _f(input, init); }
    return hent(navn, input, init);
  };
  window._pulseData = { dataNavn: dataNavn, filer: Object.keys(FILER), tom: tomLager };
})();
