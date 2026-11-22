import { expect, login, seedEligibleTeam, test } from './fixtures';

test('lets staff check in participants after registration closes and revokes access immediately', async ({
  page,
  app,
}) => {
  await app.setDeadline('2000-01-01T00:00:00Z');
  await seedEligibleTeam(app.db);
  await app.db
    .prepare("UPDATE team SET number = 1, confirmed = 1 WHERE id = 'eligible-team'")
    .run();

  await page.goto('/checkin');
  await expect(page).toHaveURL(/\/login$/);
  await login(page, app.codes, 'checkin@example.test');
  await expect(page).toHaveURL(/\/checkin$/);
  await page.goto('/login');
  await expect(page).toHaveURL(/\/checkin$/);
  const navigation = page.getByRole('navigation', { name: 'Check-in navigation' });
  await expect(navigation.getByRole('link', { name: 'Check-in' })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Report' })).toHaveCount(0);
  await expect(navigation.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);

  const saving = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().includes('/_serverFn/'),
  );
  await page.getByRole('checkbox', { name: 'Mark Member as checked in', exact: true }).click();
  const mutation = await saving;
  const attendance = () =>
    app.db.prepare("SELECT attended FROM participant WHERE id = 'member'").first('attended');
  await expect.poll(attendance).toBe(1);

  app.expectedHttpErrors.add(404);
  expect((await page.goto('/admin'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  await app.setCheckinEmails('');
  await app.db.prepare("UPDATE participant SET attended = 0 WHERE id = 'member'").run();
  expect(await (await page.request.fetch(mutation)).text()).toContain('Forbidden');
  expect(await attendance()).toBe(0);
  expect((await page.goto('/checkin'))?.status()).toBe(404);
});
