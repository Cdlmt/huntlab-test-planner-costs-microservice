import request from 'supertest';
import { app } from '../http';

describe('HTTP API', () => {
  describe('GET /v1/costs', () => {
    it('should return weekly costs for valid parameters', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          siteId: 'site1',
          week: '2025-10-20',
          country: 'ES',
          tz: 'Europe/Madrid',
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('totalCost');
      expect(response.body).toHaveProperty('breakdown');
      expect(response.body.siteId).toBe('site1');
      expect(response.body.country).toBe('ES');
      expect(response.body.breakdown).toHaveLength(2);
    });

    it('should return 400 for missing siteId', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          week: '2025-10-20',
          country: 'ES',
          tz: 'Europe/Madrid',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('siteId');
    });

    it('should return 400 for missing week', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          siteId: 'site1',
          country: 'ES',
          tz: 'Europe/Madrid',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('week');
    });

    it('should return 400 for invalid week format', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          siteId: 'site1',
          week: 'invalid-date',
          country: 'ES',
          tz: 'Europe/Madrid',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('week format');
    });

    it('should return 400 for invalid timezone', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          siteId: 'site1',
          week: '2025-10-20',
          country: 'ES',
          tz: 'Invalid/Timezone',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('timezone');
    });

    it('should return 400 for unsupported country', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          siteId: 'site1',
          week: '2025-10-20',
          country: 'UK',
          tz: 'Europe/London',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('country');
    });

    it('should handle case-insensitive country codes', async () => {
      const response = await request(app)
        .get('/v1/costs')
        .query({
          siteId: 'site1',
          week: '2025-10-20',
          country: 'es',
          tz: 'Europe/Madrid',
        });

      expect(response.status).toBe(200);
      expect(response.body.country).toBe('es');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body).toHaveProperty('timestamp');
    });
  });
});

