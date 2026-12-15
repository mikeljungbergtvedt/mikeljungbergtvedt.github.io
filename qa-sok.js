/* qa-sok.js — c786 (Mike 15.12): QA-søket viser KUN bilen det søkes etter, ett kort.
   Før c786 lette søket bare i usendte biler på liste 3 og skjulte/viste kort. Nå leter det i alt Pulse har data på:
   usendte biler (window._qaSokData og kortene), ERP-listene fra Minien (liste 3 og stegene etter: sendt, auksjon, kontrakt, avvist),
   og bilfila/Excel-tabellen (window._lastRows, alle biler gjennom tidene). Treff på regnr (uten mellomrom/bindestrek, store/små likt),
   internnr og telefon (mellomrom, +47 og 0047 bort). Telefon finnes bare der ERP-radene fra Minien har selgernummer; det vises aldri.
   Usendt bil med kort: bare det ordinære QA-kortet vises (urørt, SEND som før). Sendt eller eldre bil: et kort som bare viser, uten knapper
   og uten SEND, med sendt-tidspunkt og kundens svar (akseptert/avvist/venter). Flere saker på samme regnr: nyeste internnr, og en liten lenke
   «N andre saker på dette regnr» bytter. Ingen treff: «Fant ikke «…» i Pulse-data».
   Bare visning. qaSend, confirmFinalEstimate, SEND-knappen og all ERP-skriving er urørt. Søket ligger i window._qaSokTekst og sessionStorage;
   feltet røres aldri ved auto-oppdatering, så tekst og fokus blir stående. Eksporterer som før: qaSok, qaSokBruk, qaSokNullstill. */
(function(){
  if (window._qaSokV2) return;
  window._qaSokV2 = 1;
  var NOKKEL = 'qaSok';
  var STEG = ['sd_received','final_estimate','order_delivery','on_the_way','car_received','waiting_for_preparation','ready_for_auction','on_auction','auction_finished','wait_for_bid_accept','wait_for_sales_note','incomplete_contract','wait_for_signing','contract_signed','rejected'];
  var AKSEPTERT_STEG = ['wait_for_sales_note','incomplete_contract','wait_for_signing','contract_signed'];
  var CACHE_MS = 300000;
  var doc = document;

  var skilt = function(v){ return String(v == null ? '' : v).toUpperCase().replace(/[\s\-_.]+/g, ''); };
  var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var inum = function(v){ var s = String(v == null ? '' : v).trim(); return /^\d+$/.test(s) ? String(Number(s)) : s; };
  /* Samme normalisering som Dog house (normTlf): mellomrom, bindestrek, +47 og 0047 bort → 8 sifre. */
  function normTlf(v){
    var t = String(v == null ? '' : v).trim(); if (!t || /[^\d\s\-+().]/.test(t)) return null;
    var pluss = t.charAt(0) === '+'; t = t.replace(/\D/g, '');
    if (pluss) { if (t.indexOf('47') !== 0) return null; t = t.slice(2); }
    else if (t.indexOf('0047') === 0) t = t.slice(4);
    else if (t.length === 10 && t.indexOf('47') === 0) t = t.slice(2);
    return /^[2-9]\d{7}$/.test(t) ? t : null;
  }
  function tolk(tekst){
    var t = String(tekst == null ? '' : tekst).trim(); if (!t) return null;
    var tlf = normTlf(t); if (tlf) return { type: 'tlf', tlf: tlf, vis: 'telefonnummer' };
    var s = skilt(t); if (!s) return null;
    if (/^\d{1,7}$/.test(s)) return { type: 'intern', id: inum(s), vis: 'internnr' };
    return { type: 'regnr', s: s, vis: 'regnr' };
  }

  /* ---------- kilder ---------- */
  function tlfFra(b){
    var ut = [];
    function skann(o, dyp){
      if (!o || typeof o !== 'object' || dyp > 2) return;
      Object.keys(o).forEach(function(k){
        var v = o[k];
        if (/(^|_)(phone|telephone|tlf|telefon|mobile|mobil|tel)(_|$|number)/i.test(k) && (typeof v === 'string' || typeof v === 'number')) { var n = normTlf(v); if (n && ut.indexOf(n) < 0) ut.push(n); }
        else if (v && typeof v === 'object' && /^(seller|owner|owners|customer|kunde|selger|drive_no_car_data|car|contact)$/i.test(k)) { if (Array.isArray(v)) v.slice(0, 3).forEach(function(x){ skann(x, dyp + 1); }); else skann(v, dyp + 1); }
      });
    }
    skann(b, 0); return ut;
  }
  function stampSatt(v){ if (v == null || v === false) return false; var s = String(v).trim(); return !!s && !/^(null|undefined|0|false|none)$/i.test(s) && !/^0{4}-0{2}-0{2}/.test(s); }
  function sendtFra(b){
    var mil = b.process_milestones || b.milestones || {}, car = (b.car && typeof b.car === 'object') ? b.car : null, cm = (car && (car.process_milestones || car.milestones)) || {};
    var kand = [b.fe_created_at, mil.fe_created_at, car && car.fe_created_at, cm.fe_created_at];
    for (var i = 0; i < kand.length; i++) if (stampSatt(kand[i])) return kand[i];
    return null;
  }
  function norm(b, liste){
    var dd = b.drive_no_car_data || {};
    var id = b.id != null ? b.id : (b.erpId != null ? b.erpId : b.car_id);
    function pos(v){ var n = Number(v); return (Number.isFinite(n) && n > 0) ? n : null; }
    var lav = pos(b.price_final_min); if (lav == null) lav = pos(b.price_temp_min);
    var hoy = pos(b.price_final_max); if (hoy == null) hoy = pos(b.price_temp_max);
    return { id: inum(id), regnr: skilt(b.registration_number || b.regnr), merke: b.manufacturer || '', modell: b.model || dd.model_series || '',
      aar: b.year || b.production_year || b.model_year || dd.year || '', status: (b.status_entity && b.status_entity.status) || b.status || '',
      sendt: sendtFra(b), lav: lav, hoy: hoy, tlf: tlfFra(b), lister: liste ? [liste] : [] };
  }
  function lesTabell(){
    var rows = window._lastRows, ut = [];
    if (!Array.isArray(rows) || rows.length < 2 || !Array.isArray(rows[0])) return ut;
    var h = rows[0].map(function(x){ return String(x == null ? '' : x).trim().toLowerCase().replace(/\.$/, ''); });
    function ix(n){ var i = h.indexOf(n); return i; }
    var iId = ix('internnr'), iRg = ix('regnr'), iAr = ix('endelig ar verdi'), iBud = ix('høyeste bud'), iMe = ix('merke'), iMo = ix('modell'), iAa = ix('år'), iSt = ix('status'), iEs = ix('estimering');
    if (iId < 0 || iRg < 0) return ut;
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i]; if (!r) continue;
      var id = inum(r[iId]), rg = skilt(r[iRg]); if (!id || !rg) continue;
      var lav = null, hoy = null, ar = iAr >= 0 ? r[iAr] : null;
      if (ar != null && /\d/.test(String(ar))) { var p = String(ar).split(/\s*-\s*/); var a = Number(String(p[0]).replace(/\s/g, '')), b2 = Number(String(p[1] || '').replace(/\s/g, '')); if (a > 0) lav = a; if (b2 > 0) hoy = b2; }
      var bud = iBud >= 0 ? Number(r[iBud]) : 0;
      ut.push({ id: id, regnr: rg, merke: iMe >= 0 ? (r[iMe] || '') : '', modell: iMo >= 0 ? (r[iMo] || '') : '', aar: iAa >= 0 ? (r[iAa] || '') : '', status: (iSt >= 0 ? r[iSt] : '') || r._status || '',
        estimert: r._est || (iEs >= 0 ? r[iEs] : '') || '', lav: lav, hoy: hoy, bud: (Number.isFinite(bud) && bud > 0) ? bud : null, salg: r._salg || null, retur: r._retur || null, tlf: [], lister: [], tabell: true });
    }
    return ut;
  }
  var lager = null, lagerT = 0, lagerP = null, lasterNaa = false, lagerKlar = false;
  function enhet(){ try { return typeof window.paEnhet === 'function' ? window.paEnhet() : ''; } catch (e) { return ''; } }
  function sokLast(){
    var base = window.PA_PROXY_ERP || ''; if (!base || typeof fetch !== 'function') return;
    if (lagerP || (lager && Date.now() - lagerT < CACHE_MS)) return;
    lasterNaa = true;
    lagerP = Promise.all(STEG.map(function(ep){
      var kall = fetch(base + ep, { headers: { 'X-QA-Enhet': enhet() }, cache: 'no-store' }).then(function(r){ return (r && r.ok) ? r.json() : null; }).catch(function(){ return null; });
      var frist = new Promise(function(res){ setTimeout(function(){ res(null); }, 15000); });
      return Promise.race([kall, frist]).then(function(j){ return { ep: ep, biler: (j && Array.isArray(j.biler)) ? j.biler : null }; });
    })).then(function(res){
      lager = res; lagerT = Date.now(); lagerKlar = res.some(function(x){ return !!x.biler; });
    }).catch(function(){ lager = null; }).then(function(){ lagerP = null; lasterNaa = false; bruk(); });
  }
  function samle(){
    var alle = [];
    (window._qaSokData || []).forEach(function(d){ if (d && d.id != null) alle.push({ id: inum(d.id), regnr: skilt(d.regnr), merke: d.merke || '', modell: d.modell || '', aar: '', status: '', rute: d.rute || null, unsent: true, lister: [], tlf: [] }); });
    [].forEach.call(doc.querySelectorAll('#qa-cards > .qa-card, #qa-cards > .qa-plassholder'), function(c){
      var id = c.getAttribute('data-erpid') || ''; if (!id) return;
      alle.push({ id: inum(id), regnr: skilt(c.getAttribute('data-regnr')), merke: '', modell: '', aar: '', status: '', unsent: true, el: c, kort: c.classList.contains('qa-card'), lister: [], tlf: [] });
    });
    if (Array.isArray(window._qaList3Raw)) window._qaList3Raw.forEach(function(b){ if (b && typeof b === 'object') alle.push(norm(b, 'final_estimate')); });
    (lager || []).forEach(function(x){ (x.biler || []).forEach(function(b){ if (b && typeof b === 'object') alle.push(norm(b, x.ep)); }); });
    lesTabell().forEach(function(t){ alle.push(t); });
    var s = window._sentEvalCells || {};
    Object.keys(s).forEach(function(k){ var p = String(k).split('__'); if (p.length === 2 && p[1]) alle.push({ id: inum(p[1]), regnr: skilt(p[0]), merke: '', modell: '', aar: '', status: '', sendtLokalt: s[k], lister: [], tlf: [] }); });
    return alle.filter(function(x){ return x.id && x.regnr; });
  }
  function slaSammen(poster){
    var per = {};
    poster.forEach(function(p){
      var m = per[p.id] || (per[p.id] = { id: p.id, regnr: p.regnr, lister: [], tlf: [], unsent: false });
      if (p.unsent) m.unsent = true;
      ['merke','modell','aar','status','sendt','estimert','lav','hoy','bud','salg','retur','rute','sendtLokalt'].forEach(function(f){ if ((m[f] == null || m[f] === '') && p[f] != null && p[f] !== '') m[f] = p[f]; });
      if (p.el) { m.el = p.el; m.kort = !!p.kort; if (!p.kort && m.kort !== true) m.kort = false; }
      (p.lister || []).forEach(function(l){ if (m.lister.indexOf(l) < 0) m.lister.push(l); });
      (p.tlf || []).forEach(function(t){ if (m.tlf.indexOf(t) < 0) m.tlf.push(t); });
      if (p.tabell) m.tabell = true;
    });
    return per;
  }
  function finn(q){
    var per = slaSammen(samle()), ider = Object.keys(per), regs = {}, mange = false;
    function leggReg(id){ if (per[id]) regs[per[id].regnr] = 1; }
    if (q.type === 'intern') { if (per[q.id]) leggReg(q.id); }
    else if (q.type === 'tlf') { ider.forEach(function(id){ if (per[id].tlf.indexOf(q.tlf) >= 0) leggReg(id); }); }
    else {
      var eks = ider.some(function(id){ return per[id].regnr === q.s; });
      if (eks) regs[q.s] = 1;
      else if (q.s.length >= 3) { /* ufullstendig regnr: bare hvis det peker på nøyaktig én bil */
        var del = {}; ider.forEach(function(id){ if (per[id].regnr.indexOf(q.s) >= 0) del[per[id].regnr] = 1; });
        var ks = Object.keys(del); if (ks.length === 1) regs[ks[0]] = 1; else if (ks.length > 1) mange = ks.length;
      }
    }
    var saker = ider.filter(function(id){ return regs[per[id].regnr]; }).map(function(id){ return per[id]; });
    if (q.type === 'tlf') { var treffId = {}; ider.forEach(function(id){ if (per[id].tlf.indexOf(q.tlf) >= 0) treffId[id] = 1; }); saker = saker.filter(function(c){ return treffId[c.id]; }); }
    saker.sort(function(a, b){ var x = Number(a.id), y = Number(b.id); if (Number.isFinite(x) && Number.isFinite(y)) return y - x; return String(b.id) < String(a.id) ? -1 : 1; });
    return { saker: saker, mange: mange, antallBiler: ider.length };
  }

  /* ---------- visning ---------- */
  function dagNum(s){ var m = /(\d{2})\.(\d{2})\.(\d{4})/.exec(String(s || '')); if (m) return Number(m[3] + m[2] + m[1]); m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? Number(m[1] + m[2] + m[3]) : 0; }
  function tid(v){
    if (v == null || v === '') return '';
    if (v instanceof Date) v = v.toISOString();
    var s = String(v);
    if (/^\d{2}\.\d{2}\.\d{4}/.test(s)) return s;
    var d = new Date(s); if (isNaN(d)) return s;
    try { return d.toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return s; }
  }
  function dato(v){ if (!v) return ''; var s = String(v); if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4); return s; }
  function kr(n){ var v = Number(n); return (n != null && Number.isFinite(v) && v > 0) ? Math.round(v).toLocaleString('nb-NO') + ' kr' : ''; }
  function svar(c){
    var st = String(c.status || '').toLowerCase(), l = c.lister || [];
    var solgt = !!c.salg || l.some(function(e){ return AKSEPTERT_STEG.indexOf(e) >= 0; }) || /(^|\W)(solgt|sold|akseptert)/.test(st);
    var avv = !!c.retur || l.indexOf('rejected') >= 0 || /avvist|rejected|declined/.test(st);
    if (solgt && !(avv && c.retur && c.salg && dagNum(c.retur) > dagNum(c.salg))) return { t: 'Akseptert', d: dato(c.salg), farge: '#1B5E20' };
    if (avv) return { t: 'Avvist', d: dato(c.retur), farge: '#A8221C' };
    return { t: 'Venter', d: '', farge: '#8A6D00' };
  }
  function radHtml(k, v){ return v ? '<div style="display:flex;gap:10px;padding:3px 0;font-size:13px;"><span style="min-width:120px;color:#5E6B62;">' + esc(k) + '</span><span style="color:#14211a;font-weight:600;">' + v + '</span></div>' : ''; }
  var GRUNN = { vurderes: 'prisagenten vurderer den', auto: 'sendes automatisk', sendt: 'er sendt' };
  function lesKortHtml(c){
    var navn = [c.merke, c.modell, c.aar].filter(Boolean).map(esc).join(' ');
    var erpUrl = 'https://biladministrasjon.no/cars/' + encodeURIComponent(c.id);
    var h = '<div class="qa-sok-kort" data-erpid="' + esc(c.id) + '" data-regnr="' + esc(c.regnr) + '" style="border:1px solid var(--border,#d7ded9);border-radius:10px;padding:14px;background:#fff;box-shadow:0 1px 3px rgba(0,66,37,0.06);max-width:640px;box-sizing:border-box;">';
    if (c.unsent) {
      h += '<div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;"><span style="font-family:monospace;font-weight:700;font-size:16px;">' + esc(c.regnr) + '</span><span style="color:#5E6B62;font-size:13px;">internnr ' + esc(c.id) + '</span><span style="font-size:11px;font-weight:700;color:#6D4C41;background:#EFEBE9;border-radius:10px;padding:2px 8px;">USENDT</span></div>';
      h += (navn ? '<div style="font-size:13px;color:#333;margin:4px 0 8px;">' + navn + '</div>' : '');
      h += radHtml('Status', 'Usendt, men uten kort i QA send ennå (' + esc(GRUNN[c.rute] || 'ikke rutet ennå') + ')');
    } else {
      var s = svar(c), sendt = tid(c.sendt) || tid(c.sendtLokalt) || tid(c.estimert);
      h += '<div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;"><span style="font-family:monospace;font-weight:700;font-size:16px;">' + esc(c.regnr) + '</span><span style="color:#5E6B62;font-size:13px;">internnr ' + esc(c.id) + '</span><span style="font-size:11px;font-weight:700;color:#0F6E66;background:#E8F1EF;border-radius:10px;padding:2px 8px;">SENDT · KUN VISNING</span></div>';
      h += (navn ? '<div style="font-size:13px;color:#333;margin:4px 0 8px;">' + navn + '</div>' : '');
      h += radHtml('Sendt', sendt ? esc(sendt) : '<span style="font-weight:400;color:#5E6B62;">tidspunkt finnes ikke i Pulse-data</span>');
      h += radHtml('Estimat sendt', (c.lav && c.hoy) ? esc(kr(c.lav)) + ' – ' + esc(kr(c.hoy)) : (kr(c.lav) || kr(c.hoy) ? esc(kr(c.lav) || kr(c.hoy)) : ''));
      h += radHtml('Høyeste bud', esc(kr(c.bud)));
      h += radHtml('Kundens svar', '<span style="color:' + s.farge + ';">' + esc(s.t) + '</span>' + (s.d ? ' <span style="font-weight:400;color:#5E6B62;">' + esc(s.d) + '</span>' : ''));
      h += radHtml('Status', esc(c.status || (c.lister && c.lister.length ? c.lister[c.lister.length - 1] : '')));
    }
    h += '<div style="margin-top:8px;font-size:12px;"><a href="' + esc(erpUrl) + '" target="_blank" rel="noopener" style="color:#0F6E66;">Åpne i ERP</a> <span style="color:#8A948E;">· bare visning, ingen SEND</span></div></div>';
    return h;
  }
  var valgtId = '', valgtFor = '', visAndre = false, valgtManuell = false;
  function ensurePanel(){
    var p = doc.getElementById('qa-sok-les'); if (p) return p;
    var c = doc.getElementById('qa-cards'); if (!c || !c.parentNode) return null;
    p = doc.createElement('div'); p.id = 'qa-sok-les'; p.hidden = true; p.style.cssText = 'margin-bottom:14px;';
    c.parentNode.insertBefore(p, c);
    p.addEventListener('click', function(ev){
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-sok-andre],[data-sok-id]') : null; if (!t) return;
      ev.preventDefault();
      if (t.hasAttribute('data-sok-andre')) { visAndre = !visAndre; bruk(); return; }
      window.qaSokVelg(t.getAttribute('data-sok-id'));
    });
    return p;
  }
  function skjulKort(unntak){
    [].forEach.call(doc.querySelectorAll('#qa-cards > *'), function(c){
      var skjul = c !== unntak;
      c.classList.toggle('qa-sok-skjult', skjul);
      c.classList.toggle('qa-sok-treff', !skjul && c.classList.contains('qa-card'));
    });
  }
  function visAlle(){
    [].forEach.call(doc.querySelectorAll('#qa-cards > *'), function(c){ c.classList.remove('qa-sok-skjult'); c.classList.remove('qa-sok-treff'); });
  }
  function andreHtml(res, valgt, q){
    var n = res.saker.length - 1; if (n < 1) return '';
    var hva = q.type === 'tlf' ? 'dette nummeret' : 'dette regnr';
    var h = '<div style="margin:0 0 6px;font-size:12px;"><a href="#" data-sok-andre="1" style="color:#0F6E66;text-decoration:underline;">' + (n === 1 ? '1 annen sak' : n + ' andre saker') + ' på ' + hva + '</a></div>';
    if (visAndre) h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px;">' + res.saker.map(function(c){
      var er = c.id === valgt.id;
      return '<a href="#" data-sok-id="' + esc(c.id) + '" style="font-size:12px;padding:3px 9px;border-radius:12px;text-decoration:none;border:1px solid ' + (er ? '#0F6E66' : '#C9D3CD') + ';background:' + (er ? '#0F6E66' : '#fff') + ';color:' + (er ? '#fff' : '#14211a') + ';">' + esc(c.id) + ' · ' + esc(c.regnr) + (c.unsent ? ' · usendt' : '') + '</a>';
    }).join('') + '</div>';
    return h;
  }
  function bruk(){
    var tekst = window._qaSokTekst || '', q = tolk(tekst);
    var sek = doc.getElementById('qa-section'); if (sek) sek.classList.toggle('qa-sok-aktiv', !!q);
    var kn = doc.getElementById('qa-sok-nullstill'); if (kn) kn.hidden = !tekst;
    var st = doc.getElementById('qa-sok-status'), panel = ensurePanel();
    if (!q) {
      visAlle(); if (panel && !panel.hidden) { panel.hidden = true; panel.innerHTML = ''; panel._html = ''; }
      if (st) { st.textContent = ''; st.className = ''; }
      visAndre = false; valgtId = ''; valgtFor = ''; valgtManuell = false;
      return;
    }
    if (valgtFor !== tekst) { valgtFor = tekst; valgtId = ''; valgtManuell = false; visAndre = false; }
    sokLast();
    var res = finn(q), vis = tekst.trim();
    var klar = (Array.isArray(window._lastRows) && window._lastRows.length > 1) || lagerKlar || (window._qaSokData || []).length > 0 || !!doc.querySelector('#qa-cards .qa-card');
    var melding = '', ingen = false, html = '', kortEl = null;
    if (!res.saker.length) {
      skjulKort(null);
      if (res.mange) { melding = '«' + vis + '» treffer ' + res.mange + ' biler. Skriv hele regnr.'; ingen = true; }
      else if (!klar || lasterNaa) melding = 'Søker i Pulse-data …';
      else { melding = 'Fant ikke «' + vis + '» i Pulse-data'; ingen = true; }
      html = '<div style="padding:18px;font-size:14px;font-weight:600;color:' + (ingen ? '#A8221C' : '#14211a') + ';">' + esc(melding) + '</div>';
    } else {
      var valgt = (valgtManuell && res.saker.filter(function(c){ return c.id === valgtId; })[0]) || res.saker[0]; /* nyeste internnr, med mindre Mike har byttet selv */
      valgtId = valgt.id;
      html = andreHtml(res, valgt, q);
      if (valgt.unsent && valgt.kort && valgt.el && valgt.el.isConnected !== false) { kortEl = valgt.el; skjulKort(kortEl); melding = 'Viser ' + valgt.regnr + ' (' + valgt.id + '), usendt'; }
      else { skjulKort(null); html += lesKortHtml(valgt); melding = 'Viser ' + valgt.regnr + ' (' + valgt.id + ')' + (valgt.unsent ? ', usendt' : ', sendt'); }
    }
    if (panel) {
      if (!html) { if (!panel.hidden) { panel.hidden = true; panel.innerHTML = ''; panel._html = ''; } }
      else { panel.hidden = false; if (panel._html !== html) { panel.innerHTML = html; panel._html = html; } }
    }
    if (st) { st.className = ingen ? 'ingen' : ''; st.textContent = melding; }
  }

  window.qaSokBruk = bruk;
  window.qaSok = function(v){
    window._qaSokTekst = String(v == null ? '' : v);
    try { if (window._qaSokTekst) sessionStorage.setItem(NOKKEL, window._qaSokTekst); else sessionStorage.removeItem(NOKKEL); } catch (e1) {}
    bruk();
  };
  window.qaSokVelg = function(id){ valgtId = inum(id); valgtManuell = true; bruk(); };
  window.qaSokNullstill = function(){
    var inp = doc.getElementById('qa-search-input'); if (inp) { inp.value = ''; try { inp.focus(); } catch (e2) {} }
    window.qaSok('');
  };
  window._qaSokTekst = '';
  if (!Array.isArray(window._qaSokData)) window._qaSokData = [];
  try { window._qaSokTekst = sessionStorage.getItem(NOKKEL) || ''; } catch (e0) {}
  var st0 = doc.createElement('style');
  st0.textContent = '#qa-section.qa-sok-aktiv #qa-summary, #qa-section.qa-sok-aktiv #qa-counters { display:none; } #qa-sok-les[hidden]{display:none;}';
  (doc.head || doc.documentElement).appendChild(st0);
  var inp0 = doc.getElementById('qa-search-input'); if (inp0 && window._qaSokTekst && !inp0.value) inp0.value = window._qaSokTekst;
  /* Nye eller byttede kort (auto-oppdatering) får søket med en gang. Feltet røres aldri. */
  var c0 = doc.getElementById('qa-cards');
  if (c0 && typeof MutationObserver === 'function') new MutationObserver(function(){ if (window._qaSokTekst) bruk(); }).observe(c0, { childList: true });
  /* Pulse leser Excel/bilfila på nytt i bakgrunnen: legg søket på de nye dataene. Tegner bare om noe er endret. */
  setInterval(function(){ if (window._qaSokTekst) bruk(); }, 10000);
  bruk();
})();
