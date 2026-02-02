// ─── Core Domain Types ───

export interface Pool {
  id: string;
  chain: string;
  project: string;       // e.g. "aave-v3", "curve-dex", "convex-finance"
  symbol: string;        // e.g. "USDC", "USDT-USDC", "3pool"
  tvlUsd: number;
  apyBase: number;       // base APY from protocol (lending rate, swap fees)
  apyReward: number;     // reward APY (CRV, CVX, ARB, OP, etc.)
  apyTotal: number;      // apyBase + apyReward
  stablecoin: boolean;
  ilRisk: 'none' | 'low' | 'medium' | 'high';
  underlyingTokens: string[];
  rewardTokens: string[];
  poolMeta?: string;
  url?: string;
  apyMean30d?: number;
  volumeUsd7d?: number;
}

export interface RiskScore {
  total: number;          // 1-10 (1 = safest)
  protocolRisk: number;
  smartContractRisk: number;
  ilRisk: number;
  depegRisk: number;
  tvlRisk: number;
  sustainabilityRisk: number;
  details: string[];
}

export interface Strategy {
  id: string;
  name: string;
  description: string;
  pools: Pool[];          // ordered list of pools in the strategy
  chain: string;
  stablecoin: string;
  netApy: number;         // final composed APY
  steps: number;          // number of transactions
  risk: RiskScore;
  breakdown: ApyBreakdown;
}

export interface ApyBreakdown {
  baseApy: number;
  rewardApy: number;
  boostApy: number;
  totalApy: number;
  components: ApyComponent[];
}

export interface ApyComponent {
  source: string;         // e.g. "Curve swap fees", "CRV rewards", "Convex boost"
  apy: number;
}

export interface ScanRequest {
  amount: number;
  stablecoin: string;     // "USDC", "USDT", "DAI", etc.
  chain?: string;         // optional chain filter
  maxRisk?: number;       // max risk score (1-10)
  minApy?: number;        // minimum APY filter
}

export interface ScanResult {
  request: ScanRequest;
  strategies: Strategy[];
  scannedAt: string;
  poolsAnalyzed: number;
  chainsScanned: string[];
}

// ─── DeFiLlama API Types ───

export interface DefiLlamaPool {
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apyBase: number | null;
  apyReward: number | null;
  apy: number | null;
  rewardTokens: string[] | null;
  pool: string;
  stablecoin: boolean;
  ilRisk: string;
  exposure: string;
  underlyingTokens: string[] | null;
  poolMeta: string | null;
  url: string;
  apyMean30d: number | null;
  volumeUsd7d: number | null;
}

// ─── Protocol Metadata ───

export type ProtocolTier = 'tier1' | 'tier2' | 'tier3' | 'unknown';

export interface ProtocolInfo {
  name: string;
  slug: string;
  tier: ProtocolTier;
  audited: boolean;
  ageMonths: number;       // approximate age
  category: 'lending' | 'dex' | 'yield' | 'liquid-staking' | 'other';
  composableWith: string[]; // protocols it can compose with
}

export const SUPPORTED_STABLECOINS = [
  'USDC', 'USDT', 'DAI', 'FRAX', 'LUSD', 'crvUSD', 'GHO', 'PYUSD', 'USDBC', 'USDbC'
] as const;

export const SUPPORTED_CHAINS = [
  'Ethereum', 'Arbitrum', 'Base', 'Optimism', 'Polygon', 'BSC', 'Avalanche'
] as const;

export type Stablecoin = typeof SUPPORTED_STABLECOINS[number];
export type Chain = typeof SUPPORTED_CHAINS[number];
