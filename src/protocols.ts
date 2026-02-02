import { ProtocolInfo } from './types';

/**
 * Protocol registry — metadata used by the risk engine and strategy composer.
 * slug must match the DeFiLlama project identifier.
 */
export const PROTOCOLS: Record<string, ProtocolInfo> = {
  // ─── Lending Markets ───
  'aave-v3': {
    name: 'Aave V3',
    slug: 'aave-v3',
    tier: 'tier1',
    audited: true,
    ageMonths: 36,
    category: 'lending',
    composableWith: ['pendle', 'morpho'],
  },
  'aave-v2': {
    name: 'Aave V2',
    slug: 'aave-v2',
    tier: 'tier1',
    audited: true,
    ageMonths: 48,
    category: 'lending',
    composableWith: [],
  },
  'compound-v3': {
    name: 'Compound V3',
    slug: 'compound-v3',
    tier: 'tier1',
    audited: true,
    ageMonths: 24,
    category: 'lending',
    composableWith: [],
  },
  'compound': {
    name: 'Compound',
    slug: 'compound',
    tier: 'tier1',
    audited: true,
    ageMonths: 60,
    category: 'lending',
    composableWith: [],
  },
  'spark': {
    name: 'Spark Protocol',
    slug: 'spark',
    tier: 'tier1',
    audited: true,
    ageMonths: 18,
    category: 'lending',
    composableWith: [],
  },
  'morpho-aave': {
    name: 'Morpho Aave',
    slug: 'morpho-aave',
    tier: 'tier2',
    audited: true,
    ageMonths: 18,
    category: 'lending',
    composableWith: [],
  },
  'morpho-compound': {
    name: 'Morpho Compound',
    slug: 'morpho-compound',
    tier: 'tier2',
    audited: true,
    ageMonths: 18,
    category: 'lending',
    composableWith: [],
  },
  'morpho-blue': {
    name: 'Morpho Blue',
    slug: 'morpho-blue',
    tier: 'tier2',
    audited: true,
    ageMonths: 12,
    category: 'lending',
    composableWith: [],
  },

  // ─── Stable AMMs ───
  'curve-dex': {
    name: 'Curve Finance',
    slug: 'curve-dex',
    tier: 'tier1',
    audited: true,
    ageMonths: 48,
    category: 'dex',
    composableWith: ['convex-finance', 'yearn-finance', 'concentrator'],
  },
  'uniswap-v3': {
    name: 'Uniswap V3',
    slug: 'uniswap-v3',
    tier: 'tier1',
    audited: true,
    ageMonths: 36,
    category: 'dex',
    composableWith: [],
  },
  'balancer-v2': {
    name: 'Balancer V2',
    slug: 'balancer-v2',
    tier: 'tier1',
    audited: true,
    ageMonths: 36,
    category: 'dex',
    composableWith: ['aura-finance'],
  },
  'trader-joe': {
    name: 'Trader Joe',
    slug: 'trader-joe',
    tier: 'tier2',
    audited: true,
    ageMonths: 30,
    category: 'dex',
    composableWith: [],
  },

  // ─── Yield Optimizers / Boosters ───
  'convex-finance': {
    name: 'Convex Finance',
    slug: 'convex-finance',
    tier: 'tier1',
    audited: true,
    ageMonths: 36,
    category: 'yield',
    composableWith: [],
  },
  'yearn-finance': {
    name: 'Yearn Finance',
    slug: 'yearn-finance',
    tier: 'tier1',
    audited: true,
    ageMonths: 48,
    category: 'yield',
    composableWith: [],
  },
  'pendle': {
    name: 'Pendle Finance',
    slug: 'pendle',
    tier: 'tier2',
    audited: true,
    ageMonths: 24,
    category: 'yield',
    composableWith: [],
  },
  'beefy': {
    name: 'Beefy Finance',
    slug: 'beefy',
    tier: 'tier2',
    audited: true,
    ageMonths: 36,
    category: 'yield',
    composableWith: [],
  },
  'aura-finance': {
    name: 'Aura Finance',
    slug: 'aura-finance',
    tier: 'tier2',
    audited: true,
    ageMonths: 18,
    category: 'yield',
    composableWith: [],
  },
  'concentrator': {
    name: 'Concentrator',
    slug: 'concentrator',
    tier: 'tier2',
    audited: true,
    ageMonths: 18,
    category: 'yield',
    composableWith: [],
  },
  'stargate': {
    name: 'Stargate Finance',
    slug: 'stargate',
    tier: 'tier2',
    audited: true,
    ageMonths: 24,
    category: 'dex',
    composableWith: [],
  },
};

export function getProtocol(slug: string): ProtocolInfo | undefined {
  // Try exact match first, then partial match
  if (PROTOCOLS[slug]) return PROTOCOLS[slug];

  // Fuzzy: "aave-v3-something" → "aave-v3"
  for (const key of Object.keys(PROTOCOLS)) {
    if (slug.startsWith(key) || slug.includes(key)) {
      return PROTOCOLS[key];
    }
  }
  return undefined;
}
