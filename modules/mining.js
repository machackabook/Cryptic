const DOMAINS = [
  ['knowledge', 'KNOWLEDGE'],
  ['repository', 'REPOSITORY'],
  ['data', 'DATA'],
  ['digital_asset', 'DIGITAL ASSETS'],
  ['computational', 'COMPUTATIONAL'],
  ['infrastructure', 'INFRASTRUCTURE']
];
const SECRET_KEY = /private[_-]?key|mnemonic|seed[_-]?phrase|password|secret|authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|credential/i;

function redact(value, depth = 0) {
  if (depth > 20) return '[DEPTH_LIMIT]';
  if (Array.isArray(value)) return value.map(item => redact(item, depth + 1));
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, item] of Object.entries(value)) {
      clean[key] = SECRET_KEY.test(key) ? '[REDACTED]' : redact(item, depth + 1);
    }
    return clean;
  }
  if (typeof value === 'string') return value.slice(0, 4000);
  return value;
}

function statusText(adapterReady, bridgeReady, gateOpen) {
  if (!gateOpen) return 'GUARDIAN CLOSED';
  if (adapterReady) return 'ADAPTER READY';
  if (bridgeReady) return 'LOCAL BRIDGE';
  return 'NOT CONFIGURED';
}

export function mount(root) {
  const grid = root.querySelector('#miningDomains');
  const status = root.querySelector('#miningStatus');
  const output = root.querySelector('#miningOutput');
  const runButton = root.querySelector('#miningRun');
  const form = root.querySelector('#miningForm');
  const refreshButton = root.querySelector('#miningRefresh');

  const capabilities = () => {
    const adapter = window.CrypticMiningAdapter;
    let declared = [];
    try {
      const result = adapter?.capabilities?.();
      if (Array.isArray(result?.domains)) declared = result.domains;
    } catch {}
    const bridge = window.CrypticBus?.routes?.()?.localhost === true;
    const gate = window.CrypticTerminal?.gateOpen === true;
    return { adapter, declared, bridge, gate };
  };

  function render() {
    const state = capabilities();
    if (status) status.textContent = statusText(
      typeof state.adapter?.discover === 'function',
      state.bridge,
      state.gate
    );
    if (runButton) runButton.disabled = !state.gate ||
      (typeof state.adapter?.discover !== 'function' && !state.bridge);
    if (grid) {
      grid.replaceChildren();
      for (const [id, label] of DOMAINS) {
        const card = document.createElement('div');
        card.className = 'mini-card';
        const title = document.createElement('b');
        title.textContent = label;
        const value = document.createElement('span');
        value.textContent = state.declared.includes(id)
          ? 'ADAPTER DECLARED'
          : state.bridge
            ? 'BRIDGE ROUTE · SUPPORT UNVERIFIED'
            : 'NOT CONFIGURED';
        card.append(title, value);
        grid.append(card);
      }
    }
    return state;
  }

  async function discover(event) {
    event?.preventDefault();
    const state = render();
    if (!state.gate) {
      if (output) output.textContent = 'GUARDIAN_CLOSED: open the authorized session gate before requesting local discovery.';
      return;
    }
    const domain = root.querySelector('#miningDomain')?.value;
    const queryText = root.querySelector('#miningQuery')?.value?.trim() || '';
    const limitValue = Number(root.querySelector('#miningLimit')?.value || 100);
    if (!DOMAINS.some(([id]) => id === domain) || !Number.isInteger(limitValue) || limitValue < 1 || limitValue > 1000) {
      if (output) output.textContent = 'INVALID_REQUEST: select a supported domain and a limit from 1 to 1000.';
      return;
    }

    const request = {
      schema: 'cryptic.universal-mining.request.v1',
      domain,
      limit: limitValue,
      query: queryText ? { text: queryText } : {},
      read_only: true
    };
    if (output) output.textContent = 'REQUESTING LOCAL READ-ONLY DISCOVERY…';
    window.CrypticTerminal?.ledger?.('mining.discovery.requested', {
      module: 'universal-mining',
      action: 'discover',
      status: 'requested',
      count: limitValue
    });

    try {
      let result;
      if (typeof state.adapter?.discover === 'function') {
        result = await state.adapter.discover(request);
      } else if (state.bridge && window.CrypticBus?.send) {
        result = await window.CrypticBus.send(
          'mining.discovery.request',
          request,
          { route: ['localhost'], target: 'bridge', scope: 'mining.discovery.read' }
        );
      } else {
        throw new Error('NO_READ_ONLY_DISCOVERY_ADAPTER');
      }
      const safe = redact(result);
      const accepted = Array.isArray(safe?.receipts) &&
        safe.receipts.some(receipt => receipt?.transport === 'localhost' && receipt?.ok === true);
      if (output) output.textContent = JSON.stringify({
        state: accepted ? 'BRIDGE_ACCEPTED_RESULT_REQUIRES_VERIFICATION' : 'ADAPTER_RESPONSE_NOT_INDEPENDENTLY_VERIFIED',
        response: safe
      }, null, 2);
      window.CrypticTerminal?.ledger?.('mining.discovery.completed', {
        module: 'universal-mining',
        action: 'discover',
        status: accepted ? 'bridge-accepted' : 'response-unverified'
      });
    } catch (error) {
      if (output) output.textContent = 'DISCOVERY_NOT_CONFIRMED: ' + String(error?.message || error).slice(0, 240);
      window.CrypticTerminal?.ledger?.('mining.discovery.failed', {
        module: 'universal-mining',
        action: 'discover',
        status: 'not-confirmed'
      });
    }
    render();
  }

  form?.addEventListener('submit', discover);
  refreshButton?.addEventListener('click', () => {
    render();
    if (output) output.textContent = 'Capability refresh complete. No discovery was started.';
  });
  window.addEventListener('cryptic:terminal-ready', render);
  window.addEventListener('cryptic:guardian-state', render);
  render();
}
