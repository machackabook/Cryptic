import test from "node:test";
import assert from "node:assert/strict";
import { SessionRegistry } from "../miner/session-registry.mjs";

test("runs multiple isolated worker sessions concurrently", () => {
  let now = 1_000;
  const registry = new SessionRegistry({ leaseMs: 500, maxSessions: 8, now: () => now });
  const sessions = Array.from({ length: 5 }, (_, index) => registry.create({
    sessionId: `session-${index}`,
    instanceId: `instance-${index % 2}`,
    workerId: `worker-${index}`,
    shardId: `shard-${index}`
  }));

  assert.equal(sessions.length, 5);
  assert.equal(registry.snapshot().filter((s) => s.state === "STARTING").length, 5);
  assert.equal(new Set(sessions.map((s) => s.sessionId)).size, 5);
  assert.equal(new Set(sessions.map((s) => s.shardId)).size, 5);

  for (const session of sessions) {
    registry.transition(session.sessionId, "CONNECTED");
    registry.transition(session.sessionId, "WORKING");
    registry.heartbeat(session.sessionId, { acceptedShares: 2, rejectedShares: 1, staleShares: 0 });
  }
  assert.equal(registry.snapshot().filter((s) => s.state === "WORKING").length, 5);
  assert.equal(registry.get("session-3").acceptedShares, 2);
});

test("prevents duplicate active shard ownership and duplicate session IDs", () => {
  const registry = new SessionRegistry();
  registry.create({ sessionId: "a", instanceId: "i1", workerId: "w1", shardId: "range-1" });
  assert.throws(() => registry.create({
    sessionId: "b", instanceId: "i2", workerId: "w2", shardId: "range-1"
  }), /shard already leased/);
  assert.throws(() => registry.create({
    sessionId: "a", instanceId: "i2", workerId: "w2", shardId: "range-2"
  }), /duplicate session/);
});

test("lease expiry fails only sessions that stopped heartbeating", () => {
  let now = 10_000;
  const registry = new SessionRegistry({ leaseMs: 100, now: () => now });
  registry.create({ sessionId: "live", instanceId: "i", workerId: "w1", shardId: "s1" });
  registry.create({ sessionId: "lost", instanceId: "i", workerId: "w2", shardId: "s2" });
  registry.transition("live", "CONNECTED");
  registry.transition("live", "WORKING");
  registry.transition("lost", "CONNECTED");
  now += 50;
  registry.heartbeat("live", { acceptedShares: 1 });
  now += 51;
  assert.deepEqual(registry.reapExpired(), ["lost"]);
  assert.equal(registry.get("live").state, "WORKING");
  assert.equal(registry.get("lost").lastError, "SESSION_LEASE_EXPIRED");
});

test("share counters are monotonic and terminal sessions cannot heartbeat", () => {
  const registry = new SessionRegistry();
  registry.create({ sessionId: "s", instanceId: "i", workerId: "w", shardId: "r" });
  registry.transition("s", "CONNECTED");
  registry.heartbeat("s", { acceptedShares: 4 });
  assert.throws(() => registry.heartbeat("s", { acceptedShares: 3 }), /non-decreasing/);
  registry.transition("s", "DRAINING");
  registry.transition("s", "STOPPED");
  assert.throws(() => registry.heartbeat("s"), /inactive session/);
});
