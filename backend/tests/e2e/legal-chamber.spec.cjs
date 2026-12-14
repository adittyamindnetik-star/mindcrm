'use strict';

const { test, expect } = require('@playwright/test');

const LEGAL_URL = process.env.MINDCRM_LEGAL_E2E_URL;
const demoEmail = role => `${role.toLowerCase()}@training.invalid`;

async function signIn(page, role = 'Owner') {
  test.skip(!LEGAL_URL, 'Set MINDCRM_LEGAL_E2E_URL to a disposable test or local legal.html URL.');
  await page.goto(LEGAL_URL);
  await page.locator(`#rolechips button[data-role="${role}"]`).click();
  await page.locator('#loginemail').fill(demoEmail(role));
  await page.locator('#loginpass').fill('training-only-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('#loginwrap')).toBeHidden();
  await expect(page.locator('#whoami')).toContainText(role);
}

test.describe('MindCRM Legal chamber UI smoke (local demo only)', () => {
  test('owner, junior and clerk can enter their selected demo workspace role', async ({ page }) => {
    for (const role of ['Owner', 'Junior', 'Clerk']) {
      await page.goto(LEGAL_URL || 'about:blank');
      test.skip(!LEGAL_URL, 'Set MINDCRM_LEGAL_E2E_URL to a disposable test or local legal.html URL.');
      await page.locator(`#rolechips button[data-role="${role}"]`).click();
      await page.locator('#loginemail').fill(demoEmail(role));
      await page.locator('#loginpass').fill('training-only-password');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page.locator('#whoami')).toContainText(role);
      await page.getByRole('button', { name: 'Sign out' }).click();
      await expect(page.locator('#loginwrap')).toBeVisible();
    }
  });

  test('One View opens a case drawer with its checklist and handler action', async ({ page }) => {
    await signIn(page);
    await page.locator('#nav button').filter({ hasText: 'One View' }).click();
    await expect(page.locator('#view')).toContainText('Everything, one view');
    await page.locator('#nav button').filter({ hasText: 'Cases' }).click();
    const firstCase = page.locator('#view table tr.clickable').first();
    await expect(firstCase).toBeVisible();
    await firstCase.click();
    await expect(page.locator('#drawerwrap')).toBeVisible();
    await expect(page.locator('#drawer')).toContainText('Document checklist');
    await expect(page.locator('#drawer')).toContainText('Take charge');
  });

  test('checklist state and take-charge prompt update the demo case activity', async ({ page }) => {
    await signIn(page);
    await page.locator('#nav button').filter({ hasText: 'Cases' }).click();
    await page.locator('#view table tr.clickable').first().click();
    const item = page.locator('#drawer input[type="checkbox"]').first();
    await expect(item).toBeVisible();
    await item.check();
    await page.once('dialog', dialog => dialog.accept('Junior — Tanvir'));
    await page.locator('#drawer button').filter({ hasText: 'Take charge' }).click();
    await expect(page.locator('#drawer')).toContainText('Junior — Tanvir');
  });

  test('notification composer opens without sending or launching an external provider', async ({ page }) => {
    await signIn(page);
    await page.locator('#nav button').filter({ hasText: 'Cases' }).click();
    await page.locator('#view table tr.clickable').first().click();
    await page.locator('#drawer button').filter({ hasText: 'Notify client' }).click();
    await expect(page.locator('#dlg2')).toBeVisible();
    await expect(page.locator('#notify-text')).toBeVisible();
    await expect(page.locator('#dlg2')).toContainText('Opens your WhatsApp / mail / SMS app');
    // Do not click the WhatsApp, Email or SMS anchors: this test must not send.
  });

  test('Diary and Reports open and expose their day/report controls', async ({ page }) => {
    await signIn(page);
    await page.locator('#nav button').filter({ hasText: 'Diary' }).click();
    await expect(page.locator('#view')).toContainText('Court diary');
    await expect(page.locator('#view')).toContainText('Print day list');
    await page.locator('#nav button').filter({ hasText: 'Reports' }).click();
    await expect(page.locator('#view')).toContainText('Report builder');
    await expect(page.locator('#view')).toContainText('Export CSV');
  });

  test('legacy UI register import reaches preview and is cancelled before confirmation', async ({ page }) => {
    await signIn(page);
    await page.locator('#nav button').filter({ hasText: 'Cases' }).click();
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('#view').getByRole('button', { name: /Import register \(CSV\)/ }).click();
    const chooser = await chooserPromise;
    await chooser.setFiles({
      name: 'fictional-preview.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('court,type,no,year,client,petitioner,respondent,next\nhigh_court,Writ Petition,999991,2026,Training client,Training client,Training respondent,20/12/2026\n'),
    });
    await expect(page.locator('#dlg2')).toBeVisible();
    await expect(page.locator('#dlg2')).toContainText('Import register — preview 1 case');
    await expect(page.locator('#dlg2')).toContainText('Unknown clients are created automatically');
    await page.locator('#dlg2 button').filter({ hasText: 'Cancel' }).click();
  });
});
