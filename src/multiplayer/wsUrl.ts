export function getWsUrl(): string {
  const env = import.meta.env.VITE_WS_URL as string | undefined;
  if (env) return env;

  const { protocol, host, hostname, port } = window.location;
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';

  // Vite dev → ayrı WS sunucusu
  if (port === '5173' || import.meta.env.DEV) {
    return `${wsProto}//${hostname}:8787/ws`;
  }

  return `${wsProto}//${host}/ws`;
}

export function roomShareUrl(code: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('oda', code);
  // hash temizle
  url.hash = '';
  return url.toString();
}

export function readRoomFromUrl(): string | null {
  const q = new URLSearchParams(window.location.search).get('oda');
  if (q) return q.trim().toUpperCase();
  const hash = window.location.hash.replace(/^#\/?/, '');
  const m = hash.match(/^oda\/([A-Z0-9]+)/i);
  return m ? m[1].toUpperCase() : null;
}

export function writeRoomToUrl(code: string | null) {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('oda', code);
  else url.searchParams.delete('oda');
  window.history.replaceState({}, '', url.toString());
}
