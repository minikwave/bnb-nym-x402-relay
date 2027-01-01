// A live comparison may see a new offer. Require both responses to agree with
// each other. The historical audit separately pins the original 2026 offer.
import { isDeepStrictEqual } from 'node:util';
import { ECHO_SERVICES, X402 } from './config.mjs';

const measured = value => Number.isSafeInteger(value) && value > 0;
const valid = response => response?.ok === true && measured(response.ms);
function unsignedChallenge(response) {
  const h = response?.paymentRequired;
  return valid(response) && response.status === 402 && response.paymentSent === false &&
    h?.present === true && h.valid === true && h.version === 2 && h.scheme === 'exact' &&
    measured(h.bytes) && /^[a-f0-9]{64}$/.test(h.sha256) && /^eip155:\d+$/.test(h.network) &&
    typeof h.amount === 'string' && /^\d+$/.test(h.amount) && /^0x[a-f\d]{40}$/i.test(h.asset);
}

export function assessSmoke(record) {
  const { tunnel, sockets, mix, direct, endpoints } = record;
  const connections = sockets.connections;
  const setup = connections.filter(c => c.phase === 'setup');
  const baseline = connections.filter(c => c.phase === 'baseline' && c.port === 443);
  const wss9001 = tunnel.state === 'ready' && measured(tunnel.readyMs) &&
    record.opened.some(ws => measured(ws.ms) && ws.ms <= tunnel.readyMs &&
      setup.some(c => c.port === 9001 && ws.origin === 'wss://' + c.host + ':9001'));
  const matchingChallenge = unsignedChallenge(mix.x402) && unsignedChallenge(direct.x402) &&
    isDeepStrictEqual(mix.x402.paymentRequired, direct.x402.paymentRequired);
  const paths = [mix, direct];
  const checks = {
    wss9001,
    stillReady: record.afterApp?.state === 'ready',
    observer: sockets.started === true && sockets.ranToCompletion === true && sockets.result === 'PASS' &&
      sockets.byPhase.app === 0 && !connections.some(c => c.phase === 'app') &&
      sockets.bypassHosts.length === 0 && sockets.appHosts.length === 0 &&
      sockets.tunnelHostsIncludeNymApi === true &&
      setup.some(c => c.host === 'validator.nymtech.net' && c.port === 443) &&
      setup.every(c => c.port === 9001 || (c.host === 'validator.nymtech.net' && c.port === 443)),
    controls: endpoints.echo === ECHO_SERVICES[0].url &&
      endpoints.x402 === X402.baseUrl + X402.paidCall.path &&
      endpoints.catalog === X402.baseUrl + X402.catalogPath &&
      ['https://bsc-testnet-dataseed.bnbchain.org', 'https://bsc-testnet-rpc.publicnode.com'].includes(endpoints.bsc97) &&
      [endpoints.echo, endpoints.x402, endpoints.bsc97].every(url =>
        baseline.some(c => c.host === new URL(url).hostname)),
    echo: record.source?.differ === true && paths.every(p => valid(p.echo) && p.echo.status === 200),
    matchingChallenge,
    testnet: paths.every(p => valid(p.chain) && p.chain.status === 200 && p.chain.id === 97 &&
      valid(p.block) && /^[1-9]\d*$/.test(p.block.number)),
    catalog: paths.every(p => valid(p.catalog) && p.catalog.status === 200 && measured(p.catalog.tools)),
  };
  const failed = Object.keys(checks).filter(key => checks[key] !== true);
  return { wss9001, matchingChallenge, failed, pass: failed.length === 0 && !record.failure };
}
