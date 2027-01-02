const ACTIVE = new Set(["STARTING", "CONNECTED", "WORKING", "DRAINING"]);
const TRANSITIONS = {
  STARTING: new Set(["CONNECTED", "FAILED", "STOPPED"]),
  CONNECTED: new Set(["WORKING", "DRAINING", "FAILED", "STOPPED"]),
  WORKING: new Set(["CONNECTED", "DRAINING", "FAILED"]),
  DRAINING: new Set(["STOPPED", "FAILED"]),
  FAILED: new Set(["STOPPED"]),
  STOPPED: new Set()
};

export class SessionRegistry {
  constructor({ leaseMs = 30_000, maxSessions = 64, now = () => Date.now() } = {}) {
    if (!Number.isInteger(leaseMs) || leaseMs < 1) throw new TypeError("leaseMs must be a positive integer");
    if (!Number.isInteger(maxSessions) || maxSessions < 1) throw new TypeError("maxSessions must be a positive integer");
    this.leaseMs = leaseMs;
    this.maxSessions = maxSessions;
    this.now = now;
    this.sessions = new Map();
  }

  create({ sessionId, instanceId, workerId, shardId }) {
    for (const [key, value] of Object.entries({ sessionId, instanceId, workerId, shardId })) {
      if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${key} is required`);
    }
    if (this.sessions.has(sessionId)) throw new Error(`duplicate session: ${sessionId}`);
    if (this.sessions.size >= this.maxSessions) throw new Error("session capacity reached");
    for (const session of this.sessions.values()) {
      if (ACTIVE.has(session.state) && session.shardId === shardId) {
        throw new Error(`shard already leased: ${shardId}`);
      }
    }
    const timestamp = this.now();
    const session = {
      sessionId, instanceId, workerId, shardId,
      state: "STARTING",
      createdAt: timestamp,
      heartbeatAt: timestamp,
      leaseExpiresAt: timestamp + this.leaseMs,
      acceptedShares: 0,
      rejectedShares: 0,
      staleShares: 0,
      lastError: null
    };
    this.sessions.set(sessionId, session);
    return structuredClone(session);
  }

  transition(sessionId, nextState, { error = null } = {}) {
    const session = this.#require(sessionId);
    if (!TRANSITIONS[session.state]?.has(nextState)) {
      throw new Error(`invalid transition: ${session.state} -> ${nextState}`);
    }
    session.state = nextState;
    session.lastError = error;
    if (nextState === "STOPPED") session.leaseExpiresAt = this.now();
    return structuredClone(session);
  }

  heartbeat(sessionId, metrics = {}) {
    const session = this.#require(sessionId);
    if (!ACTIVE.has(session.state)) throw new Error("cannot heartbeat an inactive session");
    for (const key of ["acceptedShares", "rejectedShares", "staleShares"]) {
      if (metrics[key] !== undefined) {
        if (!Number.isSafeInteger(metrics[key]) || metrics[key] < session[key]) {
          throw new TypeError(`${key} must be a non-decreasing safe integer`);
        }
        session[key] = metrics[key];
      }
    }
    const timestamp = this.now();
    session.heartbeatAt = timestamp;
    session.leaseExpiresAt = timestamp + this.leaseMs;
    return structuredClone(session);
  }

  reapExpired(now = this.now()) {
    const expired = [];
    for (const session of this.sessions.values()) {
      if (ACTIVE.has(session.state) && session.leaseExpiresAt <= now) {
        session.state = "FAILED";
        session.lastError = "SESSION_LEASE_EXPIRED";
        expired.push(session.sessionId);
      }
    }
    return expired;
  }

  get(sessionId) {
    const session = this.sessions.get(sessionId);
    return session ? structuredClone(session) : null;
  }

  snapshot() {
    return [...this.sessions.values()].map((session) => structuredClone(session));
  }

  #require(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`unknown session: ${sessionId}`);
    return session;
  }
}

export { ACTIVE as ACTIVE_SESSION_STATES };
