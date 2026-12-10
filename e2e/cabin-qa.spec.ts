import { expect, test } from '@playwright/test';

test.describe('CabinQA E2E Suite', () => {
  test('renders nominal Bogotá telemetry with PASS status', async ({ page }) => {
    await page.route('https://air-quality-api.open-meteo.com/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ current: { pm2_5: 21.4 } }),
      })
    );

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Sin sensores validados/i })).toBeVisible();
    await expect(page.getByTestId('overall-status')).toHaveText('PASS');
    await expect(page.getByTestId('failed-count')).toHaveText('0 / 12');
  });

  test('injects HVAC stuck fault and detects QA-03 failures', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Fallo de respuesta HVAC/i }).click();
    await expect(page.getByTestId('overall-status')).toHaveText('FAIL');
    await expect(page.getByRole('cell', { name: 'QA-03' }).first()).toBeVisible();
  });

  test('switches city to Quito and persists audit run in localStorage', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Quito/i }).click();
    await expect(page.getByRole('heading', { name: /Quito/i })).toBeVisible();

    await page.getByRole('button', { name: /Guardar auditoría local/i }).click();
    await expect(page.getByTestId('audit-row').first()).toBeVisible();
  });
});
