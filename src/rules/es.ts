import { CountryRules } from '../types';

export const esRules: CountryRules = {
  baseRate: 12,      // €12/hour
  nightRate: 0.20,   // +20%
  sundayRate: 0.25,  // +25%
  nightStart: 22,    // 22:00
  nightEnd: 6,       // 06:00
};

