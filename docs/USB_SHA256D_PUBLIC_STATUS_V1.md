# USB SHA256d Public Status Surface v1

The public Cryptic mining panel reads only this static, publish-safe audit snapshot. It does not call the private USB server, Cloudflare agent endpoint, pool, or Bitcoin node directly.

The snapshot explicitly identifies itself as non-live. It reports zero enrolled relay devices, zero telemetry samples, zero queued relay messages, and zero archived mining receipt objects as observed on 2026-12-11. It does not infer mining activity from source code, a configured Worker, or a pool share.

When live publication is implemented, the public derivative must be generated only after:
1. a real receipt is archived to R2;
2. the object is read back and its SHA-256 digest matches;
3. D1 metadata references the exact R2 object key and receipt digest;
4. ADAM has accepted the evidence at the appropriate stage;
5. sensitive device identifiers and private operational metadata are removed from the public derivative.

The browser renders values with textContent, never HTML injection. The page exposes no local-network endpoint, bearer token, device credential, pool credential, or private key. Pool acceptance, network acceptance, and chain confirmation remain distinct states.
