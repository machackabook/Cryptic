#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const binary = process.env.BITCOIND || "bitcoind";
const count = Number.parseInt(process.env.MINER_REGTEST_INSTANCES || "3", 10);
const rpcBase = Number.parseInt(process.env.MINER_REGTEST_RPC_BASE || "19443", 10);
const p2pBase = Number.parseInt(process.env.MINER_REGTEST_P2P_BASE || "19543", 10);
const root = await mkdtemp(path.join(os.tmpdir(), "cryptic-regtest-"));
const children = [];

if (!Number.isInteger(count) || count < 2 || count > 16) {
  throw new Error("MINER_REGTEST_INSTANCES must be an integer from 2 to 16");
}

function rpc(port, cookie, method, params = [], wallet = "") {
  const endpoint = `http://127.0.0.1:${port}${wallet ? `/wallet/${encodeURIComponent(wallet)}` : ""}`;
  return fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(cookie).toString("base64")}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  }).then(async (response) => {
    const payload = await response.json();
    if (!response.ok || payload.error) {
      throw new Error(`${method} RPC failed: ${payload.error?.message || response.statusText}`);
    }
    return payload.result;
  });
}

async function waitForRpc(port, cookiePath, child, timeoutMs = 30_000) {
  const until = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`bitcoind exited early with code ${child.exitCode}`);
    try {
      const cookie = (await readFile(cookiePath, "utf8")).trim();
      await rpc(port, cookie, "getblockchaininfo");
      return cookie;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`regtest RPC did not become ready: ${lastError?.message || "timeout"}`);
}

async function runInstance(index) {
  const datadir = path.join(root, `node-${index}`);
  await mkdir(datadir, { recursive: true });
  const rpcPort = rpcBase + index;
  const p2pPort = p2pBase + index;
  const child = spawn(binary, [
    "-regtest=1", "-server=1", "-daemon=0",
    `-datadir=${datadir}`,
    "-rpcbind=127.0.0.1", "-rpcallowip=127.0.0.1",
    `-rpcport=${rpcPort}`, `-port=${p2pPort}`,
    "-listen=0", "-discover=0", "-dnsseed=0",
    "-upnp=0", "-natpmp=0", "-fallbackfee=0.0002",
    "-printtoconsole=1"
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => { stderr = (stderr + chunk).slice(-8_000); });
  children.push(child);

  const cookiePath = path.join(datadir, "regtest", ".cookie");
  const cookie = await waitForRpc(rpcPort, cookiePath, child);
  const wallet = `miner-session-${index}`;
  await rpc(rpcPort, cookie, "createwallet", [wallet]);
  const address = await rpc(rpcPort, cookie, "getnewaddress", [], wallet);
  const hashes = await rpc(rpcPort, cookie, "generatetoaddress", [101, address], wallet);
  const info = await rpc(rpcPort, cookie, "getblockchaininfo");
  const balance = await rpc(rpcPort, cookie, "getbalance", [], wallet);
  if (info.chain !== "regtest" || info.blocks !== 101 || hashes.length !== 101) {
    throw new Error(`node ${index} did not mine 101 regtest blocks`);
  }
  if (balance < 50) throw new Error(`node ${index} coinbase maturity/balance check failed: ${balance}`);
  return {
    instance: index,
    rpcPort,
    p2pPort,
    chain: info.chain,
    height: info.blocks,
    tip: info.bestblockhash,
    maturedBalanceBTC: balance
  };
}

async function stopAll() {
  await Promise.all(children.map(async (child) => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 5_000))
      ]);
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    }
  }));
}

try {
  console.log(`[REGTEST] Starting ${count} isolated Bitcoin Core regtest instances concurrently`);
  const results = await Promise.all(Array.from({ length: count }, (_, index) => runInstance(index)));
  const uniqueTips = new Set(results.map((result) => result.tip));
  if (uniqueTips.size !== count) throw new Error("instance isolation check failed: tips unexpectedly identical");
  console.log(JSON.stringify({
    status: "PASS",
    test: "concurrent-isolated-bitcoin-regtest",
    instances: count,
    uniqueChainTips: uniqueTips.size,
    results
  }, null, 2));
} catch (error) {
  console.error("[REGTEST] FAIL:", error.stack || error.message);
  process.exitCode = 1;
} finally {
  await stopAll();
  await rm(root, { recursive: true, force: true });
}
