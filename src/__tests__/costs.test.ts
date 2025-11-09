import { computeShiftCost, computeWeeklyCost } from '../costs';
import { Shift, CountryRules } from '../types';
import { esRules } from '../rules/es';
import { frRules } from '../rules/fr';

describe('Cost Calculation', () => {
  describe('computeShiftCost - Spain DST night shift', () => {
    /**
     * Critical test: Night shift crossing midnight + Sunday + DST
     * 2025-10-25T22:00 → 2025-10-26T06:00 (Europe/Madrid)
     * DST transition happens on 2025-10-26 at 03:00 → 02:00 (clock goes back)
     * 
     * Expected breakdown:
     * - 22:00-24:00 (Saturday): 2h = 120 min night, weekday
     * - 00:00-03:00 (Sunday before DST): 3h = 180 min night + sunday
     * - 02:00-06:00 (Sunday after DST, 1h gained): 4h = 240 min night + sunday
     * Total: 9 hours = 540 minutes (due to DST gain)
     */
    it('should correctly calculate cost for night shift crossing midnight, Sunday, and DST', () => {
      const shift: Shift = {
        id: 's1',
        employeeId: 'e1',
        start: '2025-10-25T22:00:00',
        end: '2025-10-26T06:00:00',
      };

      const result = computeShiftCost(shift, esRules, 'Europe/Madrid');

      // Verify minute breakdown
      expect(result.totalMinutes).toBe(540); // 9 hours due to DST
      expect(result.baseMinutes).toBe(0); // All minutes are either night, sunday, or both
      expect(result.nightMinutes).toBe(120); // 22:00-00:00 Saturday night
      expect(result.sundayMinutes).toBe(0); // No minutes that are sunday-only (non-night)
      expect(result.nightAndSundayMinutes).toBe(420); // 00:00-06:00 Sunday night (7h with DST)

      // Cost calculation:
      // Base rate: €12/h = €0.20/min
      // Night only (120 min): 120 * 0.20 * 1.20 = €28.80
      // Night + Sunday (420 min): 420 * 0.20 * (1 + 0.20 + 0.25) = 420 * 0.20 * 1.45 = €121.80
      // Total: €150.60
      const expectedCost = 
        (120 * (esRules.baseRate / 60) * (1 + esRules.nightRate)) +
        (420 * (esRules.baseRate / 60) * (1 + esRules.nightRate + esRules.sundayRate));
      
      expect(result.cost).toBeCloseTo(expectedCost, 2);
      expect(result.cost).toBeCloseTo(150.60, 2);
    });
  });

  describe('computeShiftCost - Pro-rata Sunday calculation', () => {
    /**
     * Test: Shift spanning Saturday night into Sunday morning
     * Ensures Sunday bonus is applied ONLY to Sunday minutes
     */
    it('should apply Sunday rate pro-rata only to Sunday minutes', () => {
      const shift: Shift = {
        id: 's2',
        employeeId: 'e2',
        start: '2025-10-25T23:00:00', // Saturday 23:00
        end: '2025-10-26T03:00:00',   // Sunday 03:00 (before DST in Madrid)
      };

      const result = computeShiftCost(shift, esRules, 'Europe/Madrid');

      // Before midnight (Saturday): 1h = 60 min night only
      // After midnight (Sunday): 3h = 180 min night + sunday
      expect(result.nightMinutes).toBe(60); // Saturday night portion
      expect(result.nightAndSundayMinutes).toBe(180); // Sunday night portion
      expect(result.sundayMinutes).toBe(0); // No daytime Sunday minutes
      expect(result.baseMinutes).toBe(0);

      // Cost breakdown:
      // Night only (60 min): 60 * 0.20 * 1.20 = €14.40
      // Night + Sunday (180 min): 180 * 0.20 * 1.45 = €52.20
      // Total: €66.60
      expect(result.cost).toBeCloseTo(66.60, 2);
    });

    /**
     * Test: Regular Sunday day shift (no night hours)
     */
    it('should apply Sunday rate for daytime Sunday shift', () => {
      const shift: Shift = {
        id: 's3',
        employeeId: 'e3',
        start: '2025-10-26T10:00:00', // Sunday 10:00
        end: '2025-10-26T18:00:00',   // Sunday 18:00
      };

      const result = computeShiftCost(shift, esRules, 'Europe/Madrid');

      // All 8 hours are Sunday daytime (not night)
      expect(result.totalMinutes).toBe(480);
      expect(result.sundayMinutes).toBe(480);
      expect(result.nightMinutes).toBe(0);
      expect(result.nightAndSundayMinutes).toBe(0);
      expect(result.baseMinutes).toBe(0);

      // Cost: 480 * 0.20 * 1.25 = €120.00
      const expectedCost = 480 * (esRules.baseRate / 60) * (1 + esRules.sundayRate);
      expect(result.cost).toBeCloseTo(expectedCost, 2);
      expect(result.cost).toBeCloseTo(120.00, 2);
    });
  });

  describe('computeShiftCost - Regular weekday shift', () => {
    it('should calculate cost for regular weekday daytime shift with no bonuses', () => {
      const shift: Shift = {
        id: 's4',
        employeeId: 'e4',
        start: '2025-10-27T09:00:00', // Monday 09:00
        end: '2025-10-27T17:00:00',   // Monday 17:00
      };

      const result = computeShiftCost(shift, esRules, 'Europe/Madrid');

      expect(result.totalMinutes).toBe(480);
      expect(result.baseMinutes).toBe(480); // All base rate
      expect(result.nightMinutes).toBe(0);
      expect(result.sundayMinutes).toBe(0);
      expect(result.nightAndSundayMinutes).toBe(0);

      // Cost: 480 * 0.20 * 1.00 = €96.00
      expect(result.cost).toBeCloseTo(96.00, 2);
    });
  });

  describe('computeShiftCost - France rules', () => {
    it('should apply French rates correctly', () => {
      const shift: Shift = {
        id: 's5',
        employeeId: 'e5',
        start: '2025-10-26T10:00:00', // Sunday 10:00
        end: '2025-10-26T18:00:00',   // Sunday 18:00
      };

      const result = computeShiftCost(shift, frRules, 'Europe/Paris');

      expect(result.totalMinutes).toBe(480);
      expect(result.sundayMinutes).toBe(480);

      // France: base €13/h, Sunday +50%
      // Cost: 480 * (13/60) * 1.50 = €156.00
      const expectedCost = 480 * (frRules.baseRate / 60) * (1 + frRules.sundayRate);
      expect(result.cost).toBeCloseTo(expectedCost, 2);
      expect(result.cost).toBeCloseTo(156.00, 2);
    });
  });

  describe('computeWeeklyCost - Integration', () => {
    it('should calculate total weekly cost for multiple shifts', () => {
      const shifts: Shift[] = [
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
      ];

      const result = computeWeeklyCost(
        shifts,
        esRules,
        'Europe/Madrid',
        'site1',
        '2025-10-20',
        'ES'
      );

      expect(result.siteId).toBe('site1');
      expect(result.week).toBe('2025-10-20');
      expect(result.country).toBe('ES');
      expect(result.breakdown).toHaveLength(2);

      // Total should be sum of individual shift costs
      const expectedTotal = result.breakdown.reduce((sum, b) => sum + b.cost, 0);
      expect(result.totalCost).toBeCloseTo(expectedTotal, 2);

      // s1: €150.60 + s2: €120.00 = €270.60
      expect(result.totalCost).toBeCloseTo(270.60, 2);
    });
  });

  describe('Edge cases', () => {
    it('should throw error for invalid shift times', () => {
      const invalidShift: Shift = {
        id: 's6',
        employeeId: 'e6',
        start: 'invalid-date',
        end: '2025-10-26T18:00:00',
      };

      expect(() => {
        computeShiftCost(invalidShift, esRules, 'Europe/Madrid');
      }).toThrow('Invalid shift times');
    });

    it('should handle shifts at exact night boundaries', () => {
      const shift: Shift = {
        id: 's7',
        employeeId: 'e7',
        start: '2025-10-27T22:00:00', // Exactly at night start
        end: '2025-10-28T06:00:00',   // Exactly at night end
      };

      const result = computeShiftCost(shift, esRules, 'Europe/Madrid');

      // All 8 hours should be night (480 minutes)
      expect(result.nightMinutes + result.nightAndSundayMinutes).toBe(480);
    });
  });
});

