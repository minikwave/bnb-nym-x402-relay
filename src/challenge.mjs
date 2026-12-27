import { createHash } from 'node:crypto';

// Keep a fingerprint and a small allowlist of decoded public offer fields.
// No cookies, raw headers, recipient, request IDs or response body go into reports.
export function inspectChallenge(header) {
  if (!header) return { present: false, valid: false };
  const result = {
    present: true,
    valid: false,
    bytes: Buffer.byteLength(header),
    sha256: createHash('sha256').update(header).digest('hex'),
  };
  if (header.length > 65536 || !/^[A-Za-z0-9+/]+={0,2}$/.test(header)) return result;
  try {
    const obj = JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
    const offer = obj?.accepts?.[0];
    if (obj?.x402Version === 2 && offer?.scheme === 'exact'
      && /^eip155:\d+$/.test(offer.network)
      && /^\d+$/.test(offer.amount) && typeof offer.amount === 'string'
      && /^0x[a-fA-F0-9]{40}$/.test(offer.asset) && /^0x[a-fA-F0-9]{40}$/.test(offer.payTo)) {
      Object.assign(result, { valid: true, version: 2, scheme: 'exact', network: offer.network, amount: offer.amount, asset: offer.asset });
    }
  } catch {
    // Malformed headers cannot satisfy this check.
  }
  return result;
}
