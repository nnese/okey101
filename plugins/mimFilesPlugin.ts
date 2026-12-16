import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';

const VIRTUAL_ID = 'virtual:mim-files';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const IMAGE_RE = /\.(jpe?g|png|webp|gif)$/i;

function listMimFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => IMAGE_RE.test(name) && fs.statSync(path.join(dir, name)).isFile())
    .sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
}

function invalidateMimModule(server: ViteDevServer) {
  const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
  if (!mod) return;
  server.moduleGraph.invalidateModule(mod);
  server.ws.send({ type: 'full-reload' });
}

/** public/mim içindeki görselleri virtual:mim-files olarak sunar; ekleyince / silince yenilenir. */
export function mimFilesPlugin(): Plugin {
  let mimDir = '';

  return {
    name: 'mim-files',
    configResolved(config) {
      mimDir = path.join(config.root, 'public', 'mim');
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const files = listMimFiles(mimDir);
      return `export default ${JSON.stringify(files)};\n`;
    },
    configureServer(server) {
      if (!fs.existsSync(mimDir)) {
        fs.mkdirSync(mimDir, { recursive: true });
      }
      server.watcher.add(mimDir);

      const onFsChange = (file: string) => {
        const normalized = path.normalize(file);
        if (!normalized.startsWith(path.normalize(mimDir))) return;
        if (!IMAGE_RE.test(normalized) && path.extname(normalized) !== '') return;
        invalidateMimModule(server);
      };

      server.watcher.on('add', onFsChange);
      server.watcher.on('unlink', onFsChange);
      server.watcher.on('change', onFsChange);
    },
  };
}
