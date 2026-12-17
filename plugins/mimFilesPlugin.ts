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

/** Kaynak: önce ../mim (neseproje/mim), yoksa public/mim */
function resolveMimSource(root: string): string {
  const sibling = path.resolve(root, '..', 'mim');
  if (fs.existsSync(sibling)) return sibling;
  return path.join(root, 'public', 'mim');
}

/** Kaynak görselleri public/mim’e kopyala (Vite/Render dist için). */
function syncMimToPublic(sourceDir: string, publicDir: string) {
  fs.mkdirSync(publicDir, { recursive: true });
  for (const file of listMimFiles(sourceDir)) {
    const from = path.join(sourceDir, file);
    const to = path.join(publicDir, file);
    try {
      const srcStat = fs.statSync(from);
      const dstOk =
        fs.existsSync(to) && fs.statSync(to).mtimeMs >= srcStat.mtimeMs;
      if (!dstOk) fs.copyFileSync(from, to);
    } catch {
      fs.copyFileSync(from, to);
    }
  }
}

function invalidateMimModule(server: ViteDevServer) {
  const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
  if (!mod) return;
  server.moduleGraph.invalidateModule(mod);
  server.ws.send({ type: 'full-reload' });
}

/** mim klasöründeki görselleri virtual:mim-files olarak sunar; ekleyince yenilenir. */
export function mimFilesPlugin(): Plugin {
  let root = '';
  let sourceDir = '';
  let publicDir = '';

  const refreshFiles = (): string[] => {
    syncMimToPublic(sourceDir, publicDir);
    const set = new Set([
      ...listMimFiles(sourceDir),
      ...listMimFiles(publicDir),
    ]);
    for (const f of set) {
      const src = path.join(sourceDir, f);
      const dst = path.join(publicDir, f);
      if (fs.existsSync(src) && !fs.existsSync(dst)) {
        fs.copyFileSync(src, dst);
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
  };

  return {
    name: 'mim-files',
    configResolved(config) {
      root = config.root;
      sourceDir = resolveMimSource(root);
      publicDir = path.join(root, 'public', 'mim');
    },
    buildStart() {
      refreshFiles();
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const files = refreshFiles();
      return `export default ${JSON.stringify(files)};\n`;
    },
    configureServer(server) {
      fs.mkdirSync(publicDir, { recursive: true });
      if (!fs.existsSync(sourceDir)) {
        fs.mkdirSync(sourceDir, { recursive: true });
      }
      server.watcher.add(sourceDir);
      server.watcher.add(publicDir);

      const onFsChange = (file: string) => {
        const normalized = path.normalize(file);
        const inSource = normalized.startsWith(path.normalize(sourceDir));
        const inPublic = normalized.startsWith(path.normalize(publicDir));
        if (!inSource && !inPublic) return;
        if (!IMAGE_RE.test(normalized) && path.extname(normalized) !== '') return;
        refreshFiles();
        invalidateMimModule(server);
      };

      server.watcher.on('add', onFsChange);
      server.watcher.on('unlink', onFsChange);
      server.watcher.on('change', onFsChange);
    },
  };
}
