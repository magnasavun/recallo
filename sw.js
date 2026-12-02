/* Service worker di Recallo: tiene in memoria i file dell'app per l'uso offline.
   I dati dell'utente NON passano di qui: restano nel localStorage del browser.
   Quando cambi un file dell'app, aumenta il numero di VERSIONE. */
'use strict';

var VERSIONE = 'recallo-v4';
var FILE_APP = [
    './',
    './index.html',
    './app.js',
    './style.css',
    './manifest.webmanifest',
    './icone/icona.svg',
    './icone/icona-180.png',
    './icone/icona-192.png',
    './icone/icona-512.png',
    './icone/icona-maskable-512.png'
];

self.addEventListener('install', function (evento) {
    evento.waitUntil(caches.open(VERSIONE).then(function (cache) { return cache.addAll(FILE_APP); }));
    self.skipWaiting();
});

self.addEventListener('activate', function (evento) {
    evento.waitUntil(caches.keys().then(function (nomi) {
        return Promise.all(nomi.filter(function (n) { return n !== VERSIONE; })
            .map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); }));
});

// Prima la copia in memoria (veloce e offline), intanto aggiorna dalla rete.
self.addEventListener('fetch', function (evento) {
    var richiesta = evento.request;
    if (richiesta.method !== 'GET' || new URL(richiesta.url).origin !== self.location.origin) { return; }
    evento.respondWith(caches.open(VERSIONE).then(function (cache) {
        return cache.match(richiesta, { ignoreSearch: true }).then(function (inMemoria) {
            var dallaRete = fetch(richiesta).then(function (risposta) {
                if (risposta.ok) { cache.put(richiesta, risposta.clone()); }
                return risposta;
            }).catch(function () { return inMemoria; });
            return inMemoria || dallaRete;
        });
    }));
});
