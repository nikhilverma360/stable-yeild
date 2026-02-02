import { Pool, Strategy, ApyBreakdown, ApyComponent } from './types';
import { scorePool, scoreStrategy } from './risk';
import { getProtocol } from './protocols';

/**
 * Strategy Composer
 *
 * Takes a list of stablecoin pools and composes them into ranked strategies.
 * Strategies can be:
 *   1. Single pool (e.g., Aave USDC lending)
 *   2. Two-step composition (e.g., Curve LP → Convex boost)
 *   3. Multi-step composition (e.g., Aave → Pendle PT)
 *
 * The composer understands which protocols can stack on top of each other.
 */

// Known composition rules: base protocol → booster protocol
const COMPOSITION_RULES: Array<{
  base: string;
  booster: string;
  label: string;
}> = [
  { base: 'curve-dex', booster: 'convex-finance', label: 'Curve → Convex boost' },
  { base: 'curve-dex', booster: 'yearn-finance', label: 'Curve → Yearn vault' },
  { base: 'curve-dex', booster: 'concentrator', label: 'Curve → Concentrator' },
  { base: 'balancer-v2', booster: 'aura-finance', label: 'Balancer → Aura boost' },
];

export function composeStrategies(pools: Pool[]): Strategy[] {
  const strategies: Strategy[] = [];

  // Index pools by project and chain for fast lookup
  const poolsByProjectChain = new Map<string, Pool[]>();
  for (const pool of pools) {
    const key = `${pool.project}:${pool.chain}`;
    const list = poolsByProjectChain.get(key) || [];
    list.push(pool);
    poolsByProjectChain.set(key, list);
  }

  // 1. Single-pool strategies (every pool is a strategy on its own)
  for (const pool of pools) {
    strategies.push(singlePoolStrategy(pool));
  }

  // 2. Composed strategies based on composition rules
  for (const rule of COMPOSITION_RULES) {
    for (const pool of pools) {
      if (pool.project !== rule.base) continue;

      // Find matching booster pools on the same chain with overlapping symbols
      const boosterKey = `${rule.booster}:${pool.chain}`;
      const boosters = poolsByProjectChain.get(boosterKey) || [];

      for (const booster of boosters) {
        if (isSymbolOverlap(pool.symbol, booster.symbol)) {
          strategies.push(composedStrategy(pool, booster, rule.label));
        }
      }
    }
  }

  // 3. Yield optimizer strategies (Beefy/Yearn wrapping any pool)
  for (const pool of pools) {
    if (['beefy', 'yearn-finance'].includes(pool.project)) {
      // These are already optimized vaults — mark them specially
      const existing = strategies.find(s => s.pools[0]?.id === pool.id);
      if (existing) {
        existing.name = `${existing.name} (auto-compounded)`;
      }
    }
  }

  // Deduplicate and sort by net APY descending
  return deduplicateStrategies(strategies)
    .sort((a, b) => b.netApy - a.netApy);
}

function singlePoolStrategy(pool: Pool): Strategy {
  const proto = getProtocol(pool.project);
  const name = proto ? proto.name : pool.project;
  const breakdown = buildBreakdown([pool]);
  const risk = scorePool(pool);

  return {
    id: `single:${pool.id}`,
    name: `${name} ${pool.symbol}`,
    description: `Supply ${pool.symbol} on ${name} (${pool.chain})`,
    pools: [pool],
    chain: pool.chain,
    stablecoin: extractStablecoin(pool.symbol),
    netApy: pool.apyTotal,
    steps: 1,
    risk,
    breakdown,
  };
}

function composedStrategy(base: Pool, booster: Pool, label: string): Strategy {
  const baseProto = getProtocol(base.project);
  const boosterProto = getProtocol(booster.project);
  const baseName = baseProto ? baseProto.name : base.project;
  const boosterName = boosterProto ? boosterProto.name : booster.project;

  // For composed strategies, the booster usually provides additional reward APY
  // on top of the base. The booster's apyBase might represent the base pool's
  // yield, so we take the max of base yields and add the booster rewards.
  const composedApy = Math.max(base.apyTotal, booster.apyTotal);

  const pools = [base, booster];
  const breakdown = buildComposedBreakdown(base, booster);
  const risk = scoreStrategy(pools);

  return {
    id: `composed:${base.id}:${booster.id}`,
    name: `${baseName} → ${boosterName} ${base.symbol}`,
    description: `${label}: deposit ${base.symbol} on ${baseName}, boost via ${boosterName} (${base.chain})`,
    pools,
    chain: base.chain,
    stablecoin: extractStablecoin(base.symbol),
    netApy: composedApy,
    steps: 2,
    risk,
    breakdown,
  };
}

function buildBreakdown(pools: Pool[]): ApyBreakdown {
  const components: ApyComponent[] = [];
  let baseApy = 0;
  let rewardApy = 0;

  for (const pool of pools) {
    const proto = getProtocol(pool.project);
    const name = proto ? proto.name : pool.project;

    if (pool.apyBase > 0) {
      components.push({ source: `${name} base yield`, apy: pool.apyBase });
      baseApy += pool.apyBase;
    }
    if (pool.apyReward > 0) {
      components.push({ source: `${name} rewards`, apy: pool.apyReward });
      rewardApy += pool.apyReward;
    }
  }

  return {
    baseApy,
    rewardApy,
    boostApy: 0,
    totalApy: baseApy + rewardApy,
    components,
  };
}

function buildComposedBreakdown(base: Pool, booster: Pool): ApyBreakdown {
  const components: ApyComponent[] = [];
  const baseProto = getProtocol(base.project);
  const boosterProto = getProtocol(booster.project);
  const baseName = baseProto ? baseProto.name : base.project;
  const boosterName = boosterProto ? boosterProto.name : booster.project;

  if (base.apyBase > 0) {
    components.push({ source: `${baseName} swap fees`, apy: base.apyBase });
  }
  if (base.apyReward > 0) {
    components.push({ source: `${baseName} rewards`, apy: base.apyReward });
  }

  // Booster adds additional reward on top
  const boostExtra = Math.max(0, booster.apyReward - base.apyReward);
  if (boostExtra > 0) {
    components.push({ source: `${boosterName} boost`, apy: boostExtra });
  }
  // If booster has higher base than the base pool, it includes auto-compounding
  const baseExtra = Math.max(0, booster.apyBase - base.apyBase);
  if (baseExtra > 0) {
    components.push({ source: `${boosterName} auto-compound`, apy: baseExtra });
  }

  const baseApy = base.apyBase;
  const rewardApy = base.apyReward;
  const boostApy = boostExtra + baseExtra;

  return {
    baseApy,
    rewardApy,
    boostApy,
    totalApy: baseApy + rewardApy + boostApy,
    components,
  };
}

/**
 * Checks if two pool symbols share at least one stablecoin token.
 * e.g., "USDC-USDT" overlaps with "3CRV" (approximately — we check token names).
 */
function isSymbolOverlap(a: string, b: string): boolean {
  const tokensA = a.toUpperCase().split(/[-\/\+]/);
  const tokensB = b.toUpperCase().split(/[-\/\+]/);

  // Check direct token overlap
  for (const ta of tokensA) {
    for (const tb of tokensB) {
      if (ta === tb && ta.length > 1) return true;
    }
  }

  // Check if both contain the same stablecoin
  const stables = ['USDC', 'USDT', 'DAI', 'FRAX', 'LUSD', '3CRV', '3POOL', 'CRVUSD'];
  for (const s of stables) {
    if ((a.toUpperCase().includes(s)) && (b.toUpperCase().includes(s))) {
      return true;
    }
  }

  return false;
}

function extractStablecoin(symbol: string): string {
  const stables = ['USDC', 'USDT', 'DAI', 'FRAX', 'LUSD', 'crvUSD', 'GHO', 'PYUSD'];
  const upper = symbol.toUpperCase();
  for (const s of stables) {
    if (upper.includes(s.toUpperCase())) return s;
  }
  return symbol;
}

function deduplicateStrategies(strategies: Strategy[]): Strategy[] {
  const seen = new Set<string>();
  return strategies.filter(s => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });
}
