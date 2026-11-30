/* Peasy Pulse — FSD/BM mot bud, c611 (Mike 16.10.2026). Erstatter Scoreboard, A/B og Auto (de viste Easy/V3G).
   Leser fsd-bm-bud.json (Mini: fsd-bm-bud.js hver time). Per bil FSD/BM har priset: FSD, BM, prisen som ble brukt,
   hvor bilen er i løpet, og forhandlerbudet mot forventet bud fra fossefallet (for prisen som ble brukt, FSD og BM). */
(function () {
  var STATUS = { final_estimate: 'QA send', order_delivery: 'Estimat sendt', on_the_way: 'På vei', car_received: 'Mottatt', waiting_for_preparation: 'Klargjøres',
    ready_for_auction: 'Klar for auksjon', on_auction: 'På auksjon', auction_finished: 'Auksjon ferdig', wait_for_bid_accept: 'Venter budsvar',
    wait_for_signing: 'Signering', contract_signed: 'Kontrakt', sold: 'Solgt', returned: 'Retur', rejected: 'Avvist' };
  function kr(n) { return n == null || !isFinite(n) ? '–' : Math.round(n).toLocaleString('nb-NO'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pst(a, b) { return a && b ? Math.round((a / b - 1) * 100) : null; }
  function fpst(p) { if (p == null) return '–'; var c = Math.abs(p) <= 10 ? '#2E7D32' : Math.abs(p) <= 20 ? '#8A6D10' : '#C62828'; return '<span style="color:' + c + ';font-weight:700">' + (p > 0 ? '+' : '') + p + ' %</span>'; }
  function median(a) { a = a.filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; }); if (!a.length) return null; var m = a.length >> 1; return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); }
  /* c755 (Mike 30.11: «så vi kan følge … hvem som har rett? agent eller auksjon»): Agent mot auksjon.
     Minien lagrer auksjonstallene bilen hadde på QA-kortet (r.auk: like, nære, median) fra v20.271. Når bilen selv har fått bud,
     settes budet opp mot tre tall: agentens forventede bud (fossefallet på FSD/BM sin pris), medianen av like biler på auksjonen,
     og medianen av like og nære. Alle tall er forhandlerens bud, før Peasy-avgift. Nærmest = minst avstand til faktisk bud.
     Takst = antall funn per kostnadsnivå fra takstutdraget. Bare visning. */
  var KILDER = [['agent', 'Agenten (fossefallet)'], ['lik', 'Auksjon: like biler'], ['med', 'Auksjon: like og nære']];
  function amaTall(r) {
    var a = r.auk || {};
    return { agent: r.forv_mid || r.forv_fsd || r.forv_bm || null, lik: a.n_like > 0 && a.like_median > 0 ? a.like_median : null, med: a.median > 0 ? a.median : null };
  }
  function amaNaermest(r) {
    var t = amaTall(r), best = null;
    KILDER.forEach(function (k) { var v = t[k[0]]; if (!(v > 0) || !(r.bud > 0)) return; var d = Math.abs(r.bud - v); if (best == null || d < best.d) best = { k: k[0], d: d }; });
    return best ? best.k : null;
  }
  function agentMotAuksjon(R) {
    var td = 'padding:6px 8px;border-bottom:1px solid rgba(0,66,37,0.06);white-space:nowrap;text-align:right';
    var th = 'padding:6px 8px;font-size:11px;color:#667A72;font-weight:700;border-bottom:1px solid rgba(0,66,37,0.15);text-align:right;white-space:nowrap';
    var L = function (x) { return x.replace('right', 'left'); };
    var med = R.filter(function (r) { return r.auk; });
    var harTall = function (r) { var t = amaTall(r); return t.lik || t.med; };
    var ferdig = med.filter(function (r) { return r.bud > 0 && harTall(r); });
    var folges = med.filter(function (r) { return !(r.bud > 0) && (r.bestilt || r.mottatt) && ['returned', 'rejected', 'sold'].indexOf(r.liste) < 0; });
    var navn = { agent: 'Agenten', lik: 'Like biler', med: 'Like og nære' };
    var auk = function (v, n) { return v ? kr(v) + ' <span style="font-size:10px;color:#667A72">(' + n + ')</span>' : '<span style="color:#9AA39C">–</span>'; };
    var h = '<div class="section-label" id="ama-topp">Agent mot auksjon</div>';
    h += '<div style="margin:0 0 12px;font-size:13px;color:#333;line-height:1.6">Hvem traff nærmest det forhandleren faktisk bød: agentens forventede bud, eller det like biler ble solgt for på auksjonen? ' +
      '<b>' + med.length + '</b> biler har auksjonstall lagret · <b>' + folges.length + '</b> er bestilt eller mottatt og venter på auksjon · <b>' + ferdig.length + '</b> har fått bud.</div>';
    if (!ferdig.length) {
      h += '<div class="table-card ama-tom" style="margin-bottom:16px;padding:14px 18px;font-size:13px;color:#667A72">Ingen biler med både auksjonstall og bud ennå. Auksjonstallene lagres per bil fra 30.11.2026, mens bilen står på QA send. Lista fylles når de første av dem har vært på auksjon.</div>';
    } else {
      var sum = KILDER.map(function (k) {
        var p = ferdig.map(function (r) { return pst(r.bud, amaTall(r)[k[0]]); }).filter(function (v) { return v != null; });
        var inn = p.filter(function (v) { return Math.abs(v) <= 10; }).length, vant = ferdig.filter(function (r) { return amaNaermest(r) === k[0]; }).length;
        return '<tr><td style="' + L(td) + ';font-weight:700">' + k[1] + '</td><td style="' + td + '">' + p.length + '</td><td style="' + td + ';font-weight:700">' + vant + '</td><td style="' + td + '">' + fpst(median(p)) + '</td><td style="' + td + '">' +
          fpst(p.length ? median(p.map(Math.abs)) : null).replace('+', '') + '</td><td style="' + td + '">' + (p.length ? Math.round(inn / p.length * 100) + ' %' : '–') + '</td></tr>';
      }).join('');
      h += '<div class="table-card ama-sum" style="margin-bottom:16px"><div style="padding:8px 12px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="' + L(th) + '">Hvem</th><th style="' + th + '">Biler med tall</th><th style="' + th + '">Nærmest på</th><th style="' + th + '">Median avvik</th><th style="' + th + '">Typisk bom</th><th style="' + th + '">Innen ±10 %</th></tr></thead><tbody>' + sum + '</tbody></table></div>' +
        '<div style="padding:0 18px 12px;font-size:11px;color:#667A72">Avvik = (faktisk bud ÷ tallet) − 1. Positivt = forhandleren ga mer. Typisk bom = median av avviket uten fortegn. Alle tall er forhandlerens bud, før Peasy-avgift.</div></div>';
      var rader = ferdig.map(function (r) {
        var t = amaTall(r), a = r.auk, n = amaNaermest(r), man = r.forv_brukt > 0 && t.agent > 0 && Math.abs(r.forv_brukt / t.agent - 1) > 0.01; /* prisen som ble brukt ga et annet forventet bud enn agentens */
        var tk = r.takst ? [[r.takst.hoy, 'høy'], [r.takst.middels, 'middels'], [r.takst.lav, 'lav']].filter(function (x) { return x[0] > 0; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(' · ') || 'ingen funn' : '–';
        return '<tr><td style="' + L(td) + ';font-family:monospace;font-weight:700">' + esc(r.regnr) + '</td><td style="' + L(td) + '">' + esc(r.bil) + '</td>' +
          '<td style="' + td + '">' + kr(t.agent) + (man ? ' <span style="font-size:10px;color:#8A6D10" title="Prisen som ble brukt i QA (manuell pris eller antatt bud) ga dette forventede budet">brukt ' + kr(r.forv_brukt) + '</span>' : '') + '</td>' +
          '<td style="' + td + '">' + auk(t.lik, a.n_like) + '</td><td style="' + td + '">' + auk(t.med, (a.n_like || 0) + (a.n_naere || 0)) + '</td>' +
          '<td style="' + td + ';font-weight:700">' + kr(r.bud) + '</td><td style="' + td + '">' + fpst(pst(r.bud, t.agent)) + '</td><td style="' + td + '">' + fpst(pst(r.bud, t.lik)) + '</td><td style="' + td + '">' + fpst(pst(r.bud, t.med)) + '</td>' +
          '<td style="' + L(td) + ';font-weight:700">' + esc(navn[n] || '–') + '</td><td style="' + L(td) + '">' + esc(tk) + '</td></tr>';
      }).join('');
      h += '<div class="table-card ama-biler" style="margin-bottom:16px"><div style="padding:8px 12px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        ['Regnr', 'Bil', 'Agenten', 'Like biler', 'Like og nære', 'Bud', 'Agent avvik', 'Like avvik', 'Nære avvik', 'Nærmest', 'Takstfunn'].map(function (x, i) { return '<th style="' + (i < 2 || i > 8 ? L(th) : th) + '">' + x + '</th>'; }).join('') +
        '</tr></thead><tbody>' + rader + '</tbody></table></div><div style="padding:0 18px 12px;font-size:11px;color:#667A72">Agenten = forventet bud fra fossefallet på FSD/BM sin pris. Tallet i parentes er antall auksjonsbiler bak medianen. Takstfunn = antall funn per kostnadsnivå i takstutdraget.</div></div>';
    }
    if (folges.length) {
      var fr = folges.map(function (r) {
        var t = amaTall(r), a = r.auk;
        return '<tr><td style="' + L(td) + ';font-family:monospace;font-weight:700">' + esc(r.regnr) + '</td><td style="' + L(td) + '">' + esc(r.bil) + '</td><td style="' + L(td) + '">' + esc(STATUS[r.liste] || r.liste || '') + '</td>' +
          '<td style="' + td + '">' + kr(t.agent) + '</td><td style="' + td + '">' + auk(t.lik, a.n_like) + '</td><td style="' + td + '">' + auk(t.med, (a.n_like || 0) + (a.n_naere || 0)) + '</td><td style="' + td + '">' + (r.lav ? kr(r.lav) + '–' + kr(r.hoy) : '–') + '</td></tr>';
      }).join('');
      h += '<div class="table-card ama-folges" style="margin-bottom:16px"><div style="padding:10px 18px 0;font-size:12px;font-weight:700;color:#004225">Følges nå: bestilt eller mottatt, venter på auksjon</div><div style="padding:8px 12px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        ['Regnr', 'Bil', 'Status', 'Agenten', 'Like biler', 'Like og nære', 'ERP lav–høy'].map(function (x, i) { return '<th style="' + (i < 3 ? L(th) : th) + '">' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + fr + '</tbody></table></div></div>';
    }
    return h;
  }
  window.FSDBUD_AMA = { tall: amaTall, naermest: amaNaermest };
  function render() {
    var root = document.getElementById('fsdbud-root'); if (!root) return;
    root.innerHTML = '<div style="padding:20px;color:#667A72">Laster …</div>';
    fetch('fsd-bm-bud.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) { root.innerHTML = '<div style="padding:20px;color:#A8221C">Fant ikke fsd-bm-bud.json.</div>'; return; }
      var R = d.rader || [], mb = R.filter(function (r) { return r.bud > 0; }); /* c658: bare forhandlerbud > 0 */
      var tell = {}; R.forEach(function (r) { var k = STATUS[r.liste] || r.liste || '?'; tell[k] = (tell[k] || 0) + 1; });
      var td = 'padding:6px 8px;border-bottom:1px solid rgba(0,66,37,0.06);white-space:nowrap;text-align:right';
      var th = 'padding:6px 8px;font-size:11px;color:#667A72;font-weight:700;border-bottom:1px solid rgba(0,66,37,0.15);text-align:right;white-space:nowrap';
      var h = '<div class="section-label">FSD og BM mot faktisk bud</div>';
      h += '<div style="margin:0 0 14px;font-size:13px;color:#333;line-height:1.6"><b>' + R.length + '</b> biler priset av FSD/BM siden 13.10 · <b>' + mb.length + '</b> med bud fra forhandlerne. ' +
        Object.keys(tell).map(function (k) { return esc(k) + ' ' + tell[k]; }).join(' · ') + '</div>';
      h += agentMotAuksjon(R); /* c755 */
      if (mb.length) {
        var tre = [['Prisen som ble brukt', 'forv_brukt'], ['FSD', 'forv_fsd'], ['BM', 'forv_bm']].map(function (x) {
          var p = mb.map(function (r) { return pst(r.bud, r[x[1]]); }); var inn = p.filter(function (v) { return v != null && Math.abs(v) <= 10; }).length, n = p.filter(function (v) { return v != null; }).length;
          return '<tr><td style="' + td.replace('right', 'left') + ';font-weight:700">' + x[0] + '</td><td style="' + td + '">' + n + '</td><td style="' + td + '">' + fpst(median(p)) + '</td><td style="' + td + '">' + (n ? Math.round(inn / n * 100) + ' %' : '–') + '</td></tr>';
        }).join('');
        h += '<div class="table-card" style="margin-bottom:16px"><div style="padding:8px 12px"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="' + th.replace('right', 'left') + '">Bud mot forventet bud</th><th style="' + th + '">Biler</th><th style="' + th + '">Median avvik</th><th style="' + th + '">Innen ±10 %</th></tr></thead><tbody>' + tre + '</tbody></table></div>' +
          '<div style="padding:0 18px 12px;font-size:11px;color:#667A72">Avvik = (faktisk bud ÷ forventet bud fra fossefallet) − 1. Positivt = forhandlerne ga mer enn ventet.</div></div>';
        var prof = ['A', 'B', 'O'].map(function (p) { var x = R.filter(function (r) { return r.profil === p; }); var ja = x.filter(function (r) { return r.bud_akseptert; }).length, nei = x.filter(function (r) { return r.bud_avvist && !r.bud_akseptert; }).length;
          return '<tr><td style="' + td.replace('right', 'left') + ';font-weight:700">' + (p === 'O' ? 'Ordna' : p) + '</td><td style="' + td + '">' + x.length + '</td><td style="' + td + '">' + ja + '</td><td style="' + td + '">' + nei + '</td><td style="' + td + '">' + (ja + nei ? Math.round(ja / (ja + nei) * 100) + ' %' : '–') + '</td></tr>'; }).join('');
        h += '<div class="table-card" style="margin-bottom:16px"><div style="padding:8px 12px"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="' + th.replace('right', 'left') + '">Profil</th><th style="' + th + '">Biler</th><th style="' + th + '">Bud akseptert</th><th style="' + th + '">Bud avvist</th><th style="' + th + '">Bud-aksept</th></tr></thead><tbody>' + prof + '</tbody></table></div></div>';
      } else {
        h += '<div class="table-card" style="margin-bottom:16px;padding:14px 18px;font-size:13px;color:#667A72">Ingen bud ennå. Sammenligningen fylles automatisk når de første bilene har vært på auksjon.</div>';
      }
      var rows = mb.map(function (r) { /* c659: tabellen viser bare biler med forhandlerbud > 0 */
        var stopp = r.stopp && !r.pris_brukt;
        return '<tr' + (stopp ? ' style="color:#8A948F"' : '') + '><td style="' + td.replace('right', 'left') + ';font-family:monospace;font-weight:700">' + esc(r.regnr) + '</td><td style="' + td.replace('right', 'left') + '">' + esc(r.bil) + '</td><td style="' + td + '">' + kr(r.km) + '</td><td style="' + td + '">' + esc(r.profil === 'O' ? 'Ordna' : r.profil) + '</td>' +
          '<td style="' + td + '">' + kr(r.fsd) + '</td><td style="' + td + '">' + kr(r.bm) + '</td><td style="' + td + ';font-weight:700">' + (stopp ? 'stoppet' : kr(r.pris_brukt) + (r.pris_kilde && r.pris_kilde !== 'fsd/bm' ? ' <span style="font-size:10px;color:#667A72">' + esc(r.pris_kilde) + '</span>' : '')) + '</td>' +
          '<td style="' + td + '">' + (r.lav ? kr(r.lav) + '–' + kr(r.hoy) : '–') + '</td><td style="' + td.replace('right', 'left') + '">' + esc(STATUS[r.liste] || r.liste || '') + '</td>' +
          '<td style="' + td + ';font-weight:700">' + kr(r.bud) + '</td><td style="' + td + '">' + kr(r.forv_brukt) + '</td><td style="' + td + '">' + fpst(pst(r.bud, r.forv_brukt)) + '</td></tr>';
      }).join('');
      h += '<div class="table-card"><div style="padding:8px 12px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        ['Regnr', 'Bil', 'Km', 'Profil', 'FSD', 'BM', 'Brukt pris', 'ERP lav–høy', 'Status', 'Bud', 'Forventet bud', 'Avvik'].map(function (t, i) { return '<th style="' + (i < 2 || i === 8 ? th.replace('right', 'left') : th) + '">' + t + '</th>'; }).join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table></div><div style="padding:0 18px 12px;font-size:11px;color:#667A72">Brukt pris = Mid fra FSD og BM, eller manuell pris / antatt bud i QA. Grå = stoppet uten manuell pris. Oppdatert ' + esc(String(d.bygget).slice(0, 16).replace('T', ' ')) + ' UTC.</div></div>';
      root.innerHTML = h;
    }).catch(function (e) { root.innerHTML = '<div style="padding:20px;color:#A8221C">Feil: ' + esc(e.message) + '</div>'; });
  }
  window.FSDBUD = { render: render };
})();
