import { Pool, RiskScore, ProtocolTier } from './types';
import { getProtocol } from './protocols';

/**
 * Risk scoring engine.
 *
 * Every pool/strategy gets a composite risk score from 1 (safest) to 10 (riskiest).
 * Sub-scores are weighted and combined.
 *
 * Weights:
 *   Protocol risk      25%
 *   Smart contract     20%
 *   IL risk            15%
 *   Depeg risk         15%
 *   TVL depth          15%
 *   Sustainability     10%
 */

const WEIGHTS = {
  protocol: 0.25,
  smartContract: 0.20,
  il: 0.15,
  depeg: 0.15,
  tvl: 0.15,
  sustainability: 0.10,
};

export function scorePool(pool: Pool): RiskScore {
  const details: string[] = [];

  const protocolRisk = scoreProtocol(pool, details);
  const smartContractRisk = scoreSmartContract(pool, details);
  const ilRisk = scoreIL(pool, details);
  const depegRisk = scoreDepeg(pool, details);
  const tvlRisk = scoreTVL(pool, details);
  const sustainabilityRisk = scoreSustainability(pool, details);

  const total = Math.round(
    protocolRisk * WEIGHTS.protocol +
    smartContractRisk * WEIGHTS.smartContract +
    ilRisk * WEIGHTS.il +
    depegRisk * WEIGHTS.depeg +
    tvlRisk * WEIGHTS.tvl +
    sustainabilityRisk * WEIGHTS.sustainability
  );

  return {
    total: clamp(total, 1, 10),
    protocolRisk,
    smartContractRisk,
    ilRisk,
    depegRisk,
    tvlRisk,
    sustainabilityRisk,
    details,
  };
}

/**
 * Scores a composed strategy (multiple pools).
 * Risk is the max of individual risks + a composition penalty.
 */
export function scoreStrategy(pools: Pool[]): RiskScore {
  if (pools.length === 0) {
    return emptyRisk();
  }
  if (pools.length === 1) {
    return scorePool(pools[0]);
  }

  const scores = pools.map(scorePool);
  const details: string[] = [];

  // Take worst-case for each dimension
  const protocolRisk = Math.max(...scores.map(s => s.protocolRisk));
  const smartContractRisk = Math.max(...scores.map(s => s.smartContractRisk));
  const ilRisk = Math.max(...scores.map(s => s.ilRisk));
  const depegRisk = Math.max(...scores.map(s => s.depegRisk));
  const tvlRisk = Math.max(...scores.map(s => s.tvlRisk));
  const sustainabilityRisk = Math.max(...scores.map(s => s.sustainabilityRisk));

  // Composition penalty: each additional step adds risk
  const compositionPenalty = (pools.length - 1) * 0.5;
  details.push(`Composition penalty: +${compositionPenalty.toFixed(1)} for ${pools.length} steps`);

  // Collect sub-details
  for (const s of scores) {
    details.push(...s.details);
  }

  const raw =
    protocolRisk * WEIGHTS.protocol +
    smartContractRisk * WEIGHTS.smartContract +
    ilRisk * WEIGHTS.il +
    depegRisk * WEIGHTS.depeg +
    tvlRisk * WEIGHTS.tvl +
    sustainabilityRisk * WEIGHTS.sustainability +
    compositionPenalty;

  return {
    total: clamp(Math.round(raw), 1, 10),
    protocolRisk,
    smartContractRisk,
    ilRisk,
    depegRisk,
    tvlRisk,
    sustainabilityRisk,
    details,
  };
}

// ─── Sub-scorers ───

function scoreProtocol(pool: Pool, details: string[]): number {
  const proto = getProtocol(pool.project);
  if (!proto) {
    details.push(`Unknown protocol "${pool.project}" — high risk`);
    return 8;
  }

  const tierScores: Record<ProtocolTier, number> = {
    tier1: 2,
    tier2: 4,
    tier3: 7,
    unknown: 8,
  };

  const score = tierScores[proto.tier];
  details.push(`Protocol ${proto.name}: tier=${proto.tier} → risk ${score}`);
  return score;
}

function scoreSmartContract(pool: Pool, details: string[]): number {
  const proto = getProtocol(pool.project);
  if (!proto) {
    details.push('No audit info — elevated smart contract risk');
    return 8;
  }

  let score = proto.audited ? 2 : 7;

  // Older protocols are battle-tested
  if (proto.ageMonths > 36) score = Math.max(score - 1, 1);
  if (proto.ageMonths < 6) score = Math.min(score + 2, 10);

  details.push(`Smart contract: audited=${proto.audited}, age=${proto.ageMonths}mo → risk ${score}`);
  return score;
}

function scoreIL(pool: Pool, details: string[]): number {
  const ilMap: Record<string, number> = {
    none: 1,
    low: 3,
    medium: 6,
    high: 9,
  };
  const score = ilMap[pool.ilRisk] ?? 5;
  details.push(`IL risk: ${pool.ilRisk} → risk ${score}`);
  return score;
}

function scoreDepeg(pool: Pool, details: string[]): number {
  // Major stablecoins get lower depeg risk
  const symbol = pool.symbol.toUpperCase();
  const majorStables = ['USDC', 'USDT', 'DAI'];
  const mediumStables = ['FRAX', 'LUSD', 'GHO', 'PYUSD'];

  let score = 5; // default

  if (majorStables.some(s => symbol.includes(s))) {
    score = 2;
  } else if (mediumStables.some(s => symbol.includes(s))) {
    score = 4;
  }

  // Pure stablecoin-to-stablecoin pairs have lower depeg risk
  const stableTokenCount = majorStables.concat(mediumStables)
    .filter(s => symbol.includes(s)).length;
  if (stableTokenCount >= 2) {
    score = Math.max(score - 1, 1);
  }

  details.push(`Depeg risk for ${pool.symbol} → risk ${score}`);
  return score;
}

function scoreTVL(pool: Pool, details: string[]): number {
  // Higher TVL = lower risk (more liquidity, harder to manipulate)
  const tvl = pool.tvlUsd;
  let score: number;

  if (tvl > 100_000_000) score = 1;
  else if (tvl > 50_000_000) score = 2;
  else if (tvl > 10_000_000) score = 3;
  else if (tvl > 5_000_000) score = 4;
  else if (tvl > 1_000_000) score = 5;
  else if (tvl > 500_000) score = 6;
  else if (tvl > 100_000) score = 7;
  else score = 9;

  details.push(`TVL $${formatNumber(tvl)} → risk ${score}`);
  return score;
}

function scoreSustainability(pool: Pool, details: string[]): number {
  // If most of the APY comes from rewards (not organic), it's less sustainable
  if (pool.apyTotal <= 0) {
    details.push('No APY data — neutral sustainability');
    return 5;
  }

  const rewardRatio = pool.apyReward / pool.apyTotal;
  let score: number;

  if (rewardRatio < 0.2) {
    score = 2; // mostly organic yield
    details.push(`Yield is ${((1 - rewardRatio) * 100).toFixed(0)}% organic — sustainable`);
  } else if (rewardRatio < 0.5) {
    score = 4;
    details.push(`Yield is ${(rewardRatio * 100).toFixed(0)}% from rewards — moderate sustainability`);
  } else if (rewardRatio < 0.8) {
    score = 6;
    details.push(`Yield is ${(rewardRatio * 100).toFixed(0)}% from rewards — reward-dependent`);
  } else {
    score = 8;
    details.push(`Yield is ${(rewardRatio * 100).toFixed(0)}% from rewards — highly unsustainable`);
  }

  // Very high APY is suspicious
  if (pool.apyTotal > 50) {
    score = Math.min(score + 2, 10);
    details.push(`APY ${pool.apyTotal.toFixed(1)}% is unusually high — elevated sustainability risk`);
  }

  return score;
}

// ─── Helpers ───

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

function emptyRisk(): RiskScore {
  return {
    total: 5,
    protocolRisk: 5,
    smartContractRisk: 5,
    ilRisk: 5,
    depegRisk: 5,
    tvlRisk: 5,
    sustainabilityRisk: 5,
    details: ['No pools to score'],
  };
}

function formatNumber(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return n.toFixed(0);
}

export function riskLabel(score: number): string {
  if (score <= 2) return 'Very Low';
  if (score <= 4) return 'Low';
  if (score <= 6) return 'Medium';
  if (score <= 8) return 'High';
  return 'Very High';
}
