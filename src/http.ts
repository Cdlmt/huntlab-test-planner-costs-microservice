import express, { Request, Response, NextFunction } from 'express';
import { DateTime } from 'luxon';
import { createRepository } from './repo';
import { computeWeeklyCost } from './costs';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

/**
 * Validate query parameters
 */
function validateCostQuery(req: Request, res: Response, next: NextFunction): void {
  const { siteId, week, country, tz } = req.query;

  // Check required parameters
  if (!siteId || typeof siteId !== 'string') {
    res.status(400).json({ error: 'Missing or invalid siteId parameter' });
    return;
  }

  if (!week || typeof week !== 'string') {
    res.status(400).json({ error: 'Missing or invalid week parameter' });
    return;
  }

  if (!country || typeof country !== 'string') {
    res.status(400).json({ error: 'Missing or invalid country parameter' });
    return;
  }

  if (!tz || typeof tz !== 'string') {
    res.status(400).json({ error: 'Missing or invalid tz parameter' });
    return;
  }

  // Validate week format (YYYY-MM-DD)
  const weekDate = DateTime.fromISO(week);
  if (!weekDate.isValid) {
    res.status(400).json({ error: 'Invalid week format. Expected YYYY-MM-DD' });
    return;
  }

  // Validate timezone
  if (!DateTime.local().setZone(tz).isValid) {
    res.status(400).json({ error: 'Invalid timezone' });
    return;
  }

  // Validate country (basic check)
  const validCountries = ['ES', 'FR'];
  if (!validCountries.includes(country.toUpperCase())) {
    res.status(400).json({ error: `Unsupported country. Valid: ${validCountries.join(', ')}` });
    return;
  }

  next();
}

/**
 * GET /v1/costs
 * Calculate weekly costs for a site
 */
app.get('/v1/costs', validateCostQuery, async (req: Request, res: Response) => {
  try {
    const { siteId, week, country, tz } = req.query as {
      siteId: string;
      week: string;
      country: string;
      tz: string;
    };

    // Create request-scoped repository (avoids N+1)
    const repo = createRepository();

    // Fetch shifts and rates
    const shifts = await repo.getShiftsByWeek(siteId, week);
    const rules = await repo.getRates(country);

    if (!rules) {
      res.status(400).json({ error: `No rules found for country: ${country}` });
      return;
    }

    // Compute costs
    const result = computeWeeklyCost(shifts, rules, tz, siteId, week, country);

    res.json(result);
  } catch (error) {
    console.error('Error computing costs:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Health check endpoint
 */
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * Start server (only if running directly, not in tests)
 */
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Planner costs microservice listening on port ${PORT}`);
  });
}

export { app };

