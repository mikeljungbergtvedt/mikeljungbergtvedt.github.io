/* mini-adresse.js — c769 (Mike 07.12.2026, «ja til pulse»): adressen til maskinen Pulse og rapportsidene henter data fra.
 * ENESTE sted adressen står. I dag er det Minien. Når boten flytter til Linux-serveren (PS-217), byttes de to linjene under,
 * og ?v= på <script src="mini-adresse.js?v=..."> i sidene økes. Ingen andre filer skal ha adressen skrevet inn. */
var PA_MINI_BASE = 'https://mike-sin-mac-mini.tail3fb404.ts.net:8443';   // lister, QA, rapporter, GB (webhook-serveren)
var PA_MINI_BASE2 = 'https://mike-sin-mac-mini.tail3fb404.ts.net';        // spørsmål i Pulse (/hide-question m.m.)
