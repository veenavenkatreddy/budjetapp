const request = require('supertest');
const app = require('./app');

describe('App', () => {
  test('GET / should return welcome message', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
    expect(res.body.message).toBe('Welcome to Grocery Budget App API');
  });

  test('GET /404 should return 404 error', async () => {
    const res = await request(app).get('/404');
    expect(res.statusCode).toBe(404);
  });
});