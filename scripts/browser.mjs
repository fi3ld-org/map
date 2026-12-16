import { strict as assert } from 'node:assert';
import { chromium } from 'playwright';
import axe from 'axe-core';
import { serve } from './server.mjs';

const capture = process.argv.includes('--screenshot');
const errors = [];

async function checkAccessibility(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ content: axe.source });
  const errors = await page.evaluate(async () => {
    const { violations } = await window.axe.run();
    return violations.map(v => ({
      rule: v.id,
      failures: v.nodes.map(n => [n.target, n.failureSummary]),
    }));
  });
  assert.deepEqual(errors, [], 'axe found accessibility issues');
}

// Measure what Chromium actually drew, including the zoom transform and SVG endpoints.
async function checkDiagram(page, horizontal = true) {
  const issues = await page.evaluate(horizontal => {
    const issues = [];
    const viewport = document.getElementById('viewport').getBoundingClientRect();
    const nodes = [...document.querySelectorAll('.node')];
    const boxes = new Map(nodes.map(node => [node.dataset.id, node.getBoundingClientRect()]));
    const paths = [...document.querySelectorAll('#links path')];
    if (paths.length !== nodes.length - 1) issues.push('Incorrect edge count');
    if (document.body.scrollWidth > innerWidth) issues.push('Page overflows horizontally');
    for (const [id, a] of boxes) {
      if (a.x < viewport.x || a.y < viewport.y || a.right > viewport.right || a.bottom > viewport.bottom) {
        issues.push(id + ' outside viewport');
      }
      for (const [other, b] of boxes) {
        if (id !== other && a.right > b.x && b.right > a.x && a.bottom > b.y && b.bottom > a.y) {
          issues.push(id + ' overlaps ' + other);
        }
      }
    }
    for (const path of paths) {
      const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM());
      const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM());
      const from = boxes.get(path.dataset.source);
      const to = boxes.get(path.dataset.target);
      const delta = horizontal
        ? [start.x - from.right, start.y - from.y - from.height / 2, end.x - to.x, end.y - to.y - to.height / 2]
        : [start.y - from.bottom, start.x - from.x - from.width / 2, end.y - to.y, end.x - to.x - to.width / 2];
      if (delta.some(d => Math.abs(d) > .5)) issues.push('Connector detached at ' + path.dataset.target);
    }
    return issues;
  }, horizontal);
  assert.deepEqual(issues, []);
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const count = page => page.locator('.node').count();
const focused = page => page.evaluate(() => document.activeElement.dataset.id);

async function panAtInitialZoom(page, touch = false) {
  const view = page.locator('#viewport');
  const area = await view.boundingBox();
  const world = page.locator('#world');
  const start = await world.boundingBox();
  const zoom = await page.locator('#zoom').innerText();
  const x = Math.round(area.x + 40);
  const y = Math.round(area.y + 32);
  const dx = 95;
  const dy = 72;

  if (touch) {
    // A real Chromium touch sequence exercises hit testing, capture and browser scrolling.
    const session = await page.context().newCDPSession(page);
    const send = (type, offset = 0) => session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' || type === 'touchCancel' ? []
        : [{ x: x + dx * offset, y: y + dy * offset, id: 1 }],
    });
    await send('touchStart');
    await send('touchCancel');
    assert.equal(await view.evaluate(el => el.classList.contains('dragging')), false);
    await send('touchStart');
    await send('touchMove', .5);
    await send('touchMove', 1);
    await send('touchEnd');
    await session.detach();
    assert.equal(await page.evaluate(() => scrollY), 0);
  } else {
    await button(page, 'Leaves').focus();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
    await page.mouse.move(x, y);
    assert.equal(await focused(page), 'root', 'dragging keeps node focus');
  }

  const moved = await world.boundingBox();
  assert.ok(Math.abs(moved.x - start.x - dx) < 1 && Math.abs(moved.y - start.y - dy) < 1,
    'empty background pans both axes at the initial scale');
  assert.equal(await view.evaluate(el => el.classList.contains('dragging')), false);
  assert.equal(await page.locator('#zoom').innerText(), zoom);
  assert.equal(await page.locator('#name').textContent(), 'Ginkgo');

  if (touch) {
    await button(page, 'Fit to view').tap();
  } else {
    await page.keyboard.press('End');
    assert.equal(await focused(page), 'yew');
    const target = await button(page, 'English yew').boundingBox();
    assert.ok(target.x + target.width <= area.x + area.width &&
      target.y + target.height < area.y + area.height - 60, 'focus reveals nodes after panning');
    await view.focus();
    const before = await world.boundingBox();
    await page.keyboard.press('ArrowDown');
    assert.equal(Math.round((await world.boundingBox()).y - before.y), -40);
    await page.keyboard.press('0');
  }
  const fitted = await world.boundingBox();
  assert.ok(Math.abs(fitted.x - start.x) < 1 && Math.abs(fitted.y - start.y) < 1,
    'Fit to view recenters both axes');
  await checkDiagram(page);
}

async function desktop(page) {
  assert.equal(await count(page), 10);
  await checkDiagram(page);
  await checkAccessibility(page);
  if (capture) await page.screenshot({ path: 'docs/preview.png' });
  await panAtInitialZoom(page);

  const root = button(page, 'Leaves');
  const fans = button(page, 'Fan-shaped');
  await fans.click();
  assert.equal(await count(page), 8);
  assert.equal(await fans.getAttribute('aria-expanded'), 'false');
  await root.click();
  assert.equal(await count(page), 1);
  await root.press('Enter');
  assert.equal(await count(page), 8, 'closing the root keeps nested collapse state');
  await root.press('ArrowRight');
  assert.equal(await focused(page), 'fans');
  await fans.press('ArrowRight');
  assert.equal(await focused(page), 'ginkgo');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#name').textContent(), 'Fan palm');
  await page.keyboard.press('Home');
  assert.equal(await focused(page), 'root');
  await page.keyboard.press('End');
  assert.equal(await focused(page), 'yew');

  await button(page, 'Collapse all').click();
  assert.equal(await count(page), 4);
  await page.keyboard.press('/');
  const input = page.getByRole('combobox');
  await input.fill('nomatch');
  assert.equal(await page.getByRole('option').textContent(), 'No matching trees');
  await input.fill('quercus');
  await checkAccessibility(page);
  await input.press('Enter');
  assert.equal(await focused(page), 'oak');
  assert.equal(await count(page), 6, 'search opens only the branch containing the selection');
  assert.equal(await button(page, 'English oak').getAttribute('aria-current'), 'true');
  await button(page, 'Expand all').click();
  await button(page, 'Vertical').click();
  assert.equal(await button(page, 'Vertical').getAttribute('aria-pressed'), 'true');
  await checkDiagram(page, false);
  await root.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  assert.equal(await focused(page), 'lobes');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#name').textContent(), 'Red maple');
  await button(page, 'Next specimen').click();
  assert.equal(await page.locator('#name').textContent(), 'Scots pine');
  await button(page, 'Previous specimen').click();
  await page.mouse.move(0, 0);
  if (capture) await page.screenshot({ path: 'docs/vertical.png' });

  await button(page, 'Horizontal').click();
  await button(page, 'Keyboard shortcuts').click();
  assert.equal(await page.getByRole('dialog').isVisible(), true);
  await checkAccessibility(page);
  await page.getByRole('checkbox').uncheck();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').isVisible(), false);
  await page.keyboard.press('/');
  assert.equal(await input.getAttribute('aria-expanded'), 'false');
  await button(page, 'Keyboard shortcuts').click();
  await page.getByRole('checkbox').check();
  await button(page, 'Close shortcuts').click();
  await button(page, 'Zoom in').click();
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  const viewport = page.locator('#viewport');
  const area = await viewport.boundingBox();
  const before = await viewport.evaluate(el => el.scrollLeft);
  await page.mouse.move(area.x + 40, area.y + 20);
  await page.mouse.down();
  await page.mouse.move(area.x + 120, area.y + 20, { steps: 6 });
  await page.mouse.up();
  assert.ok(await viewport.evaluate(el => el.scrollLeft) < before, 'dragging the canvas pans it');
  await button(page, 'Actual size').click();
  assert.equal(await page.locator('#zoom').innerText(), '100%');
  await button(page, 'Zoom out').click();
  assert.equal(await page.locator('#zoom').innerText(), '85%');
  await page.keyboard.press('0');
  await checkDiagram(page);
  await input.focus();
  await input.press('ArrowDown');
  await input.press('Enter');
  assert.equal(await focused(page), 'palm');
  await input.focus();
  await input.press('Escape');
  assert.equal(await input.getAttribute('aria-expanded'), 'false');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await fans.click();
  await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running'));
  await checkDiagram(page);

  await page.goto(new URL('/simple', page.url()).href);
  const design = button(page, 'Design');
  await design.click();
  assert.equal(await design.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#tree span').count(), 1);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#tree span').count(), 3);
  await checkAccessibility(page);
}

async function mobile(page) {
  await checkDiagram(page);
  await checkAccessibility(page);
  if (capture) await page.screenshot({ path: 'docs/mobile.png', fullPage: true });
  await panAtInitialZoom(page, true);
  await button(page, 'English yew').tap();
  assert.equal(await page.locator('#name').textContent(), 'English yew');
  await button(page, 'Next specimen').tap();
  assert.equal(await page.locator('#name').textContent(), 'Ginkgo');
  await button(page, 'Needles').tap();
  assert.equal(await count(page), 8);
  await page.getByRole('combobox').tap();
  await page.getByRole('combobox').fill('pine');
  await page.getByRole('option').tap();
  assert.equal(await page.locator('#name').textContent(), 'Scots pine');
  await button(page, 'Vertical').tap();
  await button(page, 'Fit to view').tap();
  await checkDiagram(page, false);
  await button(page, 'Horizontal').tap();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForFunction(() => document.getElementById('world').getBoundingClientRect().width <= 320);
  await checkDiagram(page);
}

const server = await serve();
let browser;
try {
  browser = await chromium.launch();
  for (const [width, height, run] of [[1440, 900, desktop], [390, 844, mobile]]) {
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: run === mobile, isMobile: run === mobile,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => errors.push(request.url()));
    page.on('response', response => {
      if (!response.ok() || !response.url().startsWith(server.url + '/')) errors.push(response.url());
    });
    await page.goto(server.url);
    await page.locator('.node').first().waitFor();
    await run(page);
    await page.close();
    console.log(`Passed ${run.name} interactions, geometry and accessibility`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
