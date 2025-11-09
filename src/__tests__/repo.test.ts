import { createRepository } from '../repo';

describe('CostRepository', () => {
  describe('N+1 optimization', () => {
    it('should cache country rates to avoid N+1 queries', async () => {
      const repo = createRepository();

      // First call - should fetch from "database"
      const startTime1 = Date.now();
      const rates1 = await repo.getRates('ES');
      const duration1 = Date.now() - startTime1;

      // Second call - should return from cache (much faster)
      const startTime2 = Date.now();
      const rates2 = await repo.getRates('ES');
      const duration2 = Date.now() - startTime2;

      // Verify same rules returned
      expect(rates1).toEqual(rates2);
      expect(rates1?.baseRate).toBe(12);

      // Second call should be significantly faster (no simulated latency)
      expect(duration2).toBeLessThan(duration1 / 2);
    });

    it('should maintain separate cache per repository instance', async () => {
      const repo1 = createRepository();
      const repo2 = createRepository();

      await repo1.getRates('ES');

      // repo2 should have its own cache (request-scoped)
      const startTime = Date.now();
      await repo2.getRates('ES');
      const duration = Date.now() - startTime;

      // This should take time as it's a different instance
      expect(duration).toBeGreaterThan(20); // Simulated latency is 30ms
    });

    it('should return null for unsupported countries', async () => {
      const repo = createRepository();
      const rates = await repo.getRates('UNKNOWN');
      expect(rates).toBeNull();
    });
  });

  describe('getShiftsByWeek', () => {
    it('should return shifts for a given site and week', async () => {
      const repo = createRepository();
      const shifts = await repo.getShiftsByWeek('site1', '2025-10-20');

      expect(shifts).toHaveLength(2);
      expect(shifts[0].id).toBe('s1');
      expect(shifts[1].id).toBe('s2');
    });

    it('should return empty array for non-existent site/week', async () => {
      const repo = createRepository();
      const shifts = await repo.getShiftsByWeek('non-existent', '2025-01-01');

      expect(shifts).toEqual([]);
    });
  });
});

