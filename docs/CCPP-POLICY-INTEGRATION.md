# Cryptic CCPP policy bridge v1

The authoritative computation policy and AES-GCM segmented envelope live in
Azazeleous/CRYPTIC. This repository adds a narrow, read-only bridge consumer.

## Local bridge action

The ccpp.verify-ledger action audits only the fixed local path
.cryptic/ccpp-ledger.jsonl under CRYPTIC_WORKSPACE_ROOT. It accepts no
caller-supplied path, performs no file writes, and requires both existing
local bridge authentication and a fresh gateway-signed capability with scope
bridge.action.ccpp.verify-ledger.

The bridge response reports whether the ledger exists, its hash-chain
validity, record count, mining-event count, and first invalid line. A missing
ledger is reported as present:false, valid:false; absence is never a passing
verification.

## Inverse policy

evaluateInverseAdmission implements fail-closed B/P/D/V evaluation:
bijectivity, parameter preservation, dependency preservation, and independent
round-trip verification. Unknown or missing evidence yields HOLD.

## Test

    node --test tests/ccpp-policy.test.mjs
    node --check runtime/ccpp-policy.mjs
    node --check runtime/bridge.mjs

This feature does not expose plaintext, decrypt data, grant a capability,
modify the CCPP ledger, or change mining consensus. It is a local read-only
verification adapter. It is not production-integrated until CI and a real
authenticated bridge action are exercised.
