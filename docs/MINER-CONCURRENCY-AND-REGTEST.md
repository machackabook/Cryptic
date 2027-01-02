# Concurrent Miner Sessions and Regtest

**Repository:** `machackabook/Cryptic`  
**Status:** concurrency registry and Bitcoin Core regtest harness added; live pool adapter remains gated.

## Session model

A miner process, pool connection, and worker session are separate identities:

- **Instance**: one running miner/runtime process with its own configuration and lifecycle.
- **Session**: one independently tracked pool/session context.
- **Worker**: the pool-visible worker identity within a session.
- **Shard**: the uniquely leased unit/range of work assigned to that session.

Multiple instances and sessions may run concurrently. Active shard leases are exclusive to prevent duplicate work ownership. Sessions have explicit lifecycle states, monotonic share counters, heartbeat leases, and expiry handling. A lost session is marked failed; its work is not silently marked complete. Reassignment must be performed by the scheduler after reconciling the last durable checkpoint.

The initial registry is an in-process coordination primitive. Multi-host deployments must replace its in-memory lease map with a transactional shared coordinator (for example, a database row lease with compare-and-swap/unique constraints) before claiming cross-machine exclusivity. A process-local registry alone cannot prevent two different hosts from claiming the same shard.

## Miner-facing share path

```text
job received
  -> session validates job identity and target
  -> worker computes candidate
  -> local target check
       |-- below target: candidate/block path
       |-- above share target: discard/count miss
       |-- meets share target: submit share
  -> pool response
       |-- accepted: accepted counter + receipt
       |-- stale: stale counter + reason
       |-- rejected: rejected counter + reason
  -> reconcile reward/accounting separately
  -> payout threshold and settlement separately
```

A share target is not necessarily the network block target. Pool acceptance is only established by the pool's authenticated response/protocol state. Bitcoin Core regtest does not implement Stratum share accounting.

## Bitcoin Core regtest matrix

Run with Bitcoin Core's `bitcoind` installed:

```sh
MINER_REGTEST_INSTANCES=3 node scripts/regtest-matrix.mjs
```

The harness launches multiple isolated local regtest daemons concurrently, each with a unique data directory and RPC/P2P ports. Each node creates a wallet, mines 101 regtest blocks, verifies chain name/height and matured coinbase balance, and checks that its resulting tip is distinct from the other isolated instances. It shuts all nodes down and deletes temporary data on completion.

This validates local Bitcoin Core RPC, concurrent node isolation, block generation/acceptance by each regtest node, wallet RPC, coinbase maturity, and cleanup. It does **not** validate a production pool, Stratum share acceptance, mainnet consensus, payout settlement, or any other coin's algorithm.

## Required next integration gates

1. Select the first coin/network and its exact proof-of-work algorithm.
2. Import and review its canonical job format, target endianness, header serialization, extranonce/nonce rules, and share submission protocol.
3. Implement a protocol-specific pool adapter with authenticated sessions and per-worker job state.
4. Test valid, low-difficulty, stale, duplicate, malformed, disconnected, and reconnect/resume share cases against a local pool harness.
5. Verify pool-side accepted/rejected counters independently from miner-side counters.
6. Only after provider terms and account eligibility are reviewed should a live pool endpoint be enabled.
7. Keep payout credentials and wallet secrets in local secret storage, never in this public repository.

## Security and correctness

- Use unique session IDs, worker names, instance data directories, RPC ports, and shard leases.
- Keep RPC bound to loopback in regtest.
- Never reuse mainnet wallet material in regtest.
- Regtest coins have no external monetary value.
- A generated regtest block is not a payable receipt.
- A pool-accepted share is not automatically a block or payout.
- A payable receipt requires provider-side payout evidence and independently verified transaction settlement.
