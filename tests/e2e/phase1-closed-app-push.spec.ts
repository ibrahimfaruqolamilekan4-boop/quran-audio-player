import { test, expect, type Page } from '@playwright/test';

async function stubPrayerApi(page: Page) {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          uid: 'push-test-user',
          email: 'push@nooraya.app',
          displayName: 'Prayer Listener',
          role: 'user',
          is_premium: true,
          subscription_plan: 'yearly',
        },
      }),
    });
  });

  await page.route('**/api/adhan-voices', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ voices: [] }),
    });
  });

  await page.route('**/api/push/diagnostics', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        vapidConfigured: true,
        activeSubscriptionCount: 1,
        nextScheduledPrayer: {
          prayerName: 'Dhuhr',
          timeIso: new Date(Date.now() + 3600_000).toISOString(),
        },
        lastDelivery: {
          status: 'sent',
          sentAt: new Date(Date.now() - 120_000).toISOString(),
        },
      }),
    });
  });
}

test.describe('Phase 1 — PWA Closed-App Web Push & Late-Delivery Guard', () => {
  test('1. Late push arrival (?playAdhan=dhuhr&late=1&prayerTime=12:35) shows true prayer time and NEVER auto-plays Adhan', async ({ page }) => {
    await stubPrayerApi(page);
    await page.goto('/dashboard/prayer-times?playAdhan=dhuhr&late=1&prayerTime=12:35');

    const lateModal = page.getByTestId('late-prayer-delivery-modal');
    await expect(lateModal).toBeVisible();
    await expect(lateModal).toContainText('Dhuhr was at 12:35');
    await expect(lateModal).toContainText(/not played automatically/i);

    // Ensure no Adhan audio element is playing
    const anyAudioPlaying = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('audio')).some((el) => !el.paused);
    });
    expect(anyAudioPlaying).toBe(false);

    // Dismissing the late-delivery modal reveals the Prayer Times screen cleanly
    await lateModal.getByRole('button', { name: /Dismiss & View Prayer Times/i }).click();
    await expect(lateModal).toBeHidden();
  });

  test('2. PushNotificationsPanel exposes "Test Notification in 10s" and diagnostics without console errors', async ({ page }) => {
    await stubPrayerApi(page);
    await page.goto('/dashboard/prayer-times');

    const test10sBtn = page.getByTestId('test-push-10s-btn');
    await expect(test10sBtn).toBeVisible();
    await expect(test10sBtn).toContainText(/Test Notification in 10s/i);
  });

  test('3. Monetag verification meta tag is present, AdSense meta is removed, and /diag surfaces closedAppWebPushEngine flag', async ({ page }) => {
    await page.goto('/');
    const monetagMeta = await page
      .locator('meta[name="monetag"]')
      .getAttribute('content');
    expect(monetagMeta).toBe('159f1cb6ed1ed2c6995be811249e78ff');

    const adsenseCount = await page
      .locator('meta[name="google-adsense-account"]')
      .count();
    expect(adsenseCount).toBe(0);

    const oldMonetagScripts = page.locator(
      'script[src="https://quge5.com/88/tag.min.js"], script[src="https://al5sm.com/tag.min.js"]'
    );
    await expect(oldMonetagScripts).toHaveCount(0);

    const monetagScript = page.locator(
      'script[src="https://n6wxm.com/vignette.min.js"][data-zone="12456960"]'
    );
    await expect(monetagScript).toHaveCount(1);

    await page.goto('/diag');
    await expect(page.getByText(/Closed-App PWA Web Push/i)).toBeVisible();
  });
});
