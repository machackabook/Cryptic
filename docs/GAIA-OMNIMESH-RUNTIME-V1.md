# GAIA OMNIMESH Runtime Integration v1

Status: implementation candidate; merge and CI required before production use.

This package adds four explicit contracts to Cryptic's existing COMPUTƏ evidence module:

- `CompactTargetEngine`: `compact_to_target`, `target_to_compact`, and `verify_header_pow`. Compact target decoding enforces negative, zero, overflow, proof-of-work-limit, and canonical-encoding checks. A valid proof-of-work header is not a consensus-valid block.
- `GPUComputeProvider`: discovers installed plugins through the `gaia.omnimesh.gpu` Python entry-point group. It never reports a GPU as available without an installed provider, and never silently substitutes a fake backend. Providers must expose `device_info()` and `compute_batch(...)`.
- `EvolutionThread`: enforces OBSERVED → PROPOSED → VALIDATED → PROMOTED/REJECTED. Promotion requires explicit authorization and separate CAIN and ABEL pass signals. This library does not manufacture those signals; callers must supply evidence-backed validators.
- `OmniMeshTransport`: receipt delivery over HTTPS with mutual TLS. It sends canonical receipt envelopes only; endpoint authorization, server-side persistence, replay policy, and identity enrollment remain deployment responsibilities.
- `TDOC-CRYPTIC-QUINE`: deterministic SHA-256 file manifests with symlink rejection and read-back verification. A manifest hash is integrity metadata, not a digital signature or proof of publisher identity.

## Safety and lifecycle

No worker starts automatically. GPU providers are opt-in plugins. EvolutionThread never executes proposed code. Remote transport requires explicit endpoint and certificate paths. No credentials are embedded in manifests or receipts.

Bitcoin proof-of-work verification checks the 80-byte header hash against the decoded target. Full block consensus validation requires a Bitcoin consensus implementation and contextual chain state. Network acceptance requires independent observation from a connected node; neither is inferred here.

## Run tests

```bash
python3 -m unittest compute.tests.test_omnimesh_runtime -v
```

## Plugin contract

A provider package registers an entry point:

```toml
[project.entry-points."gaia.omnimesh.gpu"]
cuda = "your_package.cuda_provider:Provider"
```

The provider is loaded only by an explicit `GPUComputeProvider.load("cuda")` call. A provider must report actual hardware/runtime identity and implement its workload; this repository does not claim a GPU kernel is included by the discovery interface alone.
