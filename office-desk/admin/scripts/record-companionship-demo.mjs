import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '../../docs/demo');
const recordingDir = path.join(root, 'recordings');
const screenshotDir = path.join(root, 'screenshots');

await mkdir(recordingDir, { recursive: true });
await mkdir(screenshotDir, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({
  recordVideo: {
    dir: recordingDir,
    size: { height: 900, width: 1440 },
  },
  viewport: { height: 900, width: 1440 },
});

const page = await context.newPage();
const video = page.video();
const future = new Date();

future.setDate(future.getDate() + 21);
future.setHours(10, 0, 0, 0);

const date = future.toISOString().slice(0, 10);
const email = `demo.${Date.now()}@example.invalid`;

try {
  await page.goto('http://127.0.0.1:9000/booking.html', {
    waitUntil: 'networkidle',
  });
  await page.locator('.svc').first().click();
  await page.locator('#date').fill(date);
  await page.locator('#time').fill('10:00');
  await page.locator('#name').fill('家属王先生');
  await page.locator('#elder').fill('李奶奶');
  await page.locator('#community').fill('幸福社区');
  await page.locator('#phone').fill('13800000000');
  await page.locator('#email').fill(email);
  await page.locator('#submit').click();
  await page.locator('.msg.ok').waitFor({ timeout: 20_000 });
  await page.waitForTimeout(1500);

  const familyResult = (await page.locator('#msg').innerText()).trim();
  const match = familyResult.match(/订单号：([^\s]+)/u);

  if (!match?.[1]) {
    throw new Error(`未能从家属端结果读取订单号：${familyResult}`);
  }

  const orderNo = match[1];
  await page.screenshot({
    fullPage: true,
    path: path.join(screenshotDir, '01-family-created-order.png'),
  });

  await page.goto('http://127.0.0.1:5666/auth/login', {
    waitUntil: 'networkidle',
  });
  await page.getByPlaceholder('请输入用户名').fill('demo_admin');
  await page.getByPlaceholder('密码').fill('DemoAdmin2026!');

  const slider = page.locator('[name=captcha-action]');
  const captcha = page.locator('[name=captcha]');
  const sliderBox = await slider.boundingBox();
  const captchaBox = await captcha.boundingBox();

  if (!sliderBox || !captchaBox) {
    throw new Error('未找到管理台登录验证滑块');
  }

  await page.mouse.move(
    sliderBox.x + sliderBox.width / 2,
    sliderBox.y + sliderBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    captchaBox.x + captchaBox.width - 18,
    captchaBox.y + captchaBox.height / 2,
    { steps: 30 },
  );
  await page.mouse.up();
  await page.waitForTimeout(500);
  await page.locator('button').filter({ hasText: /^登录$/ }).click();
  await page.waitForURL('**/office/appointments', { timeout: 20_000 });
  await page.getByPlaceholder('输入订单号').fill(orderNo);
  await page
    .locator('button')
    .filter({ hasText: /查\s*询/ })
    .first()
    .click();

  const row = page.locator('tbody tr').filter({ hasText: orderNo });
  await row.waitFor({ timeout: 15_000 });
  await page.waitForTimeout(1200);
  await page.screenshot({
    fullPage: true,
    path: path.join(screenshotDir, '02-admin-found-order.png'),
  });

  await row.getByText('查看详情').click();
  await page.getByText('预约进度').waitFor({ timeout: 10_000 });
  await page.waitForTimeout(1800);
  await page.screenshot({
    fullPage: true,
    path: path.join(screenshotDir, '03-admin-order-detail.png'),
  });

  await writeFile(
    path.join(root, 'demo-order.txt'),
    `${orderNo}\n`,
    'utf8',
  );
  console.log(orderNo);
} finally {
  await context.close();
  await browser.close();

  if (video) {
    const source = await video.path();
    const target = path.join(recordingDir, 'companionship-day1-demo.webm');
    await rm(target, { force: true });
    await rename(source, target);
    console.log(target);
  }
}
