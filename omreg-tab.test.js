'use strict';
// c770: fanen «Omregistrert». Oppdiktede biler, ingen kall ut. Kjør: node omreg-tab.test.js
const assert = require('assert');
require('./omreg-tab.js');
const O = globalThis.OMREG;

const fil = { kjort: '2026-12-07T10:41:00.000Z', liste: 'order_delivery', sjekket: 5, ikke_svar: 0, funn: [
  { id: 9001, type: 'byttet_eier', kilde: 'ordna', priset: '2026-11-03', dato: '2026-11-25', dager_etter: 22 },
  { id: 9002, type: 'avregistrert', kilde: 'peasy', priset: '2026-12-01', dato: '2026-12-04', dager_etter: 3 },
  { id: 9003, type: 'byttet_eier', kilde: 'peasy', priset: '2026-11-04', dato: '2026-11-24', dager_etter: 20 }] };
const bil = (id, o) => Object.assign({ id, registration_number: 'ZZ9' + id, manufacturer: 'Volvo', model: 'XC60', model_year: 2019, mileage: 98000, price_final_min: 100000, price_final_max: 120000 }, o);
const naa = Date.parse('2026-12-07T12:00:00Z');

// 1. Bare biler som står på liste 4 nå, kommer med
let r = O.bygg(fil, [bil(9001), bil(9002), bil(9003), bil(9999)]);
assert.deepStrictEqual(r.rader.map((x) => x.id), [9001, 9002, 9003]); assert.strictEqual(r.borte, 0);
assert.deepStrictEqual(r.rader[0], { id: 9001, type: 'byttet_eier', kilde: 'ordna', priset: '2026-11-03', dato: '2026-11-25', dager_etter: 22, regnr: 'ZZ99001', bil: 'Volvo XC60 2019', km: 98000, lav: 100000, hoy: 120000 });
r = O.bygg(fil, [bil(9002)]); // 9001 og 9003 har forlatt liste 4
assert.deepStrictEqual(r.rader.map((x) => x.id), [9002]); assert.strictEqual(r.borte, 2);
assert.deepStrictEqual(O.bygg(fil, []), { rader: [], borte: 3 });
assert.deepStrictEqual(O.bygg({ funn: [] }, [bil(9001)]), { rader: [], borte: 0 });
assert.deepStrictEqual(O.bygg(fil, [bil('9001')]).rader.map((x) => x.id), [9001], 'id som tekst i lista');

// 2. Siden: egne tabeller, riktige tall, og biler som er borte nevnes bare som antall
let h = O.html(fil, [bil(9001), bil(9002)], naa);
assert.ok(/Byttet eier \(1\)/.test(h) && /Avregistrert \(1\)/.test(h) && !/Usikre \(/.test(h));
assert.ok(/data-omreg-id="9001"/.test(h) && /data-omreg-id="9002"/.test(h) && !/9003/.test(h), 'bil som har forlatt liste 4 vises ikke');
assert.ok(/ZZ99001/.test(h) && /100 000–120 000/.test(h) && /25\.11\.2026/.test(h) && /03\.11\.2026/.test(h) && />22</.test(h));
assert.ok(/1 funn vises ikke fordi bilen ikke lenger står på liste 4/.test(h));
assert.ok(/Bare biler som står på liste 4 akkurat nå, vises/.test(h) && /\(5 biler\)/.test(h));
assert.ok(!/omreg-gammel/.test(h), 'fersk sjekk: ingen advarsel');
assert.ok(/omreg-gammel/.test(O.html(fil, [bil(9001)], naa + 48 * 3600e3)), 'gammel sjekk: advarsel');
h = O.html(fil, [bil(8000)], naa);
assert.ok(/omreg-ingen/.test(h) && !/data-omreg-id/.test(h) && /3 funn vises ikke/.test(h));
// Tekst fra lista kan ikke bli til HTML
h = O.html(fil, [bil(9001, { model: '<img src=x onerror=1>' })], naa);
assert.ok(!/<img/.test(h) && /&lt;img/.test(h));
console.log('omreg-tab: alt ok');
