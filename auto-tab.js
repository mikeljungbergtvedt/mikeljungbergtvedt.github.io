/* Peasy Pulse — Auto-fane (skygge). Leser auto-score.json (Mini: auto-score.js). Sender ingenting. */
(function () {
  // c779 (Mike 14.12: ja til rangerte tvillinger): «Solgt på auksjon» viser den nye lista fra Minien (v20.341, a.andre): «Annet karosseri» og «Avviker»
  //   med hva som avviker og hva som er ukjent per rad, rangnummer, «N mnd» på salg eldre enn 90 dager, og hva medianen bygger på
  //   (like, like + annet karosseri, eller like og nære). Vinduet (90, 180 eller 365 dager) står i overskriften. Uten a.andre er kortet som før. Bare visning.
  // c774 (Mike 10.12): 0,95-taket fra kundens egen Finn-annonse heter «Tak (0,95 × annonse)» i stedet for «Høyeste Finn-pris», og linjen under sier «Mid er kappet til 0,95 × annonseprisen (annonse → tak)». Bare visning.
  // c773 (Mike 09.12): er kundens Finn-annonse en auksjonsannonse (Retrade, «Auksjon: …»), står det på kortet: «Auksjonsannonse på Finn … Auksjon, gir ikke tak på Finn-prisen».
  //       Minien (v20.332) merker annonsen med egen_annonse.auksjon og setter da ikke noe 0,95-tak. Uten merket er kortet som før.
  // c572: skjul gamle auto-tellere («populert», «Kokker») og bytt IDENT/COMPS med tvillingene FSD og Benchmark brukte (Mike 13.10).
  // c720 (Mike 18.11): CSS-en (qa572-css) ligger nå i <head> i peasy-pulse.html, så den gjelder fra første tegning av QA-kortet.
  // c686 (05.11): merke, modell og årsmodell først i QA-kortets header, før FSD/Bench.
  // c760 (02.12): drivstoff fra car.info i samme header, etter årsmodell.
  // c761 (02.12): auksjonstabellen lenker bare til ERP-bilen (liste 8 / paErpHref / internnr). Ingen Autoringen-reserve; uten id: ingen lenke.
  // c764 (02.12): når alder_sperre / «Få tvillinger – pris manuelt» låser Send, forhåndsutfylles Finn-pris med agent.mid_anker
  // (fossefall-topp). «Godkjenn» lagrer via /qa/anker og kjører samme Send-løp i ett klikk. Ingen autosend. Tallet kan endres før klikk.
  // c763 (02.12): kolonnen «Takst» i auksjonstabellen: ikon (normal / dårligere enn normalt / ukjent) fra r.takst (Mini v20.292). Bare visning.
  // c762 (02.12): lenken i auksjonstabellen er ERP-bilen på https://biladministrasjon.no/cars/{id} (final_estimate/{id} ga «No query results for model DriveNoCar»).
  // c685 (04.11): heftelser fra Brreg (auto-score.json: b.brreg.status ok|feil|mangler). Feil → rød merking på kortet og Send sperret. Funn vises ikke.
  // c606 (Mike 16.10): stopp fra FSD eller BM behandles likt (ingen pris skrives, kortet viser stoppet og grunnen).
  function auStopp(ag) { return QaGronn.stopp(ag); }
  function auStoppHvem(ag) { var f = ag && ag.fsd && ag.fsd.stopp, b = ag && ag.benchmark && ag.benchmark.stopp; return f && b ? 'FSD og BM' : f ? 'FSD' : b ? 'BM' : ''; }
  // c635 (Mike 21.10): én stopptekst, FSD først, BM bare hvis FSD mangler. Vises bare i den røde stopp-boksen.
  function auStoppGrunn(ag) { var f = ag && ag.fsd && ag.fsd.stopp ? (ag.fsd.stopp_grunn || '') : '', b = ag && ag.benchmark && ag.benchmark.stopp ? (ag.benchmark.stopp_grunn || '') : ''; return String(f || b || 'Stoppet').trim(); }
  // c6xx (Mike 17.10): avvis = reparasjonsobjekt. tvil = priset, gul stripe, Send IKKE låst.
  // c689 (Mike 05.11): avvis kan overstyres med manuell Finn-pris eller antatt bud — samme vei som stopp.
  // c692 (Mike 05.11): avvis er bare rødt varsel. Sperrer aldri SEND og sperrer aldri Sett Finn-pris / Antatt bud. QA bestemmer.
  function auAvvis(ag) { return QaGronn.avvis(ag); }
  function auAvvisGrunn(ag) { var r = []; if (ag && ag.fsd && ag.fsd.avvis) r.push('FSD: ' + (ag.fsd.avvis_grunn || 'reparasjonsobjekt')); if (ag && ag.benchmark && ag.benchmark.avvis) r.push('BM: ' + (ag.benchmark.avvis_grunn || 'reparasjonsobjekt')); return r.join(' · '); }
  function auErManuell(ag, b) {
    var lokal = window._qaManuell && window._qaManuell[String((b && b.id) || '')];
    if (lokal && Date.now() - lokal.t < 15 * 60000 && lokal.dLav > 0) return true;
    return !!(ag && ag.pris_kilde && /^(manuell|bud)$/.test(ag.pris_kilde.kilde || '') && b && b.erp_lav);
  }
  function auTvil(ag) { return QaGronn.tvil(ag); }
  // c578: Send er låst til FSD har priset bilen (ikke stoppet) og pris er skrevet til ERP (Mike 13.10).
  function auSendLaas(c, b) {
    var ag = b.agent;
    var manuell = auErManuell(ag, b); // c597/c604/c689: manuell | bud | _qaManuell (15 min)
    // Manuell Finn-pris (skrevet til ERP) låser alltid opp, også når FSD har stoppet bilen.
    // c692: agent.avvis er aldri en SEND-lås. Uten pris i ERP gjelder samme vent som andre biler, til QA setter Finn-pris / antatt bud.
    var grunn = manuell ? '' : !ag ? 'Venter på FSD og Benchmark' : auStopp(ag) ? (auStoppHvem(ag) + ' har stoppet bilen. Sett Finn-pris manuelt.') : (ag.erp && ag.erp.tidligere_avvist) ? ('Tidligere avvist av kunden – Mike avgjør. ' + (ag.erp.grunn || '')) : !(ag.erp && ag.erp.skrevet) ? 'Pris er ikke skrevet til ERP ennå' : ''; // c616
    /* c602 (Mike 15.10): manuelt priset i QA (Sett Finn-pris / Antatt bud) og ERP har lav/høy → SEND nede (og oppe) er aktiv,
       også når det gamle kortet har låst knappen («Fossefall mangler», «Ingen utpris», «Venter på …»). Ikke ved sendt, km-sperre,
       auksjonstreff, samlebil eller utenfor scope. */
    if (manuell) {
      /* c718: km_sperre (tvillinger uten km) låser ikke opp SEND, heller ikke etter manuell pris. Anker og bud er urørt. */
      var kmSperreAktiv = !!(b.km_sperre && b.km_sperre.aktiv === true) || !!(b.agent && b.agent.km_sperre && b.agent.km_sperre.aktiv === true);
      var hard = kmSperreAktiv || c.querySelector('.qa-auksjon-ok, .qa-samler-avvis') || /UTENFOR SCOPE|Innhent km|✅ Sendt/.test(c.innerText || '');
      var bunn = c.querySelector('.qa-send-btn');
      if (!hard && !bunn) {
        var div = [].filter.call(c.querySelectorAll('div'), function (d) { return d.children.length === 0 && /^Ingen utpris/.test((d.textContent || '').trim()); })[0];
        if (div) { bunn = document.createElement('button'); bunn.type = 'button'; bunn.className = 'qa-send-btn'; div.parentNode.replaceChild(bunn, div); }
      }
      if (!hard && bunn && (bunn.disabled || !bunn.dataset.regnr) && bunn.getAttribute('data-manuell') !== '1') {
        var arm = String(b.arm || 'A').toUpperCase(), who = arm === 'ORDNA' ? 'ORDNA' : arm;
        bunn.setAttribute('data-manuell', '1'); bunn.disabled = false; bunn.removeAttribute('disabled'); bunn.removeAttribute('data-laast');
        bunn.dataset.key = b.regnr + '__' + b.id; bunn.dataset.regnr = b.regnr; bunn.dataset.erpid = String(b.id); bunn.dataset.km = String(b.km || 0);
        bunn.textContent = '📤 SEND ' + who; bunn.title = 'Manuelt priset i QA';
        bunn.style.cssText = 'flex:1;min-width:100px;padding:10px 12px;background:' + (arm === 'ORDNA' ? '#E65100' : arm === 'B' ? '#1B5E20' : '#6A1B9A') + ';color:#fff;border:0;border-radius:6px;font-weight:600;font-size:13px;cursor:pointer;';
        bunn.onclick = function () { if (typeof window.qaSend === 'function') window.qaSend(bunn); };
      }
    }
    var brFeil = !!(b.brreg && b.brreg.status === 'feil');
    if (brFeil) grunn = 'Heftelser: Brreg-oppslaget feilet. Trykk Sett pris på nytt for et nytt oppslag.';
    var brBoks = c.querySelector('.au-brreg-feil');
    if (brFeil) {
      if (!brBoks) {
        brBoks = document.createElement('div'); brBoks.className = 'au-brreg-feil';
        brBoks.style.cssText = 'margin:6px 0;padding:6px 10px;border-radius:6px;background:#F8E6E1;border-left:4px solid #B8452F;color:#8B2A1A;font-size:13px;font-weight:600';
        var hodeB = c.querySelector('.au-hode') || c.querySelector('.au-enighet');
        if (hodeB && hodeB.parentNode) hodeB.parentNode.insertBefore(brBoks, hodeB.nextSibling); else c.insertBefore(brBoks, c.firstChild);
      }
      var brT = '⚠ Heftelser: Brreg-oppslaget feilet' + (b.brreg.tekst ? ' (' + b.brreg.tekst + ')' : '') + ' – Send er sperret. Trykk Sett pris på nytt.';
      if (brBoks.textContent !== brT) brBoks.textContent = brT;
    } else if (brBoks) brBoks.remove();
    [].forEach.call(c.querySelectorAll('.qa-send-btn, .au-send-topp'), function (k) {
      if (grunn) { if (!k.disabled || k.getAttribute('data-laast') !== '1') { k.disabled = true; k.setAttribute('data-laast', '1'); k.style.opacity = '.4'; k.style.cursor = 'not-allowed'; k.title = grunn; } }
      else if (k.getAttribute('data-laast') === '1' && !k.getAttribute('data-km-sperre')) { k.removeAttribute('data-laast'); k.disabled = false; k.style.opacity = ''; k.style.cursor = ''; k.title = ''; }
    });
    /* c692: rødt varsel (badge), ikke lås. Knappetekst og disabled røres ikke av avvis. */
    if (auAvvis(ag)) {
      [].forEach.call(c.querySelectorAll('div'), function (d) {
        if (d.closest('.qa-send-btn, .au-send-topp, button')) return;
        if (d.children.length || !/border-radius:\s*6px/.test(d.getAttribute('style') || '') || !/color:\s*#fff/i.test(d.getAttribute('style') || '')) return;
        if (!/(VENTER ERP|PRIS MANUELT|QA|SEND|AVVIST)\s*$/.test((d.textContent || '').trim())) return;
        if (d.textContent !== '⛔ AVVIST') { d.textContent = '⛔ AVVIST'; d.title = 'Reparasjonsobjekt. QA bestemmer — avvis sperrer ikke SEND.'; d.style.background = '#B8452F'; }
      });
    }
    /* c689: Finn-pris / Antatt bud skal alltid kunne brukes, også når bilen er merket avvist. */
    [].forEach.call(c.querySelectorAll('.qa-anker-input, .qa-bud-input, .qa-anker-btn, .qa-bud-btn'), function (el) {
      el.disabled = false; el.removeAttribute('disabled'); el.readOnly = false; el.style.opacity = ''; el.style.pointerEvents = '';
    });
    auKmSperreSend(c, b); /* c718: etter anker/bud, så de ikke blir med i sperren */
    auMpKnapp(c, b); /* c725 */
    auGodkjennFyll(c, b); /* c764 */
    var tp = c.querySelector('.au-send-topp'), bn = c.querySelector('.qa-send-btn');
    if (tp && bn) {
      tp.disabled = bn.disabled;
      if (bn.getAttribute('data-km-sperre')) {
        tp.setAttribute('data-km-sperre', bn.getAttribute('data-km-sperre'));
        tp.title = bn.title || tp.title || '';
        tp.style.cursor = 'not-allowed';
        tp.style.opacity = '1';
      } else if (!bn.disabled) {
        tp.removeAttribute('data-km-sperre');
        tp.style.opacity = ''; tp.style.cursor = 'pointer'; tp.textContent = (bn.innerText || tp.textContent).trim(); tp.style.backgroundColor = getComputedStyle(bn).backgroundColor;
      }
    }
  }
  /* c718 (Mike 17.11): km_sperre.aktiv gråer Send (nede og oppe) og viser grunn. Anker, bud, ståtid, slett cache og ERP røres ikke.
     Feltet mangler eller aktiv er false: knappen oppfører seg som før. En 409 uten felt i auto-score blir stående til Mini sier aktiv false. */
  /* c719 (Mike 18.11): samme Send-sperre for tvillingenes alder (alder_sperre): ingen ferske tvillinger, eller flertallet over 3 mnd.
     Manuell pris (Sett pris eller Antatt bud) løfter alderssperren, også de første minuttene før Minien har bygget kortet på nytt.
     km_sperre går foran og løftes ikke av manuell pris (som i c718). */
  function auAlderSperreFra(b) {
    var a = (b && b.alder_sperre) || (b && b.agent && b.agent.alder_sperre) || null;
    if (!a || a.aktiv !== true) return null;
    return auErManuell(b && b.agent, b) ? null : a;
  }
  function auKmSperreFra(b) {
    var s = (b && b.km_sperre) || (b && b.agent && b.agent.km_sperre) || null;
    /* c732 (Mike 23.11): «priser jeg manuelt, skal alle sperrer fjernes». Manuell pris (Sett Finn-pris eller Antatt bud) løfter også km-sperren,
       med en gang, også før Minien har bygget kortet på nytt. Minien gjør det samme fra v20.240. */
    if (s && s.aktiv === true && !auErManuell(b && b.agent, b)) return s;
    /* c725 (Mike 20.11): sendt til manuell prising og ikke priset ennå. Manuell pris løfter den (qaMpSperre i peasy-pulse.html). */
    var mp = (b && typeof window.qaMpSperre === 'function') ? window.qaMpSperre(b.id, b) : null;
    return mp || auAlderSperreFra(b);
  }
  /* c725: knappen «Send til manuell prising» under Send. Mail går fra Minien til mottakerne i Innstillinger. Ingenting sendes til kunden. */
  function auMpKnapp(c, b) {
    /* Raden med Send, Slett cache, Åpne i ERP og ℹ️. Biler uten pris har ingen Send-knapp, men skal også kunne sendes til manuell prising. */
    var send = c.querySelector('.qa-send-btn') || c.querySelector('.qa-detail-btn'), rad = send && send.parentNode;
    if (!b || !rad || !rad.parentNode) return;
    var id = String(b.id), venter = !!(typeof window.qaMpSperre === 'function' && window.qaMpSperre(id, b));
    var boks = c.querySelector('.au-mp-boks');
    if (!boks) {
      boks = document.createElement('div');
      boks.className = 'au-mp-boks';
      boks.style.cssText = 'flex:0 0 auto;margin:8px 0 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px;min-width:0;max-width:100%';
      boks.innerHTML = '<button type="button" class="au-mp-knapp" style="padding:6px 12px;border-radius:6px;border:1px solid #004225;background:#fff;color:#004225;font-weight:600;font-size:12px;cursor:pointer;font-family:inherit"></button><span class="au-mp-melding" style="color:#5E6B62;min-width:0"></span>';
      rad.parentNode.insertBefore(boks, rad.nextSibling);
      boks.querySelector('.au-mp-knapp').onclick = function () { auMpSend(c, boks); };
    }
    boks.setAttribute('data-id', id); boks.setAttribute('data-regnr', String(b.regnr || '')); boks.setAttribute('data-venter', venter ? '1' : '');
    var k = boks.querySelector('.au-mp-knapp'), t = venter ? 'Send til manuell prising på nytt' : 'Send til manuell prising';
    if (!k.disabled && k.textContent !== t) k.textContent = t;
    k.title = venter ? 'Bilen venter på manuell pris. Trykk for å sende mailen en gang til.' : 'Sender mail til mottakerne i Innstillinger. Send sperres til noen har priset bilen.';
  }
  function auMpSend(c, boks) {
    var id = boks.getAttribute('data-id'), regnr = boks.getAttribute('data-regnr'), venter = boks.getAttribute('data-venter') === '1';
    var k = boks.querySelector('.au-mp-knapp'), m = boks.querySelector('.au-mp-melding');
    if (!confirm((venter ? 'Sende ' + regnr + ' til manuell prising en gang til?' : 'Sende ' + regnr + ' til manuell prising?') + '\n\nMottakerne i Innstillinger får mail. Send er sperret til noen har satt Finn-pris eller Antatt bud. Ingenting sendes til kunden.')) return;
    k.disabled = true; k.textContent = 'Sender …'; m.style.color = '#5E6B62'; m.textContent = '';
    var ferdig = function (tekst, feil) { k.disabled = false; k.textContent = ''; m.style.color = feil ? '#A8221C' : '#2F5E43'; m.textContent = tekst; try { auMerkQaKort(id); } catch (e) {} if (!k.textContent) k.textContent = 'Send til manuell prising'; };
    fetch(PA_MINI_BASE + '/qa/manuell-prising', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-QA-Enhet': (typeof paEnhet === 'function' ? paEnhet() : '') }, body: JSON.stringify({ internnr: id, regnr: regnr, paa_nytt: venter }), signal: AbortSignal.timeout(60000) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, st: r.status, j: j }; }); })
      .then(function (o) {
        if (o.ok && o.j && o.j.ok) {
          if (o.j.sperre && o.j.sperre.aktiv) window._mpVenter[id] = o.j.sperre;
          ferdig('Sendt til ' + o.j.sendt + ' mottaker' + (o.j.sendt === 1 ? '' : 'e') + (o.j.feilet ? ' (' + o.j.feilet + ' feilet)' : '') + '.', false);
        } else {
          var e = o.j && o.j.error;
          ferdig(o.st === 403 ? 'Bare enheter med full tilgang kan sende til manuell prising.' : e === 'ingen_mottakere' ? 'Ingen mottakere. Legg dem inn under Innstillinger.' : e === 'venter_allerede' ? 'Bilen venter allerede på manuell pris.' : e === 'mail_feilet' ? 'Mailen ble ikke sendt. Prøv igjen.' : o.st === 404 ? 'Minien har ikke denne funksjonen ennå.' : 'Feil: ' + (e || o.st), true);
        }
      }).catch(function () { ferdig('Får ikke kontakt med Minien.', true); });
  }
  function auKmSperreTekst(s) { return String((s && s.grunn) || (s && 'gamle' in s ? 'Tvillinger for gamle' : 'Tvillinger mangler km')); }
  function auErSendKnapp(k) {
    if (!k || k.classList.contains('l8-send')) return false;
    if (k.classList.contains('au-send-topp')) return true;
    if (k.getAttribute('data-km-sperre')) return true;
    return /SEND/i.test(k.textContent || '');
  }
  function auKmSperreSend(c, b) {
    var sperre = auKmSperreFra(b);
    var tekst = sperre ? auKmSperreTekst(sperre) : '';
    var linje = c.querySelector('.qa-km-sperre');
    if (sperre) {
      if (!linje) {
        linje = document.createElement('div');
        linje.className = 'qa-km-sperre';
        linje.style.cssText = 'flex:0 0 auto;margin:0 0 8px;padding:6px 10px;border-radius:6px;background:#FDECEA;border:1px solid #E57373;color:#A8221C;font-size:12px;font-weight:600;line-height:1.4';
        var bunn = c.querySelector('.qa-actions') || c.querySelector('.qa-send-btn');
        if (bunn && bunn.parentNode) bunn.parentNode.insertBefore(linje, bunn);
        else c.appendChild(linje);
      }
      if (linje.textContent !== tekst) linje.textContent = tekst;
      linje.title = tekst;
      [].forEach.call(c.querySelectorAll('.qa-send-btn, .au-send-topp'), function (k) {
        if (!auErSendKnapp(k)) return;
        k.disabled = true;
        k.setAttribute('data-km-sperre', '1');
        k.title = tekst;
        k.style.cursor = 'not-allowed';
      });
      return;
    }
    var harFelt = !!((b && b.km_sperre && typeof b.km_sperre.aktiv === 'boolean') || (b && b.agent && b.agent.km_sperre && typeof b.agent.km_sperre.aktiv === 'boolean') ||
      (b && b.alder_sperre && typeof b.alder_sperre.aktiv === 'boolean') || (b && b.agent && b.agent.alder_sperre && typeof b.agent.alder_sperre.aktiv === 'boolean') || /* c719 */
      (b && b.manuell_prising && typeof b.manuell_prising.aktiv === 'boolean')); /* c725 */
    var behold409 = false;
    [].forEach.call(c.querySelectorAll('.qa-send-btn[data-km-sperre], .au-send-topp[data-km-sperre]'), function (k) {
      if (!auErSendKnapp(k)) return;
      var fra409 = k.getAttribute('data-km-sperre') === '409';
      if (fra409 && !harFelt) { behold409 = true; return; }
      k.removeAttribute('data-km-sperre');
      var origTxt = k.getAttribute('data-send-txt');
      if (origTxt) { k.textContent = origTxt; k.removeAttribute('data-send-txt'); }
      if (k.getAttribute('data-laast') === '1') return;
      if (k.classList.contains('qa-send-btn') && !k.getAttribute('data-regnr') && k.getAttribute('data-manuell') !== '1') return;
      k.disabled = false;
      k.style.cursor = '';
      if (/Tvillinger mangler km|Tvillinger for gamle|Ingen ferske tvillinger|Send er sperret|Venter på manuell pris/.test(k.title || '')) k.title = '';
    });
    if (linje && !behold409) linje.remove();
  }
  /* c638 (Mike 22.10): «Manuelt endret» på kortet når prisen er satt for hånd (ERP-logg eller nettopp lagret),
     og «Lagret 330k – manuell» rett etter lagring til ny pris og fossefall er på kortet. */
  function auManuell(c, b) {
    var ag = b.agent || {}, m = window._qaManuell && window._qaManuell[String(b.id)];
    if (m && Date.now() - m.t > 15 * 60000) m = null;
    var pk = ag.pris_kilde && /^(manuell|bud)$/.test(ag.pris_kilde.kilde || '') ? ag.pris_kilde : null;
    var merke = c.querySelector('.au-manuelt');
    if (!(m || pk)) { if (merke) merke.remove(); var g0 = c.querySelector('.au-lagret'); if (g0) g0.remove(); return; }
    var kort = function (n) { return Math.round(Number(n) / 1000) + 'k'; };
    var til = m ? m.til : pk.til, kilde = m ? m.kilde : pk.kilde;
    if (!merke) { merke = document.createElement('div'); merke.className = 'au-manuelt'; merke.style.cssText = 'display:inline-block;margin:0 0 6px;padding:2px 9px;border-radius:999px;background:#FFF3E0;border:1px solid #F0B46A;color:#8A4B00;font-size:12px;font-weight:700'; var h = c.querySelector('.au-hode'); if (h && h.parentNode) h.parentNode.insertBefore(merke, h.nextSibling); else c.insertBefore(merke, c.firstChild); }
    var mt = '✎ Manuelt endret · Finn-pris ' + kort(til) + (kilde === 'bud' ? ' (fra antatt bud)' : '') + (pk && pk.tid && !m ? ' · ' + new Date(pk.tid).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
    if (merke.textContent !== mt) merke.textContent = mt;
    var g = c.querySelector('.au-lagret');
    if (m && m.lagret) {
      var ferdig = m.oppdatert || (Number(ag.mid_pris) === Number(m.til) && ag.mid_kilde === 'manuell');
      var gt = 'Lagret ' + kort(m.til) + ' – ' + (m.kilde === 'bud' ? 'fra antatt bud ' + kort(m.bud || 0) : 'manuell') + ' · ERP Lav–høy ' + auKr(m.dLav) + '–' + auKr(m.dHoy) + (ferdig ? ' · fossefall oppdatert' : ' · oppdaterer fossefall …');
      if (!g) { g = document.createElement('div'); g.className = 'au-lagret'; g.style.cssText = 'margin:0 0 8px;padding:8px 10px;border-radius:6px;background:#E8F5E9;border:1px solid #9CCC9F;color:#1B5E20;font-size:13px;font-weight:700'; merke.parentNode.insertBefore(g, merke.nextSibling); }
      if (g.textContent !== gt) g.textContent = gt;
    } else if (g) g.remove();
  }
  /* c639 (Mike 22.10): uten FSD/BM-pris (ny bil eller «Slett cache») skjules det gamle grunnkortet (IDENT/COMPS, tomme A/B-rader,
     «PRIS MANUELT / Finn-pris –», «Fossefall mangler …»). I stedet: «FSD og BM priser bilen på nytt». Alt skjult merkes og vises igjen når prisen kommer. */
  function auVenterFsd(c, b) {
    var skjul = function (el) { if (el && el !== c && el.style.display !== 'none') { el.style.display = 'none'; el.setAttribute('data-au-vent', '1'); } };
    skjul(c.querySelector('.qa-finn-terrain'));
    var divs = [].slice.call(c.querySelectorAll('div'));
    divs.forEach(function (d) {
      if (d.closest('.au-venter-fsd')) return;
      var t = (d.innerText || d.textContent || '').trim(), st = d.getAttribute('style') || '';
      if (/grid-template-columns:\s*44px/.test(st)) skjul(d);
      else if (d.children.length <= 2 && (/^PRIS MANUELT/.test(t) || /^Fossefall mangler/.test(t) || t === '–' || t === '—')) skjul(d);
    });
    // IDENT/COMPS-boksene kan ligge i hver sin div: skjul felles forelder.
    var id0 = divs.filter(function (d) { return d.children.length === 0 && (d.textContent || '').trim() === 'IDENT'; })[0];
    if (id0 && id0.parentElement && id0.parentElement.parentElement) skjul(id0.parentElement.parentElement);
    var v = c.querySelector('.au-venter-fsd');
    if (!v) {
      v = document.createElement('div'); v.className = 'au-venter-fsd';
      v.style.cssText = 'margin:8px 0;padding:10px 12px;border-radius:8px;background:#F3F6F4;border:1px dashed #9DB5A6;color:#2F4A3B;font-size:13px;line-height:1.45';
      v.innerHTML = '<b>FSD og BM priser bilen på nytt.</b> Det tar vanligvis 1–3 minutter. Kortet oppdateres av seg selv.';
      var rad = c.querySelector('.qa-actions') || c.querySelector('.qa-send-btn');
      var anker = rad && rad.closest('.qa-card > *') || null;
      if (anker && anker.parentNode === c) c.insertBefore(v, anker); else c.appendChild(v);
    }
  }
  function auVenterFsdFerdig(c) {
    var v = c.querySelector('.au-venter-fsd'); if (v) v.remove();
    [].forEach.call(c.querySelectorAll('[data-au-vent="1"]'), function (el) { el.style.display = ''; el.removeAttribute('data-au-vent'); });
  }
  function auFsdBokser(c, b) {
    auSendLaas(c, b);
    try { auManuell(c, b); } catch (e) {}
    auKjoretoy(c, b);
    auDuplikat(c, b);
    auDoghouse(c, b);
    auKjorbar(c, b);
    auAarTopp(c, b, b.agent);
    auKmTopp(c, b, b.agent);
    // c579: knapperaden nederst, på linje mellom kortene i samme rad.
    var kn = c.querySelector('.qa-detail-btn') || c.querySelector('.qa-clear-btn');
    if (kn && kn.parentElement && !kn.parentElement.classList.contains('qa-actions')) kn.parentElement.classList.add('qa-actions');
    var ag = b.agent;
    if (!ag) {
      auOriginCv(c, b, null);
      auVenterFsd(c, b);
      return;
    }
    auVenterFsdFerdig(c);
    auFsdGraf(c, b, ag);
    auPrisTag(c, ag);
    auMidPris(c, b, ag);
    auChatAlle(c, b, ag);
    auOriginCv(c, b, ag);
    auEierPlass(c);
    if (c.querySelector('table.au-tv2')) auStickyLefts(c);
    var lbl = [].filter.call(c.querySelectorAll('div'), function (d) { return d.children.length === 0 && d.textContent === 'IDENT'; })[0];
    var grid = lbl && lbl.parentElement && lbl.parentElement.parentElement;
    if (!grid || grid.getAttribute('data-fsd') === '2') return;
    // c573: tvillingtabell med alle felt som skiller ekte fra falske tvillinger. Avvik fra bilen i rødt. Ingen gjetting: mangler = «–».
    /* c756 (Mike 01.12): tabellen viser bare kodetvillingene (ag.kode_tabell fra Minien, v20.283 / auto-score v4.29: eksakt karosseri,
       drivlinje, gir, drivstoff og hk innen 4 %). Agentenes gamle liste (ag.tvillinger) vises ikke lenger. Mangler kode_tabell
       (bilen er priset før v20.282): «Ikke priset med kodetvillinger». 0 kodetvillinger: grunnen fra Minien.
       c758: overskriften er «TVILLINGER · » + kode_tabell.visning når feltet finnes, ellers «TVILLINGER N». */
    var kt = ag.kode_tabell && typeof ag.kode_tabell === 'object' ? ag.kode_tabell : null;
    var tv = kt && Array.isArray(kt.rader) ? kt.rader : [];
    var me = ag.bilen || {};
    var tekst = function (x) { return [x.modell, x.motor, x.tittel].filter(Boolean).join(' '); };
    var drv = function (x) { var d = String(x.drivlinje || ''); if (/4|awd|firehjul/i.test(d)) return '4WD'; if (/2|fwd|rwd|forhjul|bakhjul/i.test(d)) return '2WD'; return /xdrive|quattro|4motion|4matic|awd|4x4|4wd|allrad|e-four|all4/i.test(tekst(x)) ? '4WD' : null; };
    var gir = function (x) { var g = String(x.gir || ''); return /aut/i.test(g) ? 'Aut' : /man/i.test(g) ? 'Man' : null; };
    var hkAv = function (x) { return x.hk || Number((String(x.tittel || '').match(/(\d{2,3})\s*hk/i) || [])[1]) || null; };
    var kwh = function (x) { if (x.batteri_kwh) return String(x.batteri_kwh).replace(',', '.') + ' kWh'; var m = tekst(x).match(/(\d{2,3}(?:[.,]\d)?)\s*kwh/i); return m ? m[1].replace(',', '.') + ' kWh' : null; };
    var rekk = function (x) { return x.rekkevidde_km ? auKr(x.rekkevidde_km) + ' km' : null; };
    var kar = function (x) { var k = String(x.karosseri || '').trim(); if (!k) return null; k = k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return k.length <= 3 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1); };
    var mdl = function (x) {
      var t = x.modell ? [x.modell, x.motor].filter(Boolean).join(' ') : String(x.tittel || '').split(' - ')[0];
      return t.replace(/\(?\d{2,3}(?:[.,]\d)?\s*kwh\)?/ig, '').replace(/\(\d{2,3}\s*kw\)/ig, '').replace(/\b(elektrisk|elbil|bensin|diesel|hybrid)\b/ig, '').replace(/\b(manuell|automat(isk)?|stasjonsvogn|sedan|kombi|suv|coupe|coupé|cabriolet|flerbruksbil)\b/ig, '').replace(/\b(19|20)\d{2}\b/g, '').replace(/\d{2,3}\s*hk/ig, '').replace(/[,·]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    };
    var aarAv = function (x) { return x.aar || x.modellaar || null; };
    var ev = !!kwh(me) || /elektrisk|electric|\bev\b|kwh/i.test(tekst(me)) || tv.some(function (t) { return !!kwh(t); });
    // Mike 14.10: årsmodell alltid fra car.info (agent.bil.modellaar). Avvik mot ERP vises som «ERP 2025»; mangler car.info: ERP-år merket «(ERP)».
    var aarCi = (ag.bil && ag.bil.kilde !== 'vegvesen' && ag.bil.modellaar) || null;
    var refAar = aarCi || ag.erp_aar || null;
    var aarMerke = !aarCi && ag.erp_aar ? ' <small style="color:#8C978F">(ERP)</small>' : (aarCi && ag.erp_aar && Number(ag.erp_aar) !== Number(aarCi) ? ' <small style="color:#8C978F">ERP ' + esc(String(ag.erp_aar)) + '</small>' : '');
    var felt = [
      ['År', function (x, egen) { return egen ? refAar : aarAv(x); }, refAar],
      ['Hk', hkAv, hkAv(me)],
    ];
    if (ev) felt.push(['Batteri', kwh, kwh(me)], ['Rekkev.', rekk, me.rekkevidde_kilde === 'vegvesen' ? null : rekk(me), function (a, b) { var x = parseInt(String(a).replace(/\D/g, ''), 10), y = parseInt(String(b).replace(/\D/g, ''), 10); return !x || !y || Math.abs(x - y) / y <= 0.05; }]);
    felt.push(['Gir', gir, gir(me)], ['Drift', drv, drv(me)], ['Karosseri', kar, kar(me)]);
    var utst = function (x) { return x.utstyr || null; };
    var td = 'padding:3px 4px 3px 0;border-top:1px solid #E7EBE4;vertical-align:top;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    /* c753 (Mike 30.11: «kolonner er for smale»): Modell, batteri, rekkevidde og de andre bilfeltene kuttes ikke lenger med «…»
       når tabellen har plass (560 px eller bredere). Teksten brytes over flere linjer, så hele modellnavnet («iX xDrive50») og hele
       verdien («105 kWh») kan leses. På smal skjerm (mobil) er tabellen som før. Regelen ligger i CSS (au-tv-bryt), styrt av tabellens bredde. */
    if (!document.getElementById('au-tv-bryt-css')) {
      var cssB = document.createElement('style'); cssB.id = 'au-tv-bryt-css';
      cssB.textContent = '.au-tv-wrap{container-type:inline-size}@container (min-width:560px){.au-tv2 td.au-tv-bryt{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere}.au-tv2 td.au-tv-ord{overflow-wrap:normal}}';
      document.head.appendChild(cssB);
    }
    var cel = function (v, ref, egen, lik) { var avvik = !egen && ref != null && (lik ? !lik(v, ref) : String(v) !== String(ref)); return v == null || v === '' ? '<span style="color:#9AA39C">–</span>' : (avvik ? '<b style="color:' + AU_AVVIK_RED + '">' + esc(v) + '</b>' : esc(v)); };
    var st = function (i, ekstra) { return ';position:sticky;left:0;background:inherit;z-index:2' + (ekstra || '') + '" data-s="' + i; };
    /* c719 (Mike 18.11): alder på hver tvilling, målt fra siste hendelse (solgt eller fjernet) til bilen ble priset. Aktiv annonse = 0.
       Over 3 mnd (fersk === false) står i rødt. Feltet kommer fra Minien (v20.221). Mangler det, vises «–». */
    /* c723 (Mike 20.11): datoen for siste hendelse står i cellen sammen med alderen («27 d · 24.10»), så man ser med en gang
       om tvillingen er under 30 dager. Året er bare med når det ikke er i år. Aktiv annonse står som «aktiv» uten dato.
       30 dager eller mindre: dempet grønn. Over 3 mnd: rødt som før. Status (solgt, fjernet, aktiv) står i tooltip. */
    var alderDato = function (iso) {
      var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? m[3] + '.' + m[2] + (Number(m[1]) !== new Date().getFullYear() ? '.' + m[1].slice(2) : '') : '';
    };
    var alderCelle = function (t) {
      if (!t || t.alder_dager == null) return '<span style="color:#9AA39C" title="Alder ukjent: annonsen finnes ikke i car.info-dataene">–</span>';
      var d = Number(t.alder_dager), aktiv = t.alder_status === 'aktiv';
      var tekst = aktiv ? 'aktiv' : (d < 31 ? d + ' d' : Math.floor(d / 30.44) + ' mnd');
      var nar = t.siste_hendelse ? String(t.siste_hendelse).split('-').reverse().join('.') : '';
      var tittel = aktiv ? 'Aktiv annonse da bilen ble priset' : ((t.alder_status === 'solgt' ? 'Solgt' : 'Fjernet') + (nar ? ' ' + nar : ''));
      var dato = aktiv ? '' : alderDato(t.siste_hendelse);
      var datoHtml = dato ? ' <span style="display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom;white-space:nowrap;color:#5E6B62;font-weight:400">· ' + esc(dato) + '</span>' : '';
      var nw = 'white-space:nowrap';
      if (t.fersk === false) return '<span title="' + esc(tittel + ' – over 3 mnd') + '"><b style="' + nw + ';color:' + AU_AVVIK_RED + '">' + esc(tekst) + '</b>' + datoHtml + '</span>';
      if (d <= 30) return '<span title="' + esc(tittel + ' – 30 dager eller mindre') + '"><span class="au-tv-fersk" style="' + nw + ';color:#2F5E43;background:#E8F2EA;border-radius:3px;padding:0 3px">' + esc(tekst) + '</span>' + datoHtml + '</span>';
      return '<span title="' + esc(tittel) + '"><span style="' + nw + '">' + esc(tekst) + '</span>' + datoHtml + '</span>';
    };
    var rad = function (x, egen, id, km, pris, status) {
      return '<tr style="background:' + (egen ? '#F3F6F4' : '#fff') + '"><td style="' + td + st(0) + '">' + id + '</td><td style="' + td + st(1, ';text-align:right') + '">' + km + '</td><td style="' + td + st(2, ';text-align:right') + '">' + pris + '</td><td style="' + td + st(3, ';border-right:1px solid #E7EBE4') + '">' + status + '</td>' +
        '<td class="au-tv-alder" style="' + td + ';padding-left:6px;text-overflow:clip;white-space:normal">' + (egen ? '' : alderCelle(x)) + '</td>' +
        '<td class="au-tv-mdl au-tv-bryt" style="' + td + ';padding-left:8px" title="' + esc(mdl(x)) + '">' + esc(mdl(x) || '–') + '</td>' +
        felt.map(function (f) { return '<td class="au-tv-bryt' + (f[0] === 'År' || f[0] === 'Hk' ? ' au-tv-ord' : '') + '" style="' + td + '">' + cel(f[1](x, egen), f[2], egen, f[3]) + (egen && f[0] === 'År' ? aarMerke : '') + '</td>'; }).join('') + '</tr>';
    };
    /* c758 (Mike 01.12 «legg ut»): overskriften viser kode_tabell.visning («8 nærmeste av 20») når Minien har kuttet lista. Ellers som før: «TVILLINGER N». */
    var tvOverskrift = (kt && kt.visning) ? ('TVILLINGER · ' + kt.visning) : ('TVILLINGER ' + tv.length);
    var html = '<div style="font-size:11px;font-weight:800;letter-spacing:.4px;color:#004225;margin-bottom:4px">' + tvOverskrift + '</div>';
    if (utst(me)) html += '<div style="font-size:13px;line-height:1.45;margin:0 0 8px;padding:6px 10px;background:#F3F6F4;border-radius:6px"><b>Bilens utstyr:</b> ' + esc(utst(me)) + '</div>';
    if (tv.length) {
      html += '<div class="au-tv-wrap" style="max-width:100%;min-width:0;overflow:hidden"><table class="au-tv2" style="border-collapse:collapse;font-size:11px;font-variant-numeric:tabular-nums;width:100%;max-width:100%;table-layout:fixed"><tr style="text-align:left;color:#5E6B62;font-size:10px;background:#fff"><th style="width:11%' + st(0) + '">Finn</th><th style="width:9%;text-align:right' + st(1) + '">Km</th><th style="width:9.5%;text-align:right' + st(2) + '">Pris</th><th style="width:8%' + st(3, ';border-right:1px solid #E7EBE4') + '">Status</th><th style="width:13%;padding-left:6px" title="Alder og dato for siste hendelse (solgt eller fjernet). Alderen er målt fra siste hendelse til bilen ble priset, ikke til i dag. Aktiv annonse står som «aktiv». Grønn: 30 dager eller mindre. Rød: over 3 mnd.">Alder / dato</th><th style="width:' + (ev ? 13 : 17) + '%;padding-left:8px">Modell</th>' +
        felt.map(function (f) { return '<th' + (f[0] === 'År' ? ' style="width:6.5%"' : f[0] === 'Hk' ? ' style="width:5.5%"' : '') + '>' + f[0] + '</th>'; }).join('') + '</tr>' +
        rad(me, true, '<b>Bilen</b>', auKm(ag, b) != null ? auKr(auKm(ag, b)) : '–', '', '') +
        tv.map(function (t) {
          var url = t.lenke || (t.finnkode ? 'https://www.finn.no/mobility/item/' + t.finnkode : null);
          var kode = (String(url || '').match(/(\d{6,})/) || [])[1] || '–';
          return rad(t, false, url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener" style="color:#004225">' + esc(kode) + '</a>' : esc(kode), t.km ? auKr(t.km) : '–', t.pris ? auKr(t.pris) : '–', t.status === 'solgt' ? 'Solgt' : t.status === 'fjernet' ? 'Fjernet' : 'Aktiv');
        }).join('') + '</table></div>';
      var medU = tv.filter(function (t) { return utst(t); });
      if (medU.length) html += '<div style="margin-top:10px;font-size:11px;font-weight:800;letter-spacing:.4px;color:#004225">UTSTYR PER TVILLING</div>' + medU.map(function (t) {
        var kode = (String(t.lenke || t.finnkode || '').match(/(\d{6,})/) || [])[1] || '–';
        return '<div style="font-size:12.5px;line-height:1.45;padding:4px 0;border-top:1px solid #E7EBE4"><b>' + esc(kode) + '</b> · ' + (t.pris ? auKr(t.pris) + ' · ' : '') + esc(utst(t)) + '</div>';
      }).join('');
    } else html += '<div style="font-size:12.5px;color:#5E6B62">' + (kt ? 'Ingen kodetvillinger' + (kt.grunn ? ' (' + esc(kt.grunn) + ')' : '') + '. Bilen prises manuelt.' : 'Ikke priset med kodetvillinger.') + '</div>'; /* c756 */
    html += auAuksjonHtml(b, ag); /* c752 */
    grid.setAttribute('data-fsd', '2');
    setTimeout(function () { auStickyLefts(grid); }, 0);
    grid.style.cssText = 'margin-bottom:8px;padding:10px 12px;border:1px solid #DCE1D9;border-radius:8px;background:#fff;min-width:0;max-width:100%;overflow:hidden;box-sizing:border-box';
    grid.innerHTML = html;
  }
  // c573: FSD/Benchmark-graf i stedet for Claude/Grok-sliden. Midtverdien er Finn-prisen som går inn i fossefallet.
  function auFsdGraf(c, b, ag) {
    var gml = c.querySelector('.qa-finn-terrain');
    if (!gml) return;
    var fP = ag.fsd && ag.fsd.pris, bP = ag.benchmark && ag.benchmark.pris;
    var av = auAvvik(ag, b);
    var mid = av.mid;
    var sig = [fP, bP, mid, av.varsel].join('|');
    var ny = c.querySelector('.au-fsdgraf');
    if (ny && ny.getAttribute('data-sig') === sig) { gml.style.display = 'none'; return; }
    gml.style.display = 'none';
    var manuellG = auErManuell(ag, b);
    if (((auStopp(ag) || auAvvis(ag)) && !manuellG) || !mid) { if (ny) ny.remove(); return; } // c689: manuell overstyring viser Mid også ved avvis/stopp
    var vals = [fP, bP, mid].filter(function (v) { return v > 0; });
    var html = '';
    if (vals.length) {
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      var pad = Math.max((hi - lo) * 0.35, hi * 0.04);
      lo -= pad; hi += pad;
      var pos = function (v) { return ((v - lo) / (hi - lo) * 100).toFixed(1) + '%'; };
      var k = function (n) { return Math.round(n / 1000) + 'k'; };
      var mark = function (v, farge, lab, opp) { return '<div style="position:absolute;left:' + pos(v) + ';top:' + (opp ? '0' : '34px') + ';transform:translateX(-50%);font-size:12px;color:' + farge + ';white-space:nowrap;font-weight:600">' + lab + '</div><div style="position:absolute;left:' + pos(v) + ';top:20px;width:2px;height:14px;margin-left:-1px;background:' + farge + '"></div>'; };
      html = '<div style="position:relative;height:56px;margin:6px 8px 2px">' +
        '<div style="position:absolute;left:0;right:0;top:26px;height:2px;background:#DCE1D9;border-radius:1px"></div>' +
        (fP && bP ? '<div style="position:absolute;left:' + pos(Math.min(fP, bP)) + ';width:calc(' + pos(Math.max(fP, bP)) + ' - ' + pos(Math.min(fP, bP)) + ');top:25px;height:4px;border-radius:2px;background:' + (av.varsel ? AU_DEMPET.y.kant : '#B9C7BE') + '"></div>' : '') +
        (fP ? mark(fP, '#1D4ED8', 'FSD ' + k(fP), true) : '') +
        (bP ? mark(bP, '#5E6B62', 'Bench ' + k(bP), !fP || Math.abs(fP - bP) / Math.max(fP, bP) > 0.06) : '') +
        (mid ? '<div style="position:absolute;left:' + pos(mid) + ';top:19px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#004225;border:3px solid #fff;box-shadow:0 0 0 1.5px #004225"></div>' : '') +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;font-variant-numeric:tabular-nums;margin:0 2px">' +
          '<span style="font-size:15px;color:#004225"><b>Mid ' + (mid ? auKr(mid) : '–') + '</b>' + (ag.mid_anker && mid && ag.mid_anker !== mid ? ' <span style="font-size:12.5px;color:#5E6B62">(ERP-anker ' + auKr(ag.mid_anker) + ')</span>' : '') + ' → fossefall' + (b.erp_lav != null && b.erp_hoy != null ? ' <span style="font-size:12.5px;color:#5E6B62">· ERP ' + auKr(b.erp_lav) + '–' + auKr(b.erp_hoy) + '</span>' : '') + '</span>' +
          (fP && bP ? '<span style="font-size:12.5px;color:' + (av.varsel ? AU_DEMPET.y.tekst : '#5E6B62') + '">FSD vs Bench ' + (fP >= bP ? '+' : '') + Math.round((fP - bP) / bP * 100) + ' %' + (av.varsel ? ' · over terskel ' + auKr(Math.round(av.terskel)) : '') + '</span>' : '') +
        '</div>';
    }
    if (!ny) { ny = document.createElement('div'); ny.className = 'au-fsdgraf'; ny.style.cssText = 'margin:4px 0 10px'; gml.parentNode.insertBefore(ny, gml.nextSibling); }
    ny.setAttribute('data-sig', sig);
    ny.innerHTML = html;
  }

  // c575: dempede statusfarger og avviksvarsel (Mike 13.10). Terskel = clamp(5 % av Mid, 5 000, 50 000). Ikke en blokkering.
  var AU_DEMPET = {
    g: { bak: '#EEF5F0', kant: '#8DB89D', tekst: '#2F5E43' },
    y: { bak: '#F7F1DC', kant: '#D3C07E', tekst: '#6B5A1F' },
    r: { bak: '#F8ECEC', kant: '#D19A9A', tekst: '#8A3B3B' }
  };
  var AU_AVVIK_RED = '#A65B52';
  /* c675 (Mike 29.10): Minien har stoppet bilen for manuell prising (agent.erp.grunn «manuell: …», ingen Lav–høy i ERP).
     Egen header «PRIS MANUELL» (mørk oransje, ikke gul tvil / grønn), grunnen på linjen under. */
  var AU_PM = { bak: '#FCE4D2', kant: '#C2571A', tekst: '#9A3C0A' };
  function auPrisManuell(ag, b) {
    var e = ag && ag.erp; if (!e || e.skrevet !== false || !/^\s*manuell\s*:/i.test(String(e.grunn || ''))) return null;
    if (b && b.erp_lav) return null;
    if (ag.pris_kilde && /^(manuell|bud)$/.test(ag.pris_kilde.kilde || '')) return null;
    if (window._qaManuell && b && window._qaManuell[String(b.id)]) return null;
    var g = String(e.grunn).replace(/^\s*manuell\s*:\s*/i, '').trim();
    var m = g.match(/^FSD\/BM uenige uten tvillinger \((\d+)\s*%,\s*FSD\s*([\d.,]+k),\s*BM\s*([\d.,]+k)\)/i);
    if (m) return 'FSD ' + m[2] + ' / BM ' + m[3] + ' · ' + m[1] + ' % uenige · ingen tvillinger';
    return g.charAt(0).toUpperCase() + g.slice(1);
  }
  window.auPrisManuell = auPrisManuell;
  /* c752 (Mike 27.11): «Solgt på auksjon» under Finn-tvillingene. b.auksjon kommer fra Minien (auksjon-tvillinger.js, v20.265):
     like og nære biler solgt på auksjonen siste 90 dager, med median. Salgspris = forhandlerens bud. Bare visning.
     Linja under sammenligner medianen med forventet bud fra fossefallet (samme tall som i tabellen under). Mangler b.auksjon, vises ingenting. */
  function auAuksjonForventet(ag) {
    var tr = ag && ag.mid_ff && Array.isArray(ag.mid_ff.trinn) ? ag.mid_ff.trinn : [];
    for (var i = 0; i < tr.length; i++) if (tr[i] && tr[i][0] === 'Forventet bud' && Number(tr[i][1]) > 0) return Number(tr[i][1]);
    return null;
  }
  function auAuksjonDom(med, forv) {
    if (!(med > 0) || !(forv > 0)) return null;
    var d = forv / med - 1, kr1000 = function (x) { return auKr(Math.round(Math.abs(x) / 1000) * 1000); };
    if (Math.abs(d) <= 0.10) return { f: '#1B4F1E', bg: '#E8F5E9', k: '#2E7D32', t: 'Forventet bud stemmer med auksjonsprisene', u: 'Forventet bud ' + auKr(forv) + ' mot median ' + auKr(med) + '.' };
    var over = d > 0, stor = Math.abs(d) > 0.20;
    return { f: stor ? '#7A1414' : '#5C4500', bg: stor ? '#FDECEA' : '#FFF6DA', k: stor ? '#C62828' : '#B88A00',
      t: 'Forventet bud ligger ' + kr1000(forv - med) + ' kr ' + (over ? 'over' : 'under') + ' auksjonsprisene', u: 'Forventet bud ' + auKr(forv) + ' mot median ' + auKr(med) + '.' };
  }
  /* c780 (Mike 15.12: «ja til ankeret»): auksjonsankeret fra peasy-bot v20.343 (b.anker). Hva forhandlerne byr for lignende biler,
     regnet fra alle auksjonssalgene i fila. Bare visning ved siden av dagens forventede bud. Uten b.anker vises ingenting. */
  function auAnkerHtml(b, ag) {
    var k = b && b.anker; if (!k || !(Number(k.anker) > 0)) return '';
    var an = Number(k.anker), forv = auAuksjonForventet(ag), harSpenn = Number(k.p10) > 0 && Number(k.p90) > 0;
    var h = '<div class="au-anker" style="margin-top:8px;padding:8px 10px;border-radius:8px;border:1px solid #C9D6EA;background:#F3F7FD;font-size:12.5px;color:#1c2b3a">';
    h += '<div style="font-size:11px;font-weight:800;letter-spacing:.4px;color:#1f5fbf">AUKSJONSANKER <span style="font-weight:600;letter-spacing:0;color:#5E6B62">(skygge, bare visning)</span></div>';
    h += '<div style="margin-top:3px">Lignende biler går nå for ca. <b class="au-anker-tall">' + auKr(an) + '</b> på auksjonen.' +
      (harSpenn ? ' <span style="color:#5E6B62">5 av 10 salg: ' + auKr(Number(k.p25)) + '–' + auKr(Number(k.p75)) + ' · 8 av 10: ' + auKr(Number(k.p10)) + '–' + auKr(Number(k.p90)) + '</span>' : '') + '</div>';
    /* Prisnivået flytter seg (15.12.2026: bensin og diesel 20–30 % ned på tre måneder). Linja forklarer hvorfor ankeret kan ligge under eldre salg. */
    var foer = Number(k.foer_3mnd);
    if (foer > 0 && Math.abs(foer / an - 1) >= 0.05) h += '<div class="au-anker-foer" style="margin-top:3px;color:#5E6B62">Dagens nivå. For 3 måneder siden gikk samme bil for ca. <b>' + auKr(foer) + '</b> (' +
      Math.round(Math.abs(an / foer - 1) * 100) + ' % ' + (an < foer ? 'ned' : 'opp') + ' siden da).</div>';
    if (forv > 0) {
      var d = forv / an - 1, pst = Math.round(Math.abs(d) * 100);
      var inne50 = harSpenn && forv >= Number(k.p25) && forv <= Number(k.p75), inne80 = harSpenn && forv >= Number(k.p10) && forv <= Number(k.p90);
      var farge = inne50 ? '#1B4F1E' : inne80 ? '#5C4500' : '#7A1414';
      h += '<div class="au-anker-mot" style="margin-top:3px;color:' + farge + '">Forventet bud i dag: <b>' + auKr(forv) + '</b> – ' +
        (pst < 1 ? 'likt med ankeret' : pst + ' % ' + (d > 0 ? 'over' : 'under') + ' ankeret') + (harSpenn && !inne80 ? ' (utenfor der 8 av 10 salg havner)' : '') + '.</div>';
    }
    var merk = [];
    if (k.grunnlag === 'få av modellen') merk.push('Lite grunnlag: bare ' + (Number(k.n_modell) || 0) + ' salg av modellen.');
    else if (k.grunnlag && k.grunnlag !== 'modell') merk.push('Lite grunnlag: ingen salg av modellen, regnet fra merke, alder og km.');
    if (k.kw_kjent === false) merk.push('Motoreffekten er ukjent for ankeret.');
    h += '<div style="font-size:10.5px;color:#7b857f;margin-top:4px">' + (merk.length ? '<span style="color:#8a5a00">' + esc(merk.join(' ')) + '</span> ' : '') +
      'Regnet fra ' + (Number(k.n_salg) || 0).toLocaleString('nb-NO') + ' auksjonssalg siste ' + (Number(k.fil_dager) || 365) + ' dager' + (Number(k.n_modell) > 0 ? ', ' + Number(k.n_modell) + ' av samme modell' : '') +
      '. Tallet er forhandlerens bud, før Peasy-gebyr. Spennet er målt på andre selgeres biler. Brukes ikke i prisingen.</div>';
    return h + '</div>';
  }
  function auAuksjonHtml(b, ag) {
    var a = b && b.auksjon; if (!a || typeof a !== 'object') return '';
    var like = Array.isArray(a.like) ? a.like : [], naere = Array.isArray(a.naere) ? a.naere : [], nL = Number(a.n_like) || 0, nN = Number(a.n_naere) || 0;
    var ny = Array.isArray(a.andre), andre = ny ? a.andre : [], nA = Number(a.n_andre) || 0; /* c779: v20.341 */
    var BLA = '#1f5fbf', td = 'padding:3px 6px;border-top:1px solid #EEF1EE;white-space:nowrap;vertical-align:top';
    var mnd = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
    var dato = function (s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + '. ' + mnd[Number(m[2]) - 1] : '–'; };
    var h = '<div class="au-auksjon" style="margin-top:12px;padding-top:10px;border-top:1px solid #DCE1D9;min-width:0">';
    h += '<div style="display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;margin-bottom:4px"><span style="font-size:11px;font-weight:800;letter-spacing:.4px;color:' + BLA + '">SOLGT PÅ AUKSJON</span>' +
      '<span style="font-size:11px;color:#5E6B62">' + (nL || nN ? nL + ' like' + (nN ? ' · ' + nN + ' nære' : '') : 'ingen like') + (nA ? ' · ' + nA + ' andre' : '') + ' · siste ' + (Number(a.dager) || 90) + ' dager' + (a.modell ? ' · ' + esc(a.modell) : '') + '</span></div>';
    if (!like.length && !naere.length && !andre.length) {
      h += '<div style="font-size:12.5px;color:#5E6B62">' + esc(a.grunn ? a.grunn.charAt(0).toUpperCase() + a.grunn.slice(1) + '.' : 'Ingen like biler solgt i perioden.') + '</div>' + auAnkerHtml(b, ag) + '</div>'; /* c780: ankeret vises også uten like biler */
      return h;
    }
    /* c759 (Mike 01.12: «få inn link i auksjonspris tabell»): solgtdato er lenke til Autoringen-objektet når raden har url (v20.288), samme stil som tvillingtabellen (target=_blank rel=noopener color:#004225). Bare kjente Autoringen-lot-URL-er. Uten url: bare dato.
       c757 (Mike 01.12: «inntil karroseri fix er der må vi ha alle kolonner i auksjon tabell»): alle kolonner fra Minien (v20.283):
       modell/variant, år, km, hk/kW, drift, gir, drivstoff og karosseri. Karosseri «ukjent» når auksjonslista ikke sier det.
       Første rad er bilen selv (a.bil_rad). Mangler et felt: «–». */
    var str = function (v) { return v == null || v === '' ? '–' : String(v); };
    var girT = function (g) { return g === 'a' ? 'Aut' : g === 'm' ? 'Man' : str(g); };
    var hkT = function (r) { return r.hk || r.kw ? (r.hk ? r.hk + ' hk' + (r.hk_motor ? ' motor' : '') : '') + (r.kw ? (r.hk ? ' / ' : '') + r.kw + ' kW' : '') : '–'; };
    var drsT = function (d) { d = str(d); return d === '–' ? d : d.charAt(0).toUpperCase() + d.slice(1); };
    var ekstra = function (r) {
      return '<td style="' + td + '">' + esc(hkT(r)) + '</td><td style="' + td + '">' + esc(str(r.drivlinje)) + '</td><td style="' + td + '">' + esc(girT(r.gir)) + '</td>' +
        '<td style="' + td + '">' + esc(drsT(r.drivstoff)) + '</td><td style="' + td + (r.karosseri === 'ukjent' ? ';color:#9AA39C' : '') + '">' + esc(str(r.karosseri)) + '</td>';
    };
    /* c762 (Mike 02.12): solgtdato lenker til bilen i ERP på https://biladministrasjon.no/cars/{id} (id = internnr, feltet id på raden).
       final_estimate/{id} (c761) ga ERP-feil «No query results for model DriveNoCar». Uten id: bare dato, ingen Autoringen-lenke. */
    var aukErpHref = function (r) {
      var id = r && (r.id != null && r.id !== '' ? r.id : r.internnr);
      id = String(id == null ? '' : id).trim();
      return /^\d+$/.test(id) ? 'https://biladministrasjon.no/cars/' + id : '';
    };
    var datoLenke = function (r) {
      var t = dato(r.dato), u = aukErpHref(r);
      /* c779: rangnummer foran og «N mnd» bak når salget er eldre enn 90 dager */
      var foran = r.rang != null ? '<span class="au-auk-rang" style="color:#9AA39C;font-size:10px;margin-right:5px">' + esc(r.rang) + '</span>' : '';
      var bak = r.mnd ? ' <span class="au-auk-eldre" title="Solgt for ' + esc(r.mnd) + ' måneder siden" style="color:#8A6D10;font-size:10px;font-weight:700">' + esc(r.mnd) + ' mnd</span>' : '';
      return foran + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener" style="color:#004225">' + esc(t) + '</a>' : esc(t)) + bak;
    };
    /* c763 (Mike 02.12: «tabell må vise ikon på om takst er normal eller dårligere enn normalt gitt alder og km»): ikon per rad fra r.takst
       (Mini v20.292, auksjon-takst.js: funn fra takstutdrag-jobben, kostnad høy/middels/lav). normal = grønn hake, dårligere = rød trekant, ukjent = grå «?» (aldri gjetting). Tooltip sier hvorfor. Bare visning. */
    var taksIkon = function (r) {
      var t = r && r.takst, niva = t && t.niva, tips, tegn, farge, bak;
      if (niva === 'normal' || niva === 'darlig') {
        var dyr = (t.dyreste || []).map(function (f, i) { return (i + 1) + '. ' + f.tekst + ' (' + ({ hoy: 'høy', middels: 'middels', lav: 'lav' }[f.kostnad] || f.kostnad) + (f.repareres ? ', må repareres' : '') + ')'; });
        tips = String(t.tekst || '') + (dyr.length ? '\nDyreste funn:\n' + dyr.join('\n') : '') + '\nKilde: takstutdrag (NAF/Viking/Autoringen-rapporten), ikke brukt i prisingen.';
        if (niva === 'normal') { tegn = '&#10003;'; farge = '#1B5E20'; bak = '#E3F1E6'; } else { tegn = '&#9650;'; farge = '#B3261E'; bak = '#FBE3E0'; }
      } else {
        tips = 'Takst ukjent' + (t && t.grunn ? ': ' + t.grunn : (t ? '' : ': ikke lest ennå')) + '. Ingen vurdering.';
        tegn = '?'; farge = '#6B756F'; bak = '#EEF1EE';
      }
      return '<span class="au-takst" data-niva="' + esc(niva || 'ukjent') + '" title="' + esc(tips) + '" aria-label="' + esc(tips) + '" style="display:inline-block;min-width:18px;text-align:center;border-radius:99px;padding:0 5px;font-size:11px;font-weight:800;line-height:17px;cursor:help;color:' + farge + ';background:' + bak + '">' + tegn + '</span>';
    };
    /* c779: merkelapp per rad. Lik og Nær som før. Fra «andre»: «Annet karosseri» (alt annet likt) eller «Avviker». Under står hva som avviker og hva som er ukjent. */
    var hvaT = function (r) {
      var av = Array.isArray(r.avviker) ? r.avviker : [], uk = Array.isArray(r.ukjent) ? r.ukjent : [];
      var t = (av.length ? 'avviker: ' + av.join(', ') : '') + (av.length && uk.length ? ' · ' : '') + (uk.length ? 'ukjent: ' + uk.join(', ') : '');
      return t ? '<div class="au-auk-hva" style="font-size:9.5px;color:#7b857f;margin-top:1px;white-space:normal;max-width:150px">' + esc(t) + '</div>' : '';
    };
    var lapp = function (r, type) {
      var tekst = type === 'lik' ? 'Lik' : type === 'naer' ? 'Nær' : r.annet_karosseri ? 'Annet karosseri' : 'Avviker';
      var farge = type === 'lik' ? '#DCE8FB;color:#174a96' : type === 'andre' && r.annet_karosseri ? '#FFF1CC;color:#6B5200' : '#EEF1EE;color:#4f5b54';
      return '<span class="au-auk-lapp" style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px;background:' + farge + '">' + tekst + '</span>' +
        (r.i_median ? ' <span style="font-size:9.5px;color:#6B5200;font-weight:700">i median</span>' : '') + hvaT(r);
    };
    var rad = function (r, type) {
      var lik = type === 'lik' || type === true; if (type === true) type = 'lik'; if (type === false) type = 'naer';
      return '<tr' + (lik ? '' : ' style="color:#5a665f"') + '><td style="' + td + '">' + datoLenke(r) + '</td><td style="' + td + '">' + esc(r.aar != null ? r.aar : '–') + '</td><td style="' + td + ';text-align:right">' + (r.km != null ? auKr(r.km) : '–') + '</td>' +
        '<td style="' + td + ';text-align:right;font-weight:700">' + auKr(r.pris) + '</td><td style="' + td + ';text-align:center">' + taksIkon(r) + '</td><td style="' + td + ';white-space:normal;color:#5E6B62;min-width:110px">' + esc([r.modell, r.type].filter(Boolean).join(' ') || '–') + '</td>' + ekstra(r) +
        '<td style="' + td + '">' + lapp(r, type) + '</td></tr>';
    };
    h += '<div style="max-width:100%;overflow-x:auto"><table class="au-auk" style="border-collapse:collapse;font-size:11px;font-variant-numeric:tabular-nums;width:100%"><tr style="text-align:left;color:#5E6B62;font-size:10px">' +
      '<th style="padding:3px 6px">Solgt</th><th style="padding:3px 6px">År</th><th style="padding:3px 6px;text-align:right">Km</th><th style="padding:3px 6px;text-align:right">Pris</th><th style="padding:3px 6px;text-align:center" title="Takst: normal eller dårligere enn normalt gitt alder og km">Takst</th><th style="padding:3px 6px">Modell / variant</th>' +
      '<th style="padding:3px 6px">Hk / kW</th><th style="padding:3px 6px">Drift</th><th style="padding:3px 6px">Gir</th><th style="padding:3px 6px">Drivstoff</th><th style="padding:3px 6px">Karosseri</th><th></th></tr>' +
      (a.bil_rad ? '<tr style="background:#F3F6F4;font-weight:600"><td style="' + td + '">Bilen</td><td style="' + td + '">' + esc(str(a.bil_rad.aar)) + '</td><td style="' + td + ';text-align:right">' + (a.bil_rad.km != null ? auKr(a.bil_rad.km) : '–') + '</td><td style="' + td + '"></td><td style="' + td + '"></td><td style="' + td + '"></td>' + ekstra(a.bil_rad) + '<td style="' + td + '"></td></tr>' : '') +
      like.map(function (r) { return rad(r, 'lik'); }).join('') + naere.map(function (r) { return rad(r, 'naer'); }).join('') + andre.map(function (r) { return rad(r, 'andre'); }).join('');
    if (Number(a.median) > 0) h += '<tr><td colspan="3" style="padding:4px 6px;border-top:2px solid #14211a;font-weight:700">Median av ' + (a.grunnlag === 'like' ? nL + ' like' : a.grunnlag === 'like og annet karosseri' ? nL + (nL === 1 ? ' lik' : ' like') + ' + ' + (Number(a.fyll) || 0) + ' annet karosseri' : (nL + nN) + ' like og nære') +
      (Number(a.eldre_i_median) > 0 ? ' <span style="font-weight:400;color:#8A6D10">(' + Number(a.eldre_i_median) + ' eldre enn 90 dager)</span>' : '') + '</td><td style="padding:4px 6px;border-top:2px solid #14211a;text-align:right;font-weight:800;white-space:nowrap;color:' + BLA + '">' + auKr(a.median) + '</td><td colspan="2" style="border-top:2px solid #14211a"></td></tr>';
    h += '</table></div>';
    var skjult = (nL - like.length) + (nN - naere.length);
    if (skjult > 0) h += '<div style="font-size:11px;color:#5E6B62;margin-top:3px">' + skjult + ' flere er med i tellingen og medianen.</div>';
    if (nA - andre.length > 0) h += '<div style="font-size:11px;color:#5E6B62;margin-top:3px">' + (nA - andre.length) + ' andre i samme modell vises ikke.</div>'; /* c779 */
    if (!(Number(a.median) > 0)) h += '<div style="font-size:12px;color:#5E6B62;margin-top:4px">For få like biler til en median.</div>';
    h += auAnkerHtml(b, ag); /* c780 */
    var dom = auAuksjonDom(Number(a.median), auAuksjonForventet(ag));
    if (dom) h += '<div class="au-auk-dom" style="margin-top:8px;padding:7px 10px;border-radius:8px;border:1px solid ' + dom.k + ';background:' + dom.bg + ';color:' + dom.f + ';font-size:12.5px"><b>' + esc(dom.t) + '.</b> ' + esc(dom.u) + '</div>';
    h += '<div style="font-size:10.5px;color:#7b857f;margin-top:5px">Salgspris er forhandlerens bud på auksjonen. Lik og nær er samme bil: samme modell, drivstoff (hybrid for seg), gir, drift, hk innen 4 % og år ±1. Lik: km ±30 %. Nær: bare km er ulik. Takst-ikon: ✓ normal, ▲ dårligere enn normalt gitt alder og km (kostnadsfunn i takstutdraget, de 3 dyreste i tooltip), ? ukjent (ingen lesbar takst). Bare visning, brukes ikke i prisingen. ' + (ny ? 'Karosseri: ERP blander SUV, stasjonsvogn, flerbruksbil og kombi på SUV-er, så de regnes som samme der. Ellers må karosseriet være likt. Færre enn 3 like siste 90 dager: da hentes salg fra 180 og så 365 dager (merket «mnd»). Fortsatt færre: medianen fylles opp til 3 med «Annet karosseri». «Avviker» er samme modell, men ikke med i medianen. Elbil: en annen variant (xDrive40 mot xDrive50) tas ikke med. Hk på elbil, hybrid og ladbar er samlet effekt når car.info har den. «hk motor» er bare bensin- eller dieselmotoren (T6 ladbar: 252 hk motor, 341 hk samlet).' : 'Karosseri står ikke i auksjonslista: «ukjent» utelukker ikke. Elbil: en annen variant (xDrive40 mot xDrive50) tas ikke med, og hk er én motor.') + '</div>';
    return h + '</div>';
  }
  window.auAuksjonHtml = auAuksjonHtml; window.auAuksjonDom = auAuksjonDom; window.auAnkerHtml = auAnkerHtml;
  /* c727 (Mike 23.11): mangel på tvillinger er manuell prising, ikke gul tvil. Oransje header med grunnen, og Send er låst til prisen er satt for hånd.
     To veier inn: Minien har låst (alder_sperre), eller agentene ga ingen pris og sier selv «for få ferske tvillinger». Manuell pris fjerner den. */
  function auTvillingManuell(ag, b, mid) {
    var a = auAlderSperreFra(b);
    if (a) {
      var g = String(a.grunn || '');
      return /for gamle/i.test(g) ? { t: 'Gamle tvillinger – pris manuelt', g: g } : (a.ferske > 0 ? { t: 'Få tvillinger – pris manuelt', g: g } : { t: 'Ingen tvillinger – pris manuelt', g: g || 'Ingen ferske tvillinger' });
    }
    if (mid || auErManuell(ag, b)) return null;
    var m = String(auTvil(ag) || '').match(/for få ferske tvillinger\s*\((\d+)\)/i);
    if (!m) return null;
    return +m[1] > 0 ? { t: 'Få tvillinger – pris manuelt', g: 'For få ferske tvillinger (' + m[1] + ')' } : { t: 'Ingen tvillinger – pris manuelt', g: 'Ingen ferske tvillinger' };
  }
  window.auTvillingManuell = auTvillingManuell;

  /* c764 (Mike 02.12): «jeg vil kunne godkjenne med 1 klikk». Når Send er låst av få/gamle tvillinger (alder_sperre),
     forhåndsutfylles .qa-anker-input med agent.mid_anker (fossefall-topp, f.eks. 127000). «Godkjenn» lagrer via /qa/anker
     og kjører samme Send som i dag. Feltet overskrives ikke hvis Mike har endret tallet. Ingen autosend. */
  function auGodkjennFyll(c, b) {
    var ag = b && b.agent, inp = c.querySelector('.qa-anker-input');
    var mid = ag && ag.mid_pris != null ? ag.mid_pris : null;
    var tvM = auTvillingManuell(ag, b, mid);
    var anker = Number(ag && ag.mid_anker);
    if (!(anker >= 5000)) anker = Number(b && b.finn_utpris);
    var kn = c.querySelector('.qa-godkjenn-btn');
    if (!tvM || !(anker >= 5000) || !inp) { if (kn) kn.remove(); return; }
    if (!inp.getAttribute('data-forhands-satt')) {
      inp.value = String(anker);
      inp.setAttribute('data-forhands', String(anker));
      inp.setAttribute('data-forhands-satt', '1');
    } else if (String(inp.value) === String(inp.getAttribute('data-forhands')) && String(inp.getAttribute('data-forhands')) !== String(anker)) {
      inp.value = String(anker);
      inp.setAttribute('data-forhands', String(anker));
    }
    if (!kn) {
      kn = document.createElement('button');
      kn.type = 'button';
      kn.className = 'qa-godkjenn-btn';
      kn.textContent = 'Godkjenn';
      kn.title = 'Lagrer Finn-prisen i feltet (forhåndsutfylt med fossefall-toppen; du kan endre tallet) og sender til kunden. Ett klikk, ingen autosend.';
      kn.style.cssText = 'padding:8px 14px;background:#004225;color:#fff;border:0;border-radius:6px;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap;';
      kn.addEventListener('click', function (e) {
        e.preventDefault();
        if (typeof window.qaGodkjenn === 'function') window.qaGodkjenn(kn);
      });
      var sett = c.querySelector('.qa-anker-btn');
      if (sett && sett.parentNode) sett.parentNode.appendChild(kn);
      else if (inp.parentNode) inp.parentNode.appendChild(kn);
    }
  }
  window.auGodkjennFyll = auGodkjennFyll;
  /* c727: gul header sier grunnen med vanlige ord i stedet for «TVIL» og «⚠ AVVIK». Ukjent grunn: «Tvil» som før, teksten står på linjen under. */
  function auTvilKort(ag, avv) {
    var t = String(auTvil(ag) || ''), r = [];
    if (/tvilling/i.test(t)) r.push('Få tvillinger');
    if (/utstyr/i.test(t)) r.push('Utstyr ukjent');
    if (avv && avv.varsel && avv.mid) r.push('FSD og BM uenige ' + Math.round(avv.diff / avv.mid * 100) + ' %');
    if (!r.length && t) r.push('Tvil');
    return r.slice(0, 2).join(' · ');
  }
  window.auTvilKort = auTvilKort;
  /* c729 (Mike 23.11): Finn-søk til manuell prising. Minien legger b.finn_tvilling på biler som må prises for hånd: ferdig søk bygget fra bilens CV
     (modell, drivstoff, hk, gir, karosseri, årsmodell), oppsummering og de nærmeste annonsene på km. Bare visning. Ingen felt = ingen boks. */
  function auFinnSokBoks(b) {
    var f = b && b.finn_tvilling; if (!f) return '';
    var finnUrl = function (u) { return /^https:\/\/www\.finn\.no\//.test(String(u || '')) ? String(u) : null; };
    var url = finnUrl(f.url), vid = finnUrl(f.vid_url);
    var lenke = function (u, t) { return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener" style="color:#004225;font-weight:700;white-space:nowrap">' + t + ' &#8599;</a>' : ''; };
    var boks = function (inn) { return '<div class="au-finnsok" style="margin:6px 0 8px;padding:8px 12px;border:1px solid #DCE1D9;border-left:4px solid #004225;border-radius:8px;background:#fff;font-size:13px;min-width:0;max-width:100%;overflow:hidden;box-sizing:border-box">' + inn + '</div>'; };
    var hode = '<div style="display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline"><b style="font-size:11px;letter-spacing:.4px;color:#004225">FINN-SØK</b>' +
      (f.filtre ? '<span class="au-finnsok-filtre" style="color:#16201B">' + esc(f.filtre) + '</span>' : '') + '<span style="margin-left:auto">' + lenke(url, 'Åpne på Finn') + '</span></div>';
    var vidL = vid && vid !== url ? '<div style="margin-top:6px;font-size:12.5px">' + lenke(vid, 'Videre søk uten hk, gir og karosseri') + '</div>' : '';
    if (!f.ok) return boks(hode + '<div class="au-finnsok-grunn" style="margin-top:4px;color:#5E6B62">Fikk ikke laget søket: ' + esc(f.grunn || 'ukjent grunn') + '.</div>' + vidL);
    var o = f.oppsummering || {}, an = Array.isArray(f.annonser) ? f.annonser : [];
    if (!an.length) return boks(hode + '<div class="au-finnsok-sum" style="margin-top:4px;color:#5E6B62">Ingen annonser på Finn med disse filtrene.</div>' + vidL);
    var sum = [(f.total != null ? f.total : an.length) + (f.total === 1 ? ' annonse' : ' annonser')];
    if (o.pris_min != null && o.pris_maks != null) sum.push(o.pris_min === o.pris_maks ? auKr(o.pris_min) + ' kr' : auKr(o.pris_min) + '–' + auKr(o.pris_maks) + ' kr');
    if (o.pris_median != null && o.antall > 2) sum.push('median ' + auKr(o.pris_median));
    if (o.naermest) sum.push('nærmest på km: ' + [o.naermest.aar, auKr(o.naermest.km) + ' km', auKr(o.naermest.pris) + ' kr'].filter(Boolean).join(' · '));
    var td = 'padding:2px 6px 2px 0;border-top:1px solid #E7EBE4;white-space:nowrap', h = 'text-align:right';
    var tab = '<div style="max-width:100%;overflow-x:auto"><table class="au-finnsok-tab" style="border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;margin-top:6px;width:100%">' +
      '<tr style="text-align:left;color:#5E6B62;font-size:10.5px"><th>År</th><th style="' + h + '">Km</th><th style="' + h + '">Pris</th><th style="padding-left:10px">Selger</th><th>Gir</th><th>Finn</th></tr>' +
      an.map(function (a) {
        var kode = String(a.finnkode || '').replace(/[^0-9]/g, '');
        return '<tr' + (a.egen ? ' style="color:#8C978F"' : '') + '><td style="' + td + '">' + esc(String(a.aar || '–')) + '</td><td style="' + td + ';' + h + '">' + (a.km != null ? auKr(a.km) : '–') + '</td><td style="' + td + ';' + h + '"><b>' + (a.pris ? auKr(a.pris) : '–') + '</b></td>' +
          '<td style="' + td + ';padding-left:10px">' + (a.egen ? 'kundens egen' : esc(a.selger || '–')) + '</td><td style="' + td + '">' + esc(a.gir || '–') + '</td>' +
          '<td style="' + td + '">' + (kode ? '<a href="https://www.finn.no/mobility/item/' + kode + '" target="_blank" rel="noopener" style="color:#004225">' + kode + '</a>' : '–') + '</td></tr>';
      }).join('') + '</table></div>';
    var flere = f.total > an.length ? '<div style="margin-top:4px;font-size:12px;color:#5E6B62">Viser de ' + an.length + ' nærmeste på km av ' + f.total + '.</div>' : '';
    return boks(hode + '<div class="au-finnsok-sum" style="margin-top:4px">' + esc(sum.join(' · ')) + '</div>' + tab + flere + vidL);
  }
  window.auFinnSokBoks = auFinnSokBoks;
  /* c730 (Mike 23.11): kundens egen Finn-annonse på kort UTEN pris flyttes opp under headeren, med taket (0,95 × annonsen) fra Minien.
     Før sto linjen bare lenger ned, under FSD/Bench-pillene (auPrisTag), og var lett å overse når bilen skulle prises for hånd. */
  function auEgenAnnonseTopp(ag) {
    if (!ag || (ag.mid_pris && ag.mid_ff && !ag.mid_ff.feil)) return ''; /* kort med pris: auPrisTag viser linjen på vanlig plass */
    var ea = ag.egen_annonse, u = ea && /^https:\/\/www\.finn\.no\//.test(String(ea.lenke || '')) ? String(ea.lenke) : null;
    var lenke = u ? ' · <a href="' + esc(u) + '" target="_blank" rel="noopener" style="color:#1565C0;font-weight:700">Åpne annonsen</a>' : '';
    if (ea && ea.aktiv) return '<div class="au-egen-annonse-topp" style="margin:6px 0 8px;padding:7px 10px;background:#F4F8FD;border:1px solid #BBD3EE;border-radius:6px;font-size:12px;line-height:1.45;color:#1F3A5F">' +
      '<b>' + (ea.auksjon ? 'Auksjonsannonse på Finn:' : 'Annonsert på Finn:') + '</b> ' + (ea.pris ? auKr(ea.pris) + ' kr' : 'pris ukjent') + (ea.dager != null ? ' · ' + esc(String(ea.dager)) + ' dager' : '') + lenke +
      (ea.auksjon ? ' · <span class="au-egen-auksjon" style="color:#8A6D10;font-weight:700">Auksjon, gir ikke tak på Finn-prisen</span>' : '') + /* c773 */
      (ag.origin95_tak ? ' · <span class="au-egen-tak">Tak (0,95 × annonse): <b>' + auKr(ag.origin95_tak) + '</b></span>' : '') + '</div>'; /* c774 */
    if (!ea || ea.feilet) return '<div class="au-egen-annonse-topp" style="margin:6px 0 8px;padding:7px 10px;background:#FDF3F2;border:1px solid #E8B4AE;border-radius:6px;font-size:12px;line-height:1.45;color:#7A231B">' +
      '<b>Finn-sjekk feilet:</b> ' + esc((ea && ea.grunn) || 'ingen data') + lenke + '</div>';
    return '';
  }
  window.auEgenAnnonseTopp = auEgenAnnonseTopp;
  function auTerskel(mid) { return QaGronn.terskel(mid); }
  function auAvvik(ag, b) {
    var f = ag.fsd && ag.fsd.pris, bm = ag.benchmark && ag.benchmark.pris;
    // Mike 14.10: Mid = (FSD + Bench) / 2 (eller den som finnes). Manuell pris og origin95-kapp er regnet inn i ag.mid_pris (auto-score).
    var mid = ag.mid_pris != null ? ag.mid_pris : auStopp(ag) ? null : (f && bm ? Math.round((f + bm) / 2) : f || bm) || null;
    var diff = f && bm ? Math.abs(f - bm) : null;
    var terskel = mid ? auTerskel(mid) : null;
    return { mid: mid, diff: diff, terskel: terskel, varsel: !!(diff != null && terskel && diff > terskel) };
  }
  // c576: faste kolonner (Finn, Km, Pris, Status) får left = faktisk posisjon, så de aldri dekker modellteksten.
  function auStickyLefts(root) {
    var t = root.querySelector('table.au-tv2'); if (!t) return;
    var box = t.parentElement, sl = box.scrollLeft; box.scrollLeft = 0;
    var alle = t.querySelectorAll('[data-s]');
    [].forEach.call(alle, function (c) { c.style.left = 'auto'; });
    var t0 = t.getBoundingClientRect().left;
    var lefts = [].map.call(t.querySelectorAll('tr:first-child [data-s]'), function (th) { return Math.round(th.getBoundingClientRect().left - t0); });
    box.scrollLeft = sl;
    [].forEach.call(alle, function (c) { c.style.left = (lefts[Number(c.getAttribute('data-s'))] || 0) + 'px'; });
  }
  function auEierPlass(c) {
    var l = c.querySelector('.au-hode-l'), e = l && l.querySelector('.au-eier');
    if (!e) return;
    e.style.display = '';
    e.style.flexShrink = '0';
  }
  // c576: «Manuell · X» bare når Finn-prisen er satt for hånd. Ellers «Merged · X» (Mid av FSD og Benchmark).
  /* c783 (Mike 15.12: «ja bygg den»): blokken til Kjøper-skyggen under prispillene. Bare visning. Uten ag.kjoper er kortet som før. */
  function auKjoperHtml(kj) {
    var sik = { hoy: 'høy', middels: 'middels', lav: 'lav' }[kj.sikkerhet] || null;
    var rad = function (t) {
      var d = [t.aar || null, t.km != null ? Number(t.km).toLocaleString('nb-NO') + ' km' : null, t.pris ? auKr(t.pris) : null, t.selger ? esc(t.selger) : null].filter(Boolean).join(' · ');
      var l = t.finnkode ? '<a href="https://www.finn.no/mobility/item/' + encodeURIComponent(t.finnkode) + '" target="_blank" rel="noopener" style="color:#1f5fbf">' + (d || 'annonse') + '</a>' : d;
      return '<li style="margin:1px 0">' + l + (t.grunn ? ' <span style="color:#5E6B62">– ' + esc(t.grunn) + '</span>' : '') + '</li>';
    };
    var liste = function (a) { return '<ul style="margin:2px 0 0 16px;padding:0">' + a.map(rad).join('') + '</ul>'; };
    var linje = function (navn, t) { return t ? '<div style="margin-top:4px"><b>' + navn + ':</b> ' + esc(t) + '</div>' : ''; };
    var like = kj.like || [], ikke = kj.ikke_like || [], bilen = kj.bilen || [];
    var h = '<div class="au-kjoper" style="flex-basis:100%;margin-top:6px;padding:8px 10px;border-radius:8px;border:1px solid #D8CFA8;background:#FBF8EC;font-size:12.5px;color:#2b2a22">';
    h += '<div style="font-size:11px;font-weight:800;letter-spacing:.4px;color:#8A6D10">KJØPER <span style="font-weight:600;letter-spacing:0;color:#5E6B62">(skygge, bare visning, ikke i ERP)</span></div>';
    h += '<div style="margin-top:3px">Finn <b class="au-kjoper-finn">' + auKr(kj.pris) + '</b>' +
      (kj.lav && kj.hoy ? ' → estimat <b class="au-kjoper-est">' + auKr(kj.lav) + '–' + auKr(kj.hoy) + '</b>' : '') +
      (kj.brukt && kj.brukt !== kj.pris ? ' <span style="color:#5E6B62">(kappet til ' + auKr(kj.brukt) + ' av 0,95-taket)</span>' : '') +
      (kj.bud ? ' · ventet bud fra forhandler <b>' + auKr(kj.bud) + '</b>' : '') + (sik ? ' · sikkerhet <b>' + sik + '</b>' : '') + '</div>';
    if (bilen.length) h += '<div style="margin-top:4px"><b>Bilen:</b><ul style="margin:2px 0 0 16px;padding:0">' + bilen.map(function (x) { return '<li style="margin:1px 0">' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div style="margin-top:4px"><b>Like biler (' + like.length + '):</b>' + (like.length ? liste(like) : ' ingen') + '</div>';
    if (ikke.length) h += '<details style="margin-top:4px"><summary style="cursor:pointer"><b>Ikke like (' + ikke.length + ')</b></summary>' + liste(ikke) + '</details>';
    h += linje('Auksjon', kj.auksjon) + linje('Slik kom den til prisen', kj.begrunnelse) + linje('Forbehold', kj.forbehold) + linje('Spørsmål til eier', kj.sporsmaal);
    return h + '</div>';
  }
  function auPrisTag(c, ag) {
    // Mike 14.10: tre piller: FSD · x, Bench · y, Merged · Mid. Manuell vinner. Ingen Claude/Grok/Merge fra den gamle prisingen.
    var box = c.querySelector('.qa-chef-pills');
    var k = function (n) { return n ? auKr(n) : '–'; };
    var f = ag.fsd && ag.fsd.pris, bm = ag.benchmark && ag.benchmark.pris;
    var html = ag.mid_kilde === 'manuell'
      ? '<span class="qa-chef-pill qa-chef-pill--merge" title="Finn-pris satt for hånd">Manuell · ' + k(ag.mid_pris) + '</span>'
      : '<span class="qa-chef-pill" title="FSD (Grok)">FSD · ' + k(f) + '</span><span class="qa-chef-pill" title="Benchmark (Claude)">Bench · ' + k(bm) + '</span>' +
        '<span class="qa-chef-pill qa-chef-pill--merge" title="' + (ag.mid_kilde === 'merged+origin95' ? 'Mid kappet til 0,95 × kundens egen Finn-annonse' : 'Mid = (FSD + Bench) / 2') + '">Merged · ' + k(ag.mid_pris) + (ag.mid_kilde === 'merged+origin95' ? ' (origin95)' : '') + '</span>';
    // c775 (Mike 10.12, t6178u): Salg 30d-skygge i en uke (til 17.12). Annonsepris som selger bilen innen ~30 dager, og estimatet den ville gitt
    // gjennom samme fossefall. Bare visning: ERP, Mid og Send bruker den ikke. Data: ag.salg30 fra auto-score v4.36.
    var s30 = ag.salg30;
    if (s30 && s30.pris) {
      html += '<span class="qa-chef-pill qa-chef-pill--far" title="Skygge til 17.12: annonsepris for salg innen ~30 dager (Grok). Ikke i ERP.' + (s30.begrunnelse ? ' ' + esc(s30.begrunnelse) : '') + '">Salg 30d · ' + k(s30.pris) + '</span>' +
        (s30.lav && s30.hoy ? '<div class="au-salg30" style="flex-basis:100%;font-size:12px;color:#8A6D10;margin-top:2px">Estimat med Salg 30d: <b>' + auKr(s30.lav) + '–' + auKr(s30.hoy) + '</b> <span style="color:#667A72">(skygge til 17.12, ikke i ERP' + (s30.brukt && s30.brukt !== s30.pris ? '; kappet til ' + auKr(s30.brukt) + ' av 0,95-taket' : '') + ')</span></div>' : '');
    }
    // c783 (Mike 15.12: «ja bygg den»): Kjøper-skygge, tredje agent (peasy-bot v20.346, ag.kjoper). Leser Finn-lista selv og velger like biler med skjønn.
    // Bare visning: ERP, Mid og Send bruker den ikke.
    var kj = ag.kjoper;
    if (kj && kj.pris) html += '<span class="qa-chef-pill qa-chef-pill--far" title="Skygge: tredje agent som leser hele Finn-lista selv. Ikke i ERP.">Kjøper · ' + k(kj.pris) + '</span>' + auKjoperHtml(kj);
    if (!box) { var cv = c.querySelector('.qa-origin-cv'); if (!cv) return; box = document.createElement('div'); box.className = 'qa-chef-pills'; cv.parentNode.insertBefore(box, cv.nextSibling); }
    if (box.getAttribute('data-sig') !== html) { box.innerHTML = html; box.setAttribute('data-sig', html); }
    // c617 (Mike 19.10): kundens egen aktive Finn-annonse med lenke, og om Mid er kappet til 0,95 × den.
    // c705 (Mike 11.11): sjekkes alltid (car.info, selgerkommentar, tvillinger). Feilet sjekk vises som «Finn-sjekk feilet», aldri stille grønt.
    var ea = ag.egen_annonse, linje = c.querySelector('.au-egen-annonse');
    var lenkeH = function (u) { return u ? ' · <a href="' + esc(u) + '" target="_blank" rel="noopener" style="color:#1565C0;font-weight:700">Åpne annonsen</a>' : ''; };
    var eh = null, stil = 'margin:6px 0 8px;padding:7px 10px;background:#F4F8FD;border:1px solid #BBD3EE;border-radius:6px;font-size:12px;line-height:1.45;color:#1F3A5F';
    if (ea && ea.aktiv) {
      var tak = ag.mid_kilde === 'merged+origin95';
      var o95m = ag.pris_kilde && ag.pris_kilde.origin95 && ag.pris_kilde.origin95.fra > ag.mid_pris ? ag.pris_kilde.origin95 : null; /* c730 */
      eh = '<b>' + (ea.auksjon ? 'Auksjonsannonse på Finn:' : 'Annonsert på Finn:') + '</b> ' + (ea.pris ? auKr(ea.pris) + ' kr' : 'pris ukjent') + (ea.dager != null ? ' · ' + ea.dager + ' dager' : '') + lenkeH(ea.lenke) +
        (ea.auksjon ? ' · <span class="au-egen-auksjon" style="color:#8A6D10;font-weight:700">Auksjon, gir ikke tak på Finn-prisen</span>' : '') + /* c773 */
        (ag.origin95_tak ? ' · <span class="au-egen-tak">Tak (0,95 × annonse): <b>' + auKr(ag.origin95_tak) + '</b></span>' : '') + /* c774 */
        (o95m ? '<div class="au-egen-kappet" style="margin-top:2px;color:#8A6D10">Innskrevet pris ' + auKr(o95m.fra) + ' er kappet til ' + auKr(ag.mid_pris) + ' (0,95 × kundens annonse).</div>' : '') +
        (tak ? '<div style="margin-top:2px;color:#8A6D10">Mid er kappet til 0,95 × annonseprisen' + (ea.pris && ag.origin95_tak ? ' (' + auKr(ea.pris) + ' → ' + auKr(ag.origin95_tak) + ')' : ' (' + auKr(ag.mid_pris) + ')') + '. Prisen kommer fra ' + esc(ea.kilde || 'car.info') + '. Sjekk at den faktisk står på Finn.</div>' : '');
    } else if (!ea || ea.feilet) {
      eh = '<b>Finn-sjekk feilet:</b> ' + esc((ea && ea.grunn) || 'ingen data') + lenkeH(ea && ea.lenke);
      stil = 'margin:6px 0 8px;padding:7px 10px;background:#FDF3F2;border:1px solid #E8B4AE;border-radius:6px;font-size:12px;line-height:1.45;color:#7A231B';
    }
    /* c730: på kort uten pris står linjen under headeren (auEgenAnnonseTopp), der den trengs når bilen prises for hånd. Aldri to linjer. */
    if (!(ag.mid_pris && ag.mid_ff && !ag.mid_ff.feil)) eh = null;
    if (eh) {
      if (!linje) { linje = document.createElement('div'); linje.className = 'au-egen-annonse'; box.parentNode.insertBefore(linje, box.nextSibling); }
      if (linje.getAttribute('data-sig') !== eh) { linje.innerHTML = eh; linje.setAttribute('data-sig', eh); linje.style.cssText = stil; }
    } else if (linje) linje.remove();
  }
  // Mike 14.10: prisdelen på kortet (A/B, «Kunde ser», sendelinjen, fossefallet) regnes fra Mid, ikke fra den gamle prisingens måling.
  // c607 (Mike 16.10): stoppet av FSD/BM og ikke priset manuelt → kortet viser bare stoppen. Den gamle prisingens tall
  // (A/B med Ident, «Kunde ser», «… sendes til kunden», «Skrives», gammelt fossefall) skjules, de er ikke det som står i ERP.
  /* c625 (Mike 20.10): QA-kort ved FSD-stopp: kundechat (les), redigerbar tekst + «Send» med «Er du sikker?», og «Avvis» med påkrevd kommentar.
     Går via Mini /qa/chat/les, /qa/chat/send, /qa/avvis (enhetsnøkkel X-QA-Enhet, kun Mikes enhet). Ingenting sendes uten trykk + bekreftelse. */
  function auQaBase() { return String(window.PA_PROXY_ERP || '').replace(/\/list\/?$/, '') + '/qa'; }
  function auQaPost(sti, body) {
    return fetch(auQaBase() + sti, { method: 'POST', headers: auQaHode(), body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, status: r.status, err: 'HTTP ' + r.status }; }).then(function (j) { if (j && j.status == null && !r.ok) j.status = r.status; return j; }); })
      .catch(function (e) { return { ok: false, err: 'Mini svarer ikke: ' + (e && e.message || e) }; });
  }
  /* c626 (Mike 20.10): Send/Avvis krever godkjent enhet. «Be om tilgang» → mail til Mike med Godkjenn-lenke → enhetsnøkkel lagres i denne nettleseren. */
  var AU_QA_ENHET = 'peasyQaEnhet', AU_QA_VENT = 'peasyQaEnhetVent';
  function auQaEnhet() { try { return localStorage.getItem(AU_QA_ENHET) || ''; } catch (e) { return ''; } }
  function auQaHode() { var h = { 'Content-Type': 'application/json', 'X-QA-Enhet': (window.paEnhet ? window.paEnhet() : '') }; var e = auQaEnhet(); if (e) h['X-QA-Enhet'] = e; return h; }
  function auQaEnhetsnavn() { var u = navigator.userAgent || ''; var os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Enhet'; var nl = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'nettleser'; return os + ' ' + nl; }
  var auQaPoll = null;
  function auQaPollStart(ferdig) {
    if (auQaPoll) return; var t0 = Date.now();
    auQaPoll = setInterval(function () {
      var id = ''; try { id = localStorage.getItem(AU_QA_VENT) || ''; } catch (e) {}
      if (!id || Date.now() - t0 > 31 * 60000) { clearInterval(auQaPoll); auQaPoll = null; try { localStorage.removeItem(AU_QA_VENT); } catch (e) {} ferdig(false); return; }
      fetch(auQaBase() + '/tilgang/status?id=' + encodeURIComponent(id), { headers: { 'X-QA-Enhet': (window.paEnhet ? window.paEnhet() : '') }, cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.token) { try { localStorage.setItem(AU_QA_ENHET, j.token); localStorage.removeItem(AU_QA_VENT); } catch (e) {} clearInterval(auQaPoll); auQaPoll = null; ferdig(true); }
        else if (j && (j.status === 'utlopt' || j.status === 'fjernet' || j.status === 'mailfeil' || j.status === 'avvist' || j.err === 'ukjent')) { try { localStorage.removeItem(AU_QA_VENT); } catch (e) {} clearInterval(auQaPoll); auQaPoll = null; ferdig(false); }
      }).catch(function () {});
    }, 5000);
  }
  /* c630: normalisert sammenligning (små bokstaver, kun bokstaver/tall), også nær lik: inneholder hverandre eller ≥80 % felles ord. */
  function auNorm(t) { return String(t || '').toLowerCase().replace(/[^0-9a-zæøåäöé]+/g, ' ').trim(); }
  function auNesteLik(a, b) {
    var x = auNorm(a), y = auNorm(b); if (!x || !y) return false;
    if (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return true;
    var X = x.split(' '), Y = y.split(' '), sett = {}; X.forEach(function (w) { sett[w] = 1; });
    var f = Y.filter(function (w) { return sett[w]; }).length; return f / Math.max(X.length, Y.length) >= 0.8;
  }
  function auQaTid(t) { try { return new Date(t).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(t || ''); } }
  function auQaDialog(html, okTekst, kanOk) {
    return new Promise(function (ok) {
      var o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center';
      o.innerHTML = '<div style="background:#fff;max-width:520px;width:92%;border-radius:10px;padding:16px 18px;font-size:14px;line-height:1.45;color:#222">' + html +
        '<div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end"><button type="button" class="d-nei" style="padding:6px 14px;border:1px solid #bbb;border-radius:6px;background:#fff;cursor:pointer">Avbryt</button>' +
        '<button type="button" class="d-ja" style="padding:6px 14px;border:0;border-radius:6px;background:#8B2A1A;color:#fff;font-weight:700;cursor:pointer">' + esc(okTekst) + '</button></div></div>';
      document.body.appendChild(o);
      var ja = o.querySelector('.d-ja');
      var sjekk = function () { ja.disabled = kanOk ? !kanOk(o) : false; ja.style.opacity = ja.disabled ? '.4' : '1'; };
      o.addEventListener('input', sjekk); sjekk();
      o.querySelector('.d-nei').onclick = function () { o.remove(); ok(null); };
      ja.onclick = function () { if (ja.disabled) return; var v = o.querySelector('textarea'); o.remove(); ok({ verdi: v ? v.value.trim() : '' }); };
    });
  }
  function auQaChat(el, b, ag, utkast) {
    if (!el) return;
    var id = String(b.id || '');
    /* c628 (Mike 21.10): kundechat og Avvis på alle QA-kort med internnr, ikke bare FSD-stopp. Team-enhet: serveren svarer 403 (KUN_MIKE) og blokken fjernes. */
    var bareUtkast = function () { if (utkast) el.innerHTML = '<div style="margin-top:8px;padding:8px 10px;background:#fff;border:1px dashed #C9A39A;border-radius:6px;color:#333"><div style="font-size:11px;font-weight:800;color:#5A2A20;margin-bottom:3px">UTKAST TIL KUNDEN (ikke sendt)</div><div style="white-space:pre-line">' + esc(utkast) + '</div></div>'; else el.innerHTML = ''; };
    if (AU_ROLLE === 'team') { bareUtkast(); return; }
    if (!/^\d+$/.test(id)) { if (utkast) el.innerHTML = '<div style="margin-top:8px;padding:8px 10px;background:#fff;border:1px dashed #C9A39A;border-radius:6px;color:#333"><div style="font-size:11px;font-weight:800;color:#5A2A20;margin-bottom:3px">UTKAST TIL KUNDEN (ikke sendt)</div><div style="white-space:pre-line">' + esc(utkast) + '</div></div>'; return; }
    var erp = 'https://biladministrasjon.no/cars_driveno/processing/final_estimate/' + encodeURIComponent(id);
    var knapp = 'font-size:12px;padding:5px 12px;border-radius:6px;cursor:pointer;';
    el.innerHTML = '<div style="margin-top:8px;padding:8px 10px;background:#fff;border:1px dashed #C9A39A;border-radius:6px;color:#333">' +
      '<div style="font-size:11px;font-weight:800;color:#5A2A20;margin-bottom:3px">KUNDECHAT</div><div class="q-logg" style="font-size:12px;max-height:180px;overflow:auto;color:#555">Henter chat …</div>' +
      '<div style="font-size:11px;font-weight:800;color:#5A2A20;margin:8px 0 3px">MELDING TIL KUNDEN (ikke sendt, kan redigeres)</div>' +
      '<div class="q-venter" style="font-size:12px;margin:0 0 4px"></div>' +
      '<textarea class="q-tekst" rows="4" placeholder="Skriv ny melding …" style="width:100%;box-sizing:border-box;font:inherit;font-size:13px;padding:6px;border:1px solid #C9A39A;border-radius:6px"></textarea>' +
      '<div style="margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<span class="q-knapper" style="display:contents"><button type="button" class="q-send" style="' + knapp + 'border:0;background:#004225;color:#fff;font-weight:700">Send</button>' +
      '<button type="button" class="q-avvis" style="' + knapp + 'border:1px solid #8B2A1A;background:#fff;color:#8B2A1A;font-weight:700">Avvis</button></span>' +
      '<button type="button" class="q-tilgang" style="' + knapp + 'border:1px solid #004225;background:#fff;color:#004225;font-weight:700;display:none">Be om tilgang</button>' +
      '<a href="' + erp + '" target="_blank" rel="noopener" style="font-size:12px;color:#004225">Åpne i ERP</a></div>' +
      '<div class="q-status" style="margin-top:6px;font-size:12px"></div></div>';
    var ta = el.querySelector('.q-tekst'), logg = el.querySelector('.q-logg'), st = el.querySelector('.q-status'), ve = el.querySelector('.q-venter');
    ta.value = utkast || '';
    var vis = function (L) {
      logg.innerHTML = (L && L.length) ? L.map(function (m) { return '<div style="margin-bottom:4px"><b>' + (m.fra === 'PEASY' ? 'Peasy' : 'Kunden') + '</b> · ' + esc(auQaTid(m.tid)) + ' · id ' + esc(m.id) + '<div style="white-space:pre-line;color:#222">' + esc(m.tekst) + '</div></div>'; }).join('') : '<i>Ingen meldinger i kundechatten.</i>';
      /* c630 (Mike 21.10): utkast som allerede er sendt fra Peasy -> tomt felt med placeholder. Siste melding fra Peasy -> «Venter på svar fra kunden siden …». */
      if (L && L.length && ta.value.trim() && L.some(function (m) { return m.fra === 'PEASY' && auNesteLik(m.tekst, ta.value); })) ta.value = '';
      var siste = (L && L.length) ? L.slice().sort(function (a, b) { return new Date(a.tid) - new Date(b.tid); })[L.length - 1] : null;
      ve.innerHTML = (siste && siste.fra === 'PEASY') ? '<b style="color:#8A5A00">Venter på svar fra kunden siden ' + esc(auQaTid(siste.tid).replace(/\.?,? /, ' ')) + '</b>' : '';
    };
    var kn = el.querySelector('.q-knapper'), tb = el.querySelector('.q-tilgang');
    kn.style.display = 'none';
    var visTilgang = function (melding) {
      var har = !!auQaEnhet(), venter = false; try { venter = !!localStorage.getItem(AU_QA_VENT); } catch (e) {}
      kn.style.display = (har && AU_ROLLE === 'mike') ? 'contents' : 'none'; tb.style.display = har ? 'none' : '';
      tb.disabled = venter; tb.style.opacity = venter ? '.5' : '';
      if (melding != null) st.innerHTML = melding;
      else if (!har) st.innerHTML = venter ? '<span style="color:#5E6B62">Venter på godkjenning fra Mike (mail sendt, lenken gjelder 30 min) …</span>' : '<span style="color:#5E6B62">Send og Avvis krever godkjent enhet.</span>';
      if (!har && venter) auQaPollStart(function (ok) { visTilgang(ok ? '<b style="color:#004225">Enheten er godkjent. Send og Avvis er klare.</b>' : '<b style="color:#8B2A1A">Ikke godkjent (utløpt). Be om tilgang på nytt.</b>'); });
    };
    tb.onclick = function () {
      if (tb.disabled) return;
      /* c640: navn er påkrevd; koden vises og leses opp for Mike. */
      auQaDialog('<b>Be om tilgang</b><div style="margin-top:6px">Skriv navnet ditt. Du får en 6-sifret kode som du leser opp for Mike.</div><textarea rows="1" maxlength="40" placeholder="Navnet ditt" style="width:100%;box-sizing:border-box;font:inherit;margin-top:8px;padding:6px;border:1px solid #bbb;border-radius:6px"></textarea>', 'Be om tilgang', function (o) { return o.querySelector('textarea').value.trim().length >= 2; }).then(function (svar) {
      if (!svar || !svar.verdi) return;
      tb.disabled = true; st.textContent = 'Sender forespørsel …';
      fetch(auQaBase() + '/tilgang/be', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-QA-Enhet': (window.paEnhet ? window.paEnhet() : '') }, body: JSON.stringify({ enhetsnavn: auQaEnhetsnavn(), navn: svar.verdi.slice(0, 40) }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (j && j.ok && j.id) { try { localStorage.setItem(AU_QA_VENT, j.id); } catch (e) {} visTilgang(j.kode ? '<span style="color:#1B5E20">Les opp denne koden for Mike: <b style="font-size:18px;letter-spacing:3px">' + esc(String(j.kode).replace(/(\d{3})(\d{3})/, '$1 $2')) + '</b></span>' : null); }
          else { tb.disabled = false; st.innerHTML = '<b style="color:#8B2A1A">' + esc((j && j.err) || 'Feil') + '</b>'; }
        }).catch(function () { tb.disabled = false; st.innerHTML = '<b style="color:#8B2A1A">Mini svarer ikke.</b>'; });
      });
    };
    visTilgang();
    var feil = function (j) {
      if (j && j.enhet === false) { /* c643: slett bare hvis Minien bekrefter at enheten ikke er godkjent */ if (window.paSjekkEnhet) window.paSjekkEnhet().then(function (ok) { if (!ok) visTilgang(); }); return '<b style="color:#8B2A1A">Enheten ble ikke godkjent for dette. Prøv igjen.</b>'; }
      if (j && j.status === 403) return '<b style="color:#8B2A1A">Mangler rettighet i ERP – avvis i ERP: Behandling → Avvise</b> · <a href="' + esc(j.erp_url || erp) + '" target="_blank" rel="noopener">Åpne bilen i ERP</a>';
      return '<b style="color:#8B2A1A">' + esc((j && j.err) || 'Ukjent feil') + '</b>';
    };
    var hent = function () { return auQaPost('/chat/les', { internnr: id }).then(function (j) {
      if (j && j.error === 'forbidden') { auSettRolle('team'); bareUtkast(); return; }
      if (j && j.ok) { auSettRolle('mike'); visTilgang(); vis(j.meldinger); } else logg.innerHTML = feil(j);
    }); };
    hent();
    var opptatt = false;
    el.querySelector('.q-send').onclick = function () {
      if (opptatt) return;
      var tekst = ta.value.trim();
      if (!tekst) { st.innerHTML = '<b style="color:#8B2A1A">Teksten er tom.</b>'; return; }
      auQaDialog('<b>Er du sikker?</b><div style="margin-top:6px">Denne teksten sendes til kunden i kundechatten (e-postvarsel), nøyaktig slik:</div><div style="margin-top:6px;padding:8px;background:#F5F5F0;border-radius:6px;white-space:pre-line">' + esc(tekst) + '</div>', 'Send til kunden').then(function (svar) {
        if (!svar) return;
        opptatt = true; st.textContent = 'Sender …';
        auQaPost('/chat/send', { internnr: id, tekst: tekst, bekreftet: true }).then(function (j) {
          opptatt = false;
          if (j && j.meldinger) vis(j.meldinger);
          st.innerHTML = (j && j.ok) ? '<b style="color:#004225">Sendt. Meldings-id ' + esc(j.melding_id) + '.</b>' : feil(j);
        });
      });
    };
    el.querySelector('.q-avvis').onclick = function () {
      if (opptatt) return;
      auAvvisDialog(id, auAvvis(ag) ? 'Avvist: reparasjonsobjekt (' + auKortGrunn(ag) + ')' : '', st, feil, function (v) { opptatt = v; });
    };
  }
  /* c628: rolle fra serverens svar på /qa/chat/les: 'mike' (200) eller 'team' (403 forbidden, KUN_MIKE). null = ikke kjent ennå. */
  var AU_ROLLE = null;
  function auSettRolle(r) {
    if (AU_ROLLE === r) return; AU_ROLLE = r;
    [].forEach.call(document.querySelectorAll('[data-kun-mike]'), function (x) { if (r === 'mike') x.style.display = ''; else x.remove(); });
    if (r === 'team') [].forEach.call(document.querySelectorAll('.au-qa-chat-alle'), function (x) { x.remove(); });
  }
  var AU_ERP_BIL = function (id) { return 'https://biladministrasjon.no/cars_driveno/processing/final_estimate/' + encodeURIComponent(id); };
  function auKortGrunn(ag) {
    var g = String((ag && ((ag.fsd && ag.fsd.avvis && ag.fsd.avvis_grunn) || (ag.benchmark && ag.benchmark.avvis && ag.benchmark.avvis_grunn))) || '').trim();
    g = g.split(/[.;:]/)[0].trim(); return g ? (g.length > 60 ? g.slice(0, 57).trim() + '…' : g.charAt(0).toLowerCase() + g.slice(1)) : 'se agent';
  }
  function auAvvisDialog(id, forslag, st, feil, opptatt) {
    /* c629 (Mike 21.10): kommentaren er INTERN i ERP. Kort og saklig, ingen hilsen, ingen du/dere, ingen beklagelse. */
    /* c707 (Mike 11.11): hjelpetekst fjernet. feltet er alltid forhåndsutfylt med «Mike» (forslag fra kaller ignoreres). */
    auQaDialog('<b>Er du sikker på at bilen skal avvises?</b><div style="margin-top:6px">ERP sender da automatisk kundemailen «Vi har avsluttet saken …» til kunden.</div><div style="margin-top:8px;font-weight:700">Intern kommentar i ERP (påkrevd)</div><textarea rows="2" placeholder="Avvist: …" style="width:100%;box-sizing:border-box;font:inherit;padding:6px;border:1px solid #bbb;border-radius:6px">' + esc('Mike') + '</textarea>', 'Avvis bilen', function (o) { return !!o.querySelector('textarea').value.trim(); }).then(function (svar) {
      if (!svar || !svar.verdi) return;
      var card = st.closest ? st.closest('.qa-card') : null; /* c695 (Mike 09.11): kortet forsvinner etter avvis uten reload */
      opptatt(true); st.textContent = 'Avviser …';
      if (card) card.style.opacity = '0.4';
      auQaPost('/avvis', { internnr: id, kommentar: svar.verdi, bekreftet: true }).then(function (j) {
        opptatt(false);
        if (j && j.ok) {
          st.innerHTML = '<b style="color:#004225">Avvist i ERP.</b>';
          if (window.qaFjernKort) window.qaFjernKort(id, card);
        } else {
          if (card) card.style.opacity = '';
          st.innerHTML = feil(j);
        }
      });
    });
  }
  /* c628 (Mike 21.10): kjøretøytype (Vegvesen N1/M1, ellers car.info) i sammendraget, uten å trykke +. */
  function auKjoretoy(c, b) {
    var km = c.querySelector('.qa-kmtopp'); if (!km || !km.parentNode) return;
    var kt = b.kjoretoytype, sp = c.querySelector('.au-kjt');
    if (!kt || !kt.type) { if (sp) sp.remove(); return; }
    if (!sp) { sp = document.createElement('span'); sp.className = 'au-kjt'; km.parentNode.insertBefore(sp, km.nextSibling); }
    var h = ' · <b style="color:' + (kt.type === 'Varebil' ? '#8A4B00' : '#004225') + '">' + esc(kt.type) + (kt.kode ? ' (' + esc(kt.kode) + ')' : '') + '</b>';
    /* c771 (Mike 8.12: «kan vi få opp antall seter i qa kort»): antall seter fra Vegvesen (b.seter fra auto-score). Uten tall vises ingenting. */
    var seter = Number(b.seter) > 0 ? Math.round(Number(b.seter)) : 0;
    if (seter) h += ' · <b style="color:#004225">' + seter + ' seter</b>';
    if (sp.getAttribute('data-sig') !== h) { sp.innerHTML = h; sp.setAttribute('data-sig', h); sp.title = 'Kjøretøygruppe fra ' + (kt.kilde || '') + (seter ? ' · seter fra Vegvesen' : ''); }
  }
  /* c683 (Mike 03.11): tidligere saker med samme regnr. Liste 1–4 = grå info (ingen Avvis). Etter liste 4, vært på auksjon
     eller henting bestilt men ikke gjennomført = rød ALARM (Avvis kun her). Gammelt dataformat: bare duplikat.aktiv. */
  /* c714 (Mike 12.11): DOG HOUSE-stripe øverst på kortet når regnr står på Dog house-lista (b.doghouse fra auto-score).
     Bare varsel: ingen knapp, ingen stopp, rører aldri pris eller SEND. */
  function auDoghouse(c, b) {
    var x = c.querySelector('.au-doghouse');
    var d = b && b.doghouse;
    /* c716 (Mike 12.11): ingen stripe i kortet. Dog house vises bare som lite merke i bilhodet (.au-dh). */
    if (x) x.remove();
    return;
    if (!d) { if (x) x.remove(); return; }
    var sig = JSON.stringify(d);
    if (x && x.getAttribute('data-dh') === sig) return;
    if (!x) { x = document.createElement('div'); x.className = 'au-doghouse'; }
    x.setAttribute('data-dh', sig);
    x.style.cssText = 'margin:0 0 10px;padding:9px 12px;background:#C62828;color:#fff;border-radius:8px;font-size:13.5px;font-weight:700;line-height:1.45';
    x.innerHTML = '&#128054; DOG HOUSE: ' + esc(b.regnr || '') + ' – ' + esc(d.grunn || '');
    var topp = c.firstElementChild;
    if (x.parentNode !== c) { if (topp && topp.nextSibling) c.insertBefore(x, topp.nextSibling); else c.appendChild(x); }
  }
  function auDuplikat(c, b) {
    var saker = b.tidligere_saker || (b.duplikat && b.duplikat.aktiv === true ? [{ id: b.duplikat.id, nivaa: 'alarm', tekst: 'Duplikat av #' + b.duplikat.id }] : []);
    var x = c.querySelector('.au-duplikat');
    if (!saker.length) { if (x) x.remove(); return; }
    var alarm = saker.filter(function (s) { return s.nivaa === 'alarm'; });
    var sig = JSON.stringify(saker);
    if (x && x.getAttribute('data-dup') === sig) return;
    if (x) x.remove();
    var id = String(b.id || '');
    x = document.createElement('div'); x.className = 'au-duplikat'; x.setAttribute('data-dup', sig);
    x.style.cssText = alarm.length
      ? 'margin:0 0 10px;padding:9px 12px;background:#FDECEA;border:2px solid #C62828;border-radius:8px;font-size:13px;line-height:1.45;color:#7A1C1C;display:flex;gap:10px;align-items:center;flex-wrap:wrap'
      : 'margin:0 0 8px;padding:5px 10px;background:#F2F4F1;border:1px solid #DCE1D9;border-radius:6px;font-size:12px;line-height:1.4;color:#5E6B62;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
    var rader = saker.map(function (s) {
      var lenke = '<a href="' + AU_ERP_BIL(s.id) + '" target="_blank" rel="noopener" style="color:inherit;font-weight:600">#' + esc(s.id) + '</a>';
      var tekst = esc(s.tekst || '').replace('#' + esc(s.id), lenke);
      var gire = s.gire && s.gire.lenke ? ' · <a href="' + esc(s.gire.lenke) + '" target="_blank" rel="noopener" style="color:inherit">Gire-oppdrag</a>' : '';
      return '<span style="flex-basis:100%">' + (s.nivaa === 'alarm' ? '<b>ALARM:</b> ' : 'ℹ︎ ') + tekst + gire + '</span>';
    }).join('');
    x.innerHTML = rader + (alarm.length && /^\d+$/.test(id) && AU_ROLLE !== 'team' ? '<button type="button" class="q-dup-avvis" data-kun-mike style="' + (AU_ROLLE === 'mike' ? '' : 'display:none;') + 'margin-left:auto;font-size:12px;padding:5px 12px;border-radius:6px;cursor:pointer;border:1px solid #8B2A1A;background:#fff;color:#8B2A1A;font-weight:700">Avvis #' + esc(id) + '</button>' : '') +
      '<span class="q-dup-st" style="flex-basis:100%;font-size:12px"></span>';
    var topp = c.firstElementChild; if (topp && topp.nextSibling) c.insertBefore(x, topp.nextSibling); else c.appendChild(x);
    var kn = x.querySelector('.q-dup-avvis'), st = x.querySelector('.q-dup-st'), opp = false;
    if (kn) kn.onclick = function () {
      if (opp) return;
      var feil = function (j) { if (j && j.error === 'forbidden') return '<b style="color:#8B2A1A">Bare Mikes enhet kan avvise.</b>'; if (j && j.status === 403) return '<b style="color:#8B2A1A">Mangler rettighet i ERP – avvis i ERP: Behandling → Avvise</b> · <a href="' + esc(j.erp_url || AU_ERP_BIL(id)) + '" target="_blank" rel="noopener">Åpne bilen i ERP</a>'; return '<b style="color:#8B2A1A">' + esc((j && j.err) || 'Ukjent feil') + '</b>'; };
      auAvvisDialog(id, 'Avvist: ' + (alarm[0] ? alarm[0].tekst : 'tidligere sak'), st, feil, function (v) { opp = v; });
    };
  }
  /* c683 (Mike 03.11): kjørbarhet vurdert av FSD/BM ut fra kundens tekst/mangellapp. nei/usikker = manuell sjekk. */
  /* c706 (Mike 11.11): vis linjen bare ved nei/usikker, ikke ved ja. */
  function auKjorbar(c, b) {
    var k = b.kjorbar, x = c.querySelector('.au-kjorbar');
    if (!k || !k.verdi) { if (x) x.remove(); return; }
    if (k.verdi === 'ja') { if (x) x.remove(); return; }
    var sig = k.verdi + '|' + (k.grunn || '');
    if (x && x.getAttribute('data-sig') === sig) return;
    if (!x) { x = document.createElement('div'); x.className = 'au-kjorbar'; var d = c.querySelector('.au-duplikat'); var ref = d || c.firstElementChild; if (ref && ref.nextSibling) c.insertBefore(x, ref.nextSibling); else c.appendChild(x); }
    x.setAttribute('data-sig', sig);
    var rod = k.verdi === 'nei', gul = k.verdi === 'usikker';
    x.style.cssText = 'margin:0 0 8px;padding:' + (rod || gul ? '7px 12px' : '4px 10px') + ';border-radius:6px;font-size:' + (rod || gul ? '13px' : '12px') + ';line-height:1.4;' +
      (rod ? 'background:#FDECEA;border:2px solid #C62828;color:#7A1C1C' : gul ? 'background:#FFF6E0;border:1px solid #D4A017;color:#6B4E00' : 'background:#F2F4F1;border:1px solid #DCE1D9;color:#5E6B62');
    x.innerHTML = '<b>Kjørbar: ' + esc(k.verdi) + '</b>' + (rod || gul ? ' – manuell sjekk' : '') + (k.grunn ? ' · ' + esc(k.grunn) : '') + (k.hvem ? ' <span style="opacity:.7">(' + (k.hvem === 'bm' ? 'BM' : 'FSD') + ')</span>' : '');
  }
  /* c628: kundechat + Avvis på kort som ikke har stopp-boksen (den har sin egen chat). */
  function auChatAlle(c, b, ag) {
    var id = String(b.id || ''), x = c.querySelector('.au-qa-chat-alle');
    var harStopp = !!c.querySelector('.au-stopp-boks .au-qa-chat');
    if (harStopp || AU_ROLLE === 'team' || !/^\d+$/.test(id)) { if (x) x.remove(); return; }
    if (x && x.getAttribute('data-id') === id) return;
    if (x) x.remove();
    x = document.createElement('div'); x.className = 'au-qa-chat-alle'; x.setAttribute('data-id', id);
    var rad = c.querySelector('.qa-actions');
    if (rad && rad.parentNode) rad.parentNode.insertBefore(x, rad); else c.appendChild(x);
    auQaChat(x, b, ag, '');
  }
  function auStoppVisning(c, b, ag) {
    var gamle = [];
    [].forEach.call(c.querySelectorAll('div'), function (d) {
      var st = d.getAttribute('style') || '', t = (d.textContent || '').trim();
      if (/grid-template-columns:\s*44px/.test(st)) gamle.push(d);
      else if (d.children.length <= 3 && (/^Kunde ser \d+/.test(t) || /sendes til kunden/.test(t))) gamle.push(d);
    });
    [].forEach.call(c.querySelectorAll('table'), function (tb) { if (/^\s*Lag/.test((tb.querySelector('tr') || {}).textContent || '') && /Finn-utpris/.test(tb.textContent)) gamle.push(tb.closest('div') && tb.closest('div') !== c ? tb.parentNode : tb); });
    [].forEach.call(c.querySelectorAll('span,div'), function (x) { if (x.children.length === 0 && /^Skrives:/.test((x.textContent || '').trim())) gamle.push(x); });
    gamle.forEach(function (x) { if (x && x.style) x.style.display = 'none'; });
    if (!c.querySelector('.au-stopp-boks')) {
      var anker = gamle[0]; if (!anker || !anker.parentNode) return;
      var F = ag.fsd || {}, B = ag.benchmark || {};
      var bx = document.createElement('div'); bx.className = 'au-stopp-boks';
      bx.style.cssText = 'margin:8px 0;padding:10px 12px;background:#F8E6E1;border:1px solid #E0A99C;border-radius:8px;font-size:13px;line-height:1.45;color:#5A2A20';
      if (auAvvis(ag)) bx.innerHTML = '<b>Reparasjonsobjekt. Avvis er et varsel — QA bestemmer, SEND er ikke sperret.</b>' +
        '<div style="margin-top:4px">' + esc(auAvvisGrunn(ag)) + '</div>' +
        '<div style="margin-top:4px">FSD ' + (F.pris ? auKr(F.pris) : '–') + ' · BM ' + (B.pris ? auKr(B.pris) : '–') + '</div>' +
        '<div style="margin-top:6px;color:#004225"><b>Sett Finn-pris eller Antatt bud under</b> — da skrives Lav–høy til ERP, og SEND følger som for andre manuelt prisede biler.</div>';
      else {
        /* c615 (innsikt 19.10 punkt 2): «Trenger avklaring» + utkast til spørsmål til kunden. Bare et utkast: Mike kopierer og sender selv i ERP-chatten. */
        var sp = [];
        [F.stopp ? F.stopp_grunn : null, B.stopp ? B.stopp_grunn : null].forEach(function (g) { (String(g || '').match(/[^.?!]*\?/g) || []).forEach(function (q) { q = q.trim(); if (q && sp.indexOf(q) < 0) sp.push(q); }); });
        var utkast = sp.length ? 'Hei! ' + sp.join(' ') : '';
        /* c624 (20.10): stopp_grunn er nå en ferdig kundemelding («Hei! Du skriver … Kan du …?»). Da brukes den hel, FSD først. */
        var ferdig = [F.stopp ? F.stopp_grunn : null, B.stopp ? B.stopp_grunn : null].filter(function (g) { return /^\s*Hei\b/i.test(String(g || '')); })[0];
        if (ferdig) utkast = String(ferdig).trim();
        bx.innerHTML = '<b>Trenger avklaring. ' + esc(auStoppHvem(ag)) + ' stoppet bilen, ingen pris er skrevet til ERP.</b>' +
          '<div style="margin-top:4px">FSD ' + (F.pris ? auKr(F.pris) : '–') + ' · BM ' + (B.pris ? auKr(B.pris) : '–') + '</div>' +
          (utkast ? '' : '<div style="margin-top:4px">' + esc(auStoppGrunn(ag)) + '</div>') + /* c635: teksten står i utkastet, ikke to ganger */
          '<div class="au-qa-chat"></div>' +
          '<div style="margin-top:6px;color:#004225"><b>Pris bilen med «Sett Finn-pris» eller «Antatt bud» under når svaret er klart.</b></div>';
        auQaChat(bx.querySelector('.au-qa-chat'), b, ag, utkast);
      }
      anker.parentNode.insertBefore(bx, anker);
    }
  }
  function auMidPris(c, b, ag) {
    var mid = ag.mid_pris, ff = ag.mid_ff;
    var manuell = auErManuell(ag, b);
    if ((auStopp(ag) || auAvvis(ag)) && !mid && !manuell) { auStoppVisning(c, b, ag); return; }
    var sb = c.querySelector('.au-stopp-boks'); if (sb) sb.remove();
    if (!mid || !ff || ff.feil) return;
    var arm = String(b.arm || 'A').toUpperCase();
    var r1 = function (n) { return n == null ? null : Math.round(n / 1000) * 1000; };
    /* c739 (Mike 24.11): B-kolonnen er erstattet med «A uten flagg» (samme fossefall uten flaggtillegg, mid_ff.profiler.uten_flagg).
       profiler.b beholdes i data, vises ikke. Mangler uten_flagg: lik A. Ordna er uendret (× 0,75 av A etter flagg).
       c740 (Mike 24.11): Peasy-avgift vises m/avr i alle tre kolonner, samme som ERP-kortet: Forventet bud − avgift = midt. */
    var prof = ff.profiler || null;
    var band = function (key, fallback) {
      var p = prof && prof[key];
      if (p && p.lav) return p;
      return fallback;
    };
    var A = band('a', { midt: r1(ff.a), lav: r1(ff.lav), hoy: r1(ff.hoy) });
    var U = band('uten_flagg', null);
    var O = band('ordna', { midt: r1(ff.ordna != null ? ff.ordna : (A.midt != null ? A.midt * 0.75 : null)), lav: null, hoy: null });
    if (O.lav == null && O.midt != null) { O.lav = O.midt; O.hoy = O.midt; }
    var B = band('b', null); /* beholdt i data, vises ikke */
    /* c731 (Mike 23.11): bilen er priset fra antatt bud. Da er budet Peasy-bud midt: ingen Peasy-avgift og ingen armfaktor.
       Minien sender tallene som ble skrevet til ERP (mid_ff.bud). Armen spiller ingen rolle, så alle tre kolonner viser det samme. */
    var budFf = ff.bud && ff.bud.midt > 0 && ff.bud.lav > 0 && ff.bud.hoy > 0 ? ff.bud : null;
    if (budFf) { A = { midt: budFf.midt, lav: budFf.lav, hoy: budFf.hoy }; U = { midt: budFf.midt, lav: budFf.lav, hoy: budFf.hoy }; O = { midt: budFf.midt, lav: budFf.lav, hoy: budFf.hoy }; }
    var aktiv = arm === 'B' ? (B || A) : arm === 'ORDNA' ? O : A;
    if (b.erp_lav && b.erp_hoy) { aktiv.lav = b.erp_lav; aktiv.hoy = b.erp_hoy; }
    var pct = function (n) { return n ? Math.round(n / mid * 100) + ' %' : ''; };
    var k = function (n) { return n ? auKr(n) : '–'; };
    /* c738 (Mike 24.11): ny prising med flagg. Flagget (Slitt bil / Nyere bil) vises ved A når bilen er priset med ny regel (b.ny_prising fra auto-score v4.22). */
    var np = b.ny_regel && b.ny_prising && b.ny_prising.flagg ? b.ny_prising : null;
    var npNavn = np ? ((typeof window.abFlaggKortNavn === 'function') ? window.abFlaggKortNavn(np.flagg) : (np.flagg.kort || np.flagg.navn || '')) : '';
    var npTekst = np ? npNavn + (np.pct != null && Number(np.tillegg_kr) > 0 ? ' ' + String(np.pct).replace('.', ',') + ' %' : '') : '';
    if (!U) U = npTekst ? { midt: null, lav: null, hoy: null } : { midt: A.midt, lav: A.lav, hoy: A.hoy }; /* mangler uten_flagg: lik A bare når det ikke er flagg (ellers – til Minien har levert tallene) */
    var sig = JSON.stringify([mid, A, U, O, arm, b.erp_lav, b.erp_hoy, npTekst]);
    /* c747 (Mike 27.11): øverste prisboks (A / A uten flagg / Ordna med Lav, Finn-pris, Høy og %) er fjernet.
       Flaggtekst vises i tabellens A-kolonneheader. Hvilken variant som sendes til ERP er fortsatt merket med ✓.
       Prosentene ligger i raden Lav – høy, med samme pct() som boksen brukte. */
    var grid = [].filter.call(c.querySelectorAll('div'), function (d) { return /grid-template-columns:\s*(44|88)px/.test(d.getAttribute('style') || ''); })[0];
    if (grid) { grid.style.display = 'none'; grid.innerHTML = ''; }
    /* c736 (Mike 24.11): SKYGGE for ny prising med flagg (slitte og nyere biler, alt annet A). Minien regner hva Lav–høy ville blitt
       (b.flagg_skygge fra auto-score v4.21). Bare én linje under prisoversikten. Ingenting er slått på: pris, arm og Send er som før. */
    /* c738: skyggelinja forsvinner når bryteren er på (og for biler priset med ny regel). */
    var fskAv = !!b.ny_regel || ((typeof window.abFlaggIBruk === 'function') && window.abFlaggIBruk());
    var fsk = fskAv ? null : b.flagg_skygge, fskEl = c.querySelector('.au-flagg-skygge');
    if (fsk && fsk.lav > 0 && fsk.hoy > 0 && grid && grid.parentNode) {
      var fskHva = fsk.flagg ? esc(fsk.flagg.navn || 'Flagg') + (fsk.flagg.slitasjetall != null && /^slitt/.test(fsk.flagg.id || '') ? ', slitasjetall ' + esc(String(fsk.flagg.slitasjetall).replace('.', ',')) : '') : 'A';
      var fskH = '<b>Ny prising (ikke i bruk):</b> ' + fskHva + ' → <b>' + k(fsk.lav) + '–' + k(fsk.hoy) + '</b>.' +
        (fsk.lav_i_dag ? ' I dag ' + k(fsk.lav_i_dag) + '–' + k(fsk.hoy_i_dag) + (fsk.arm_i_dag ? ' (' + esc(fsk.arm_i_dag) + ')' : '') + '.' : '');
      if (!fskEl) { fskEl = document.createElement('div'); fskEl.className = 'au-flagg-skygge'; grid.parentNode.insertBefore(fskEl, grid.nextSibling); }
      if (fskEl.getAttribute('data-sig') !== fskH) { fskEl.innerHTML = fskH; fskEl.setAttribute('data-sig', fskH);
        fskEl.style.cssText = 'margin:0 0 10px;padding:6px 10px;border:1px dashed #9AA39C;border-radius:6px;background:#FAFAF7;font-size:12px;line-height:1.45;color:#3B4740;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere'; }
    } else if (fskEl) fskEl.remove();
    /* c768 (Mike 2.12): SKYGGE for «Tillegg per drivstoff». Minien regner hva Lav–høy ville blitt (b.drivstoff_skygge fra
       auto-score v4.34). Bare én linje under prisoversikten. Ingenting er slått på. Linja forsvinner når bryteren er på. */
    var dsk = b.drivstoff_skygge, dskEl = c.querySelector('.au-drivstoff-skygge');
    if (dsk && dsk.lav > 0 && dsk.hoy > 0 && grid && grid.parentNode) {
      var dskH = '<b>Drivstofftillegg (ikke i bruk):</b> ' + esc(dsk.navn || 'Drivstoff') + ' ' + esc(String(dsk.pct).replace('.', ',')) + ' %' + (dsk.kilde === 'forslag' ? ' (forslag, raden er tom)' : '') +
        ' → <b>' + k(dsk.lav) + '–' + k(dsk.hoy) + '</b>.' + (dsk.lav_i_dag ? ' I dag ' + k(dsk.lav_i_dag) + '–' + k(dsk.hoy_i_dag) + '.' : '');
      if (!dskEl) { dskEl = document.createElement('div'); dskEl.className = 'au-drivstoff-skygge'; var etter = c.querySelector('.au-flagg-skygge') || grid; etter.parentNode.insertBefore(dskEl, etter.nextSibling); }
      if (dskEl.getAttribute('data-sig') !== dskH) { dskEl.innerHTML = dskH; dskEl.setAttribute('data-sig', dskH);
        dskEl.style.cssText = 'margin:0 0 10px;padding:6px 10px;border:1px dashed #9AA39C;border-radius:6px;background:#FAFAF7;font-size:12px;line-height:1.45;color:#3B4740;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere'; }
    } else if (dskEl) dskEl.remove();
    [].forEach.call(c.querySelectorAll('div'), function (d) {
      if (d.children.length > 3) return;
      var t = (d.textContent || '').trim();
      if (/^Kunde ser \d+/.test(t)) { d.innerHTML = '<b>Kunde ser ' + pct(aktiv.lav).replace(' %', '') + '–' + pct(aktiv.hoy) + ' av Finn</b> · ' + k(aktiv.lav) + '–' + k(aktiv.hoy) + ' kr'; if (d.parentElement && d.parentElement.classList.contains('au-mid-linjer')) d.parentElement.style.display = ''; }
      else if (/^Finn-pris [\d\s]+$/.test(t)) { d.textContent = 'Finn-pris (Mid) ' + k(mid); if (d.parentElement && d.parentElement.classList.contains('au-mid-linjer')) d.parentElement.style.display = ''; }
      else if (/Lav [\d\s]+ sendes til kunden/.test(t)) { d.innerHTML = '<b>' + (arm === 'ORDNA' ? 'Ordna' : arm) + (arm === 'A' && npTekst ? ' · ' + esc(npTekst) : '') + '</b> Lav <b>' + k(aktiv.lav) + '</b> sendes til kunden (' + (budFf ? 'antatt bud er midt' : 'fossefall fra Mid') + ').'; if (d.parentElement && d.parentElement.classList.contains('au-mid-linjer')) d.parentElement.style.display = ''; }
    });
    var tabell = [].filter.call(c.querySelectorAll('table'), function (t) { return /^\s*Lag/.test((t.querySelector('tr') || {}).textContent || '') && /Finn-utpris/.test(t.textContent); })[0];
    if (tabell && tabell.getAttribute('data-mid') !== sig) {
      tabell.setAttribute('data-mid', sig);
      tabell.style.display = '';
      var td = 'padding:2px 3px;border-top:1px solid #E7EBE4;text-align:right;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px';
      /* c603 = c593 (Mike 15.10, «slik det var»): trekkene står i alle tre kolonner, profil-linjen viser hva B og Ordna trekker fra A,
         og kolonnen som skrives til ERP er markert. */
      var kol = arm === 'ORDNA' ? 2 : 0; /* c739: kolonne 1 er «A uten flagg», aldri den som skrives til ERP */
      var cell = function (v, ix, bold) { return '<td style="' + td + (ix === kol ? ';background:#E8F5E9' : '') + (bold ? ';font-weight:700' : '') + '">' + v + '</td>'; };
      var bel = function (n) { return n == null ? '–' : (n < 0 ? '−' : '') + auKr(Math.abs(n)); };
      var rows = '';
      ff.trinn.forEach(function (l) {
        var sum = l[2] === 'sum', navn = l[2] === 'start' ? 'Finn-utpris (Mid)' : (sum ? '= ' : '− ') + esc(l[0] === 'Midt' ? 'Peasy-bud midt' : (l[0] === 'Peasy-avgift' ? 'Peasy-avgift m/avr.' : l[0]));
        var v = [l[1], l[1], l[1]];
        if (budFf && l[0] === 'Peasy-avgift') return; /* c731: antatt bud er midt, avgiften trekkes ikke */
        if (budFf && l[0] === 'Midt') {
          rows += '<tr class="au-ff-bud"><td colspan="4" style="padding:2px 3px;border-top:1px solid #E7EBE4;font-size:11px;color:#2F5E43">Antatt bud er midt: ingen Peasy-avgift, ingen armfaktor.</td></tr>';
          v = [A.midt, U.midt, O.midt];
        } else if (l[0] === 'Midt') {
          rows += '<tr><td style="padding:2px 3px;border-top:1px solid #E7EBE4;overflow:hidden;text-overflow:ellipsis;font-size:11px">− Profil (Ordna 0,75 av A)</td>' + cell('0', 0) + cell('0', 1) + cell(bel(O.midt != null && A.midt != null ? O.midt - A.midt : null), 2) + '</tr>';
          v = [A.midt, U.midt, O.midt];
        } else {
          /* c739: «A uten flagg» har egne trekk (margin uten tillegg, AR-salær, avgift) når Minien har sendt dem. */
          if (U && l[0] !== 'Finn-utpris' && l[0] !== 'Finn-utpris (Mid)') {
            if (/Forhandlermargin/.test(String(l[0])) && U.forhandlermargin != null) v[1] = U.forhandlermargin;
            else if (l[0] === 'AR-salær' && U.salaer_ar != null) v[1] = U.salaer_ar;
            else if (l[0] === 'Forventet bud' && U.ar_bud != null) v[1] = U.ar_bud;
          }
          /* c740: Peasy-avgift m/avr i alle kolonner (Forventet bud − avgift = midt). Ordna viser A's avgift; profillinjen tar midten til 0,75. */
          if (l[0] === 'Peasy-avgift') {
            var avrA = A.peasy_avgift_avr, avrU = U && U.peasy_avgift_avr;
            if (avrA == null && A.ar_bud != null && A.midt != null) avrA = -(A.ar_bud - A.midt);
            if (avrU == null && U && U.ar_bud != null && U.midt != null) avrU = -(U.ar_bud - U.midt);
            if (avrA != null) { v[0] = avrA; v[2] = avrA; }
            if (avrU != null) v[1] = avrU;
          }
        }
        rows += '<tr' + (sum ? ' style="font-weight:700"' : '') + '><td style="padding:2px 3px;border-top:1px solid #E7EBE4;overflow:hidden;text-overflow:ellipsis;font-size:11px">' + navn + '</td>' + cell(bel(v[0]), 0) + cell(bel(v[1]), 1) + cell(bel(v[2]), 2) + '</tr>';
      });
      var hd = function (t, ix) {
        var merke = (ix === 0 && npTekst) ? '<div style="font-size:9px;line-height:1.15;color:#9A3C0A;font-weight:700;">' + esc(npTekst) + '</div>' : '';
        return '<td style="' + td + (ix === kol ? ';background:#E8F5E9' : '') + '">' + t + (ix === kol ? ' ✓' : '') + merke + '</td>';
      };
      tabell.className = 'au-ff-stub';
      tabell.style.cssText = 'display:table;width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse;font-size:11px';
      tabell.innerHTML = '<tr style="font-weight:700"><td style="padding:2px 3px;width:34%">Lag</td>' + hd('A', 0) + hd('A uten flagg', 1) + hd('Ordna', 2) + '</tr>' + rows +
        '<tr style="font-weight:700"><td style="padding:2px 3px;border-top:2px solid #2F5E43;overflow:hidden;text-overflow:ellipsis">Lav – høy</td>' + [[A, 0], [U, 1], [O, 2]].map(function (x) {
          var lh = k(x[0].lav) + (pct(x[0].lav) ? ' (' + pct(x[0].lav) + ')' : '') + ' – ' + k(x[0].hoy) + (pct(x[0].hoy) ? ' (' + pct(x[0].hoy) + ')' : '');
          return '<td style="' + td + ';border-top:2px solid #2F5E43;white-space:normal' + (x[1] === kol ? ';background:#E8F5E9' : '') + '">' + lh + '</td>';
        }).join('') + '</tr>';
    }
  }

  // c581: ORIGIN-CV bare fra car.info for denne bilen (dette internnr), ikke fra en eldre registrering av samme regnr.
  // Hk og drivstoff fra car.info (systemeffekt og «Plug-in hybrid»), ikke Vegvesens bensinmotor. «+» viser hele car.info-svaret.
  function auOriginCv(c, b, ag) {
    var box = c.querySelector('.qa-origin-cv'); if (!box) return;
    var ci = ag && ag.bilen && ag.bilen.carinfo;
    var rad = function (t) { return '<div class="qa-origin-cv-row">' + t + '</div>'; };
    var html;
    if (!ci) {
      html = '<div class="qa-origin-cv-h">ORIGIN-CV</div>' + rad(esc(String(b.id)) + ' · ' + esc(b.regnr)) + rad('car.info mangler for ' + esc(String(b.id)));
    } else {
      var hk = ci.hk || ag.bilen.hk;
      var navn = ci.navn || '';
      var ekstra = (ci.tekniske || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
      var pk = ci.pakker ? [].concat(ci.pakker.trim || [], ci.pakker.equip || []).filter(Boolean).join(', ') : '';
      var id = 'au-cvx-' + b.id;
      html = '<div class="qa-origin-cv-h">ORIGIN-CV<button type="button" class="au-cv-pluss" data-t="' + id + '" title="Åpne hele car.info-returen" style="border:1px solid #DCE1D9;background:#fff;border-radius:5px;width:22px;height:20px;cursor:pointer;font-weight:700;color:#0F6E66">+</button></div>' +
        rad(esc(String(b.id)) + ' · ' + esc(b.regnr)) +
        rad('ERP ' + (auKm(ag, b) != null ? auKr(auKm(ag, b)) + ' km' : 'km –') + auKmMerke(ag, b)) +
        rad(esc(navn)) +
        rad([hk ? hk + ' hk' : null, ci.drivstoff ? esc(ci.drivstoff) : null, ci.karosseri ? esc(ci.karosseri) : null].filter(Boolean).join(' · ')) +
        '<div id="' + id + '" hidden style="margin-top:6px;font-size:11.5px;line-height:1.45;max-height:320px;overflow:auto">' +
          (pk ? '<div><b>Pakker:</b> ' + esc(pk) + '</div>' : '') +
          '<div><b>Varsler:</b> ' + esc(ci.varsler && ((ci.varsler.warnings || []).length + (ci.varsler.notifications || []).length) ? JSON.stringify(ci.varsler) : 'ingen') + '</div>' +
          '<ul style="margin:4px 0 0;padding-left:16px">' + ekstra + '</ul></div>';
    }
    if (box.getAttribute('data-sig') === html) return;
    box.innerHTML = html; box.setAttribute('data-sig', html);
    var kn = box.querySelector('.au-cv-pluss');
    if (kn) kn.addEventListener('click', function (e) { e.preventDefault(); var x = document.getElementById(kn.getAttribute('data-t')); if (x) { x.hidden = !x.hidden; kn.textContent = x.hidden ? '+' : '−'; } });
  }
  // c583: årstall i kortets topplinje fra car.info, med ERP-avvik i liten skrift.
  function auAarTopp(c, b, ag) {
    var el = c.querySelector('.qa-aar'); if (!el) return;
    var ci = ag && ag.bil && ag.bil.kilde !== 'vegvesen' && ag.bil.modellaar, erp = (ag && ag.erp_aar) || null;
    var html = ci ? esc(String(ci)) + (erp && Number(erp) !== Number(ci) ? ' <small style="color:#8C978F">ERP ' + esc(String(erp)) + '</small>' : '') : null;
    if (!html) { var t = (el.getAttribute('data-erp') || el.textContent || '').trim(); if (!el.getAttribute('data-erp')) el.setAttribute('data-erp', t); html = esc(t) + (t ? ' <small style="color:#8C978F">(ERP)</small>' : ''); }
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  // c584: km på kortet fra én kilde: km for aktivt internnr (agent.km, samme som ORIGIN-CV). Avvik mot ERP-lista i liten skrift.
  function auKm(ag, b) { return (ag && ag.km) || b.km || null; }
  function auKmMerke(ag, b) { var a = ag && ag.km; return a && b.km && Number(a) !== Number(b.km) ? ' <small style="color:#8C978F">ERP-liste ' + auKr(b.km) + ' km</small>' : ''; }
  function auKmTopp(c, b, ag) {
    var el = c.querySelector('.qa-kmtopp'); var km = auKm(ag, b); if (!el || !km) return;
    var html = Math.round(km / 1000) + 'k km' + auKmMerke(ag, b);
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  // c585: ikoner i headeren for «priset før» og «vært på vår auksjon» (tidligere internnr, bare historikk). Detaljer i tooltip.
  function auHistIkoner(ag) {
    var h = (ag && ag.historikk) || [];
    var k = function (n) { return n ? Math.round(n / 1000) + 'k' : '–'; };
    var priset = h.filter(function (x) { return x.lav || x.hoy; });
    var auk = h.filter(function (x) { return x.hoyeste_bud || x.bud_avvist; });
    var svg = function (d) { return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    var ik = function (tittel, d) { return '<span title="' + esc(tittel) + '" style="display:inline-flex;align-items:center;color:#5E4A1F;cursor:help">' + svg(d) + '</span>'; };
    var ut = '';
    if (priset.length) ut += ik('Priset før: ' + priset.map(function (x) { return (x.dato || '?') + ' ' + k(x.lav) + '–' + k(x.hoy) + ' (internnr ' + x.id + (x.status ? ', ' + x.status : '') + ')'; }).join(' · '), '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>');
    if (auk.length) ut += ik('Vært på vår auksjon: ' + auk.map(function (x) { return (x.dato || '?') + (x.hoyeste_bud ? ' høyeste bud ' + k(x.hoyeste_bud) : '') + (x.bud_avvist ? ', bud avvist ' + x.bud_avvist : '') + ' (internnr ' + x.id + ')'; }).join(' · '), '<path d="M14 6l4 4M9 11l4 4M12.5 4.5l7 7-3 3-7-7z"/><path d="M10.5 12.5L4 19"/><path d="M3 21h8"/>');
    return ut ? '<span class="au-hist-ikoner" style="display:inline-flex;gap:6px;align-items:center;align-self:center;flex-shrink:0">' + ut + '</span>' : '';
  }
  // c571: QA-kortenes oppsett (to i bredden, kortet som kolonne). c720: CSS-en (qa3-css) ligger nå i <head> i peasy-pulse.html.
  // c545: bildevisning i siden (ikke ny fane). Piler, Esc og klikk utenfor lukker.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.au-lb');
    if (!a) return;
    e.preventDefault();
    var liste = []; try { liste = JSON.parse(a.getAttribute('data-bilder') || '[]'); } catch (_) {}
    var ix = Number(a.getAttribute('data-ix')) || 0;
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:99999;display:flex;align-items:center;justify-content:center';
    var img = document.createElement('img'); img.style.cssText = 'max-width:92vw;max-height:86vh;object-fit:contain';
    var nr = document.createElement('div'); nr.style.cssText = 'position:absolute;top:14px;left:0;right:0;text-align:center;color:#fff;font:14px -apple-system,Helvetica,Arial,sans-serif';
    var knapp = function (t, css) { var k = document.createElement('button'); k.type = 'button'; k.textContent = t; k.style.cssText = 'position:absolute;background:rgba(255,255,255,.15);color:#fff;border:0;border-radius:4px;font-size:28px;width:48px;height:48px;cursor:pointer;' + css; return k; };
    var forr = knapp('‹', 'left:12px;top:50%;transform:translateY(-50%)'), nest = knapp('›', 'right:12px;top:50%;transform:translateY(-50%)'), lukk = knapp('×', 'right:12px;top:12px');
    var vis = function (d) { ix = (ix + d + liste.length) % liste.length; img.src = liste[ix]; nr.textContent = (ix + 1) + ' / ' + liste.length; };
    var steng = function () { document.removeEventListener('keydown', tast); o.remove(); };
    var tast = function (ev) { if (ev.key === 'Escape') steng(); else if (ev.key === 'ArrowLeft') vis(-1); else if (ev.key === 'ArrowRight') vis(1); };
    forr.onclick = function (ev) { ev.stopPropagation(); vis(-1); }; nest.onclick = function (ev) { ev.stopPropagation(); vis(1); }; lukk.onclick = steng;
    o.onclick = function (ev) { if (ev.target === o) steng(); };
    o.append(img, nr, lukk); if (liste.length > 1) o.append(forr, nest);
    var x0 = null;
    o.addEventListener('touchstart', function (ev) { x0 = ev.touches[0].clientX; }, { passive: true });
    o.addEventListener('touchend', function (ev) { if (x0 == null) return; var dx = ev.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) vis(dx < 0 ? 1 : -1); }, { passive: true });
    document.body.style.overflow = 'hidden';
    var stengGml = steng; steng = function () { document.body.style.overflow = ''; stengGml(); };
    lukk.onclick = steng; o.onclick = function (ev) { if (ev.target === o) steng(); };
    document.body.appendChild(o); document.addEventListener('keydown', tast); vis(0);
  });
  if (!document.getElementById('au-fold-css')) {
    var st = document.createElement('style'); st.id = 'au-fold-css';
    st.textContent = '#auto-section .au-fold{cursor:pointer;user-select:none}' +
      '#auto-section .au-pl{display:inline-block;width:22px;height:22px;line-height:20px;text-align:center;border:1px solid #004225;border-radius:6px;color:#004225;font-weight:700;margin-right:6px}';
    document.head.appendChild(st);
  }
  function nb(n) { return n == null ? '–' : Math.round(n).toLocaleString('nb-NO'); }
  function k(n) { return n == null ? '–' : Math.round(n / 1000) + 'k'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tid(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleString('nb-NO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function badge(b) {
    return b.ville_sendt
      ? '<span class="au-b au-ok">AUTO</span>'
      : '<span class="au-b au-qa">QA</span>';
  }
  function hvorfor(b) {
    var s = (b.stopp || []).map(function (x) { return '<b>' + esc(x) + '</b>'; });
    return s.concat((b.grunner || []).map(esc)).join(' · ') || '—';
  }
  function rad(b, medTid) {
    return '<tr>' + (medTid ? '<td class="au-m">' + tid(b.tid) + (b.etterpaa ? '<br>etterpå' : '') + '</td>' : '') +
      '<td>' + badge(b) + '</td>' +
      '<td class="au-r au-s' + (b.score >= 80 ? ' hi' : b.score < 50 ? ' lo' : '') + '">' + b.score + '</td>' +
      '<td><b>' + esc(b.regnr) + '</b><div class="au-m">' + esc(b.bil || '') + '</div></td>' +
      '<td>' + esc(b.arm) + '</td>' +
      '<td class="au-r">' + k(b.erp_lav) + '–' + k(b.erp_hoy) + '</td>' +
      (medTid ? '' : '<td class="au-m">' + auDeler(b).map(function (x) { return esc(x[0].toLowerCase()) + ' ' + x[1] + '/' + x[2]; }).join(' · ') + '</td>') +
      '<td class="au-w">' + hvorfor(b) + '</td></tr>';
  }
  // ── Fordeling til QA send ──────────────────────────────────────────
  // QA send viser en bil bare når boten har rutet den til «qa». «vurderes», «auto» og «sendt» skjules.
  // Er auto-score.json eldre enn 15 min (boten står), vises alt som før.
  var AU_STALE_MS = 15 * 60000;
  window._autoRute = null;
  function auRuteFersk() {
    var d = window._autoRute;
    return !!(d && d.ruter && d.bygget && (Date.now() - Date.parse(d.bygget)) < AU_STALE_MS);
  }
  window.qaAutoSkjul = function (b) {
    if (!auRuteFersk() || !b) return false;
    var id = b.id != null ? String(b.id) : '';
    if (!id) return false;
    var r = window._autoRute.ruter[id];
    if (r === 'qa') return false;
    return true; // vurderes / auto / sendt, eller ny bil boten ikke har rutet ennå

  };
  window.qaAutoTelling = function (biler) {
    var t = { vurderes: 0, auto: 0 };
    if (!auRuteFersk()) return t;
    (biler || []).forEach(function (b) { var r = window._autoRute.ruter[String(b.id)]; if (r === 'vurderes' || r == null) t.vurderes++; else if (r === 'auto' || r === 'sendt') t.auto++; });
    return t;
  };
  // Last QA på nytt bare når QA-fanen er åpen og ingen skriver i et felt der (ikke forstyrr QA-arbeid).
  function auKanLasteQA() {
    var sec = document.getElementById('qa-section');
    if (!sec || sec.style.display === 'none') return false;
    var a = document.activeElement;
    return !(a && sec.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName));
  }
  function auQaUtAvTakt(ruter) {
    var vist = {};
    document.querySelectorAll('#qa-cards .qa-card').forEach(function (c) { var id = auKortId(c); if (id) vist[id] = 1; });
    for (var id in vist) if (ruter[id] && ruter[id] !== 'qa') return true;
    var iListe3 = (window._qaList3Raw || []).map(function (b) { return String(b.id || b.erpId || ''); });
    for (var k in ruter) if (ruter[k] === 'qa' && !vist[k] && iListe3.indexOf(k) >= 0) return true;
    return false;
  }
  /* c634 (Mike 21.10): «Slett cache» = full nullstilling. Gamle agentdata (header, stopp, banner) for en nullstilt bil
     vises ikke før Minien har laget ny vurdering (agent.laget nyere enn nullstillingen). Maks 30 min. */
  function auNullstilt() { var m = {}; try { m = JSON.parse(sessionStorage.getItem('qaNullstilt') || '{}') || {}; } catch (e) {} var n = Date.now(), ut = {}; for (var k in m) if (n - m[k] < 30 * 60000) ut[k] = m[k]; return ut; }
  /* c644: er bilen nullstilt (Slett cache < 30 min) og uten FSD/BM-resultat nyere enn nullstillingen? */
  window.qaErNullstilt = function (id) {
    var t0 = auNullstilt()[String(id || '')]; if (!t0) return false;
    var d = window._autoRute, b = d && Array.isArray(d.biler) ? d.biler.find(function (x) { return String(x.id) === String(id); }) : null;
    var l = b && b.agent ? (Date.parse(b.agent.laget || '') || 0) : 0;
    return !(l > t0);
  };
  window.auNullstillFilter = function (d) {
    if (!d || !Array.isArray(d.biler)) return d;
    var m = auNullstilt(); if (!Object.keys(m).length) return d;
    var ut = Object.assign({}, d);
    ut.biler = d.biler.filter(function (b) { var t = m[String(b.id)]; if (!t) return true; var l = Date.parse((b.agent && b.agent.laget) || '') || 0; return l > t; });
    return ut;
  };
  /* c722 (Mike 19.11): Pulse tegner QA-kortene fullt først når auto-score.json er lastet første gang (eller har feilet),
     så kortet kan dekoreres i samme tegning. _auRuterForst: 'venter' → 'ferdig'. qaAutoRuteKlar() er kroken i peasy-pulse.html. */
  window._auRuterForst = 'venter';
  function auForstFerdig() {
    if (window._auRuterForst === 'ferdig') return;
    window._auRuterForst = 'ferdig';
    try { if (typeof window.qaAutoRuteKlar === 'function') window.qaAutoRuteKlar(); } catch (e) {}
  }
  function auHentRuter(forste) {
    fetch('auto-score.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) { if (forste) auForstFerdig(); return; }
        var endret = !window._autoRute || JSON.stringify(window._autoRute.ruter) !== JSON.stringify(d.ruter);
        d = window.auNullstillFilter(d);
        d = auBeholdLokalPris(d);
        window._autoRute = d;
        /* c722: kort som alt står der, dekoreres med en gang dataene kommer, uten å byttes. Plassholdere tegnes fullt. */
        try { auMerkQaKort(); } catch (eM) {}
        if (forste) auForstFerdig();
        /* c644: et nullstilt kort byttes ut med fullt kort så snart nytt FSD/BM-resultat finnes. */
        try {
          var vent = [].some.call(document.querySelectorAll('#qa-cards .qa-card.qa-nullstilt'), function (c) { return !window.qaErNullstilt(c.getAttribute('data-erpid')); });
          if (vent && typeof window.loadQA === 'function') { window._qaReady = false; window.loadQA(true); }
        } catch (eV) {}
        if (endret || forste) {
          try { if (typeof window.refreshListe3 === 'function') window.refreshListe3(); } catch (e) {}
          // c507: last QA på nytt bare når kortene som vises ikke lenger stemmer med rutene (ny QA-bil, eller en vist bil er
          // ikke QA lenger). En bil som nettopp er sendt, er allerede borte fra skjermen, så da blinker ingenting.
          if (auKanLasteQA() && (forste || auQaUtAvTakt(d.ruter))) { try { if (typeof window.loadQA === 'function') window.loadQA(true); } catch (e) {} }
          else { try { auMerkQaKort(); } catch (e) {} }
        }
      }).catch(function () { if (forste) auForstFerdig(); });
  }
  auHentRuter(true);
  setInterval(auHentRuter, 30000);

  // ── Poengsum øverst på hvert QA-kort ───────────────────────────────
  function auKortId(card) {
    var id = card.getAttribute('data-erpid') || '';
    if (!id) { var el = card.querySelector('[data-erpid]'); if (el) id = el.getAttribute('data-erpid') || ''; }
    return id;
  }
  // Nytt QA-kort: én statusboks (poeng, rute, hovedårsak), detaljer bak +, støy samlet.
  // Dagens bokser skjules (display:none), ingenting slettes. SEND øverst trykker den ekte SEND-knappen nederst.
  /* c637 (Mike 22.10): auto-score v4.0 = uavhengig kontroll av FSD/BM. Delpoeng leses fra b.deler + b.deler_maks (gamle kort: finn/celle/data/erp). */
  var AU_DEL_NAVN = { tvillinger: 'Tvillinger', enighet: 'FSD/BM enige', konsistens: 'Konsistens', origin95: 'origin95', data: 'Data', finn: 'Finn', celle: 'Celle', erp: 'ERP = QA' };
  function auDeler(b) {
    var d = b.deler || {}, m = b.deler_maks || { finn: 40, celle: 30, data: 20, erp: 10 };
    return Object.keys(m).filter(function (k) { return d[k] != null; }).map(function (k) { return [AU_DEL_NAVN[k] || k, d[k], m[k], k]; });
  }
  function auHovedarsak(b) {
    var st = (b.stopp || []).join(' | '), gr = (b.grunner || []).join(' | ');
    if (b.ville_sendt) return { t: 'Klar for auto-send', u: '' };
    if (/0 eksterne comps|kun kundens/.test(st)) return { t: 'Ingen sammenlignbare biler på Finn', u: 'Finn-utpris er kundens egen annonse × 0,95.' };
    if (/km-feil/.test(st)) return { t: 'Kilometerstanden stemmer ikke', u: (st.match(/km-feil[^|]*/) || [''])[0] };
    if (/PRIS MANUELT/.test(st)) return { t: 'Må prises manuelt', u: '' };
    if (/vrak/.test(st)) return { t: 'Vrak eller ikke kjørbar', u: '' };
    if (/AI svært uenige/.test(st)) return { t: 'Claude og Grok er svært uenige om Finn-utprisen', u: (st.match(/AI svært uenige[^|]*/) || [''])[0] };
    if (/always_qa|lav sikkerhet/.test(st)) return { t: 'Lav sikkerhet i Finn-utprisen', u: '' };
    if (b.deler_maks) {
      var sv = auDeler(b).sort(function (x, y) { return x[1] / x[2] - y[1] / y[2]; })[0];
      var T = { tvillinger: 'Svak tvillingdekning', enighet: 'FSD og BM er uenige', konsistens: 'Stemmer ikke med car.info/Vegvesen', origin95: 'Kundens annonse-tak ikke brukt', data: 'Ufullstendige data' };
      var rel = { tvillinger: /tvilling|p25|Finn-utpris/, enighet: /FSD|BM|delte/, konsistens: /EU|årsmodell|hk/, origin95: /origin95/, data: /reserve|data/ };
      if (st) return { t: 'Stopp', u: st.slice(0, 200) };
      return sv ? { t: T[sv[3]] || sv[0], u: (b.grunner || []).filter(function (x) { return rel[sv[3]] && rel[sv[3]].test(x); }).join('. ') } : { t: 'Under grensen', u: '' };
    }
    var d = b.deler || {};
    var svakest = [['finn', d.finn / 40], ['celle', d.celle / 30], ['data', d.data / 20], ['erp', d.erp / 10]].sort(function (x, y) { return x[1] - y[1]; })[0][0];
    if (svakest === 'celle') { var c = gr.match(/celle ([^:]+): (\d+) bud/); return { t: 'Lite erfaring i denne prisklassen', u: c ? (c[2] + ' bud i cellen ' + c[1] + '.') : '' }; }
    if (svakest === 'finn') { var f = (b.grunner || []).filter(function (x) { return /AI uenige|solgte|utenfor|sammenligne/.test(x); }); return { t: 'Usikker Finn-utpris', u: f.join('. ') + (f.length ? '.' : '') }; }
    if (svakest === 'erp') return { t: 'ERP og QA-kortet har ulike tall', u: '' };
    return { t: 'Mangler data fra selger', u: (b.grunner || []).filter(function (x) { return /kommentar|km/.test(x); }).join('. ') };
  }
  function auKr(n) { return n == null ? '–' : Math.round(n).toLocaleString('nb-NO'); }
  /* c720 (Mike 18.11): AU_STOY og auRyddKort() er fjernet. «Pant registrert» og «Origin på Finn» tegnes ferdig av qaWorkBanners()
     i peasy-pulse.html første gang kortet tegnes, også for kort som ikke ligger i auto-score.json. Ingenting skjules i ettertid. */
  function auHode(c, regnr) {
    var barn = c.children;
    for (var i = 0; i < barn.length; i++) {
      if (barn[i].classList.contains('au-qa-poeng')) continue;
      var tx = (barn[i].innerText || '').trim(); var ix = tx.indexOf(regnr);
      if (ix === 0 || (ix > 0 && ix < 40 && !/TVILLINGER|ORIGIN-CV|Selgerkommentar/.test(tx.slice(0, ix)))) return barn[i]; // c609: tåler et merke foran regnr
    }
    return null;
  }
  // Finner selgerkommentar og ERP-historikk på kortet (boksene lages av QA-kortet i peasy-pulse.html).
  function auMerker(c) {
    var ut = [], fant = {};
    var alle = c.querySelectorAll('div');
    for (var i = 0; i < alle.length; i++) {
      var el = alle[i];
      if (el.closest('.au-qa-poeng')) continue;
      var tx = (el.innerText || '').trim();
      if (!fant.k && /^Selgerkommentar/.test(tx) && el.children.length <= 3) {
        fant.k = 1; ut.push({ t: '💬 Selgerkommentar', tittel: tx.replace(/^Selgerkommentar[^:]*:?\s*/, '').slice(0, 300), el: el });
      }
      var m = !fant.h && tx.match(/^ERP-historikk \((\d+) tidligere\)/);
      if (m) { fant.h = 1; ut.push({ t: '↺ Priset før (' + m[1] + ')', tittel: 'Bilen har vært hos oss før. Klikk for historikken.', el: el }); }
    }
    return ut;
  }

  // c699 (Mike 10.11): vis selgerkommentar fra auto-score (egenerklæring + description) om kortet ble malt før data var der.
  function auSettSelgerkommentar(c, b) {
    var tekst = String((b && b.kunde_kommentar) || '').trim();
    if (!tekst) return;
    if (c.querySelector('.au-selgerkommentar')) return;
    var alle = c.querySelectorAll('div');
    for (var i = 0; i < alle.length; i++) {
      if (alle[i].closest('.au-qa-poeng')) continue;
      var tx = (alle[i].innerText || '').trim();
      if (/^Selgerkommentar/.test(tx) && alle[i].children.length <= 3) return;
    }
    var lab = (String(b.kilde || '').toLowerCase() === 'driveno') ? 'Selgerkommentar (Drive / Bilens data)' : 'Selgerkommentar';
    var el = document.createElement('div');
    el.className = 'au-selgerkommentar';
    el.style.cssText = 'margin-bottom:8px;padding:7px 10px;background:#F8F8F5;border:1px solid var(--border,#DCD8CC);border-radius:6px;font-size:12px;line-height:1.45';
    el.innerHTML = '<b>' + esc(lab) + '</b><div style="margin-top:3px;color:#333;white-space:pre-line">' + esc(tekst) + '</div>';
    var ref = c.querySelector('.au-kjorbar') || c.querySelector('.au-duplikat') || c.querySelector('.au-qa-poeng') || c.firstElementChild;
    if (ref && ref.nextSibling) c.insertBefore(el, ref.nextSibling); else c.appendChild(el);
  }
  // c699: ERP-historikk-boks fra agent.historikk når liste-3-hist mangler, så «priset før» og tidligere verdi vises.
  function auSettHistFraAgent(c, b) {
    if (c.querySelector('.au-erp-hist')) return;
    var alle = c.querySelectorAll('div');
    for (var i = 0; i < alle.length; i++) {
      if (/^ERP-historikk \(/.test((alle[i].innerText || '').trim())) return;
    }
    var h = (b && b.agent && b.agent.historikk) || (b && b.historikk) || [];
    var rader = h.filter(function (x) { return x && (x.lav || x.hoy || x.hoyeste_bud); });
    if (!rader.length) return;
    var el = document.createElement('div');
    el.className = 'au-erp-hist';
    el.style.cssText = 'margin-top:8px;padding:7px 10px;background:#F8F8F5;border:1px solid var(--border,#DCD8CC);border-radius:6px;font-size:12px;line-height:1.45';
    var kr = function (n) { return n != null ? Math.round(n).toLocaleString('nb-NO') : '—'; };
    var dato = function (s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (m[3] + '.' + m[2] + '.' + m[1]) : (s || ''); };
    el.innerHTML = '<b>ERP-historikk (' + rader.length + ' tidligere):</b>' + rader.map(function (x) {
      return '<div style="margin-top:6px;padding-top:6px;border-top:1px solid #ddd;font-size:11px;">'
        + '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span><b>internnr ' + esc(String(x.id || '—')) + '</b>' + (x.dato ? ' · priset ' + esc(dato(x.dato)) : '') + '</span><span>' + esc(x.status || '') + '</span></div>'
        + '<div style="margin-top:2px;">Lav – Høy ' + kr(x.lav) + '–' + kr(x.hoy) + (x.hoyeste_bud ? ' · Høyeste bud ' + kr(x.hoyeste_bud) : '') + '</div></div>';
    }).join('');
    var kom = c.querySelector('.au-selgerkommentar');
    if (kom) { if (kom.nextSibling) c.insertBefore(el, kom.nextSibling); else kom.parentNode.appendChild(el); }
    else {
      var ref = c.querySelector('.au-kjorbar') || c.querySelector('.au-qa-poeng') || c.firstElementChild;
      if (ref && ref.nextSibling) c.insertBefore(el, ref.nextSibling); else c.appendChild(el);
    }
  }

  function auBeholdLokalPris(inn) {
    var gml = window._autoRute;
    if (!gml || !Array.isArray(gml.biler) || !inn || !Array.isArray(inn.biler)) return inn;
    var lok = {};
    gml.biler.forEach(function (b) { lok[String(b.id)] = b; });
    var ut = Object.assign({}, inn);
    ut.biler = inn.biler.map(function (b) {
      var p = lok[String(b.id)];
      if (!p || !p.agent || !p.agent.pris_kilde || !p.agent.pris_kilde.tid) return b;
      var alder = Date.now() - Date.parse(p.agent.pris_kilde.tid);
      if (!(alder >= 0 && alder < 3 * 60000)) return b;
      var innMid = b.agent && b.agent.mid_pris;
      if (Number(innMid) === Number(p.agent.mid_pris)) return b;
      /* c718: lokal pris i 3 min skal ikke gjemme en ny km_sperre fra Mini. c719: samme for alder_sperre. */
      if (b.km_sperre || b.alder_sperre || b.manuell_prising) return Object.assign({}, p, { km_sperre: b.km_sperre, alder_sperre: b.alder_sperre, manuell_prising: b.manuell_prising }); /* c725 */
      return p;
    });
    return ut;
  }
  function auMerkQaKort(bareId) {
    var d = window._autoRute;
    if (!d || !Array.isArray(d.biler)) return;
    var byId = {};
    d.biler.forEach(function (b) { byId[String(b.id)] = b; });
    var kort = document.querySelectorAll('#qa-cards .qa-card');
    for (var i = 0; i < kort.length; i++) {
      var c = kort[i], idKort = auKortId(c);
      if (bareId != null && String(bareId) !== '' && String(idKort) !== String(bareId)) continue;
      var b = byId[idKort];
      var gammel = c.querySelector(':scope > .au-qa-poeng');
      if (!b) { if (gammel) gammel.remove(); continue; }
      // Kostnadslinjen ved regnr ($ · kall · car.info) flyttes inn under detaljer
      var kost = c.getAttribute('data-au-kost') || '';
      if (!kost) {
        var hk = auHode(c, b.regnr);
        var spans = hk ? hk.querySelectorAll('*') : [];
        for (var k = 0; k < spans.length; k++) {
          var t = (spans[k].innerText || '').trim();
          if (/^\$[\d.]+ · \d+ kall/.test(t) && spans[k].children.length === 0) { kost = t; spans[k].style.display = 'none'; c.setAttribute('data-au-kost', kost); break; }
        }
      }
      // SEND øverst: gjør ekte knapp av merket, samme farge som SEND nederst
      var ekte = c.querySelector('.qa-send-btn');
      if (ekte && !c.querySelector('.au-send-topp')) {
        var hode = auHode(c, b.regnr);
        var merke = null;
        if (hode) { var alle = hode.querySelectorAll('*'); for (var m = 0; m < alle.length; m++) { var mt = (alle[m].innerText || '').trim(); if (/SEND$/.test(mt) && mt.length <= 10 && alle[m].tagName !== 'BUTTON' && !alle[m].querySelector('button')) { merke = alle[m]; break; } } }
        var kn = document.createElement('button');
        kn.type = 'button'; kn.className = 'au-send-topp';
        kn.textContent = (ekte.innerText || 'SEND').trim();
        var cs = getComputedStyle(ekte);
        kn.style.cssText = 'background:' + cs.backgroundColor + ';color:' + cs.color + ';border:0;border-radius:8px;padding:8px 16px;font-weight:700;font-size:14px;cursor:pointer;white-space:nowrap';
        kn.disabled = ekte.disabled;
        kn.addEventListener('click', function (e) { e.preventDefault(); var eb = this.closest('.qa-card').querySelector('.qa-send-btn'); if (eb && !eb.disabled) eb.click(); });
        if (merke) { merke.style.display = 'none'; merke.parentNode.insertBefore(kn, merke.nextSibling); }
        else if (hode) hode.appendChild(kn);
      }
      var topp = c.querySelector('.au-send-topp');
      if (topp && ekte) { topp.disabled = ekte.disabled; var et = (ekte.innerText || '').trim(); if (et && topp.textContent !== et) topp.textContent = et; var ecs = getComputedStyle(ekte); if (topp.style.backgroundColor !== ecs.backgroundColor) topp.style.backgroundColor = ecs.backgroundColor; if (topp.style.color !== ecs.color) topp.style.color = ecs.color; topp.style.cursor = ekte.disabled ? 'not-allowed' : 'pointer'; }

      // c506: små ikoner for det som står lenger ned på kortet (selgerkommentar, tidligere priset). Klikk = gå dit.
      auSettSelgerkommentar(c, b);
      auSettHistFraAgent(c, b);
      var merker = auMerker(c);
      var nokkel = merker.map(function (m) { return m.t; }).join(',') + '|' + JSON.stringify(b.grok || null) + '|' + JSON.stringify(b.cc || null) + '|' + JSON.stringify(b.slutt || null) + '|' + JSON.stringify(b.enighet || null) + '|' + JSON.stringify(b.agent ? [b.agent.fsd, b.agent.benchmark, b.agent.avvik_pst, b.agent.historikk, b.agent.erp] : null) + '|' + JSON.stringify(b.bilde || null) + '|' + (b.eiertid_aar != null ? b.eiertid_aar : '') + '|' + (b.skade_egen ? 'S' + (b.skade_tekst || '') : '') + '|' + b.score + '|' + (b.stopp || []).join(';') + '|' + (b.grunner || []).join(';') + '|' + kost;
      auFsdBokser(c, b);
      if (gammel && gammel.getAttribute('data-k') === nokkel) continue;
      var nivaa = QaGronn.nivaa(b); /* 28.10: felles med Minien (qa-gronn.js) */
      // c572: med FSD/Benchmark styrer de fargen og teksten i statusboksen. Ingen auto-poeng, skygge, CC eller auto-detaljer (Mike 13.10).
      var agF = b.agent || null;
      var avv0 = agF ? auAvvik(agF, b) : null;
      var farge = { g: '#004225', r: '#B8452F', y: '#8A6D10' }[nivaa];
      var bakgrunn = { g: '#E3EFE7', r: '#F8E6E1', y: '#FBF3D8' }[nivaa];
      var ha = auHovedarsak(b);
      var rute = b.ville_sendt ? 'AUTO' : ('QA · ' + Math.max(0, (d.grense || 80) - b.score) + ' POENG FRA AUTO');
      var fu = b.finn_utpris != null ? 'Finn-utpris <strong style="font-variant-numeric:tabular-nums">' + auKr(b.finn_utpris) + '</strong>' : '';
      // c501: eiertid som egen linje i statusboksen, ikke koblet til Finn-utpris
      // c521: Grok-skyggeboten som kontroll (auto-score v3). Vises ved siden av vår Finn-utpris.
      var g = b.grok || null;
      var grok = '';
      if (g && g.status === 'priset' && g.finn_utpris) {
        var gAv = g.avvik_pst != null ? Math.abs(g.avvik_pst) : null;
        var gFarge = gAv == null ? '#16201B' : gAv > 20 ? '#B8452F' : gAv > 10 ? '#8A6D10' : '#004225';
        grok = '<span>Skygge <strong style="font-variant-numeric:tabular-nums">' + auKr(g.finn_utpris) + '</strong>' + (g.n != null ? ' · ' + g.n + ' tvillinger' : '') + (gAv != null ? ' · <strong style="color:' + gFarge + '">avvik ' + (g.avvik_pst > 0 ? '+' : '') + g.avvik_pst + ' %</strong>' : '') + (g.p25 && g.p75 ? ' · spenn ' + auKr(g.p25) + '–' + auKr(g.p75) : '') + '</span>';
        if (c.querySelector('.qa-anker-input')) {
          grok += ' <button type="button" class="au-bruk-grok" data-fu="' + Math.round(g.finn_utpris / 1000) * 1000 + '" data-fra="' + (b.finn_utpris || '') + '" title="Sett skyggens Finn-utpris i Finn-pris-feltet og skriv Lav/Høy til ERP. Logges som kilde Grok." style="font-size:12px;font-weight:700;border:1px solid #004225;background:#fff;color:#004225;border-radius:6px;padding:2px 9px;cursor:pointer;margin-left:4px">Bruk skygge</button>';
        }
        if ((g.tvillinger && g.tvillinger.length) || g.begrunnelse) {
          grok += '<details style="font-size:12.5px;color:#5E6B62"><summary style="cursor:pointer;color:#004225;font-weight:600;width:max-content">+ Skyggens tvillinger</summary>' +
            (g.begrunnelse ? '<div style="margin:6px 0">' + esc(g.begrunnelse) + '</div>' : '') +
            (g.tvillinger && g.tvillinger.length ? '<table style="border-collapse:collapse;font-variant-numeric:tabular-nums;margin-top:4px"><tr style="text-align:left"><th style="padding:2px 8px 2px 0">Finn</th><th style="padding:2px 8px">År</th><th style="padding:2px 8px;text-align:right">Km</th><th style="padding:2px 8px">Gir</th><th style="padding:2px 8px;text-align:right">Pris</th><th style="padding:2px 8px;text-align:right">Justert</th><th style="padding:2px 8px">Type</th></tr>' +
              g.tvillinger.map(function (t) {
                var lenke = t.finnkode ? '<a href="https://www.finn.no/mobility/item/' + encodeURIComponent(t.finnkode) + '" target="_blank" rel="noopener" style="color:#004225">' + esc(t.finnkode) + '</a>' : '–';
                return '<tr title="' + esc(t.grunn || '') + '"><td style="padding:2px 8px 2px 0">' + lenke + '</td><td style="padding:2px 8px">' + (t.aar || '–') + '</td><td style="padding:2px 8px;text-align:right">' + (t.km != null ? auKr(t.km) : '–') + '</td><td style="padding:2px 8px">' + esc(t.gir || '') + '</td><td style="padding:2px 8px;text-align:right">' + (t.pris ? auKr(t.pris) : '–') + '</td><td style="padding:2px 8px;text-align:right">' + (t.justert ? auKr(t.justert) : '–') + '</td><td style="padding:2px 8px">' + esc(t.klasse || '') + '</td></tr>';
              }).join('') + '</table>' : '') +
          '</details>';
        }
      } else if (g && g.status === 'venter') {
        grok = '<span style="color:#5E6B62">Skygge: venter på pris</span>';
      } else if (g) {
        grok = '<span style="color:#B8452F">Skygge: ' + (g.status === 'timeout' ? 'timeout' : 'ingen pris') + (g.grunn ? ' (' + esc(String(g.grunn).replace(/_/g, ' ')) + ')' : '') + '</span>';
      }
      // c532: CC = Claude Code priser som en forhandler (leser annonsene). Finn-utpris = km-justert median av tvillingene den valgte.
      var cc = b.cc || null;
      var ccHtml = '';
      if (cc && cc.status === 'priset' && cc.finn_utpris) {
        var cAv = cc.avvik_pst != null ? Math.abs(cc.avvik_pst) : null;
        var cFarge = cAv == null ? '#16201B' : cAv > 20 ? '#B8452F' : cAv > 10 ? '#8A6D10' : '#004225';
        ccHtml = '<span>CC <strong style="font-variant-numeric:tabular-nums">' + auKr(cc.finn_utpris) + '</strong> · ' + cc.n + ' tvillinger · ' + (cc.n_forkastet || 0) + ' forkastet' + (cAv != null ? ' · <strong style="color:' + cFarge + '">avvik ' + (cc.avvik_pst > 0 ? '+' : '') + cc.avvik_pst + ' %</strong>' : '') + '</span>';
        if (c.querySelector('.qa-anker-input')) {
          ccHtml += ' <button type="button" class="au-bruk-grok" data-kilde="cc" data-fu="' + Math.round(cc.finn_utpris / 1000) * 1000 + '" data-fra="' + (b.finn_utpris || '') + '" title="Sett CC sin Finn-utpris i Finn-pris-feltet og skriv Lav/Høy til ERP. Logges som kilde CC." style="font-size:12px;font-weight:700;border:1px solid #004225;background:#fff;color:#004225;border-radius:6px;padding:2px 9px;cursor:pointer;margin-left:4px">Bruk CC</button>';
        }
        ccHtml += '<details style="font-size:12.5px;color:#5E6B62"><summary style="cursor:pointer;color:#004225;font-weight:600;width:max-content">+ CC sine tvillinger</summary>' +
          (cc.begrunnelse ? '<div style="margin:6px 0">' + esc(cc.begrunnelse) + '</div>' : '') +
          '<table style="border-collapse:collapse;font-variant-numeric:tabular-nums;margin-top:4px"><tr style="text-align:left"><th style="padding:2px 8px 2px 0">Finn</th><th style="padding:2px 8px">År</th><th style="padding:2px 8px;text-align:right">Km</th><th style="padding:2px 8px;text-align:right">Pris</th><th style="padding:2px 8px;text-align:right">Justert</th><th style="padding:2px 8px">Utstyr</th></tr>' +
          (cc.tvillinger || []).map(function (t) {
            var lenke = t.finnkode ? '<a href="https://www.finn.no/mobility/item/' + encodeURIComponent(t.finnkode) + '" target="_blank" rel="noopener" style="color:#004225">' + esc(t.finnkode) + '</a>' : '–';
            return '<tr title="' + esc(t.hvorfor || '') + '"><td style="padding:2px 8px 2px 0">' + lenke + '</td><td style="padding:2px 8px">' + (t.aar || '–') + '</td><td style="padding:2px 8px;text-align:right">' + (t.km != null ? auKr(t.km) : '–') + '</td><td style="padding:2px 8px;text-align:right">' + (t.pris ? auKr(t.pris) : '–') + '</td><td style="padding:2px 8px;text-align:right">' + (t.justert ? auKr(t.justert) : '–') + '</td><td style="padding:2px 8px">' + esc(t.utstyr || '') + '</td></tr>';
          }).join('') + '</table>' +
          ((cc.forkastet || []).length ? '<div style="margin-top:6px"><b>Forkastet:</b> ' + cc.forkastet.map(function (f) { return '<a href="https://www.finn.no/mobility/item/' + encodeURIComponent(f.finnkode) + '" target="_blank" rel="noopener" style="color:#5E6B62">' + esc(f.finnkode) + '</a> ' + esc(f.grunn); }).join(' · ') + '</div>' : '') +
          '<div style="margin-top:4px">' + (cc.sek ? Math.round(cc.sek / 60) + ' min' : '') + (cc.usd != null ? ' · $' + cc.usd + ' (API-verdi, går på abonnement)' : '') + (cc.modell ? ' · ' + esc(cc.modell) : '') + '</div>' +
          '</details>';
      } else if (cc && cc.status === 'feilet') {
        ccHtml = '<span style="color:#B8452F">CC: ingen pris' + (cc.grunn ? ' (' + esc(cc.grunn) + ')' : '') + '</span>';
      }
      // c533: egen score per kilde + sluttscore for prisen vi ville brukt (visning; endrer ikke auto-send).
      var kildeHtml = '';
      if (b.slutt && b.kilder) {
        var navnK = { cc: 'CC', auto: 'Auto', grok: 'Skygge' };
        var fargeS = function (n) { return n >= 80 ? '#004225' : n < 50 ? '#B8452F' : '#8A6D10'; };
        var deler = ['cc', 'auto', 'grok'].filter(function (k) { return b.kilder[k]; }).map(function (k) { return navnK[k] + ' <strong style="color:' + fargeS(b.kilder[k].score) + '">' + b.kilder[k].score + '</strong>'; });
        var bak = (b.slutt.enige || []).map(function (x) { return 'enig ' + x.replace(/^(\w+)/, function (m) { return navnK[m] || m; }); }).concat((b.slutt.uenige || []).map(function (x) { return 'uenig ' + x.replace(/^(\w+)/, function (m) { return navnK[m] || m; }); }));
        kildeHtml = '<span>Score per kilde: ' + deler.join(' · ') + ' → <strong style="color:' + fargeS(b.slutt.score) + '">slutt ' + b.slutt.score + '</strong> (' + (navnK[b.slutt.kilde] || b.slutt.kilde) + (bak.length ? ', ' + esc(bak.join(', ')) : '') + ')</span>';
      }
      var eier = b.eiertid_aar != null ? '<span>Eiertid <strong style="font-variant-numeric:tabular-nums">' + String(b.eiertid_aar).replace('.', ',') + ' år</strong></span>' : '';
      var detaljer = (b.stopp || []).map(function (x) { return 'Stopp: ' + x; }).concat(b.grunner || []);
      if (kost) detaljer.push('Kostnad: ' + kost);
      var el2 = document.createElement('div');
      el2.className = 'au-qa-poeng';
      el2.setAttribute('data-k', nokkel);
      el2.style.cssText = 'margin:0 0 10px;display:grid;gap:8px';
      // c524: bilde øverst. Kundens bilde (ERP) eller forsidebildet til Groks første tvilling på Finn, merket «lignende bil».
      var bildeHtml = '';
      var bildeListe = [];
      if (b.bilde && Array.isArray(b.bilde.bilder)) {
        bildeListe = b.bilde.bilder.map(function (x) {
          if (x.url) return x.url;
          if (x.lokal != null && window.PA_PROXY_ERP && window.paEnhet && window.paEnhet()) return window.PA_PROXY_ERP.replace(/\/list\/$/, '/bilde/') + encodeURIComponent(b.id + '-' + x.lokal) + '?e=' + encodeURIComponent(window.paEnhet());
          return null;
        }).filter(Boolean);
      }
      if (bildeListe.length) {
        var lign = b.bilde.kilde === 'lignende';
        var bildeTekst = lign ? 'Lignende bil fra Finn' + (b.bilde.finnkode ? ' (' + b.bilde.finnkode + ')' : '') + ', ikke kundens bil' : 'Kundens bilde';
        var pilStil = 'border:1px solid #DCD8CC;background:#fff;color:#16201B;border-radius:6px;width:28px;height:28px;font-size:16px;line-height:1;cursor:pointer';
        // c570: vanlig galleri. Alle bildene som miniatyrer på rad, klikk åpner stort bilde med piler (Mike 13.10).
        bildeHtml = '<div style="display:grid;gap:4px;min-width:0;max-width:100%"><div class="au-bilder-rad">' + (function () {
          var tak = bildeListe.length > 6 ? 6 : bildeListe.length;
          var ekstra = bildeListe.length - tak;
          var htmlB = bildeListe.slice(0, tak).map(function (u, i) { return '<a href="#" class="au-lb" data-ix="' + i + '" data-bilder="' + esc(JSON.stringify(bildeListe)) + '" aria-label="Bilde ' + (i + 1) + '" style="flex:0 1 120px;min-width:0;max-width:160px"><img src="' + esc(u) + '" alt="" loading="lazy" style="height:84px;width:100%;max-width:160px;object-fit:cover;border-radius:6px;display:block;background:#E7E4DA' + (lign ? ';opacity:.85' : '') + '"></a>'; }).join('');
          if (ekstra) htmlB += '<a href="#" class="au-lb" data-ix="' + tak + '" data-bilder="' + esc(JSON.stringify(bildeListe)) + '" aria-label="' + ekstra + ' bilder til" style="flex:0 0 auto;height:84px;min-width:64px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:#E7E4DA;color:#16201B;font-weight:800;font-size:16px;text-decoration:none">+' + ekstra + '</a>';
          return htmlB;
        })() + '</div>' +
          '<div style="font-size:11.5px;color:' + (lign ? '#8A6D10' : '#5E6B62') + '">' + esc(bildeTekst) + (bildeListe.length > 1 ? ' · ' + bildeListe.length + ' bilder' : '') + '</div></div>';
      }
      // c535: auto, skygge og CC på én linje øverst, farget etter spennet: grønn ≤5 %, gul ≤10 %, rød over (Mike 13.10).
      var enHtml = '';
      // c569: layout fra 08:00 (c536), men linjen øverst viser FSD og Benchmark, farget etter avvik: grønn ≤5 %, gul ≤10 %, rød over (Mike 13.10).
      var ag0 = b.agent || null;
      if (ag0) {
        var fP = ag0.fsd && ag0.fsd.pris, bP = ag0.benchmark && ag0.benchmark.pris;
        var to = [['FSD', fP], ['Benchmark', bP]].map(function (p) { return '<span>' + p[0] + ' <strong style="font-variant-numeric:tabular-nums">' + (p[1] ? Math.round(p[1] / 1000) + 'k' : '–') + '</strong></span>'; });
        var sp = ag0.avvik_pst;
        var stopp = auStopp(ag0);
        var eF = stopp ? '#B8452F' : sp == null ? '#5E6B62' : sp <= 5 ? '#004225' : sp <= 10 ? '#8A6D10' : '#B8452F';
        var eB = stopp ? '#F8E6E1' : sp == null ? '#EEF0EC' : sp <= 5 ? '#E3EFE7' : sp <= 10 ? '#FBF3D8' : '#F8E6E1';
        var eT = stopp ? auStoppHvem(ag0) + ' stoppet' : sp == null ? 'mangler pris' : (sp <= 5 ? 'enige ' : 'uenige ') + sp + ' %';
        enHtml = '<div class="au-enighet" style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;background:' + eB + ';border-left:4px solid ' + eF + ';border-radius:8px;padding:8px 12px;font-size:15px;color:#16201B">' +
          to.join('<span style="color:#9AA39C">·</span>') + '<strong style="color:' + eF + ';margin-left:auto">' + eT + '</strong></div>';
      }
      if (agF) {
        var fP1 = agF.fsd && agF.fsd.pris, bP1 = agF.benchmark && agF.benchmark.pris;
        rute = auStopp(agF) ? 'TRENGER AVKLARING' : fP1 ? 'FSD PRISET' : 'FSD VENTER'; // c615
        ha = { t: auStopp(agF) ? auStoppGrunn(agF) : 'FSD ' + (fP1 ? auKr(fP1) : '–') + ' · Benchmark ' + (bP1 ? auKr(bP1) : '–') + (agF.avvik_pst != null ? ' · avvik ' + agF.avvik_pst + ' %' : ''), u: '' };
        fu = ''; grok = ''; ccHtml = ''; kildeHtml = '';
      }
      // c573: én header i stedet for stripe + grønn boks (Mike 13.10): «FSD PRISET · FSD 219k · Benchmark 215k · avvik 2 % · Eiertid 6,7 år».
      var nyHtml = '';
      /* c716 (Mike 12.11): Dog house som lite, dempet merke i bilhodet ved siden av ruten. Grunnen vises ved hover. */
      /* c721 (Mike 18.11): merket sier hva som traff: «DOG HOUSE · tlf» (selgerens telefonnummer) eller «DOG HOUSE · regnr». Tooltip = grunnen fra lista. */
      var dhM = (b && b.doghouse) ? '<span class="au-dh" data-dh-type="' + (b.doghouse.type === 'tlf' ? 'tlf' : 'regnr') + '" title="' + esc(b.doghouse.grunn || '') + '">&#128054; DOG HOUSE &middot; ' + (b.doghouse.type === 'tlf' ? 'tlf' : 'regnr') + '</span>' : '';
      // c577: ingen auto/skygge-boks. Før FSD har priset: bare «FSD VENTER» + bilder (Mike 13.10).
      if (!agF) {
        nyHtml = '<div class="au-hode" style="background:#EEF0EC;border-radius:8px;padding:4px 12px;font-size:14.5px;color:#16201B"><div class="au-hode-l"><strong style="color:#5E6B62">FSD VENTER</strong>' + dhM + '<span>FSD og Benchmark priser bilen</span>' + auHistIkoner(b.agent) +
          (b.eiertid_aar != null ? '<span class="au-eier">Eiertid ' + String(b.eiertid_aar).replace('.', ',') + ' år</span>' : '') + '</div></div>' + bildeHtml;
      } else {
        var kk = function (n) { return n ? Math.round(n / 1000) + 'k' : '–'; };
        var hF = AU_DEMPET[nivaa].tekst, hB = AU_DEMPET[nivaa].bak, hK = AU_DEMPET[nivaa].kant;
        var manuellF = auErManuell(agF, b);
        /* c727: gul header sier grunnen («Få tvillinger», «FSD og BM uenige 12 %») i stedet for «TVIL» og «⚠ AVVIK». */
        var kortG = !auStopp(agF) ? auTvilKort(agF, avv0) : '';
        if (kortG) rute = kortG;
        if (auAvvis(agF) && !manuellF) rute = 'AVVIST';
        var pmG = (!auAvvis(agF) && !auStopp(agF)) ? auPrisManuell(agF, b) : null; /* c675 */
        if (pmG) { rute = 'PRIS MANUELL'; hF = AU_PM.tekst; hB = AU_PM.bak; hK = AU_PM.kant; }
        /* c727: mangel på tvillinger = manuell prising. Samme oransje header, grunnen på linjen under. */
        var tvM = (!pmG && !auAvvis(agF) && !auStopp(agF)) ? auTvillingManuell(agF, b, avv0.mid) : null;
        if (tvM) { rute = tvM.t; pmG = tvM.g + '. Godkjenn (ett klikk) eller sett Finn-pris / Antatt bud for å sende.'; hF = AU_PM.tekst; hB = AU_PM.bak; hK = AU_PM.kant; }
        /* c678 (Mike 30.10): kunden har svart Ja på skade utover vanlig bruk. Gul header, kundens fritekst under. */
        var skG = (b.skade_egen && !pmG && !auAvvis(agF) && !auStopp(agF)) ? (b.skade_tekst || '') : null;
        /* c704 (Mike 11.11): header «Skade: Ja», selgerkommentaren vises bare i Selgerkommentar-boksen. */ if (skG != null) { rute = 'Skade: Ja'; hF = AU_DEMPET.y.tekst; hB = AU_DEMPET.y.bak; hK = AU_DEMPET.y.kant; }
        /* c728 (Mike 23.11): skade er ofte en ripe og fanges av lav–høy. Gul «Skade: Ja» med åpen Send, som før c727. Oransje betyr bare at Send er låst. */
        var fP0 = agF.fsd && agF.fsd.pris, bP0 = agF.benchmark && agF.benchmark.pris;
        // c686 (05.11): merke, modell og årsmodell først i headeren, før FSD/Bench.
        // c760 (Mike 02.12): drivstoff fra car.info (ag.bilen.carinfo.drivstoff, samme som ORIGIN-CV) etter årsmodell. Mangler: vises ikke.
        var navn0 = String(b.bil || '').replace(/\s+/g, ' ').trim();
        var aar0 = (agF.bil && agF.bil.kilde !== 'vegvesen' && agF.bil.modellaar) || agF.erp_aar || null;
        if (navn0 && aar0 && !/\b(19|20)\d{2}\b/.test(navn0)) navn0 += ' ' + aar0;
        var stof0 = String((agF.bilen && agF.bilen.carinfo && agF.bilen.carinfo.drivstoff) || '').trim();
        var midt0 = (navn0 ? [navn0] : []).concat(stof0 ? [stof0] : []).concat(['FSD ' + kk(fP0), 'Bench ' + kk(bP0)]);
        if (fP0 && bP0) midt0.push(avv0.varsel ? (fP0 >= bP0 ? '+' : '−') + kk(Math.abs(fP0 - bP0)) + ' / ' + Math.abs(Math.round((fP0 - bP0) / bP0 * 100)) + ' %' : (fP0 >= bP0 ? '+' : '−') + Math.abs(Math.round((fP0 - bP0) / bP0 * 100)) + ' %');
        nyHtml = '<div class="au-hode' + (pmG ? ' au-pris-manuell' : '') + '" style="background:' + hB + ';' + (pmG ? 'border-left:4px solid ' + hK + ';' : '') + 'border-radius:8px;padding:4px 12px;font-size:14.5px;color:#16201B;font-variant-numeric:tabular-nums">' +
          '<div class="au-hode-l"><strong style="color:' + hF + '">' + esc(rute) + '</strong>' + dhM + '<span>' + midt0.map(esc).join(' · ') + '</span>' + auHistIkoner(agF) +
          (b.eiertid_aar != null ? '<span class="au-eier">Eiertid ' + String(b.eiertid_aar).replace('.', ',') + ' år</span>' : '') + '</div>' +
          (auAvvis(agF) && !manuellF ? '<div style="font-size:13.5px;margin:2px 0 2px">Reparasjonsobjekt — varsel, sperrer ikke SEND. ' + esc(auAvvisGrunn(agF)) + '</div>' : auAvvis(agF) && manuellF ? '<div style="font-size:13.5px;margin:2px 0 2px;color:#004225"><b>Manuelt overstyrt</b> (var merket reparasjonsobjekt). ' + esc(auAvvisGrunn(agF)) + '</div>' : auStopp(agF) ? '' : skG != null ? '' : pmG ? '<div class="au-pm-grunn" style="font-size:13.5px;margin:2px 0 2px;color:' + AU_PM.tekst + ';font-weight:600">' + esc(pmG) + '</div>' : auTvil(agF) ? '<div style="font-size:13.5px;margin:2px 0 2px">' + esc(auTvil(agF)) + '</div>' : '') + '</div>' +
          auEgenAnnonseTopp(agF) + /* c730 */
          auFinnSokBoks(b) + /* c729 */
          bildeHtml +
          (merker.length ? '<span style="display:flex;flex-wrap:wrap;gap:6px">' + merker.map(function (m, ix) {
            return '<button type="button" class="au-merke" data-ix="' + ix + '" title="' + esc(m.tittel) + '" style="font-size:12px;border:1px solid #DCD8CC;background:#fff;border-radius:999px;padding:2px 9px;cursor:pointer;color:#16201B">' + m.t + '</button>';
          }).join('') + '</span>' : '') +
          (b.deler_maks ? '<div class="au-kontroll" style="font-size:12px;color:#5E6B62;font-variant-numeric:tabular-nums">Kontroll <b style="color:#16201B">' + b.score + '/100</b> · ' + auDeler(b).map(function (x) { return esc(x[0]) + ' ' + x[1] + '/' + x[2]; }).join(' · ') + '</div>' : '');
      }
      el2.innerHTML = nyHtml || (enHtml + bildeHtml +
        '<div style="display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start;background:' + bakgrunn + ';border-radius:10px;padding:10px 12px">' +
          (agF ? '<div></div>' : '<div style="display:grid;place-items:center;width:50px;height:50px;border-radius:50%;border:3px solid ' + farge + ';color:' + farge + ';font-weight:800;font-size:18px;font-variant-numeric:tabular-nums">' + b.score + '</div>') +
          '<div style="display:grid;gap:2px;color:#16201B;font-size:13.5px;line-height:1.4">' +
            '<span style="font-weight:700;font-size:11.5px;letter-spacing:.06em;color:' + farge + '">' + rute + '</span>' +
            (auStopp(agF) ? '' : '<b style="font-size:15px">' + esc(ha.t) + '</b>') +
            (ha.u || fu ? '<span>' + [esc(ha.u), fu].filter(Boolean).join(' ') + '</span>' : '') +
            grok +
            ccHtml +
            kildeHtml +
            eier +
            (merker.length ? '<span style="display:flex;flex-wrap:wrap;gap:6px;margin-top:2px">' + merker.map(function (m, ix) {
              return '<button type="button" class="au-merke" data-ix="' + ix + '" title="' + esc(m.tittel) + '" style="font-size:12px;border:1px solid #DCD8CC;background:#fff;border-radius:999px;padding:2px 9px;cursor:pointer;color:#16201B">' + m.t + '</button>';
            }).join('') + '</span>' : '') +
            (agF ? '' : '<details style="font-size:12.5px;color:#5E6B62;margin-top:2px"><summary style="cursor:pointer;color:#004225;font-weight:600;width:max-content">+ detaljer</summary>') +
              (agF ? '' : '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">' +
                auDeler(b).map(function (x) {
                  return '<span style="background:#fff;border:1px solid #DCD8CC;border-radius:6px;padding:3px 8px"><span style="font-size:10.5px;text-transform:uppercase;letter-spacing:.06em">' + x[0] + '</span> <strong style="color:#16201B">' + x[1] + '/' + x[2] + '</strong></span>';
                }).join('') + '</div>' +
              '') +
              (agF ? '' : detaljer.length ? '<ul style="margin:0;padding-left:18px">' + detaljer.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
            (agF ? '' : '</details>') +
          '</div>' +
        '</div>');
      el2.querySelectorAll('.au-bilder').forEach(function (fig) {
        var liste = []; try { liste = JSON.parse(fig.getAttribute('data-bilder') || '[]'); } catch (e) {}
        function vis(d) {
          if (!liste.length) return;
          var ix = (Number(fig.getAttribute('data-ix')) + d + liste.length) % liste.length;
          fig.setAttribute('data-ix', ix);
          fig.querySelector('img').src = liste[ix];
          var nr = fig.querySelector('.au-bilde-nr'); if (nr) nr.textContent = (ix + 1) + ' / ' + liste.length;
        }
        var f = fig.querySelector('.au-bilde-forrige'), n = fig.querySelector('.au-bilde-neste');
        if (f) f.addEventListener('click', function (e) { e.preventDefault(); vis(-1); });
        if (n) n.addEventListener('click', function (e) { e.preventDefault(); vis(1); });
      });
      el2.querySelectorAll('.au-bruk-grok').forEach(function (kn) {
        kn.addEventListener('click', function (e) {
          e.preventDefault();
          var kort = this.closest('.qa-card');
          var inp = kort && kort.querySelector('.qa-anker-input');
          var sett = kort && kort.querySelector('.qa-anker-btn');
          if (!inp || !sett) return;
          inp.value = this.getAttribute('data-fu');
          inp.dataset.kilde = this.getAttribute('data-kilde') || 'grok';
          inp.dataset.fra = this.getAttribute('data-fra') || '';
          sett.click();
        });
      });
      el2.querySelectorAll('.au-merke').forEach(function (kn) {
        kn.addEventListener('click', function (e) {
          e.preventDefault();
          var m = merker[Number(this.getAttribute('data-ix'))];
          if (!m || !m.el) return;
          var d = m.el.closest('details'); if (d) d.open = true;
          m.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var f = m.el.style.outline; m.el.style.outline = '2px solid #004225'; setTimeout(function () { m.el.style.outline = f; }, 1800);
        });
      });
      if (gammel) gammel.replaceWith(el2); else c.insertBefore(el2, c.firstChild);
    }
  }
  window.auMerkQaKort = auMerkQaKort;
  setInterval(auMerkQaKort, 1500);

  // Hva kunden gjorde: status fra ERP og grunn (valg + egne ord). Oppdateres hvert 10. min på Mini.
  function auUtfall(x) {
    if (!x.ok) return '<span class="au-b au-qa">FEIL</span> ' + esc(x.feil || '');
    var u = x.utfall;
    if (!u) return '<span style="color:#5E6B62">Sendt · status hentes</span>';
    var avv = /avvist|utløpt/i.test(u.tekst), ok = /akseptert/i.test(u.tekst);
    var chip = '<span class="au-b" style="background:' + (avv ? '#F8E6E1;color:#B8452F' : ok ? '#004225;color:#fff' : '#F1E7C8;color:#6b5510') + '">' + esc(u.tekst) + '</span>';
    var grunn = u.ord ? '<div style="margin-top:3px">«' + esc(u.ord) + '»</div>' : '';
    if (u.valgt) grunn = '<div style="margin-top:3px;color:#5E6B62">' + esc(u.valgt) + '</div>' + grunn;
    return chip + grunn;
  }
  window.auToggle = function (id) {
    var el = document.getElementById(id), pl = document.getElementById(id + '-pl');
    if (!el) return;
    var open = el.style.display === 'none';
    el.style.display = open ? 'block' : 'none';
    if (pl) pl.textContent = open ? '−' : '+';
  };
  window.loadAuto = function () {
    var body = document.getElementById('auto-body');
    if (!body) return;
    body.innerHTML = '<div class="au-m">Laster …</div>';
    fetch('auto-score.json?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var hist = d.historikk || [];
        var hAuto = hist.filter(function (b) { return b.ville_sendt; }).length;
        var h = '';
        h += '<div class="au-kpis">' +
          '<div class="au-kpi"><div class="au-kl">På liste 3 nå</div><div class="au-kv">' + d.antall + '</div></div>' +
          '<div class="au-kpi"><div class="au-kl">Ville auto-sendt nå</div><div class="au-kv g">' + d.ville_sendt + '</div></div>' +
          '<div class="au-kpi"><div class="au-kl">Logget totalt</div><div class="au-kv">' + hist.length + '</div></div>' +
          '<div class="au-kpi"><div class="au-kl">Ville auto-sendt, logget</div><div class="au-kv g">' + hAuto + '</div><div class="au-m">' + (hist.length ? Math.round(hAuto / hist.length * 100) : 0) + ' %</div></div>' +
          '</div>';
        h += '<div class="au-card"><div class="au-ct">Liste 3 nå</div><div class="au-m">Oppdatert ' + tid(d.bygget) + ' · grense ' + d.grense + ' poeng og ingen stopp</div>' +
          (d.biler.length ? '<table class="au-tbl"><tr><th></th><th class="au-r">Poeng</th><th>Bil</th><th>Arm</th><th class="au-r">ERP</th><th>Deler</th><th>Hvorfor</th></tr>' +
            d.biler.map(function (b) { return rad(b, false); }).join('') + '</table>' : '<div class="au-m">Ingen biler på liste 3.</div>') + '</div>';
        var HODE = '<tr><th>Tid</th><th></th><th class="au-r">Poeng</th><th>Bil</th><th>Arm</th><th class="au-r">ERP</th><th>Hvorfor</th></tr>';
        function fold(id, tittel, liste, tom) {
          return '<div class="au-card"><div class="au-ct au-fold" onclick="auToggle(\'' + id + '\')"><span class="au-pl" id="' + id + '-pl">+</span> ' + tittel + '</div>' +
            '<div id="' + id + '" style="display:none">' +
            (liste.length ? '<table class="au-tbl">' + HODE + liste.map(function (b) { return rad(b, true); }).join('') + '</table>' : '<div class="au-m">' + tom + '</div>') +
            '</div></div>';
        }
        var sendt = (d.auto_sendt || []);
        var ok = sendt.filter(function (x) { return x.ok; });
        h = '<div class="au-card" style="border-left:4px solid ' + (d.auto_send_paa ? '#004225' : '#C9A227') + '"><b>' +
          (d.auto_send_paa ? 'AUTO-SEND ER PÅ' : 'SKYGGE — auto-send er av') + '</b> <span class="au-m">· ' + ok.length + ' sendt automatisk totalt · maks 10 per dag</span></div>' + h;
        h += '<div class="au-card"><div class="au-ct au-fold" onclick="auToggle(\'au-sendt\')"><span class="au-pl" id="au-sendt-pl">+</span> Auto-sendt (' + ok.length + ')</div>' +
          '<div id="au-sendt" style="display:none">' + (sendt.length ? '<table class="au-tbl"><tr><th>Tid</th><th></th><th class="au-r">Poeng</th><th>Bil</th><th>Arm</th><th class="au-r">ERP</th><th>Kunden</th></tr>' +
            sendt.map(function (x) {
              return '<tr><td class="au-m">' + tid(x.tid) + '</td><td>' + (x.ok ? '<span class="au-b au-ok">SENDT</span>' : '<span class="au-b au-qa">FEIL</span>') + '</td>' +
                '<td class="au-r au-s hi">' + x.score + '</td><td><b>' + esc(x.regnr) + '</b><div class="au-m">' + esc(x.bil || '') + '</div></td><td>' + esc(x.arm) + '</td>' +
                '<td class="au-r">' + k(x.erp_lav) + '–' + k(x.erp_hoy) + '</td><td class="au-w">' + auUtfall(x) + '</td></tr>';
            }).join('') + '</table>' : '<div class="au-m">Ingen ennå.</div>') + '</div></div>';
        h += fold('au-auto', 'Ville auto-sendt (' + hAuto + ')', hist.filter(function (b) { return b.ville_sendt; }), 'Ingen ennå.');
        h += fold('au-alle', 'Alle logget (' + hist.length + ') — første poengsum per bil, sammenlignes med budet', hist, 'Tom ennå.');
        body.innerHTML = h;
      })
      .catch(function (e) { body.innerHTML = '<div class="au-m">Fikk ikke lest auto-score.json (' + esc(e.message) + ').</div>'; });
  };
})();
