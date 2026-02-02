# Stablecoin Yield Scanner

A stablecoin yield intelligence system that finds the best risk-adjusted yield across DeFi protocols and chains.

**Not a dashboard. A yield brain.**

## What it does

Input: "I have 10,000 USDC on Arbitrum"
Output: Ranked list of best strategies with risk scores.

```
Rank  Strategy                          Net APY   Risk       Steps
1     Curve → Convex USDC-USDT          15.20%    Medium     2
2     Aave V3 USDC                       9.60%    Very Low   1
3     Compound V3 USDC                   8.10%    Very Low   1
```

### What makes this different from DeFiLlama

DeFiLlama shows individual pools. This shows **composed strategies**.

- DeFiLlama: `Curve pool 8%`
- This scanner: `Curve 8% + Convex boost 4% + ARB rewards 3% = 15% real`

Every strategy gets a **risk score** (1-10) based on protocol tier, audit history, TVL depth, IL risk, depeg risk, and reward sustainability.

## Quick start

```bash
npm install
```

### CLI

```bash
# Scan for best USDC yield across all chains
npx ts-node src/cli.ts scan USDC

# Scan USDC on Arbitrum with $10k
npx ts-node src/cli.ts scan USDC --chain Arbitrum --amount 10000

# Only show low-risk strategies
npx ts-node src/cli.ts scan USDC --max-risk 4

# Scan all stablecoins
npx ts-node src/cli.ts scan-all
```

### API

```bash
npx ts-node src/api.ts
```

Endpoints:
- `GET /scan?stablecoin=USDC&chain=Arbitrum&amount=10000`
- `GET /scan-all?top=20`
- `GET /health`

### Programmatic

```typescript
import { scan } from 'stable-yield-scanner';

const result = await scan({
  amount: 10000,
  stablecoin: 'USDC',
  chain: 'Arbitrum',
  maxRisk: 5,
});

console.log(result.strategies);
```

## Architecture

```
src/
├── types.ts        # Core domain types
├── protocols.ts    # Protocol registry (tier, audit info, composability)
├── indexer.ts      # DeFiLlama yield data fetcher + normalizer
├── composer.ts     # Strategy composition engine (Curve→Convex, etc.)
├── risk.ts         # Risk scoring engine (6-dimensional)
├── scanner.ts      # Main scanner orchestrator
├── cli.ts          # CLI interface
├── api.ts          # HTTP API server
└── index.ts        # Public API exports
```

### Risk scoring dimensions

| Dimension        | Weight | What it measures                        |
|-----------------|--------|-----------------------------------------|
| Protocol risk    | 25%   | Tier rating (Aave=tier1, unknown=risky) |
| Smart contract   | 20%   | Audit status + protocol age             |
| IL risk          | 15%   | Impermanent loss exposure               |
| Depeg risk       | 15%   | Stablecoin quality (USDC vs exotic)     |
| TVL depth        | 15%   | Liquidity depth                         |
| Sustainability   | 10%   | Organic vs reward-dependent yield       |

### Supported protocols

**Lending:** Aave V3, Compound V3, Spark, Morpho Blue
**DEXes:** Curve, Uniswap V3, Balancer, Trader Joe
**Yield optimizers:** Convex, Yearn, Pendle, Beefy, Aura

### Supported chains

Ethereum, Arbitrum, Base, Optimism, Polygon, BSC, Avalanche

## Tests

```bash
npm test
```

## Roadmap

- [ ] Historical APY tracking + volatility scoring
- [ ] On-chain contract reads for real-time rates
- [ ] Pendle PT/YT strategy composition
- [ ] Gas cost estimation per strategy
- [ ] 1-click zap execution
- [ ] Automated yield rebalancing agent
