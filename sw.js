// Service Worker da aula "Como medir na fiscalização" — torna a página
// instalável como app e faz a aula (com os modelos 3D) funcionar sem internet,
// que é justamente o cenário de campo.
//
// Estratégia: network-first para a página (sempre a versão mais nova quando há
// sinal); cache-first para o Three.js do jsDelivr (versão fixa 0.160.0: o
// conteúdo daquele endereço nunca muda), para as fontes e para os ícones.
// Mudou a estratégia, a lista ou a versão do Three.js? Suba a versão abaixo.
var CACHE_NAME = 'medidas-v1';
var CACHE_ASSETS = [
  './',
  './index.html',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './manifest.webmanifest',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js'
];
var IMUTAVEIS = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/|fonts\.(googleapis|gstatic)\.com\/)/;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return Promise.all(CACHE_ASSETS.map(function (u) { return cache.add(u).catch(function () {}); }));
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.map(function (n) {
      if (n.indexOf('medidas-') === 0 && n !== CACHE_NAME) return caches.delete(n);
    }));
  }));
  self.clients.claim();
});

var RAIZ = new URL('./', self.registration.scope).href;

function guardar(req, res) {
  if (res && (res.status === 200 || res.type === 'opaque')) {
    var copia = res.clone();
    caches.open(CACHE_NAME).then(function (c) { c.put(req, copia); });
  }
  return res;
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);

  if (IMUTAVEIS.test(e.request.url)) {
    e.respondWith(caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (res) { return guardar(e.request, res); });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (e.request.mode === 'navigate' || /\.(html|js|css)$/.test(url.pathname)) {
    e.respondWith(fetch(e.request).then(function (res) { return guardar(e.request, res); }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
        return hit || caches.match(RAIZ + 'index.html').then(function (home) {
          return home || new Response('Sem conexão.', { status: 503 });
        });
      });
    }));
    return;
  }
  if (/\.(png|jpg|jpeg|svg|webp|ico|webmanifest)$/i.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (res) { return guardar(e.request, res); });
    }));
  }
});
