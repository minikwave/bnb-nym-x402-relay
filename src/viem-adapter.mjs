// viem transport over the mixnet: viem's `http` transport accepts a custom
// `fetchFn`, so passing mixFetch routes every JSON-RPC call through the tunnel.
//
//   import { mixFetch } from '@nymproject/mix-fetch';
//   const client = createBnbPublicClient({ fetchFn: mixFetch, network: 'mainnet' });
//   await client.getBlockNumber();

import { createPublicClient, http } from 'viem';
import { bsc, bscTestnet } from 'viem/chains';
import { BNB } from './config.mjs';

export function createBnbPublicClient({ fetchFn, network = 'mainnet', retryCount = 0, timeout = 60_000 } = {}) {
  const net = BNB[network];
  if (!net) throw new Error(`unknown network: ${network}`);
  if (typeof fetchFn !== 'function') throw new Error('createBnbPublicClient requires fetchFn (mixFetch in production)');
  const chain = network === 'testnet' ? bscTestnet : bsc;
  const transport = http(net.rpcUrl, { fetchFn, timeout, retryCount });
  return createPublicClient({ chain, transport });
}
