import { CountryRules } from '../types';

export const frRules: CountryRules = {
  baseRate: 13,      // €13/hour
  nightRate: 0.25,   // +25%
  sundayRate: 0.50,  // +50%
  nightStart: 21,    // 21:00
  nightEnd: 6,       // 06:00
};

