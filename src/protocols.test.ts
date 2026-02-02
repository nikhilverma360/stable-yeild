import { getProtocol, PROTOCOLS } from './protocols';

describe('Protocol Registry', () => {
  it('returns exact match for known protocols', () => {
    const aave = getProtocol('aave-v3');
    expect(aave).toBeDefined();
    expect(aave!.name).toBe('Aave V3');
    expect(aave!.tier).toBe('tier1');
    expect(aave!.audited).toBe(true);
  });

  it('returns undefined for unknown protocols', () => {
    const unknown = getProtocol('definitely-not-a-protocol-xyz');
    expect(unknown).toBeUndefined();
  });

  it('fuzzy matches protocol slugs', () => {
    const match = getProtocol('aave-v3-ethereum');
    expect(match).toBeDefined();
    expect(match!.name).toBe('Aave V3');
  });

  it('all protocols have required fields', () => {
    for (const [slug, proto] of Object.entries(PROTOCOLS)) {
      expect(proto.name).toBeTruthy();
      expect(proto.slug).toBe(slug);
      expect(['tier1', 'tier2', 'tier3', 'unknown']).toContain(proto.tier);
      expect(typeof proto.audited).toBe('boolean');
      expect(typeof proto.ageMonths).toBe('number');
      expect(['lending', 'dex', 'yield', 'liquid-staking', 'other']).toContain(proto.category);
      expect(Array.isArray(proto.composableWith)).toBe(true);
    }
  });

  it('has all major protocols', () => {
    const required = ['aave-v3', 'compound-v3', 'curve-dex', 'convex-finance', 'yearn-finance', 'pendle'];
    for (const slug of required) {
      expect(getProtocol(slug)).toBeDefined();
    }
  });
});
