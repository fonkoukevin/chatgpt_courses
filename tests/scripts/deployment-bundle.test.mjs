import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { deploymentBundleSelection, verifySeparateDeploymentBundle, successfulPushCiRun, imageBuildInputSnapshot, regularGitBlob, deploymentBundleFiles, productionSharedIngressFile, productionStorageFile } from '../../scripts/deployment/release.mjs';

const image = 'a'.repeat(40), bundle = 'b'.repeat(40), head = 'c'.repeat(40);
const production = { RELEASE_OPERATION: 'deploy', TARGET_ENVIRONMENT: 'production' };
const ci = (commit, id = 1) => ({ id, head_sha: commit, head_branch: 'main', head_repository: { full_name: 'synthetic/repo' }, event: 'push', status: 'completed', conclusion: 'success', path: '.github/workflows/ci.yml' });
const tree = (path, oid = image, mode = '100644', type = 'blob') => `${mode} ${type} ${oid}\t${path}\0`;
function guardProbe(scenario) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../fixtures/deployment/bundle-guard-probe.mjs', import.meta.url)), JSON.stringify(scenario)], { encoding: 'utf8', windowsHide: true });
  const line = result.stdout?.split(/\r?\n/u).find(value => value.startsWith('BUNDLE_GUARD_PROBE '));
  assert.ok(line, result.stderr || 'guard probe did not complete');
  return JSON.parse(line.slice('BUNDLE_GUARD_PROBE '.length));
}

test('the actual guard CLI records both pinned identities, preserves the image manifest and reads two CI runs before target work', () => {
  const result = guardProbe({});
  assert.equal(result.exitCode, 0); assert.equal(result.guard.sourceCommit, image); assert.equal(result.guard.deploymentBundleCommit, bundle);
  assert.equal(result.guard.imageCiRunId, 101); assert.equal(result.guard.deploymentBundleCiRunId, 102); assert.match(result.guard.imageBuildInputsSha256, /^[a-f0-9]{64}$/u);
  assert.equal(result.manifest.sourceCommit, image); assert.equal(result.manifest.web.digest, 'sha256:' + 'd'.repeat(64));
  assert.equal(result.queries.filter(path => path.includes('/ci.yml/runs')).length, 2);
  assert.ok(result.commands.every(args => ['merge-base', 'rev-parse', 'ls-tree'].includes(args[0])));
});

test('the actual guard CLI refuses missing controller/image CI, divergent images, wrong checkout, ancestry and unprotected default branch', () => {
  for (const [scenario, code] of [[{ missingCi: image }, 'RELEASE_BUNDLE_SUCCESSFUL_CI_REQUIRED'], [{ missingCi: bundle }, 'RELEASE_BUNDLE_SUCCESSFUL_CI_REQUIRED'], [{ changedInput: true }, 'RELEASE_BUNDLE_IMAGE_BUILD_INPUTS_CHANGED'], [{ wrongCheckout: true }, 'RELEASE_BUNDLE_CHECKOUT_MISMATCH'], [{ notAncestor: true }, 'RELEASE_COMMAND_FAILED'], [{ unprotected: true }, 'RELEASE_DEFAULT_BRANCH_MUST_BE_PROTECTED'], [{ environment: 'staging' }, 'RELEASE_SEPARATE_BUNDLE_PRODUCTION_DEPLOY_ONLY'], [{ operation: 'rollback' }, 'RELEASE_SEPARATE_BUNDLE_PRODUCTION_DEPLOY_ONLY']]) {
    const result = guardProbe(scenario); assert.equal(result.exitCode, 1); assert.equal(result.failure.code, code); assert.equal(result.guard, undefined);
    assert.ok(result.commands.every(args => ['merge-base', 'rev-parse', 'ls-tree'].includes(args[0])));
  }
});

test('controller selection preserves the image commit by default and permits a distinct full pin only for production deploy', () => {
  for (const operation of ['plan', 'publish', 'deploy', 'rollback']) for (const environment of ['staging', 'production']) {
    const env = { RELEASE_OPERATION: operation, TARGET_ENVIRONMENT: environment };
    assert.deepEqual(deploymentBundleSelection(env, image), { sourceCommit: image, deploymentBundleCommit: image, separateDeploymentBundle: false });
    assert.equal(deploymentBundleSelection({ ...env, DEPLOYMENT_BUNDLE_COMMIT: image }, image).separateDeploymentBundle, false);
    if (operation === 'deploy' && environment === 'production') assert.equal(deploymentBundleSelection({ ...env, DEPLOYMENT_BUNDLE_COMMIT: bundle }, image).deploymentBundleCommit, bundle);
    else assert.throws(() => deploymentBundleSelection({ ...env, DEPLOYMENT_BUNDLE_COMMIT: bundle }, image), /PRODUCTION_DEPLOY_ONLY/);
  }
  for (const pin of ['main', 'abc1234', 'A'.repeat(40), bundle + '\n', ' ' + bundle, true, null, '--all']) assert.throws(() => deploymentBundleSelection({ ...production, DEPLOYMENT_BUNDLE_COMMIT: pin }, image), /COMMIT_INVALID/);
});

test('both CI facts must be completed successful pushes of exactly ci.yml on the protected default branch repository', () => {
  assert.equal(successfulPushCiRun({ workflow_runs: [ci(image, 42)] }, image, 'main', 'synthetic/repo'), 42);
  for (const change of [{ id: 0 }, { id: '42' }, { head_sha: bundle }, { head_branch: 'feature' }, { head_repository: { full_name: 'foreign/repo' } }, { event: 'pull_request' }, { status: 'in_progress' }, { conclusion: 'failure' }, { path: '.github/workflows/other.yml' }]) {
    assert.throws(() => successfulPushCiRun({ workflow_runs: [{ ...ci(image), ...change }] }, image, 'main', 'synthetic/repo'), /SUCCESSFUL_CI_REQUIRED/);
  }
  assert.throws(() => successfulPushCiRun({ workflow_runs: [] }, image, 'main', 'synthetic/repo'), /SUCCESSFUL_CI_REQUIRED/);
});

test('bundle extraction accepts exactly one regular pinned blob and refuses symlinks, gitlinks, trees, path confusion and extra entries', () => {
  const path = 'scripts/deployment/config.mjs';
  assert.equal(regularGitBlob(tree(path), path).oid, image);
  assert.equal(regularGitBlob('', path, { optional: true }), null);
  for (const bytes of ['', tree(path, image, '120000'), tree(path, image, '160000', 'commit'), tree(path, image, '040000', 'tree'), tree('other/path'), tree(path) + tree('other/path'), tree(path).replace('\0', '\n')]) assert.throws(() => regularGitBlob(bytes, path));
  assert.throws(() => regularGitBlob(tree(path, image, '120000'), path, { optional: true }), /NOT_REGULAR/);
  const old = deploymentBundleFiles({ environment: 'production', stagingBasicAuthEnabled: true });
  assert.deepEqual(deploymentBundleFiles({ environment: 'production', stagingBasicAuthEnabled: true, productionSharedIngressBundle: true }), [...old, productionSharedIngressFile]);
  assert.deepEqual(deploymentBundleFiles({ environment: 'production', stagingBasicAuthEnabled: true, productionSharedIngressBundle: true, productionStorageBundle: true }), [...old, productionSharedIngressFile, productionStorageFile]);
  assert.throws(() => deploymentBundleFiles({ environment: 'staging', stagingBasicAuthEnabled: true, productionSharedIngressBundle: true }), /PRODUCTION_BUNDLE_INVALID/);
  assert.throws(() => deploymentBundleFiles({ environment: 'staging', stagingBasicAuthEnabled: true, productionStorageBundle: true }), /PRODUCTION_BUNDLE_INVALID/);
});

function gitFixture() {
  const directory = mkdtempSync(join(tmpdir(), 'courses-bundle-test-'));
  const git = args => execFileSync('git', args, { cwd: directory, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const write = (path, text) => { mkdirSync(dirname(join(directory, path)), { recursive: true }); writeFileSync(join(directory, path), text); };
  git(['init', '--initial-branch=main']);
  for (const [key, value] of Object.entries({ 'user.name': 'Synthetic Bundle Test', 'user.email': 'bundle@example.invalid', 'commit.gpgsign': 'false', 'core.autocrlf': 'false', 'core.hooksPath': join(directory, 'disabled-hooks') })) git(['config', key, value]);
  const paths = ['apps/api/src/main/java/Example.java', 'apps/api/Dockerfile', 'apps/api/pom.xml', 'apps/api/.mvn/wrapper/maven-wrapper.properties', 'apps/api/mvnw', 'apps/web/src/app/page.tsx', 'apps/web/Dockerfile', 'apps/web/next.config.ts', 'apps/web/package.json', 'apps/web/postcss.config.mjs', 'apps/web/tsconfig.json', 'references/design-tokens.css', 'scripts/container/api-entrypoint.sh', 'scripts/deployment/images.mjs', 'package.json', 'package-lock.json', '.npmrc', '.dockerignore', '.gitattributes'];
  paths.forEach(path => write(path, 'synthetic image input\n'));
  // CI checks out a single commit: use its unchanged reviewed blobs, without
  // requiring the historical image commit to be present in a shallow clone.
  for (const path of ['apps/api/Dockerfile', 'apps/web/Dockerfile', 'scripts/deployment/images.mjs']) write(path, execFileSync('git', ['show', `HEAD:${path}`], { cwd: fileURLToPath(new URL('../..', import.meta.url)), windowsHide: true }));
  const commit = () => { git(['add', '--all']); git(['commit', '-m', 'Synthetic fixture']); return git(['rev-parse', 'HEAD']).trim(); };
  const source = commit(); write('scripts/deployment/config.mjs', 'synthetic controller only\n'); const controller = commit();
  write('docs/synthetic.md', 'unrelated documentation\n'); const current = commit();
  const readGit = args => git(args), reads = [];
  const options = { headCommit: current, defaultBranch: 'main', sourceRepository: 'synthetic/repo', readGit,
    readGithub: async path => { reads.push(path); const commit = new URLSearchParams(path.split('?')[1]).get('head_sha'); return { workflow_runs: [ci(commit, commit === source ? 11 : 22)] }; } };
  return { directory, git, write, commit, source, controller, current, options, reads,
    cleanup() { assert.equal(dirname(resolve(directory)), resolve(tmpdir())); assert.ok(basename(directory).startsWith('courses-bundle-test-')); rmSync(directory, { recursive: true }); } };
}

test('real Git history permits only a tested descendant controller with the same complete image trees', async () => {
  const f = gitFixture();
  try {
    const selection = deploymentBundleSelection({ ...production, DEPLOYMENT_BUNDLE_COMMIT: f.controller }, f.source);
    const verified = await verifySeparateDeploymentBundle(selection, f.options);
    assert.equal(verified.sourceCommit, f.source); assert.equal(verified.deploymentBundleCommit, f.controller);
    assert.equal(verified.imageCiRunId, 11); assert.equal(verified.deploymentBundleCiRunId, 22); assert.match(verified.imageBuildInputsSha256, /^[a-f0-9]{64}$/u);
    assert.equal(f.reads.length, 2);
    const legacy = await verifySeparateDeploymentBundle(deploymentBundleSelection(production, f.source), { readGit: () => assert.fail('legacy comparison changed'), readGithub: () => assert.fail('legacy CI changed') });
    assert.equal(legacy.deploymentBundleCommit, f.source); assert.equal(legacy.imageBuildInputsSha256, null);
    const wrongCheckout = { ...f.options, headCommit: f.controller };
    await assert.rejects(verifySeparateDeploymentBundle(selection, wrongCheckout), /CHECKOUT_MISMATCH/);
    const reversed = deploymentBundleSelection({ ...production, DEPLOYMENT_BUNDLE_COMMIT: f.source }, f.controller);
    await assert.rejects(verifySeparateDeploymentBundle(reversed, f.options));
  } finally { f.cleanup(); }
});

test('a missing CI on either exact commit refuses before any image-input or target operation', async () => {
  for (const missing of ['source', 'controller']) {
    const f = gitFixture();
    try {
      let snapshots = 0;
      const options = { ...f.options, readGit: args => { if (args[0] === 'ls-tree') snapshots++; return f.options.readGit(args); },
        readGithub: async path => ({ workflow_runs: path.includes(missing === 'source' ? f.source : f.controller) ? [] : [ci(path.includes(f.source) ? f.source : f.controller)] }) };
      await assert.rejects(verifySeparateDeploymentBundle(deploymentBundleSelection({ ...production, DEPLOYMENT_BUNDLE_COMMIT: f.controller }, f.source), options), /SUCCESSFUL_CI_REQUIRED/);
      assert.equal(snapshots, 0);
    } finally { f.cleanup(); }
  }
});

test('source, lockfile, Dockerfile, container script, context exclusions, attributes and unknown input descendants cannot change through a controller pin', async () => {
  const changes = ['apps/api/src/main/java/Example.java', 'apps/web/src/app/page.tsx', 'package-lock.json', 'apps/api/Dockerfile', 'apps/web/Dockerfile', 'scripts/container/api-entrypoint.sh', '.dockerignore', 'apps/web/Dockerfile.dockerignore', 'apps/api/src/main/.gitattributes', 'apps/api/src/main/resources/unknown.txt'];
  for (const path of changes) {
    const f = gitFixture();
    try {
      f.write(path, 'changed build input\n'); const changed = f.commit();
      await assert.rejects(verifySeparateDeploymentBundle(deploymentBundleSelection({ ...production, DEPLOYMENT_BUNDLE_COMMIT: changed }, f.source), { ...f.options, headCommit: changed }), /IMAGE_BUILD_INPUTS_CHANGED|BUILD_CONTRACT_UNREVIEWED/);
    } finally { f.cleanup(); }
  }
});

test('a deleted required build input or a symlink committed within an input tree is never treated as equal content', () => {
  const f = gitFixture();
  try {
    const original = f.git(['ls-tree', '-r', '-z', '--full-tree', f.source]);
    const deleted = original.split('\0').filter(line => !line.endsWith('\tpackage-lock.json')).join('\0');
    assert.throws(() => imageBuildInputSnapshot(deleted), /INPUT_MISSING/);
    const symlink = original.replace(/100644 blob ([a-f0-9]{40})\tapps\/web\/src\/app\/page.tsx\0/u, '120000 blob $1\tapps/web/src/app/page.tsx\0');
    assert.throws(() => imageBuildInputSnapshot(symlink), /INPUT_NOT_REGULAR/);
  } finally { f.cleanup(); }
});
