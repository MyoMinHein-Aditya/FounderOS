import { test, expect } from '@playwright/test';

// The API is mocked, so these flows need only the frontend dev server.
const API = 'http://localhost:8000';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Trace-Id'
};

const founder = { id: 1, name: 'Fay Founder', email: 'founder@example.test', role: 'founder' };
const investor = { id: 2, name: 'Ivy Investor', email: 'investor@example.test', role: 'investor' };

async function mockApi(page, routes) {
  const posted = [];
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
    const key = `${request.method()} ${new URL(request.url()).pathname}`;
    if (request.method() !== 'GET') posted.push({ key, body: request.postDataJSON() });
    const body = key in routes ? routes[key] : [];
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return posted;
}

const signedIn = (page) => page.addInitScript(() => localStorage.setItem('token', 'e2e-token'));

test.describe('FounderOS critical flows', () => {
  test.use({ serviceWorkers: 'block' });

  test('founder signs in and lands on the dashboard', async ({ page }) => {
    await mockApi(page, {
      'POST /auth/login': { access_token: 'e2e-token' },
      'GET /auth/me': founder,
      'GET /dashboard/get_stats': {
        total_startups: 1, total_goals: 0, completed_goals: 0, total_tasks: 0, completed_tasks: 0,
        recent_stuff: [], todos: [], pending_goals_list: [], events_list: []
      }
    });
    await page.goto('/');
    await page.getByLabel('Email').fill('founder@example.test');
    await page.getByLabel('Password').fill('e2e-password');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Hey Fay Founder' })).toBeVisible();
  });

  test('founder creates a goal for a startup', async ({ page }) => {
    await signedIn(page);
    const posted = await mockApi(page, {
      'GET /auth/me': founder,
      'GET /startup/get_startups': [{ id: 4, name: 'Alpha' }, { id: 9, name: 'Beta' }],
      'POST /goal/create': { id: 1 }
    });
    await page.goto('/goal');
    await page.getByLabel('Startup', { exact: true }).selectOption('9');
    await page.getByLabel('Title').fill('Ship v1');
    await page.getByLabel('Description').fill('First release');
    await page.getByRole('button', { name: 'Create Goal' }).click();
    await expect(page.getByText('Goal created')).toBeVisible();
    expect(posted).toContainEqual({ key: 'POST /goal/create', body: { title: 'Ship v1', description: 'First release', startup_id: 9 } });
  });

  test('investor is kept out of founder pages and sees listings', async ({ page }) => {
    await signedIn(page);
    await mockApi(page, {
      'GET /auth/me': investor,
      'GET /investor/filters': { industries: [], stages: [] },
      'GET /investor/discover': {
        items: [{ id: 3, name: 'Gamma', revenue: null, funding_sought: null, is_watchlisted: false }],
        total: 1, page: 1, limit: 12, total_pages: 1
      }
    });
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/investor$/);
    await expect(page.getByRole('heading', { name: 'Gamma' })).toBeVisible();
  });

  test('no horizontal scroll on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await signedIn(page);
    await mockApi(page, { 'GET /auth/me': founder, 'GET /startup/get_startups': [{ id: 4, name: 'Alpha' }] });
    for (const path of ['/goal', '/startup', '/crm', '/ai']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    }
  });
});
