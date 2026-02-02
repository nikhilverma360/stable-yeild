import { scan, scanAll, formatScanResult } from './scanner';
import { ScanRequest } from './types';

/**
 * CLI entry point for the stablecoin yield scanner.
 *
 * Usage:
 *   npx ts-node src/cli.ts scan USDC                     # scan USDC across all chains
 *   npx ts-node src/cli.ts scan USDC --chain Arbitrum     # scan USDC on Arbitrum
 *   npx ts-node src/cli.ts scan USDC --amount 10000       # scan with amount context
 *   npx ts-node src/cli.ts scan USDC --max-risk 5         # filter by max risk
 *   npx ts-node src/cli.ts scan-all                       # scan everything
 */

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    printUsage();
    process.exit(0);
  }

  const command = args[0];

  try {
    if (command === 'scan') {
      await handleScan(args.slice(1));
    } else if (command === 'scan-all') {
      await handleScanAll(args.slice(1));
    } else {
      console.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
    }
  } catch (err: any) {
    console.error(`\nError: ${err.message}`);
    if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED') {
      console.error('Could not connect to DeFiLlama API. Check your internet connection.');
    }
    process.exit(1);
  }
}

async function handleScan(args: string[]) {
  if (args.length === 0) {
    console.error('Please specify a stablecoin. Example: scan USDC');
    process.exit(1);
  }

  const stablecoin = args[0].toUpperCase();
  const chain = getFlag(args, '--chain');
  const amount = Number(getFlag(args, '--amount') || '0');
  const maxRisk = getFlag(args, '--max-risk') ? Number(getFlag(args, '--max-risk')) : undefined;
  const minApy = getFlag(args, '--min-apy') ? Number(getFlag(args, '--min-apy')) : undefined;

  console.log(`\nScanning for best ${stablecoin} yield${chain ? ` on ${chain}` : ' across all chains'}...`);
  console.log('Fetching data from DeFiLlama...\n');

  const request: ScanRequest = { amount, stablecoin, chain, maxRisk, minApy };
  const result = await scan(request);

  console.log(formatScanResult(result));
}

async function handleScanAll(args: string[]) {
  const topN = Number(getFlag(args, '--top') || '20');

  console.log('\nScanning all stablecoin yields across all chains...');
  console.log('Fetching data from DeFiLlama...\n');

  const result = await scanAll(topN);
  console.log(formatScanResult(result));
}

function getFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function printUsage() {
  console.log(`
Stablecoin Yield Scanner — find the best risk-adjusted stablecoin yield

Usage:
  npx ts-node src/cli.ts <command> [options]

Commands:
  scan <STABLECOIN>     Scan for best yield for a specific stablecoin
  scan-all              Scan all stablecoins across all chains

Options for 'scan':
  --chain <chain>       Filter by chain (Ethereum, Arbitrum, Base, etc.)
  --amount <number>     Your amount (for context in output)
  --max-risk <1-10>     Maximum risk score (1=safest, 10=riskiest)
  --min-apy <number>    Minimum APY percentage

Options for 'scan-all':
  --top <number>        Number of top strategies to show (default: 20)

Examples:
  npx ts-node src/cli.ts scan USDC
  npx ts-node src/cli.ts scan USDC --chain Arbitrum --amount 10000
  npx ts-node src/cli.ts scan USDT --max-risk 5
  npx ts-node src/cli.ts scan DAI --min-apy 5
  npx ts-node src/cli.ts scan-all --top 30
`);
}

main();
