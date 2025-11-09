import { CountryRules } from '../types';
import { esRules } from './es';
import { frRules } from './fr';

const rulesMap: Record<string, CountryRules> = {
  ES: esRules,
  FR: frRules,
};

export function getRulesByCountry(country: string): CountryRules | null {
  return rulesMap[country.toUpperCase()] || null;
}

