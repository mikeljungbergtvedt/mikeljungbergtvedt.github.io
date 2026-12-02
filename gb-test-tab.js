/* gb-test-tab.js — GB-fanen: manuell test av «bruktbilsjef»-spørsmålet mot én bil og tvillingtabellen (Mini POST /qa/gb-test).
 * Legger bare til et eget kort (#gb-bs-root) i GB-fanen. Rører ikke GB-ML eller Gammel GB-utpris.
 * Henter bil + tvillinger + agentens FSD/BM/mid (ingen Grok), viser prompten i et redigerbart felt, og kjører den mot Grok først når du trykker.
 * Skriver ikke ERP, agentfiler, _state eller kunder. Sender ikke. */
(function () {
  var BASE = (typeof PA_MINI_BASE !== 'undefined' && PA_MINI_BASE) || 'https://mike-sin-mac-mini.tail3fb404.ts.net:8443';
  var seq = 0;

  function fmt(n) { if (n == null || n === '' || !isFinite(Number(n))) return '–'; return Math.round(Number(n)).toLocaleString('nb-NO'); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(id) { return document.getElementById(id); }
  function enhet() { try { return window.paEnhet ? window.paEnhet() : ''; } catch (e) { return ''; } }

  function css() {
    if ($('gb-bs-css')) return;
    var s = document.createElement('style'); s.id = 'gb-bs-css';
    s.textContent = [
      '#gb-bs-root .bs-card{background:#fff;border:1px solid var(--border);border-left:4px solid #FFCC33;border-radius:12px;padding:16px 18px;margin:0 0 14px;}',
      '#gb-bs-root h3{font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#0F6E66;margin:0 0 8px;}',
      '#gb-bs-root .bs-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px;}',
      '#gb-bs-root input{padding:9px 12px;font-size:15px;border:1px solid var(--border);border-radius:8px;min-width:170px;text-transform:uppercase;font-family:monospace;font-weight:700;}',
      '#gb-bs-root button{padding:9px 16px;border:0;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;color:#fff;background:var(--green);} #gb-bs-root button[disabled]{opacity:.5;cursor:wait;} #gb-bs-root button.bs-grey{background:#667A72;}',
      '#gb-bs-root textarea{width:100%;box-sizing:border-box;min-height:300px;font-family:monospace;font-size:12.5px;line-height:1.45;border:1px solid var(--border);border-radius:8px;padding:10px;resize:vertical;}',
      '#gb-bs-root .bs-meta{font-size:12px;color:var(--muted);} #gb-bs-root .bs-err{background:#FDECEA;border:1px solid #F3B2AC;color:#8E1B12;border-radius:8px;padding:8px 12px;font-size:13px;}',
      '#gb-bs-root .bs-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 12px;} @media(max-width:800px){#gb-bs-root .bs-grid{grid-template-columns:repeat(2,1fr);}}',
      '#gb-bs-root .bs-box{border:1px solid var(--border);border-radius:10px;padding:10px 12px;} #gb-bs-root .bs-box b{display:block;font-size:24px;letter-spacing:-.02em;margin-top:2px;} #gb-bs-root .bs-box small{display:block;font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.04em;}',
      '#gb-bs-root .bs-box.bs-grok{border-color:#0F6E66;background:#F1F8F6;} #gb-bs-root .bs-box i{font-style:normal;font-size:12px;color:var(--muted);}',
      '#gb-bs-root .bs-svar{white-space:pre-wrap;font-size:14px;line-height:1.5;margin:0 0 10px;}',
      '#gb-bs-root table{width:100%;border-collapse:collapse;font-size:12.5px;} #gb-bs-root th{text-align:left;color:var(--muted);font-weight:600;border-bottom:1px solid var(--border);padding:5px 8px;} #gb-bs-root td{padding:5px 8px;border-bottom:1px solid #EEF3F4;} #gb-bs-root .r{text-align:right;font-variant-numeric:tabular-nums;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function ramme() {
    var root = $('gb-bs-root'); if (!root || root.getAttribute('data-bs') === '1') return root;
    root.setAttribute('data-bs', '1');
    root.innerHTML = '<div class="bs-card"><h3>Bruktbilsjef-test (Grok) — manuell</h3>'
      + '<div class="bs-meta" style="margin:0 0 10px">Skriv skilt eller internnr på en bil som er i ERP og i QA. Bilen og tvillingtabellen fylles inn i prompten under; du kan endre teksten før du kjører. '
      + 'Ett kall mot Grok gir Finn-utpris og begrunnelse ved siden av agentens FSD, BM og mid. <b>Skriver ikke ERP, agentfiler eller kunder.</b></div>'
      + '<div class="bs-row"><input id="gb-bs-id" type="text" placeholder="Skilt eller internnr" autocomplete="off"><button type="button" id="gb-bs-hent">Hent bil og tvillinger</button><span class="bs-meta" id="gb-bs-status"></span></div>'
      + '<div id="gb-bs-edit" hidden><div class="bs-meta" style="margin:6px 0 4px">Prompt (redigerbar):</div><textarea id="gb-bs-prompt" spellcheck="false"></textarea>'
      + '<div class="bs-row" style="margin-top:8px"><button type="button" id="gb-bs-kjor">Kjør mot Grok</button><button type="button" class="bs-grey" id="gb-bs-tilbake">Tilbakestill prompt</button><span class="bs-meta" id="gb-bs-status2"></span></div></div>'
      + '<div id="gb-bs-res"></div></div>';
    return root;
  }

  var siste = null;

  async function kall(body) {
    var r = await fetch(BASE + '/qa/gb-test', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-QA-Enhet': enhet() }, body: JSON.stringify(body) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || j.ok === false) throw new Error(j.err || ('HTTP ' + r.status + (r.status === 404 ? ' (GB-testen er ikke installert på Mini ennå)' : '')));
    return j;
  }

  function idFraFelt() {
    var v = String(($('gb-bs-id') || {}).value || '').toUpperCase().replace(/[\s-]/g, '');
    if (/^\d{1,9}$/.test(v)) return { internnr: v };
    if (/^[A-Z0-9]{2,8}$/.test(v)) return { regnr: v };
    return null;
  }

  function tvTabell(tv) {
    return '<table><thead><tr><th>Pris</th><th class="r">Km</th><th>Selger</th><th>Status</th><th>Trim</th></tr></thead><tbody>'
      + (tv || []).map(function (t) { return '<tr><td><b>' + fmt(t.pris) + '</b> kr</td><td class="r">' + fmt(t.km) + '</td><td>' + esc(t.selger) + '</td><td>' + esc(t.status) + '</td><td>' + esc(t.trim) + '</td></tr>'; }).join('')
      + '</tbody></table>';
  }

  function vis(j) {
    var a = j.agent || {}, g = j.grok, b = j.bil || {};
    var h = '<div class="bs-meta" style="margin:0 0 8px"><b>' + esc([b.merke, b.modell, b.aar].filter(Boolean).join(' ')) + '</b> · ' + esc(j.regnr) + ' · internnr ' + esc(j.internnr) + ' · ' + fmt(b.km) + ' km · ' + (j.tvillinger || []).length + ' tvillinger</div>';
    h += '<div class="bs-grid">'
      + '<div class="bs-box bs-grok"><small>Grok (denne testen)</small><b>' + (g ? (g.pris != null ? fmt(g.pris) + ' kr' : '–') : '—') + '</b>' + (g ? '<i>' + esc(g.modell) + ' · ' + g.sek + ' s</i>' : '<i>ikke kjørt ennå</i>') + '</div>'
      + '<div class="bs-box"><small>Agent FSD</small><b>' + (a.fsd != null ? fmt(a.fsd) : '–') + '</b><i>' + esc(a.fsd_modell || '') + '</i></div>'
      + '<div class="bs-box"><small>Agent BM</small><b>' + (a.bm != null ? fmt(a.bm) : '–') + '</b><i>' + esc(a.bm_modell || '') + '</i></div>'
      + '<div class="bs-box"><small>Mid (sammenslått)</small><b>' + (a.mid != null ? fmt(a.mid) : '–') + '</b><i>' + (g && g.pris != null && a.mid ? 'Grok − mid: ' + (g.pris >= a.mid ? '+' : '−') + fmt(Math.abs(g.pris - a.mid)) + ' kr' : '') + '</i></div>'
      + '</div>';
    if (g) h += '<div class="bs-sub bs-meta" style="margin:0 0 4px">Begrunnelse fra Grok:</div><div class="bs-svar">' + esc(g.svar) + '</div>';
    h += '<details' + (g ? '' : ' open') + '><summary class="bs-meta" style="cursor:pointer;margin:0 0 6px">Tvillingtabell (' + (j.tvillinger || []).length + ')</summary>' + tvTabell(j.tvillinger) + '</details>';
    $('gb-bs-res').innerHTML = h;
  }

  async function hent() {
    css(); ramme();
    var id = idFraFelt(); var st = $('gb-bs-status');
    if (!id) { st.textContent = 'Skriv et gyldig skilt eller internnr.'; return; }
    var my = ++seq; st.textContent = 'henter …'; $('gb-bs-hent').disabled = true;
    try {
      var j = await kall(id);
      if (my !== seq) return;
      siste = j; st.textContent = '';
      $('gb-bs-prompt').value = j.prompt_standard || '';
      $('gb-bs-edit').hidden = false; $('gb-bs-status2').textContent = '';
      vis(j);
    } catch (e) { if (my === seq) { st.innerHTML = '<span class="bs-err">' + esc(e.message || e) + '</span>'; $('gb-bs-edit').hidden = true; $('gb-bs-res').innerHTML = ''; } }
    $('gb-bs-hent').disabled = false;
  }

  async function kjor() {
    if (!siste) return;
    var st = $('gb-bs-status2'); var prompt = String($('gb-bs-prompt').value || '').trim();
    if (!prompt) { st.textContent = 'Prompten er tom.'; return; }
    $('gb-bs-kjor').disabled = true; st.textContent = 'Grok tenker … (10–30 s)';
    try {
      var j = await kall({ internnr: siste.internnr != null ? String(siste.internnr) : undefined, regnr: siste.regnr, prompt: prompt });
      siste = Object.assign({}, siste, { grok: j.grok, agent: j.agent, tvillinger: j.tvillinger });
      st.textContent = ''; vis(siste);
    } catch (e) { st.innerHTML = '<span class="bs-err">' + esc(e.message || e) + '</span>'; }
    $('gb-bs-kjor').disabled = false;
  }

  function bind() {
    var root = ramme(); if (!root) return;
    css();
    $('gb-bs-hent').addEventListener('click', hent);
    $('gb-bs-id').addEventListener('keydown', function (e) { if (e.key === 'Enter') hent(); });
    $('gb-bs-kjor').addEventListener('click', kjor);
    $('gb-bs-tilbake').addEventListener('click', function () { if (siste && siste.prompt_standard) $('gb-bs-prompt').value = siste.prompt_standard; });
    // Fyller skiltfeltet fra GB-fanens eget søkefelt første gang (kan endres).
    var gr = $('gb-regnr'), mine = $('gb-bs-id');
    if (gr && mine) gr.addEventListener('change', function () { if (!mine.value) mine.value = gr.value; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
