import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { evaluateInverseAdmission, verifyCCPPLedger } from '../runtime/ccpp-policy.mjs';

const canonical = value => {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
};
const hash = value => createHash('sha256').update(canonical(value), 'utf8').digest('hex');
const record = (sequence, previous, event) => {
  const body = { schema: 'CRYPTIC-CCPP-LEDGER/1', sequence, previous_hash: previous, event };
  return { ...body, record_hash: hash(body) };
};

test('inverse admission requires B/P/D/V', () => {
  const all = { bijectivity_proven: true, parameters_preserved: true, dependencies_preserved: true, round_trip_verified: true };
  assert.equal(evaluateInverseAdmission(all).status, 'ADMITTED');
  for (const key of Object.keys(all)) assert.equal(evaluateInverseAdmission({ ...all, [key]: false }).status, 'HELD');
  assert.equal(evaluateInverseAdmission({}).execution_authorized, false);
});

test('verifies CCPP hash chain and mining authorization', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ccpp-'));
  try {
    const a = record(0, '0'.repeat(64), { schema: 'CRYPTIC-CCPP-MINING-ADMISSION/1', consent_granted: true, authorized: true, receipt_verified: true });
    const b = record(1, a.record_hash, { action: 'ingest' });
    const file = path.join(dir, 'ledger.jsonl');
    await writeFile(file, [a, b].map(canonical).join('\n') + '\n');
    const result = await verifyCCPPLedger(file);
    assert.equal(result.valid, true);
    assert.equal(result.records, 2);
    assert.equal(result.mining_events, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rejects tampering and unauthorized mining receipts', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ccpp-'));
  try {
    const file = path.join(dir, 'ledger.jsonl');
    const bad = record(0, '0'.repeat(64), { schema: 'CRYPTIC-CCPP-MINING-ADMISSION/1', consent_granted: true, authorized: false, receipt_verified: true });
    await writeFile(file, canonical(bad) + '\n');
    assert.equal((await verifyCCPPLedger(file)).valid, false);
    bad.event.authorized = true;
    await writeFile(file, canonical(bad) + '\n');
    assert.equal((await verifyCCPPLedger(file)).valid, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('missing ledger and noncanonical records fail closed', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ccpp-'));
  try {
    const file = path.join(dir, 'missing.jsonl');
    assert.equal((await verifyCCPPLedger(file)).valid, false);
    const row = record(0, '0'.repeat(64), { action: 'ingest' });
    await writeFile(file, JSON.stringify(row) + '\n');
    const result = await verifyCCPPLedger(file);
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'record_not_canonical');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
