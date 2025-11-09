import { DateTime, Interval } from 'luxon';
import { Shift, CountryRules, CostBreakdown, WeeklyCostResult } from './types';

/**
 * Check if a given minute in the shift falls within night hours
 * Night hours can wrap around midnight (e.g., 22:00 to 06:00)
 */
function isNightMinute(dt: DateTime, rules: CountryRules): boolean {
  const hour = dt.hour;
  
  if (rules.nightStart < rules.nightEnd) {
    // Normal case: e.g., 01:00 to 06:00
    return hour >= rules.nightStart && hour < rules.nightEnd;
  } else {
    // Wrap around midnight: e.g., 22:00 to 06:00
    return hour >= rules.nightStart || hour < rules.nightEnd;
  }
}

/**
 * Check if a given DateTime is a Sunday
 */
function isSunday(dt: DateTime): boolean {
  return dt.weekday === 7; // Luxon: 1=Monday, 7=Sunday
}

/**
 * Compute cost for a single shift with proper timezone handling and pro-rata calculations
 */
export function computeShiftCost(
  shift: Shift,
  rules: CountryRules,
  timezone: string
): CostBreakdown {
  // Parse shift times in the provided timezone
  const startDt = DateTime.fromISO(shift.start, { zone: timezone });
  const endDt = DateTime.fromISO(shift.end, { zone: timezone });

  if (!startDt.isValid || !endDt.isValid) {
    throw new Error(`Invalid shift times for shift ${shift.id}`);
  }

  // Create interval and calculate total duration
  const interval = Interval.fromDateTimes(startDt, endDt);
  const totalMinutes = interval.length('minutes');

  // Track minutes in each category
  let baseMinutes = 0;
  let nightMinutes = 0;
  let sundayMinutes = 0;
  let nightAndSundayMinutes = 0;

  // Iterate minute by minute through the shift
  let current = startDt;
  while (current < endDt) {
    const isNight = isNightMinute(current, rules);
    const isSun = isSunday(current);

    if (isNight && isSun) {
      nightAndSundayMinutes++;
    } else if (isNight) {
      nightMinutes++;
    } else if (isSun) {
      sundayMinutes++;
    } else {
      baseMinutes++;
    }

    current = current.plus({ minutes: 1 });
  }

  // Calculate cost with cumulative bonuses
  const baseRatePerMinute = rules.baseRate / 60;
  
  const baseCost = baseMinutes * baseRatePerMinute;
  const nightCost = nightMinutes * baseRatePerMinute * (1 + rules.nightRate);
  const sundayCost = sundayMinutes * baseRatePerMinute * (1 + rules.sundayRate);
  const nightAndSundayCost = nightAndSundayMinutes * baseRatePerMinute * (1 + rules.nightRate + rules.sundayRate);

  const totalCost = baseCost + nightCost + sundayCost + nightAndSundayCost;

  return {
    shiftId: shift.id,
    employeeId: shift.employeeId,
    totalMinutes,
    baseMinutes,
    nightMinutes,
    sundayMinutes,
    nightAndSundayMinutes,
    cost: Math.round(totalCost * 100) / 100, // Round to 2 decimals
  };
}

/**
 * Compute weekly cost for all shifts with timezone-aware calculations
 */
export function computeWeeklyCost(
  shifts: Shift[],
  rules: CountryRules,
  timezone: string,
  siteId: string,
  week: string,
  country: string
): WeeklyCostResult {
  const breakdown = shifts.map(shift => computeShiftCost(shift, rules, timezone));
  const totalCost = breakdown.reduce((sum, item) => sum + item.cost, 0);

  return {
    siteId,
    week,
    country,
    totalCost: Math.round(totalCost * 100) / 100,
    breakdown,
  };
}

