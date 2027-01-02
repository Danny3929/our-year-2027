// Offline shell for the website (not used inside the Android app). Built files: cache first.
const VERSION = '1.0.1-mydwxxb3';
const FILES = ["./","./assets/inter-cyrillic-wght-normal-D0yUc97B.woff2","./assets/inter-greek-wght-normal-BtSaepdR.woff2","./assets/inter-cyrillic-ext-wght-normal-BG0jYTdU.woff2","./assets/inter-greek-ext-wght-normal-C3crNfvN.woff2","./assets/inter-latin-ext-wght-normal-DZcvxkTI.woff2","./assets/inter-vietnamese-wght-normal-DKY3fCyw.woff2","./assets/inter-latin-wght-normal-CPo4TwZS.woff2","./assets/inter-extra-wght-normal-CwWlnjR_.woff2","./assets/fraunces-latin-wght-normal-C_9eyBM5.woff2","./assets/fraunces-latin-ext-wght-normal-Dsj5qaSl.woff2","./assets/plus-jakarta-sans-latin-wght-normal-CR8a237g.woff2","./assets/plus-jakarta-sans-latin-ext-wght-normal-lDTdmkD6.woff2","./assets/plus-jakarta-sans-vietnamese-wght-normal-BHK7hIBp.woff2","./assets/plus-jakarta-sans-extra-wght-normal-BRlk4pgH.woff2","./assets/fraunces-vietnamese-wght-normal-DnVBDsxX.woff2","./assets/fraunces-extra-wght-normal-DKqyemGo.woff2","./assets/family-distance-B4VmCmxJ.webp","./assets/goals-steps-N7Mvafgm.webp","./assets/privacy-family-D7zc0wzb.webp","./assets/habits-list-CgtYZRTH.webp","./assets/coach-card-Dyxl1nX4.webp","./assets/health-today-D5FSSzUL.webp","./assets/settings-theme-C8IrAU0i.webp","./assets/start-home-NXa74jjc.webp","./assets/index-GDLC4eBK.css","./assets/index-BaJbylPE.js","./assets/firestore-DC0wvXVz.js","./assets/widget-DRL9BwM6.js","./assets/ota-DNMj-kS4.js","./assets/esm-BfL1f3xl.js","./assets/esm-DnIZ4hUR.js","./assets/esm-BoNrP6Tj.js","./assets/esm-7ezGHTKb.js","./assets/esm-BiDtwmJo.js","./assets/esm-Bfo6gkZb.js","./assets/dist-B9gqAUDd.js","./assets/web-5ATDXwY0.js","./assets/web-nKMcGi14.js","./assets/web-COrNAP3-.js","./assets/web-B70dvmGj.js","./assets/web-Cu6i9xOd.js"];
const CACHE = `oy-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // Firebase etc: network
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
