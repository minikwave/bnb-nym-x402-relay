// Part 3 of the Nym Routing Report: the Node.js bypass check.
//
// Node.js publishes every new TCP client socket on the built-in
// `net.client.socket` diagnostics channel. The native fetch, WebSocket,
// node:http and node:https all open their sockets through node:net, so one
// subscriber sees all of them. mixFetch opens no socket for a request: the
// request travels inside the tunnel's gateway connection.
//
// This is a DETECTION mechanism only. Node.js has no in-process equivalent of
// Content Security Policy (no enforcement). See `BYPASS_CHECK_LIMITS`.
//
// The channel publishes every socket from Node.js 22.17.0+ in the 22.x line
// and 24.2.0+ in the 24.x line (and 25+). Earlier releases publish only
// sockets from net.connect(), so the check would miss node:https connections
// and could print PASS for a bypass.

import dc from 'node:diagnostics_channel';

export const CHANNEL = 'net.client.socket';

export const BYPASS_CHECK_LIMITS = [
  'It sees new TCP connections only. A leaked request that reuses an idle keep-alive socket to a host the baseline already contacted can go unseen; the direct baseline requests are therefore made after the app flows (phase "baseline", ignored).',
  'It sees no UDP: QUIC and operating-system DNS lookups do not show. The app has no QUIC or raw-UDP flows.',
  'It allows the tunnel hosts (the nym-api and the entry gateway) in every phase; a direct app request to those hosts would not be reported.',
  'It sees one thread: worker threads and child processes have their own channels. The relay runs its network code on the main thread.',
  'It detects, but does not stop: the request has left when the check records it. Node.js has no in-process equivalent of Content Security Policy. A bypass fails the run.',
];

export function nodeSupportsBypassCheck(version = process.versions.node) {
  const [major, minor] = version.split('.').map(Number);
  if (major === 22) return minor >= 17;
  if (major === 24) return minor >= 2;
  return major >= 25;
}

export class BypassCheck {
  constructor({ channel = CHANNEL } = {}) {
    this.channel = channel;
    this.connections = [];
    this.phase = 'setup';
    this.subscribed = false;
    this.started = false;
    this._onSocket = ({ socket }) => {
      const openedIn = this.phase;
      let host;
      let recorded = false;
      // `lookup` gives the host name. It does not fire when the URL holds an IP address.
      socket.once('lookup', (_error, _address, _family, name) => {
        host = name;
      });
      // One attempt per address family can fire for one socket. Record the first.
      socket.on('connectionAttempt', (ip, port) => {
        if (recorded) return;
        recorded = true;
        this.connections.push({ phase: openedIn, host: host ?? ip, port });
      });
    };
  }

  /** Subscribe before the first setupMixTunnel() call. */
  start(initialPhase = 'setup') {
    if (this.subscribed) return this;
    this.phase = initialPhase;
    dc.subscribe(this.channel, this._onSocket);
    this.subscribed = true;
    this.started = true;
    return this;
  }

  setPhase(phase) {
    this.phase = phase;
    return this;
  }

  stop() {
    if (!this.subscribed) return this;
    dc.unsubscribe(this.channel, this._onSocket);
    this.subscribed = false;
    return this;
  }

  /**
   * Summarise the check per the Nym docs:
   *   tunnelHosts = hosts connected during the setup phase
   *   bypass      = app-phase connections to a host that is not a tunnel host
   * Phases: 'setup' (tunnel bring-up), 'app' (mixnet flows), 'baseline' (direct
   * baseline requests for the latency/IP comparison — ignored by the check).
   */
  summary() {
    const tunnelHosts = [...new Set(this.connections.filter((c) => c.phase === 'setup').map((c) => c.host))];
    const tunnelHostSet = new Set(tunnelHosts);
    const appConnections = this.connections.filter((c) => c.phase === 'app');
    const appByHost = new Map();
    for (const c of appConnections) {
      const key = `${c.host}:${c.port}`;
      if (!appByHost.has(key)) appByHost.set(key, { host: c.host, port: c.port, connections: 0, allowed: tunnelHostSet.has(c.host) });
      appByHost.get(key).connections += 1;
    }
    const appHosts = [...appByHost.values()];
    const bypassHosts = [...new Set(appHosts.filter((h) => !h.allowed).map((h) => h.host))];
    const byPhase = { setup: 0, app: 0, baseline: 0 };
    for (const c of this.connections) byPhase[c.phase] = (byPhase[c.phase] ?? 0) + 1;

    // A check that exited before it subscribed fails this part.
    const ranToCompletion = this.started && this.subscribed === false;
    const result = ranToCompletion && bypassHosts.length === 0 ? 'PASS' : 'FAIL';

    return {
      mechanism: 'node:diagnostics_channel net.client.socket',
      started: this.started,
      subscribed: this.subscribed,
      ranToCompletion,
      byPhase,
      connections: this.connections,
      tunnelHosts,
      tunnelHostsIncludeNymApi: tunnelHosts.includes('validator.nymtech.net'),
      appHosts,
      bypassHosts,
      result,
      limits: BYPASS_CHECK_LIMITS,
    };
  }
}
