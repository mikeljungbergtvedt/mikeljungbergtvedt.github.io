/* Peasy Pulse — fanen «Omregistrert», c770 (Mike 7.12.2026: «kan vi sjekke om noen av bilene er omregistrert etter de ble priset av oss
   som en rutine?» og «det er kun live biler på liste 4 som skal vises»).
   Leser omregistrert.json: en daglig sjekk mot Vegvesen av bilene på liste 4 (venter på at kunden godtar estimatet). Den lages i det nye
   systemet (peasy-api) og har bare internnummer, datoer og tall.
   Fanen henter liste 4 direkte når den åpnes, og viser bare funn for biler som står på liste 4 akkurat da. Skilt, bil, km og estimat
   kommer fra den ferske lista. Bare visning: ingenting sendes, og ingen biler avvises herfra. */
(function (root) {
  var KILDE = { peasy: 'Peasy', ordna: 'Ordna', driveno: 'Drive.no', autodb: 'AutoDB' };
  var GRUPPER = [
    ['byttet_eier', 'Byttet eier', 'Ny eier fra', 'Nåværende eier registrerte bilen etter at vi sendte estimatet. Bilen er solgt til noen andre.'],
    ['avregistrert', 'Avregistrert', 'Avregistrert', 'Skiltene er levert inn etter at vi sendte estimatet. Bilen kan være solgt, vraket, eksportert eller satt bort.'],
    ['usikker', 'Usikre', 'Registrert på nytt', 'Bilen er registrert på nytt etter at vi sendte estimatet. Det kan være samme eier.']
  ];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function kr(n) { n = Number(n); return n > 0 ? String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '–'; }
  function fd(s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : '–'; }
  function tid(iso) {
    try { var d = new Date(iso), o = { timeZone: 'Europe/Oslo' };
      return d.toLocaleDateString('nb-NO', Object.assign({ day: '2-digit', month: '2-digit' }, o)).replace(/\.$/, '') + ' kl. ' + d.toLocaleTimeString('nb-NO', Object.assign({ hour: '2-digit', minute: '2-digit' }, o)).replace('.', ':');
    } catch (e) { return String(iso || ''); }
  }

  /* fil = omregistrert.json. live = bilene på liste 4 akkurat nå. Bare funn for biler som fortsatt står på lista kommer med.
     borte = funn som ikke vises fordi bilen har forlatt liste 4. */
  function bygg(fil, live) {
    var paa = {};
    (live || []).forEach(function (b) { if (b && b.id != null) paa[String(b.id)] = b; });
    var rader = [], borte = 0;
    ((fil && fil.funn) || []).forEach(function (f) {
      var b = paa[String(f.id)];
      if (!b) { borte++; return; }
      rader.push({ id: f.id, type: f.type, kilde: f.kilde, priset: f.priset, dato: f.dato, dager_etter: f.dager_etter,
        regnr: b.registration_number || '', bil: [b.manufacturer, b.model, b.model_year].filter(Boolean).join(' '), km: b.mileage, lav: b.price_final_min, hoy: b.price_final_max });
    });
    return { rader: rader, borte: borte };
  }

  /* Hele liste 4, side for side (Minien gir høyst 100 per side). */
  function hentListe4() {
    var base = (typeof PA_MINI_BASE !== 'undefined' ? PA_MINI_BASE : '') + '/list/order_delivery';
    var hode = { headers: { 'X-QA-Enhet': (typeof paEnhet === 'function' ? paEnhet() : '') }, cache: 'no-store' };
    var alle = [];
    function side(n) {
      return fetch(base + '?per_page=100&page=' + n + '&t=' + Date.now(), hode).then(function (r) {
        if (!r.ok) throw new Error('liste 4 svarte ' + r.status);
        return r.json();
      }).then(function (j) {
        if (!j || !Array.isArray(j.biler)) throw new Error('uventet svar');
        alle = alle.concat(j.biler);
        var siste = Number(j.last_page) || (j.biler.length === 100 ? n + 1 : n);
        return n < siste && n < 20 && j.biler.length ? side(n + 1) : alle;
      });
    }
    return side(1);
  }

  function tabell(gr, rader) {
    var th = 'padding:6px 8px;font-size:11px;color:#667A72;font-weight:700;border-bottom:1px solid rgba(0,66,37,0.15);white-space:nowrap;text-align:';
    var td = 'padding:6px 8px;border-bottom:1px solid rgba(0,66,37,0.06);white-space:nowrap;text-align:';
    var hoder = [['Regnr', 'left'], ['Internnr', 'left'], ['Bil', 'left'], ['Km', 'right'], ['Kilde', 'left'], ['Estimat', 'right'], ['Estimat sendt', 'left'], [gr[2], 'left'], ['Dager etter', 'right']];
    var h = '<div class="table-card" style="margin-bottom:16px"><div style="padding:14px 18px 2px"><div style="font-size:15px;font-weight:800;color:#004225">' + esc(gr[1]) + ' (' + rader.length + ')</div>' +
      '<div style="font-size:12px;color:#667A72;margin-top:2px">' + esc(gr[3]) + '</div></div><div style="padding:8px 12px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>' +
      hoder.map(function (x) { return '<th style="' + th + x[1] + '">' + esc(x[0]) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rader.forEach(function (r) {
      h += '<tr data-omreg-id="' + esc(r.id) + '"><td style="' + td + 'left;font-family:monospace;font-weight:700">' + esc(r.regnr) + '</td><td style="' + td + 'left">' + esc(r.id) + '</td><td style="' + td + 'left">' + esc(r.bil) + '</td>' +
        '<td style="' + td + 'right">' + kr(r.km) + '</td><td style="' + td + 'left">' + esc(KILDE[r.kilde] || r.kilde || '') + '</td>' +
        '<td style="' + td + 'right">' + (Number(r.lav) > 0 ? kr(r.lav) + '–' + kr(r.hoy) : '–') + '</td><td style="' + td + 'left">' + fd(r.priset) + '</td>' +
        '<td style="' + td + 'left;font-weight:700">' + fd(r.dato) + '</td><td style="' + td + 'right">' + esc(r.dager_etter == null ? '–' : r.dager_etter) + '</td></tr>';
    });
    return h + '</tbody></table></div></div>';
  }

  function html(fil, live, naa) {
    var res = bygg(fil, live);
    var h = '<div style="max-width:1200px;margin:0 auto"><div style="font-size:20px;font-weight:900;color:#004225;margin-bottom:4px">Omregistrert etter prising</div>' +
      '<div style="font-size:13px;color:#445;line-height:1.5;margin-bottom:14px">Biler på liste 4 som har byttet eier eller er avregistrert etter at vi sendte estimatet. ' +
      'Sjekket mot Vegvesen ' + esc(tid(fil.kjort)) + ' (' + esc(fil.sjekket) + ' biler). Bare biler som står på liste 4 akkurat nå, vises.</div>';
    if ((naa || Date.now()) - Date.parse(fil.kjort) > 36 * 3600e3) h += '<div id="omreg-gammel" style="margin-bottom:14px;padding:10px 14px;border-radius:10px;background:#FFF4E5;border:1px solid #F0C27B;color:#7A4B00;font-size:13px">Sjekken er eldre enn ett døgn. Den skal kjøre hver morgen.</div>';
    if (!res.rader.length) h += '<div class="table-card" id="omreg-ingen" style="padding:16px 18px;font-size:14px;color:#2E7D32;font-weight:700">Ingen biler på liste 4 har byttet eier eller er avregistrert etter prising.</div>';
    GRUPPER.forEach(function (gr) {
      var x = res.rader.filter(function (r) { return r.type === gr[0]; });
      if (x.length) h += tabell(gr, x);
    });
    h += '<div id="omreg-fot" style="font-size:12px;color:#667A72;line-height:1.5">Vegvesen sier ikke hvem den nye eieren er, så vi ser ikke om bilen gikk til forhandler eller privat. ' +
      'Dager etter = dager fra estimatet ble sendt. For Ordna-biler regnes det fra dagen estimatet ble laget.' +
      (res.borte ? ' ' + res.borte + ' funn vises ikke fordi bilen ikke lenger står på liste 4.' : '') +
      (fil.ikke_svar ? ' Vegvesen svarte ikke for ' + esc(fil.ikke_svar) + ' biler.' : '') + '</div></div>';
    return h;
  }

  function melding(tekst, farge) {
    return '<div style="max-width:1200px;margin:0 auto"><div class="table-card" id="omreg-melding" style="padding:16px 18px;font-size:14px;color:' + (farge || '#445') + '">' + esc(tekst) +
      ' <button type="button" onclick="OMREG.render()" style="margin-left:8px;padding:4px 10px;border-radius:8px;border:1px solid rgba(0,66,37,0.3);background:#fff;color:#004225;font-size:12px;cursor:pointer">Prøv igjen</button></div></div>';
  }

  function render() {
    var rot = document.getElementById('omreg-root');
    if (!rot) return;
    rot.innerHTML = '<div style="padding:20px;color:#667A72;font-size:13px">Henter liste 4 …</div>';
    var fil = fetch('omregistrert.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    var live = hentListe4().then(function (b) { return { biler: b }; }).catch(function () { return null; });
    return Promise.all([fil, live]).then(function (pr) {
      if (!pr[0] || !Array.isArray(pr[0].funn)) { rot.innerHTML = melding('Ingen sjekk er lagt ut ennå.'); return; }
      /* Uten fersk liste 4 vet vi ikke hvilke biler som fortsatt står der. Da vises ingen biler. */
      if (!pr[1]) { rot.innerHTML = melding('Får ikke kontakt med Minien herfra, så liste 4 kan ikke hentes nå. Ingen biler vises før den er hentet.', '#A8221C'); return; }
      rot.innerHTML = html(pr[0], pr[1].biler);
    });
  }

  root.OMREG = { bygg: bygg, html: html, render: render, hentListe4: hentListe4 };
})(typeof window !== 'undefined' ? window : globalThis);
