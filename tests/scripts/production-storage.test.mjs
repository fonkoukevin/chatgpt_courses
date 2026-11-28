import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { randomBytes } from 'node:crypto';
import { load } from 'js-yaml';
import { validateDeployment, secretFiles } from '../../scripts/deployment/config.mjs';
import { deploymentComposeFiles } from '../../scripts/deployment/release-apply.mjs';

const base = {
  APP_ENV: 'production', COMPOSE_PROJECT_NAME: 'courses-production',
  PUBLIC_DOMAIN: 'courses.example.org', APP_PUBLIC_ORIGIN: 'https://courses.example.org',
  POSTGRES_DB: 'courses_production', SECRETS_DIR: resolve('.runtime/p22-production-secrets'),
  WEB_IMAGE: 'registry.example.org/courses/web@sha256:' + 'a'.repeat(64),
  API_IMAGE: 'registry.example.org/courses/api@sha256:' + 'b'.repeat(64),
  INGRESS_MODE: 'shared', INGRESS_NETWORK: 'courses-production-ingress'
};
const enabled = { ...base, PRODUCTION_STORAGE: 'seaweed-s3' };
const validate = env => validateDeployment(env, { checkFiles: false });
function fixture(storage = true) {
  mkdirSync('.runtime', { recursive: true });
  const directory = mkdtempSync(resolve('.runtime/p22-production-storage-'));
  for (const name of secretFiles) writeFileSync(join(directory, name), name === 'outbox-key' ? randomBytes(32).toString('base64') : randomBytes(32).toString('hex'), { mode: 0o600 });
  const access = randomBytes(24).toString('hex'), secret = randomBytes(32).toString('hex');
  const auth = { identities: [{ name: 'courses-production', credentials: [{ accessKey: access, secretKey: secret }], actions: ['Admin', 'Read', 'List', 'Tagging', 'Write'] }] };
  const writeAuth = value => writeFileSync(join(directory, 'production-s3-auth.json'), typeof value === 'string' ? value : JSON.stringify(value), { mode: 0o600 });
  if (storage) {
    writeFileSync(join(directory, 'production-s3-access-key'), access, { mode: 0o600 });
    writeFileSync(join(directory, 'production-s3-secret-key'), secret, { mode: 0o600 });
    writeAuth(auth);
  }
  return { directory, auth, writeAuth, env: { ...(storage ? enabled : base), SECRETS_DIR: directory } };
}

test('production storage is opt-in, exact, and usable only on its isolated shared production target', () => {
  assert.equal(validate(base).productionStorage, 'none');
  assert.equal(validate({ ...base, PRODUCTION_STORAGE: 'none' }).productionStorage, 'none');
  const result = validate(enabled);
  assert.equal(result.productionStorage, 'seaweed-s3');
  assert.equal(result.filesPublicOrigin, base.APP_PUBLIC_ORIGIN);
  assert.equal(result.commerceEnabled, false);
  assert.equal(result.stagingIntegrations, 'none');
  for (const flag of ['', null, true, false, 'true', 'SEAWEED-S3', 'seaweed-s3\n', 'unknown']) assert.throws(() => validate({ ...base, PRODUCTION_STORAGE: flag }), /PRODUCTION_STORAGE_INVALID/);
  assert.throws(() => validate({ ...enabled, INGRESS_MODE: 'dedicated', INGRESS_NETWORK: undefined }), /REQUIRES_SHARED_PRODUCTION/);
  const stage = { ...base, APP_ENV: 'staging', COMPOSE_PROJECT_NAME: 'courses-staging', INGRESS_NETWORK: 'courses-staging-ingress', STAGING_BASIC_AUTH_ENABLED: 'false' };
  assert.equal(validate(stage).productionStorage, 'none');
  assert.throws(() => validate({ ...stage, PRODUCTION_STORAGE: 'seaweed-s3' }), /REQUIRES_SHARED_PRODUCTION/);
  assert.throws(() => validate({ ...enabled, INGRESS_NETWORK: 'courses-staging-ingress' }), /SHARED_INGRESS_INVALID/);
});

test('storage does not admit a second public origin, inline provider configuration or TEST payments in production', () => {
  for (const changes of [
    { FILES_PUBLIC_ORIGIN: 'https://files.example.org' }, { S3_EXTERNAL_ENDPOINT: base.APP_PUBLIC_ORIGIN },
    { S3_ACCESS_KEY: 'SYNTHETIC_INLINE_KEY' }, { STAGING_INTEGRATIONS: 'mailpit-s3' },
    { STAGING_PAYMENT_TEST: 'true' }, { STRIPE_TEST_ACCOUNT_ID: 'acct_SYNTHETIC123' },
    { STRIPE_MODE: 'LIVE' }, { STRIPE_ENABLED: 'true' }
  ]) assert.throws(() => validate({ ...enabled, ...changes }));
});

test('production object authentication accepts only one exact non-anonymous identity with matching mounted credentials', () => {
  const f = fixture();
  assert.equal(validateDeployment(f.env).secretsChecked, true);
  const identity = f.auth.identities[0];
  for (const invalid of [
    { identities: [identity, { name: 'anonymous', actions: ['Read'] }] },
    { identities: [{ ...identity, name: 'courses-staging' }] },
    { identities: [{ ...identity, credentials: [...identity.credentials, ...identity.credentials] }] },
    { identities: [{ ...identity, actions: ['Read', 'Write'] }] },
    { identities: [{ ...identity, actions: ['Admin', 'Read', 'List', 'Tagging', 'Unknown'] }] },
    { identities: [{ ...identity, actions: [...identity.actions, 'Read'] }] },
    { identities: [{ ...identity, anonymous: true }] },
    { identities: [{ ...identity, credentials: [{ ...identity.credentials[0], enabled: true }] }] },
    { ...f.auth, anonymous: true }, {}, []
  ]) { f.writeAuth(invalid); assert.throws(() => validateDeployment(f.env), /PRODUCTION_S3_AUTH_CONFIGURATION_INVALID/); }
  f.writeAuth({ identities: [{ ...identity, credentials: [{ ...identity.credentials[0], secretKey: 'SYNTHETIC_MISMATCHED_SECRET' }] }] });
  assert.throws(() => validateDeployment(f.env), error => error.message === 'DEPLOYMENT_PRODUCTION_S3_AUTH_CREDENTIAL_MISMATCH' && !error.message.includes('SYNTHETIC'));
});

test('missing, malformed or unsafe production object secrets stop before the provider is used', () => {
  const f = fixture();
  f.writeAuth('{malformed');assert.throws(() => validateDeployment(f.env), /PRODUCTION_S3_AUTH_CONFIGURATION_INVALID/);
  f.writeAuth(' '.repeat(16385));assert.throws(() => validateDeployment(f.env), /PRODUCTION_S3_AUTH_CONFIGURATION_INVALID/);
  f.writeAuth(f.auth);unlinkSync(join(f.directory, 'production-s3-auth.json'));
  assert.throws(() => validateDeployment(f.env), /PRODUCTION_S3_AUTH_CONFIGURATION_INVALID/);
  f.writeAuth(f.auth);writeFileSync(join(f.directory, 'production-s3-access-key'), 'short');
  assert.throws(() => validateDeployment(f.env), /SECRET_FILE_INVALID/);
  writeFileSync(join(f.directory, 'production-s3-access-key'), f.auth.identities[0].credentials[0].accessKey);
  writeFileSync(join(f.directory, 'production-s3-secret-key'), 'SYNTHETIC_SECRET_WITH_NEWLINE\n');
  assert.throws(() => validateDeployment(f.env), /SECRET_FILE_INVALID/);
  unlinkSync(join(f.directory, 'production-s3-secret-key'));
  assert.throws(() => validateDeployment(f.env), /SECRET_FILE_MISSING/);
});

test('the disabled default never reads retained object files or requires object credentials', () => {
  const f = fixture(false);
  mkdirSync(join(f.directory, 'production-s3-auth.json'));
  mkdirSync(join(f.directory, 'production-s3-access-key'));
  assert.equal(validateDeployment(f.env).productionStorage, 'none');
  assert.throws(() => validateDeployment({ ...f.env, PRODUCTION_STORAGE: 'seaweed-s3' }), /SECRET_FILE_MISSING/);
});

test('the selector adds only the production storage overlay and refuses foreign or dedicated storage graphs', () => {
  const files = deploymentComposeFiles('/release', validate(enabled), { stagingPaymentTest: false }).map(file => basename(file));
  assert.deepEqual(files, ['compose.deployment.yml', 'compose.production-shared-ingress.yml', 'compose.production-storage.yml']);
  assert.equal(deploymentComposeFiles('/release', validate(base), { stagingPaymentTest: false }).some(file => file.endsWith('compose.production-storage.yml')), false);
  for (const changes of [{ environment: 'staging', ingressNetwork: 'courses-staging-ingress' }, { ingressMode: 'dedicated' }, { productionStorage: 'foreign' }, { productionStorage: null }]) assert.throws(() => deploymentComposeFiles('/release', { ...validate(enabled), ...changes }, { stagingPaymentTest: false }), /PRODUCTION_STORAGE_TARGET_MISMATCH/);
});

test('the production storage overlay has separate durable data and secrets, exact root endpoint and no mail or host ports', () => {
  const overlay = load(readFileSync('infra/compose/compose.production-storage.yml', 'utf8'));
  const api = overlay.services.api, s3 = overlay.services.s3;
  assert.deepEqual(Object.keys(overlay.services).sort(), ['api', 's3']);
  assert.equal(s3.image, 'chrislusf/seaweedfs:4.52@sha256:57877e32bb90073b37dc109b438ba66e84fd5ed9ced5f5c04f56444ef243ce59');
  assert.equal(s3.ports, undefined);
  assert.deepEqual(s3.volumes, ['production_s3_data:/data']);
  assert.deepEqual(Object.keys(overlay.volumes), ['production_s3_data']);
  assert.deepEqual(s3.cap_drop, ['ALL']);
  assert.deepEqual(s3.cap_add, ['CHOWN', 'SETGID', 'SETUID']);
  assert.deepEqual(s3.security_opt, ['no-new-privileges:true']);
  assert.deepEqual(s3.networks.shared_ingress.aliases, ['courses-production-s3']);
  assert.deepEqual(overlay.networks.production_objects, { internal: true });
  assert.deepEqual(overlay.networks.shared_ingress, { external: true, name: 'courses-production-ingress' });
  assert.equal(api.environment.S3_EXTERNAL_ENDPOINT, '${APP_PUBLIC_ORIGIN:?Explicit production HTTPS origin required}');
  assert.equal(api.environment.S3_ENDPOINT, 'http://s3:8333');
  assert.equal(api.environment.S3_PATH_STYLE, 'true');
  assert.equal(api.environment.S3_PUBLIC_BUCKET, 'courses-editorial-production');
  assert.equal(api.environment.S3_PRIVATE_BUCKET, 'courses-personal-production');
  assert.equal(api.environment.S3_ACCESS_KEY_FILE, '/run/secrets/S3_ACCESS_KEY');
  assert.equal(api.environment.S3_SECRET_KEY_FILE, '/run/secrets/S3_SECRET_KEY');
  assert.equal(api.environment.ASSET_STAGING_CLEANUP_WORKER_ENABLED, 'false');
  for (const key of ['MAIL_MODE', 'STRIPE_ENABLED', 'COMMERCE_ENABLED', 'NOTIFICATION_OUTBOX_ENABLED']) assert.equal(api.environment[key], undefined);
  assert.deepEqual(api.secrets.map(s => s.target).sort(), ['S3_ACCESS_KEY', 'S3_SECRET_KEY']);
  assert.equal(overlay.secrets.production_s3_access_key.file, '${SECRETS_DIR:?}/production-s3-access-key');
  assert.equal(overlay.secrets.production_s3_secret_key.file, '${SECRETS_DIR}/production-s3-secret-key');
  assert.equal(overlay.secrets.production_s3_auth.file, '${SECRETS_DIR}/production-s3-auth.json');
});
