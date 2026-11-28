import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { load, DEFAULT_SCHEMA, Type } from 'js-yaml';
import { validateDeployment } from '../../scripts/deployment/config.mjs';
import { deploymentComposeFiles, validateSharedIngressNetwork, deploymentBundleFacts } from '../../scripts/deployment/release-apply.mjs';

const base = {
  APP_ENV: 'production', COMPOSE_PROJECT_NAME: 'courses-production',
  PUBLIC_DOMAIN: 'courses.example.org', APP_PUBLIC_ORIGIN: 'https://courses.example.org',
  POSTGRES_DB: 'courses_production', SECRETS_DIR: resolve('.runtime/p22-fixture-secrets'),
  WEB_IMAGE: 'registry.example.org/courses/web@sha256:' + 'a'.repeat(64),
  API_IMAGE: 'registry.example.org/courses/api@sha256:' + 'b'.repeat(64)
};
const shared = { ...base, INGRESS_MODE: 'shared', INGRESS_NETWORK: 'courses-production-ingress' };
const staging = { ...base, APP_ENV: 'staging', COMPOSE_PROJECT_NAME: 'courses-staging', STAGING_BASIC_AUTH_ENABLED: 'false', INGRESS_MODE: 'shared', INGRESS_NETWORK: 'courses-staging-ingress' };
const validate = env => validateDeployment(env, { checkFiles: false });
const selected = (validated, request = { stagingPaymentTest: false }) => deploymentComposeFiles('/release', validated, request).map(file => basename(file));

test('production shared ingress admits only its exact separate network and keeps dedicated defaults', () => {
  const result = validate(shared);
  assert.equal(result.ingressMode, 'shared');
  assert.equal(result.ingressNetwork, 'courses-production-ingress');
  assert.equal(result.commerceEnabled, false);
  assert.equal(result.stagingIntegrations, 'none');
  assert.equal(validate(base).ingressMode, 'dedicated');
  assert.equal(validate(base).ingressNetwork, null);
  for (const network of [undefined, '', 'courses-staging-ingress', 'plumora_plumora-internal', 'courses-production-ingress-other', 'courses-production-ingress\n', null]) {
    assert.throws(() => validate({ ...shared, INGRESS_NETWORK: network }), /SHARED_INGRESS_INVALID/);
  }
  assert.throws(() => validate({ ...shared, INGRESS_MODE: 'dedicated' }), /UNEXPECTED_INGRESS_NETWORK/);
  assert.throws(() => validate({ ...shared, APP_ENV: 'staging', COMPOSE_PROJECT_NAME: 'courses-staging' }), /SHARED_INGRESS_INVALID/);
  assert.equal(validate(staging).ingressNetwork, 'courses-staging-ingress');
  assert.throws(() => validate({ ...staging, INGRESS_NETWORK: 'courses-production-ingress' }), /SHARED_INGRESS_INVALID/);
});

test('a production shared target cannot borrow staging integrations, TEST payments or disable the staging-only Basic contract', () => {
  for (const changes of [
    { STAGING_INTEGRATIONS: 'mailpit-s3' },
    { STAGING_PAYMENT_TEST: 'true' },
    { STRIPE_TEST_ACCOUNT_ID: 'acct_SYNTHETIC123' },
    { FILES_PUBLIC_ORIGIN: 'https://files-staging.example.org' },
    { STAGING_BASIC_AUTH_ENABLED: 'false' },
    { STRIPE_ENABLED: 'true' },
    { STRIPE_MODE: 'LIVE' }
  ]) assert.throws(() => validate({ ...shared, ...changes }));
  assert.throws(() => validate({ ...staging, APP_PUBLISHED_LOCALES: 'fr,en' }), /INDEXING_NOT_ALLOWED/);
});

test('network observations require the explicit environment, bridge driver and real internal boolean', () => {
  const stage = { name: 'courses-staging-ingress', driver: 'bridge', internal: true };
  const prod = { name: 'courses-production-ingress', driver: 'bridge', internal: true };
  assert.doesNotThrow(() => validateSharedIngressNetwork(stage));
  assert.doesNotThrow(() => validateSharedIngressNetwork(stage, 'staging'));
  assert.doesNotThrow(() => validateSharedIngressNetwork(prod, 'production'));
  assert.throws(() => validateSharedIngressNetwork(prod), /NETWORK_INVALID/);
  assert.throws(() => validateSharedIngressNetwork(stage, 'production'), /NETWORK_INVALID/);
  assert.throws(() => validateSharedIngressNetwork(prod, 'staging'), /NETWORK_INVALID/);
  for (const changes of [{ internal: false }, { internal: 'true' }, { driver: 'overlay' }, { name: 'courses-staging-ingress' }]) {
    assert.throws(() => validateSharedIngressNetwork({ ...prod, ...changes }, 'production'), /NETWORK_INVALID/);
  }
  for (const environment of [null, '', 'local', 'test', 'production\n']) assert.throws(() => validateSharedIngressNetwork(prod, environment), /NETWORK_INVALID/);
  for (const facts of [null, undefined, {}]) assert.throws(() => validateSharedIngressNetwork(facts, 'production'), /NETWORK_INVALID/);
});

test('the Compose selector isolates production and staging and retains payment request agreement', () => {
  assert.deepEqual(selected(validate(shared)), ['compose.deployment.yml', 'compose.production-shared-ingress.yml']);
  assert.deepEqual(selected(validate(base)), ['compose.deployment.yml']);
  assert.deepEqual(selected(validate(staging), { stagingPaymentTest: false, stagingBasicAuthEnabled: false }), ['compose.deployment.yml', 'compose.staging-public.yml', 'compose.shared-ingress.yml']);
  assert.throws(() => selected({ ...validate(shared), ingressNetwork: 'courses-staging-ingress' }), /SHARED_INGRESS_TARGET_MISMATCH/);
  assert.throws(() => selected({ ...validate(staging), ingressNetwork: 'courses-production-ingress' }, { stagingPaymentTest: false, stagingBasicAuthEnabled: false }), /SHARED_INGRESS_TARGET_MISMATCH/);
  assert.throws(() => selected(validate(shared), { stagingPaymentTest: true }), /PAYMENT_TEST_TARGET_MISMATCH/);
  assert.throws(() => selected({ ...validate(shared), stagingPaymentTest: true }, { stagingPaymentTest: true }), /PAYMENT_TEST_STAGING_ONLY/);
});

test('the production overlay exposes only the production web alias and suppresses the dedicated proxy and all host ports', () => {
  const schema = DEFAULT_SCHEMA.extend([new Type('!reset', { kind: 'sequence', construct: data => data })]);
  const overlay = load(readFileSync('infra/compose/compose.production-shared-ingress.yml', 'utf8'), { schema });
  assert.deepEqual(Object.keys(overlay.services).sort(), ['caddy', 'web']);
  assert.deepEqual(overlay.services.caddy.profiles, ['dedicated-ingress']);
  assert.deepEqual(overlay.services.caddy.ports, []);
  assert.deepEqual(overlay.services.web.ports, []);
  assert.deepEqual(Object.keys(overlay.services.web.networks).sort(), ['application', 'shared_ingress', 'web']);
  assert.deepEqual(overlay.services.web.networks.shared_ingress.aliases, ['courses-production-web']);
  assert.deepEqual(overlay.networks.shared_ingress, { external: true, name: 'courses-production-ingress' });
  assert.equal(overlay.services.web.environment, undefined);
  assert.equal(overlay.services.web.secrets, undefined);
  assert.equal(overlay.volumes, undefined);
});

test('remote source facts retain legacy image-bound bundles and require separate evidence for production-only deployment changes', () => {
  const manifest = { sourceCommit: 'a'.repeat(40) };
  assert.deepEqual(deploymentBundleFacts({}, manifest), { sourceCommit: manifest.sourceCommit, deploymentBundleCommit: manifest.sourceCommit, imageBuildInputsSha256: null, imageCiRunId: null, deploymentBundleCiRunId: null });
  const request = { environment: 'production', operation: 'deploy', sourceCommit: manifest.sourceCommit, deploymentBundleCommit: 'b'.repeat(40), imageBuildInputsSha256: 'c'.repeat(64), imageCiRunId: 123, deploymentBundleCiRunId: 456 };
  assert.deepEqual(deploymentBundleFacts(request, manifest), { sourceCommit: manifest.sourceCommit, deploymentBundleCommit: request.deploymentBundleCommit, imageBuildInputsSha256: request.imageBuildInputsSha256, imageCiRunId: 123, deploymentBundleCiRunId: 456 });
  for (const changes of [{ sourceCommit: 'd'.repeat(40) }, { deploymentBundleCommit: null }, { deploymentBundleCommit: 'mutable-branch' }, { deploymentBundleCommit: 'b'.repeat(40) + '\n' }, { imageBuildInputsSha256: null }, { imageBuildInputsSha256: 'short' }, { imageBuildInputsSha256: 'c'.repeat(64) + '\n' }, { imageCiRunId: null }, { imageCiRunId: 0 }, { imageCiRunId: '123' }, { deploymentBundleCiRunId: -1 }, { deploymentBundleCiRunId: Number.MAX_SAFE_INTEGER + 1 }, { environment: 'staging' }, { operation: 'rollback' }]) {
    assert.throws(() => deploymentBundleFacts({ ...request, ...changes }, manifest), /SOURCE_IDENTITY_INVALID|SOURCE_EVIDENCE_INVALID|DISTINCT_BUNDLE_NOT_VERIFIED/);
  }
});
