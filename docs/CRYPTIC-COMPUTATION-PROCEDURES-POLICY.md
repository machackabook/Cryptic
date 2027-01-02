# Cryptic Computation Procedures and Policy (CCPP)

**Policy schema:** `CRYPTIC-COMPUTATION-POLICY/1`  
**Miner contract:** `miner/ccpp-policy.json`  
**Executable reference:** [Azazeleous/CRYPTIC](https://github.com/Azazeleous/CRYPTIC/tree/main/src/cryptic_policy)

CCPP is the common security and admission boundary for Cryptic computation.
This repository records the policy contract; the Python backend repository
contains the executable policy and adapters.

## Required path

IDENTIFY → AUTHENTICATE → CLASSIFY → PROVENANCE → BOUND → SEGMENT → PROTECT
→ COMPUTE → VERIFY → RECEIPT → LEDGER.

Universal preflight gates: IDENTITY, CAPABILITY, SCOPE, PROVENANCE,
RESOURCE_BOUNDS, ALGORITHM, CLASSIFICATION, EGRESS. Postflight gates:
RESULT_VERIFICATION and VERIFICATION_EVIDENCE. Every gate must pass. Unknown
or missing evidence is HOLD.

## Inverse admission

`ADMIT(F^-1)=B AND P AND D AND V`

B = bijectivity over declared domain/codomain; P = complete parameter
preservation; D = dependency/order preservation; V = independent round-trip
verification with a verifier and receipt. Conditional recovery must declare
side information. This rule does not make cryptographic hashes invertible.

## Data protection

Data is classified PUBLIC, INTERNAL, CONFIDENTIAL, or RESTRICTED. Segmentation
uses bounded chunks and per-chunk plus whole-object digests. The reference
AEAD path uses AES-256-GCM; key material comes from an external OS keystore,
KMS, or HSM and is never written to receipts. AES-GCM is not post-quantum.
No custom reversible transform is represented as encryption.

## Mining and service adapters

The backend exposes CCPPMiningAdapter for the unified miner and pool
coordinator, and CCPPGuard for SOS/Atlas/memory/ingestion callbacks. The pool
worker identity must come from trusted transport or middleware. These adapters
supplement the miner's own signed-job, target, proof, rate-limit, and share
ledger checks; they do not replace them.

## Current state

This repository's miner remains PREFLIGHT_ONLY. Mining, candidate search,
pool connections, wallet operations, and payouts remain disabled. The policy
contract is not proof that every legacy call path has been migrated. Production
promotion requires wiring the adapters at every external/privileged entry
point, tests, and a confirmed append-only ledger receipt.

For chat-history ingestion, use explicit user exports or authorized connectors,
preserve original source IDs/timestamps/order, hash and segment the export, and
record provenance. Do not scrape hidden browser DOM state or claim access to
all account history without an authorized data source.
