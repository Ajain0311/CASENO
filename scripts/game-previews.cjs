// Start Vite locally. Requires playwright-core, Chromium and ffmpeg.
const { chromium } = require('playwright-core');
const fs = require('node:fs/promises');
const { execFileSync } = require('node:child_process');
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  const queue = process.argv.slice(2);
  async function capture() {
    const page = await browser.newPage({ viewport: { width: 900, height: 950 } });
    while (queue.length) {
      const id = queue.shift();
      if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid slug');
      await page.goto('http://127.0.0.1:5173/dev/games-sandbox?seed=412&game=' + id);
      const canvas = page.locator('canvas[aria-label$="game canvas"]');
      await canvas.waitFor({ timeout: 45000 });
      await page.waitForTimeout(550);
      const frames = [];
      for (let i = 0; i < 14; i++) {
        if (i === 3 || i === 9) {
          const rect = await canvas.boundingBox();
          if (!rect) throw new Error("Canvas disappeared while recording " + id);
          await page.mouse.click(rect.x + rect.width * (i === 3 ? 0.21 : 0.5), rect.y + rect.height * 0.46);
        }
        const png = await canvas.evaluate((c) => {
          const o = document.createElement('canvas');
          o.width = 320;
          o.height = 200;
          const g = o.getContext('2d');
          const w = (200 * c.width) / c.height;
          g.drawImage(c, 0, 0, 320, 200);
          g.fillStyle = '#07142ac9';
          g.fillRect(0, 0, 320, 200);
          g.drawImage(c, (320 - w) / 2, 0, w, 200);
          return o.toDataURL().split(',')[1];
        });
        frames.push(Buffer.from(png, 'base64'));
        await page.waitForTimeout(110);
      }
      const dir = 'apps/web/public/games/' + id;
      await fs.mkdir(dir, { recursive: true });
      execFileSync(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-y',
          '-framerate',
          '7',
          '-f',
          'image2pipe',
          '-i',
          'pipe:0',
          '-c:v',
          'libwebp_anim',
          '-loop',
          '0',
          '-quality',
          '58',
          dir + '/preview.webp',
        ],
        { input: Buffer.concat(frames) },
      );
      console.log(id);
    }
  }
  try {
    await Promise.all([capture(), capture()]);
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
