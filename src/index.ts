/**
 * Stablecoin Yield Intelligence System
 *
 * Public API — import this module to use the scanner programmatically.
 */

export { scan, scanAll, formatScanResult } from './scanner';
export { fetchAllPools, fetchPoolsFor, groupByProtocol, groupByChain } from './indexer';
export { composeStrategies } from './composer';
export { scorePool, scoreStrategy, riskLabel } from './risk';
export { getProtocol, PROTOCOLS } from './protocols';
export * from './types';
