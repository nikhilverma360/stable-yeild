import { scorePool, scoreStrategy, riskLabel } from './risk';
import { Pool } from './types';

function makePool(overrides: Partial<Pool> = {}): Pool {
  return {
    id: 'test-pool',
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

describe('Risk Scoring', () => {
  describe('scorePool', () => {
    it('scores a tier1 lending pool with high TVL as low risk', () => {
      const pool = makePool();
      const risk = scorePool(pool);
      expect(risk.total).toBeLessThanOrEqual(3);
      expect(risk.protocolRisk).toBe(2); // tier1
    });

    it('scores an unknown protocol as high risk', () => {
      const pool = makePool({ project: 'some-random-farm' });
      const risk = scorePool(pool);
      expect(risk.total).toBeGreaterThanOrEqual(5);
      expect(risk.protocolRisk).toBe(8);
    });

    it('penalizes low TVL pools', () => {
      const highTvl = scorePool(makePool({ tvlUsd: 100_000_000 }));
      const lowTvl = scorePool(makePool({ tvlUsd: 200_000 }));
      expect(lowTvl.tvlRisk).toBeGreaterThan(highTvl.tvlRisk);
    });

    it('penalizes reward-heavy yield as unsustainable', () => {
      const organic = scorePool(makePool({ apyBase: 8, apyReward: 1, apyTotal: 9 }));
      const rewardHeavy = scorePool(makePool({ apyBase: 1, apyReward: 15, apyTotal: 16 }));
      expect(rewardHeavy.sustainabilityRisk).toBeGreaterThan(organic.sustainabilityRisk);
    });

    it('scores IL risk correctly', () => {
      const noIl = scorePool(makePool({ ilRisk: 'none' }));
      const highIl = scorePool(makePool({ ilRisk: 'high' }));
      expect(noIl.ilRisk).toBeLessThan(highIl.ilRisk);
    });
  });

  describe('scoreStrategy', () => {
    it('adds composition penalty for multi-pool strategies', () => {
      const pool1 = makePool({ id: 'p1' });
      const pool2 = makePool({ id: 'p2', project: 'convex-finance' });
      const single = scorePool(pool1);
      const composed = scoreStrategy([pool1, pool2]);
      // Composed risk should be >= single risk due to composition penalty
      expect(composed.total).toBeGreaterThanOrEqual(single.total);
    });

    it('returns single pool score for single-pool strategy', () => {
      const pool = makePool();
      const stratScore = scoreStrategy([pool]);
      const poolScore = scorePool(pool);
      expect(stratScore.total).toBe(poolScore.total);
    });
  });

  describe('riskLabel', () => {
    it('returns correct labels', () => {
      expect(riskLabel(1)).toBe('Very Low');
      expect(riskLabel(2)).toBe('Very Low');
      expect(riskLabel(3)).toBe('Low');
      expect(riskLabel(5)).toBe('Medium');
      expect(riskLabel(7)).toBe('High');
      expect(riskLabel(9)).toBe('Very High');
    });
  });
});
