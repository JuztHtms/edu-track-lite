// Konfigurasi URL dasar API backend PHP (tanpa menyimpan rahasia/kredensial di frontend).
// Urutan prioritas:
// 1. window.__EDUTRACK_CONFIG__.apiBaseUrl (opsional, disuntikkan saat deploy)
// 2. <meta name="edutrack-api-base-url" content="...">
// 3. Fallback otomatis: http://localhost:8000/api saat dijalankan di localhost dev,
//    atau /api saat di-hosting bersama reverse proxy/rewrite Vercel.

function resolveApiBaseUrl() {
  if (typeof window !== 'undefined') {
    const runtimeUrl = window.__EDUTRACK_CONFIG__?.apiBaseUrl;
    if (typeof runtimeUrl === 'string' && runtimeUrl.trim() !== '') {
      return runtimeUrl.trim().replace(/\/+$/, '');
    }

    const meta = document.querySelector('meta[name="edutrack-api-base-url"]');
    const metaUrl = meta?.getAttribute('content');
    if (typeof metaUrl === 'string' && metaUrl.trim() !== '') {
      return metaUrl.trim().replace(/\/+$/, '');
    }

    const host = window.location.hostname;
    const port = window.location.port;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    if (isLocalHost && port !== '' && port !== '8000') {
      return `http://${host}:8000/api`;
    }
  }

  return '/api';
}

export const API_BASE_URL = resolveApiBaseUrl();
