import { composeStrategies } from './composer';
import { Pool } from './types';

function makePool(overrides: Partial<Pool> = {}): Pool {
  return {
    id: 'test-pool-1',
    chain: 'Ethereum',
    project: 'aave-v3',
    symbol: 'USDC',
    tvlUsd: 50_000_000,
    apyBase: 5,
    apyReward: 2,
    apyTotal: 7,
    stablecoin: true,
    ilRisk: 'none',
    underlyingTokens: [],
    rewardTokens: [],
    ...overrides,
  };
}

describe('Strategy Composer', () => {
  it('creates single-pool strategies for each pool', () => {
    const pools = [
      makePool({ id: 'aave-usdc', project: 'aave-v3', symbol: 'USDC', apyTotal: 5 }),
      makePool({ id: 'comp-usdc', project: 'compound-v3', symbol: 'USDC', apyTotal: 4.5 }),
    ];

    const strategies = composeStrategies(pools);
    expect(strategies.length).toBeGreaterThanOrEqual(2);

    // Should be sorted by APY descending
    for (let i = 1; i < strategies.length; i++) {
      expect(strategies[i].netApy).toBeLessThanOrEqual(strategies[i - 1].netApy);
    }
  });

  it('composes Curve + Convex strategies', () => {
    const pools = [
      makePool({
        id: 'curve-3pool',
        project: 'curve-dex',
        symbol: 'USDC-USDT-DAI',
        chain: 'Ethereum',
        apyBase: 2,
        apyReward: 3,
        apyTotal: 5,
      }),
      makePool({
        id: 'convex-3pool',
        project: 'convex-finance',
        symbol: 'USDC-USDT-DAI',
        chain: 'Ethereum',
        apyBase: 2,
        apyReward: 7,
        apyTotal: 9,
      }),
    ];

    const strategies = composeStrategies(pools);
    const composed = strategies.find(s => s.id.startsWith('composed:'));
    expect(composed).toBeDefined();
    expect(composed!.steps).toBe(2);
    expect(composed!.name).toContain('Curve');
    expect(composed!.name).toContain('Convex');
  });

  it('does not compose pools on different chains', () => {
    const pools = [
      makePool({
        id: 'curve-eth',
        project: 'curve-dex',
        symbol: 'USDC-USDT',
        chain: 'Ethereum',
        apyTotal: 5,
      }),
      makePool({
        id: 'convex-arb',
        project: 'convex-finance',
        symbol: 'USDC-USDT',
        chain: 'Arbitrum',
        apyTotal: 8,
      }),
    ];

    const strategies = composeStrategies(pools);
    const composed = strategies.find(s => s.id.startsWith('composed:'));
    expect(composed).toBeUndefined();
  });

  it('includes risk scores on all strategies', () => {
    const pools = [
      makePool({ id: 'p1', apyTotal: 5 }),
    ];

    const strategies = composeStrategies(pools);
    for (const s of strategies) {
      expect(s.risk).toBeDefined();
      expect(s.risk.total).toBeGreaterThanOrEqual(1);
      expect(s.risk.total).toBeLessThanOrEqual(10);
    }
  });

  it('deduplicates identical strategies', () => {
    const pool = makePool({ id: 'same-pool' });
    const strategies = composeStrategies([pool, pool]);
    const ids = strategies.map(s => s.id);
    const uniqueIds = [...new Set(ids)];
    expect(ids.length).toBe(uniqueIds.length);
  });
});
