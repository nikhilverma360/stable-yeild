import http from 'http';
import { scan, scanAll } from './scanner';
import { ScanRequest } from './types';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

/**
 * Lightweight HTTP API server (no Express dependency).
 *
 * Endpoints:
 *   GET /scan?stablecoin=USDC&chain=Arbitrum&amount=10000&maxRisk=5&minApy=3
 *   GET /scan-all?top=20
 *   GET /health
 */
export function startServer(port: number = PORT): http.Server {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://localhost:${port}`);
    const path = url.pathname;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      if (path === '/health') {
        res.writeHead(200);
        res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
        return;
      }

      if (path === '/scan') {
        const stablecoin = url.searchParams.get('stablecoin');
        if (!stablecoin) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: 'Missing required parameter: stablecoin' }));
          return;
        }

        const request: ScanRequest = {
          stablecoin: stablecoin.toUpperCase(),
          amount: Number(url.searchParams.get('amount') || '0'),
          chain: url.searchParams.get('chain') || undefined,
          maxRisk: url.searchParams.get('maxRisk') ? Number(url.searchParams.get('maxRisk')) : undefined,
          minApy: url.searchParams.get('minApy') ? Number(url.searchParams.get('minApy')) : undefined,
        };

        const result = await scan(request);
        res.writeHead(200);
        res.end(JSON.stringify(result, null, 2));
        return;
      }

      if (path === '/scan-all') {
        const topN = Number(url.searchParams.get('top') || '20');
        const result = await scanAll(topN);
        res.writeHead(200);
        res.end(JSON.stringify(result, null, 2));
        return;
      }

      // 404
      res.writeHead(404);
      res.end(JSON.stringify({
        error: 'Not found',
        endpoints: [
          'GET /scan?stablecoin=USDC&chain=Arbitrum&amount=10000',
          'GET /scan-all?top=20',
          'GET /health',
        ],
      }));
    } catch (err: any) {
      console.error('API error:', err);
      res.writeHead(500);
      res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
    }
  });

  server.listen(port, () => {
    console.log(`\nStablecoin Yield Scanner API running on http://localhost:${port}`);
    console.log('\nEndpoints:');
    console.log(`  GET http://localhost:${port}/scan?stablecoin=USDC`);
    console.log(`  GET http://localhost:${port}/scan?stablecoin=USDC&chain=Arbitrum&amount=10000`);
    console.log(`  GET http://localhost:${port}/scan-all?top=20`);
    console.log(`  GET http://localhost:${port}/health`);
  });

  return server;
}

// Run directly
if (require.main === module) {
  startServer();
}
