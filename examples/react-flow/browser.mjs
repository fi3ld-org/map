import { chromium } from 'playwright';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const browser = await chromium.launch();
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
try {
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 1120, height: 550 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(server.resolvedUrls.local[0]);
  const button = (name) => page.getByRole('button', { name });
  const result = page.getByText('Offline sync', { exact: true });
  await button(/Engineering/).waitFor();
  assert.equal(await result.count(), 0);
  await button(/Find/).click();
  await result.waitFor();
  await page.waitForFunction(() => {
    const rect = document.querySelector('.match')?.getBoundingClientRect();
    return (
      document.querySelector('.react-flow__node')?.getBoundingClientRect().left > 20 &&
      rect &&
      rect.right > 0 &&
      rect.right <= innerWidth &&
      rect.top > 0 &&
      document.querySelectorAll('.react-flow__edge-path').length === 6
    );
  });
  assert.equal(await page.getByText('API changes').count(), 0);
  assert.equal(await page.getByText('Mobile layout').count(), 0);
  if (process.argv.includes('--capture'))
    await page.screenshot({ path: '../../docs/react-flow.png' });
  await button(/Clear result/).click();
  await result.waitFor({ state: 'hidden' });
  await button(/Engineering/).press('Enter');
  await button(/Web/).press('Space');
  await result.waitFor();
  assert.equal(await page.getByText('Mobile layout').count(), 1);
  assert.deepEqual(errors, []);
  console.log(
    'React Flow rendered the reveal path, restored the fold and expanded with the keyboard.',
  );
} finally {
  await browser.close();
  await server.close();
}
