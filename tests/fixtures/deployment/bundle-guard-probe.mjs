// Execute the real guard with isolated in-memory providers. No command,
// network request or filesystem mutation is forwarded to a real provider.
import fs from 'node:fs';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const scenario = JSON.parse(process.argv[2]), image = 'a'.repeat(40), controller = 'b'.repeat(40), head = 'c'.repeat(40);
const repository = 'fonkoukevin/chatgpt_courses', prefix = `ghcr.io/${repository}`;
const candidate = { schemaVersion: 1, sourceCommit: image, web: { repository: prefix + '/web', digest: 'sha256:' + 'd'.repeat(64) }, api: { repository: prefix + '/api', digest: 'sha256:' + 'e'.repeat(64) }, schema: { min: 21, max: 21 } };
const manifest = JSON.stringify(candidate) + '\n', manifestHash = createHash('sha256').update(manifest).digest('hex');
const files = new Map(), commands = [], queries = [], descriptor = 424242;
const read = fs.readFileSync, open = fs.openSync, close = fs.closeSync, stat = fs.fstatSync, flush = fs.fsyncSync;
Object.assign(fs, {
  readFileSync(path, ...options) { return path === 'SYNTHETIC_EVENT' ? JSON.stringify({ repository: { fork: false, full_name: repository, default_branch: 'main' } }) : read(path, ...options); },
  mkdirSync() {},
  openSync(path, flags, ...options) { return basename(String(path)) === 'commands.log' || String(path).replaceAll('\\', '/').endsWith('/.runtime/deployment/public') ? descriptor : open(path, flags, ...options); },
  closeSync(fd) { if (fd !== descriptor) close(fd); },
  fstatSync(fd) { return fd === descriptor ? { size: 0, isFile: () => true } : stat(fd); },
  fsyncSync(fd) { if (fd !== descriptor) flush(fd); },
  writeFileSync(path, bytes) { files.set(String(path), Buffer.from(bytes)); },
  renameSync(from, to) { files.set(String(to), files.get(String(from))); files.delete(String(from)); },
});
const buildPaths = ['apps/api/src/main/java/Example.java', 'apps/api/Dockerfile', 'apps/api/pom.xml', 'apps/api/.mvn/wrapper/maven-wrapper.properties', 'apps/api/mvnw', 'apps/web/src/app/page.tsx', 'apps/web/Dockerfile', 'apps/web/next.config.ts', 'apps/web/package.json', 'apps/web/postcss.config.mjs', 'apps/web/tsconfig.json', 'references/design-tokens.css', 'scripts/container/api-entrypoint.sh', 'scripts/deployment/images.mjs', 'package.json', 'package-lock.json', '.npmrc', '.dockerignore', '.gitattributes'];
const contract = { 'apps/api/Dockerfile': '74ad2c27a4d62b849edd6ebb07e044f9e0555e7b', 'apps/web/Dockerfile': '07df4a8ace52ad6fe6f4dff2763fed461df93f0d', 'scripts/deployment/images.mjs': 'c9358a73b3de4fa4653f43cdf74d19d9487c7a50' };
childProcess.spawnSync = (file, args) => {
  if (file !== 'git') throw new Error('REAL_OR_TARGET_COMMAND_REFUSED');
  commands.push(args);
  let stdout = '', status = 0;
  if (args[0] === 'rev-parse') stdout = scenario.wrongCheckout ? image : head;
  else if (args[0] === 'merge-base') status = scenario.notAncestor && args.includes(controller) ? 1 : 0;
  else if (args[0] === 'ls-tree') stdout = buildPaths.map(path => `100644 blob ${scenario.changedInput && args.at(-1) === controller && path === 'package-lock.json' ? 'f'.repeat(40) : contract[path] ?? image}\t${path}\0`).join('');
  else throw new Error('UNEXPECTED_GIT_READ');
  return { status, stdout: Buffer.from(stdout), stderr: Buffer.alloc(0) };
};
syncBuiltinESMExports();
const reply = value => new Response(JSON.stringify(value), { status: 200 });
globalThis.fetch = async (address, options = {}) => {
  const url = new URL(address); queries.push(url.pathname + url.search);
  if (url.hostname !== 'api.github.com' || (options.method ?? 'GET') !== 'GET') throw new Error('REAL_OR_MUTATING_NETWORK_REFUSED');
  if (url.pathname.includes('/environments/')) return reply({ id: 1, name: scenario.environment ?? 'production', created_at: '2026-11-01T00:00:00Z', deployment_branch_policy: { protected_branches: true, custom_branch_policies: false }, protection_rules: [] });
  if (url.pathname.endsWith('/actions/runs/123')) return reply({ created_at: '2026-11-10T00:00:00Z' });
  if (url.pathname.endsWith('/branches/main')) return reply({ protected: !scenario.unprotected });
  if (url.pathname.endsWith('/actions/workflows/ci.yml/runs')) {
    const commit = url.searchParams.get('head_sha');
    return reply({ workflow_runs: scenario.missingCi === commit ? [] : [{ id: commit === image ? 101 : 102, head_sha: commit, head_branch: 'main', head_repository: { full_name: repository }, event: 'push', status: 'completed', conclusion: 'success', path: '.github/workflows/ci.yml' }] });
  }
  if (url.pathname === `/repos/${repository}`) return reply({ full_name: repository, visibility: 'public', private: false });
  throw new Error('UNEXPECTED_NETWORK_ROUTE');
};
Object.assign(process.env, { GITHUB_REPOSITORY: repository, GITHUB_ACTOR: 'fonkoukevin', GITHUB_SHA: head, GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_EVENT_PATH: 'SYNTHETIC_EVENT', GITHUB_RUN_ID: '123', GITHUB_TOKEN: 'SYNTHETIC_EPHEMERAL_TOKEN_123', GITHUB_API_URL: 'https://api.github.com', GITHUB_SERVER_URL: 'https://github.com',
  RELEASE_OPERATION: scenario.operation ?? 'deploy', TARGET_ENVIRONMENT: scenario.environment ?? 'production', DEPLOYMENT_BUNDLE_COMMIT: scenario.pin ?? controller,
  RELEASE_MANIFEST_JSON: manifest, EXPECTED_RELEASE_SHA256: manifestHash, IMAGE_REPOSITORY: prefix, EXPECTED_SOURCE_VISIBILITY: 'public', EXPECTED_IMAGE_VISIBILITY: 'public', APPROVED_STAGING_RELEASE_SHA256: manifestHash,
  DEPLOY_TARGET_AUTHORIZED: 'true', DEPLOY_HOST: 'host.example.com', DEPLOY_USER: 'synthetic', DEPLOY_PORT: '22', DEPLOY_DIRECTORY: '/srv/synthetic/production', DEPLOY_PUBLIC_ORIGIN: 'https://course.example.com', STAGING_PAYMENT_TEST: 'false', STAGING_BASIC_AUTH_ENABLED: 'true', FIRST_INSTALL_EMPTY_DATABASE: 'true', ROLLBACK_SCHEMA_REVIEWED: 'true', CURRENT_SCHEMA_VERSION: '21' });
const release = new URL('../../../scripts/deployment/release.mjs', import.meta.url);
process.argv[1] = fileURLToPath(release); process.argv[2] = 'guard';
await import(release.href);
const receipts = Object.fromEntries([...files].filter(([path]) => path.endsWith('.json')).map(([path, bytes]) => [basename(path), JSON.parse(bytes)]));
console.log('BUNDLE_GUARD_PROBE ' + JSON.stringify({ exitCode: process.exitCode ?? 0, commands, queries, guard: receipts['guard.json'], manifest: receipts['release-manifest.json'], failure: receipts['failure.json'] }));
