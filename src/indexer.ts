import axios from 'axios';
import { Pool, DefiLlamaPool, SUPPORTED_STABLECOINS, SUPPORTED_CHAINS } from './types';

const DEFILLAMA_YIELDS_URL = 'https://yields.llama.fi/pools';

/**
 * Fetches all yield pools from DeFiLlama and filters to stablecoin pools
 * on supported chains.
 */
export async function fetchAllPools(): Promise<Pool[]> {
  const response = await axios.get<{ data: DefiLlamaPool[] }>(DEFILLAMA_YIELDS_URL, {
    timeout: 30_000,
  });

  const raw = response.data.data;
  if (!Array.isArray(raw)) {
    throw new Error('Unexpected DeFiLlama response format');
  }

  return raw
    .filter(isStablecoinPool)
    .map(normalizePool)
    .filter((p): p is Pool => p !== null);
}

/**
 * Determines if a DeFiLlama pool qualifies as a stablecoin pool we care about.
 */
function isStablecoinPool(raw: DefiLlamaPool): boolean {
  // Must be on a supported chain
  if (!SUPPORTED_CHAINS.includes(raw.chain as any)) return false;

  // Must be flagged as stablecoin OR symbol contains a supported stablecoin
  const symbolUpper = (raw.symbol || '').toUpperCase();
  const hasStable = SUPPORTED_STABLECOINS.some(s => symbolUpper.includes(s));

  if (!raw.stablecoin && !hasStable) return false;

  // Filter out dust pools (< $50k TVL)
  if ((raw.tvlUsd || 0) < 50_000) return false;

  // Must have some APY data
  if (raw.apy === null && raw.apyBase === null) return false;

  return true;
}

/**
 * Normalizes a DeFiLlama pool into our internal Pool type.
 */
function normalizePool(raw: DefiLlamaPool): Pool | null {
  try {
    const apyBase = raw.apyBase ?? 0;
    const apyReward = raw.apyReward ?? 0;
    const apyTotal = raw.apy ?? (apyBase + apyReward);

    return {
      id: raw.pool,
      chain: raw.chain,
      project: raw.project,
      symbol: raw.symbol,
      tvlUsd: raw.tvlUsd || 0,
      apyBase,
      apyReward,
      apyTotal,
      stablecoin: raw.stablecoin,
      ilRisk: mapIlRisk(raw.ilRisk),
      underlyingTokens: raw.underlyingTokens || [],
      rewardTokens: raw.rewardTokens || [],
      poolMeta: raw.poolMeta ?? undefined,
      url: raw.url,
      apyMean30d: raw.apyMean30d ?? undefined,
      volumeUsd7d: raw.volumeUsd7d ?? undefined,
    };
  } catch {
    return null;
  }
}

function mapIlRisk(raw: string): Pool['ilRisk'] {
  switch (raw?.toLowerCase()) {
    case 'no': return 'none';
    case 'yes': return 'high';
    case 'low': return 'low';
    case 'medium': return 'medium';
    default: return 'low';
  }
}

/**
 * Fetches pools filtered by a specific stablecoin and optional chain.
 */
export async function fetchPoolsFor(
  stablecoin: string,
  chain?: string
): Promise<Pool[]> {
  const all = await fetchAllPools();
  const stableUpper = stablecoin.toUpperCase();

  return all.filter(p => {
    const symbolMatch = p.symbol.toUpperCase().includes(stableUpper);
    const chainMatch = chain ? p.chain.toLowerCase() === chain.toLowerCase() : true;
    return symbolMatch && chainMatch;
  });
}

/**
 * Groups pools by protocol for strategy composition.
 */
export function groupByProtocol(pools: Pool[]): Map<string, Pool[]> {
  const map = new Map<string, Pool[]>();
  for (const pool of pools) {
    const existing = map.get(pool.project) || [];
    existing.push(pool);
    map.set(pool.project, existing);
  }
  return map;
}

/**
 * Groups pools by chain.
 */
export function groupByChain(pools: Pool[]): Map<string, Pool[]> {
  const map = new Map<string, Pool[]>();
  for (const pool of pools) {
    const existing = map.get(pool.chain) || [];
    existing.push(pool);
    map.set(pool.chain, existing);
  }
  return map;
}
