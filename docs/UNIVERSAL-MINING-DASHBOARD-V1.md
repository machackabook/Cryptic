# CRYPTIC Universal Mining Dashboard v1

The modular dashboard adds a dedicated `mining` panel without replacing existing panels or changing the existing preflight mining policy.

## Files

- `modules/mining.html` — six-domain operator panel.
- `modules/mining.js` — capability inspection and explicit read-only request routing.
- `modules/manifest.extensions.json` — additive module registration, loaded after the canonical dashboard boot.
- `miner/discovery-manifest.json` — additive discovery capability declaration; the existing preflight miner manifest is preserved.
- `.github/workflows/universal-mining-dashboard-check.yml` — syntax and manifest validation.

## Domains

- knowledge
- repository
- data
- digital_asset
- computational
- infrastructure

## Request behavior

The panel requires the existing Guardian session gate. It prefers an explicitly registered `window.CrypticMiningAdapter.discover(request)` adapter. If none is registered, it may send a request only through the configured localhost bridge using `CrypticBus` and the `mining.discovery.read` scope. It never falls back to the public edge route.

A successful localhost transport receipt means only that the bridge accepted the message. It is not proof that discovery completed, that an asset belongs to the operator, or that a result is verified. The panel labels this state accordingly.

## Security

- No provider API key or wallet secret is collected in the browser.
- The request is marked `read_only: true`.
- Private keys, mnemonics, seed phrases, passwords, authorization values, API keys, access tokens, and credentials are redacted from displayed adapter responses.
- No discovery result is stored in localStorage by this module.
- The module does not unlock wallets, sign transactions, transfer assets, or activate pool mining.
- If the Guardian gate or a local adapter is unavailable, the request is not executed.

## Status

This is an operator interface and a transport contract. Live discovery is available only when a compatible read-only adapter is actually connected and independently verified. No live adapter is claimed by this addition.
