import { ScanRequest, ScanResult, Pool } from './types';
import { fetchPoolsFor, fetchAllPools, groupByChain } from './indexer';
import { composeStrategies } from './composer';
import { riskLabel } from './risk';

/**
 * The main scanner — the "yield brain".
 *
 * Takes a scan request (amount, stablecoin, chain, risk tolerance)
 * and returns ranked strategies.
 */
export async function scan(request: ScanRequest): Promise<ScanResult> {
  const { stablecoin, chain, maxRisk, minApy } = request;

  // 1. Fetch all relevant pools
  const pools = await fetchPoolsFor(stablecoin, chain);

  if (pools.length === 0) {
    return {
      request,
      strategies: [],
      scannedAt: new Date().toISOString(),
      poolsAnalyzed: 0,
      chainsScanned: [],
    };
  }

  // 2. Compose strategies from pools
  let strategies = composeStrategies(pools);

  // 3. Apply filters
  if (maxRisk !== undefined) {
    strategies = strategies.filter(s => s.risk.total <= maxRisk);
  }
  if (minApy !== undefined) {
    strategies = strategies.filter(s => s.netApy >= minApy);
  }

  // 4. Determine chains scanned
  const chains = [...new Set(pools.map(p => p.chain))];

  return {
    request,
    strategies,
    scannedAt: new Date().toISOString(),
    poolsAnalyzed: pools.length,
    chainsScanned: chains,
  };
}

/**
 * Quick scan across all stablecoins and chains — returns top N strategies.
 */
export async function scanAll(topN: number = 20): Promise<ScanResult> {
  const pools = await fetchAllPools();
  const strategies = composeStrategies(pools).slice(0, topN);
  const chains = [...new Set(pools.map(p => p.chain))];

  return {
    request: { amount: 0, stablecoin: 'ALL' },
    strategies,
    scannedAt: new Date().toISOString(),
    poolsAnalyzed: pools.length,
    chainsScanned: chains,
  };
}

/**
 * Formats a scan result as a human-readable table string.
 */
export function formatScanResult(result: ScanResult): string {
  const lines: string[] = [];

  lines.push('');
  lines.push('╔══════════════════════════════════════════════════════════════════════╗');
  lines.push('║              STABLECOIN YIELD SCANNER                               ║');
  lines.push('╚══════════════════════════════════════════════════════════════════════╝');
  lines.push('');

  if (result.request.stablecoin !== 'ALL') {
    const amountStr = result.request.amount > 0
      ? `$${result.request.amount.toLocaleString()}`
      : '';
    lines.push(`  Query: ${amountStr} ${result.request.stablecoin}${result.request.chain ? ` on ${result.request.chain}` : ' across all chains'}`);
  } else {
    lines.push('  Query: All stablecoins across all chains');
  }

  lines.push(`  Pools analyzed: ${result.poolsAnalyzed}`);
  lines.push(`  Chains: ${result.chainsScanned.join(', ')}`);
  lines.push(`  Scanned at: ${result.scannedAt}`);
  lines.push('');

  if (result.strategies.length === 0) {
    lines.push('  No strategies found matching your criteria.');
    return lines.join('\n');
  }

  // Table header
  lines.push('  ┌──────┬──────────────────────────────────────────┬──────────┬──────────┬───────┐');
  lines.push('  │ Rank │ Strategy                                 │ Net APY  │ Risk     │ Steps │');
  lines.push('  ├──────┼──────────────────────────────────────────┼──────────┼──────────┼───────┤');

  for (let i = 0; i < Math.min(result.strategies.length, 25); i++) {
    const s = result.strategies[i];
    const rank = String(i + 1).padStart(4);
    const name = truncate(s.name, 40).padEnd(40);
    const apy = `${s.netApy.toFixed(2)}%`.padStart(7);
    const risk = riskLabel(s.risk.total).padEnd(8);
    const steps = String(s.steps).padStart(3);

    lines.push(`  │ ${rank} │ ${name} │ ${apy}  │ ${risk} │ ${steps}   │`);
  }

  lines.push('  └──────┴──────────────────────────────────────────┴──────────┴──────────┴───────┘');
  lines.push('');

  // Show breakdown for top 3
  const top = result.strategies.slice(0, 3);
  for (let i = 0; i < top.length; i++) {
    const s = top[i];
    lines.push(`  ── #${i + 1} ${s.name} ──`);
    lines.push(`     ${s.description}`);
    lines.push(`     Chain: ${s.chain} | Risk: ${s.risk.total}/10 (${riskLabel(s.risk.total)})`);
    lines.push('     APY Breakdown:');
    for (const c of s.breakdown.components) {
      lines.push(`       • ${c.source}: ${c.apy.toFixed(2)}%`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function truncate(s: string, len: number): string {
  return s.length > len ? s.slice(0, len - 1) + '…' : s;
}
