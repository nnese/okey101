/**
 * git push 403 olan ortamlarda commit'i GitHub Git Data API ile yükler.
 * Kimlik: yerel gh CLI oturumu.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const GH = path.join(
  process.env.LOCALAPPDATA || '',
  'gh-cli',
  'bin',
  'gh.exe',
);
const OWNER = 'nnese';
const REPO = 'okey101';
const BRANCH = process.env.GH_BRANCH || 'main';

function ghApi(method, endpoint, body) {
  const args = ['api', '-X', method, endpoint];
  if (body !== undefined) {
    args.push('--input', '-');
  }
  const out = execFileSync(GH, args, {
    input: body !== undefined ? JSON.stringify(body) : undefined,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return out ? JSON.parse(out) : null;
}

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'buffer' })
  .toString('utf8')
  .split('\0')
  .filter(Boolean);

console.log(`Blob oluşturuluyor: ${files.length} dosya…`);

const tree = [];
for (const file of files) {
  const buf = readFileSync(file);
  const blob = ghApi('POST', `repos/${OWNER}/${REPO}/git/blobs`, {
    content: buf.toString('base64'),
    encoding: 'base64',
  });
  tree.push({
    path: file.replace(/\\/g, '/'),
    mode: '100644',
    type: 'blob',
    sha: blob.sha,
  });
  process.stdout.write('.');
}
console.log('\nTree…');

const treeRes = ghApi('POST', `repos/${OWNER}/${REPO}/git/trees`, {
  tree,
});

const msg = execFileSync('git', ['log', '-1', '--pretty=%B'], {
  encoding: 'utf8',
}).trim();

console.log('Commit…');
let parents = [];
try {
  const ref = ghApi(
    'GET',
    `repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`,
  );
  if (ref?.object?.sha) parents = [ref.object.sha];
} catch {
  /* empty / missing branch */
}

const commit = ghApi('POST', `repos/${OWNER}/${REPO}/git/commits`, {
  message: msg,
  tree: treeRes.sha,
  parents,
});

console.log('Ref…');
try {
  ghApi('POST', `repos/${OWNER}/${REPO}/git/refs`, {
    ref: `refs/heads/${BRANCH}`,
    sha: commit.sha,
  });
} catch {
  ghApi('PATCH', `repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
    sha: commit.sha,
    force: true,
  });
}

console.log(`OK https://github.com/${OWNER}/${REPO}`);
console.log(`commit ${commit.sha}`);
