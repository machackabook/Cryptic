import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('miner manifest binds the universal CCPP policy without enabling mining', async () => {
  const manifest = JSON.parse(await read('miner/manifest.json'));
  const policy = JSON.parse(await read('miner/ccpp-policy.json'));
  assert.equal(manifest.execution_state, 'PREFLIGHT_ONLY');
  assert.equal(manifest.mining_enabled, false);
  assert.equal(manifest.candidate_search_enabled, false);
  assert.equal(manifest.pool_connections_enabled, false);
  assert.equal(manifest.wallet_or_payout_operations_enabled, false);
  assert.equal(manifest.computation_policy.schema, 'CRYPTIC-COMPUTATION-POLICY/1');
  assert.equal(policy.status, 'CONTRACT_ONLY');
  assert.deepEqual(policy.universal_preflight_gates, [
    'IDENTITY','CAPABILITY','SCOPE','PROVENANCE','RESOURCE_BOUNDS',
    'ALGORITHM','CLASSIFICATION','EGRESS'
  ]);
  assert.deepEqual(policy.reversible_admission.expression,
    'ADMIT(F^-1)=B AND P AND D AND V');
  assert.equal(policy.reversible_admission.unknown_evidence, 'HOLD');
  assert.equal(policy.rollout.mining_enabled, false);
  assert.equal(policy.rollout.pool_connections_enabled, false);
});

test('miner specification keeps hashes distinct from reversible transforms', async () => {
  const spec = await read('docs/UNIFIED-MINER-INTEGRATION-SPEC.md');
  assert.match(spec, /ADMIT\(F\^-1\) = B AND P AND D AND V/);
  assert.match(spec, /Never relabel a candidate match as SHA-256 inversion/);
  assert.match(spec, /PREFLIGHT_ONLY/);
  assert.match(spec, /CCPPMiningAdapter/);
});
