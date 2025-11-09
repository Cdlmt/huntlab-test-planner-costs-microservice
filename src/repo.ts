import { Shift, CountryRules } from './types';
import { getRulesByCountry } from './rules';

/**
 * Simulated database for shifts
 * In real scenario, this would be actual Postgres queries
 */
const shiftsDb: Record<string, Shift[]> = {
  'site1-2025-10-20': [
    {
      id: 's1',
      employeeId: 'e1',
      start: '2025-10-25T22:00:00',
      end: '2025-10-26T06:00:00',
    },
    {
      id: 's2',
      employeeId: 'e2',
      start: '2025-10-26T10:00:00',
      end: '2025-10-26T18:00:00',
    },
  ],
};

/**
 * Request-scoped repository to avoid N+1 queries
 * This class caches country rules per request
 */
export class CostRepository {
  private ratesCache: Map<string, CountryRules | null> = new Map();

  /**
   * Get shifts for a specific site and week
   * Simulates: SELECT * FROM shifts WHERE site_id = ? AND week = ?
   */
  async getShiftsByWeek(siteId: string, week: string): Promise<Shift[]> {
    // Simulate DB latency
    await this.simulateLatency(50);
    
    const key = `${siteId}-${week}`;
    return shiftsDb[key] || [];
  }

  /**
   * Get rates for a country with caching to avoid N+1
   * BEFORE: called once per shift (N+1 pattern)
   * AFTER: cached at request level (1 query per request)
   */
  async getRates(country: string): Promise<CountryRules | null> {
    // Check cache first
    if (this.ratesCache.has(country)) {
      return this.ratesCache.get(country)!;
    }

    // Simulate DB latency
    await this.simulateLatency(30);
    
    // Fetch rules and cache them
    const rules = getRulesByCountry(country);
    this.ratesCache.set(country, rules);
    
    return rules;
  }

  /**
   * Simulate database latency for realistic testing
   */
  private async simulateLatency(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Factory function to create a new repository instance per request
 * This ensures the cache is scoped to a single request (serverless-safe)
 */
export function createRepository(): CostRepository {
  return new CostRepository();
}

