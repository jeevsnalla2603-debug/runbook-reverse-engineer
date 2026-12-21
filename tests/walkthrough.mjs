import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(15000)
  const button = name => page.getByRole('button', { name, exact: true })
  const link = name => page.getByRole('link', { name, exact: true })
  const home = 'http://127.0.0.1:3100'
  await page.goto(home, { waitUntil: 'networkidle' })
  await link('Inspect the five incidents').click()
  await page.getByRole('button', { name: /Generate runbook from/ }).click()
  await page.waitForURL('**/runbook')
  await button('Evidence').click()
  await page.getByRole('button', { name: /INC-001/ }).click()
  await page.getByText('View original timeline').click()
  await page.getByRole('searchbox').fill('no-such-check-xyz')
  await page.getByText('0 matching nodes').waitFor()
  await button('Reset').click()
  await button('Start drill').click()
  for (const step of [/Check pod health/, /Read crash logs/, /Check Redis connection count:/, /Scale down replicas/, /Reduce connection pool size/]) {
    await page.getByRole('button', { name: step }).click()
  }
  await page.getByRole('button', { name: /Run another drill/ }).waitFor()
  const download = page.waitForEvent('download')
  await button('↓ Export MD').click()
  assert.match((await download).suggestedFilename(), /checkout-api[.]md$/)

  assert.deepEqual(errors, [])
  console.log('Production walkthrough passed')
} finally {
  await browser.close()
}
