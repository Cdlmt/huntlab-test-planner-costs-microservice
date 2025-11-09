export interface Shift {
  id: string;
  employeeId: string;
  start: string; // ISO 8601 string
  end: string;   // ISO 8601 string
}

export interface CountryRules {
  baseRate: number;
  nightRate: number;
  sundayRate: number;
  nightStart: number; // hour (0-23)
  nightEnd: number;   // hour (0-23)
}

export interface CostBreakdown {
  shiftId: string;
  employeeId: string;
  totalMinutes: number;
  baseMinutes: number;
  nightMinutes: number;
  sundayMinutes: number;
  nightAndSundayMinutes: number;
  cost: number;
}

export interface WeeklyCostResult {
  siteId: string;
  week: string;
  country: string;
  totalCost: number;
  breakdown: CostBreakdown[];
}

