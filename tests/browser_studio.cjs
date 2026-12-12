// Exercise the built file in a real browser. No requests leave the fixture.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const script = path.join(__dirname, '../dist/netease-dynamic-media.user.js');
const gif = Buffer.from(require('./media_fixtures.cjs').gif, 'base64');

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 375, height: 720 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (route.request().isNavigationRequest()) return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Offline</title>',
      });
      if (url.pathname === '/api/nuser/account/get') return route.fulfill({ json: { code: 200, profile: null } });
      errors.push(url.href);
      return route.abort();
    });
    await page.goto('https://music.163.com/#/user/home?id=7');
    await page.addScriptTag({ path: script });
    const open = () => page.locator('#ncm-dyn-media-launcher').click();
    await open();
    const s = key => page.locator('[data-s="' + key + '"]');
    assert.equal(await s('run').count(), 0);
    assert.equal(await page.locator('#ncm-dm-home button').count(), 8);
    assert.equal(await page.locator('#ncm-dm-home').evaluate(el => el.scrollWidth <= el.clientWidth), true);
    if (process.env.STUDIO_PREVIEWS) {
      await page.locator('#ncm-dyn-media-panel').screenshot({path: path.join(process.env.STUDIO_PREVIEWS, 'home.png')});
    }
    await page.locator('[data-tab=studio]').click();
    assert.equal(await page.locator('#ncm-dm-transcode-bar').isVisible(), false);
    const pick = async (name, mimeType, buffer) => {
      const choose = page.waitForEvent('filechooser');
      await s('pick').click();
      await (await choose).setFiles({ name, mimeType, buffer });
      await s('file').filter({ hasText: name }).waitFor();
    };
    const rows = s('results').locator('article');
    const perform = async lines => {
      await s('lines').fill(lines);
      await s('run').click();
      await page.waitForFunction(() => !document.querySelector('[data-s="run"]').disabled);
      assert.match(await s('report').innerText(), /^已生成/);
    };
    const inspect = async (row, dims, timing) => {
      if (process.env.STUDIO_PREVIEWS && timing.length === 48) {
        const download = page.waitForEvent('download');
        await row.locator('a').click();
        const file = await download;
        await file.saveAs(path.join(process.env.STUDIO_PREVIEWS, file.suggestedFilename()));
      }
      const data = await row.locator('a').evaluate(async link => {
        const blob = await (await fetch(link.href)).blob();
        const bytes = await blob.arrayBuffer();
        const decoder = new ImageDecoder({ data: bytes, type: blob.type, preferAnimation: true });
        await decoder.tracks.ready;
        const t = decoder.tracks.selectedTrack;
        const durations = [], hashes = new Set();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        let size;
        for (let i = 0; i < t.frameCount; i++) {
          const { image } = await decoder.decode({ frameIndex: i });
          durations.push(image.duration / 1000);
          size = [image.displayWidth, image.displayHeight];
          ctx.clearRect(0, 0, 300, 150);
          ctx.drawImage(image, 0, 0, 300, 150);
          image.close();
          hashes.add(canvas.toDataURL());
        }
        const loop = t.repetitionCount;
        decoder.close();
        return { size, durations, unique: hashes.size, loop, bytes: bytes.byteLength, name: link.download };
      });
      console.log(data.name, data.size, data.bytes, 'bytes', data.unique, 'distinct frames');
      assert.deepEqual(data.size, dims);
      assert.deepEqual(data.durations, timing);
      assert.ok(data.unique > 1);
      assert.ok(data.bytes <= 5 * 1024 * 1024);
      if (data.name.endsWith('.webp')) assert.equal(data.loop, Infinity);
      return data;
    };
    const art = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient(10, 10, 550, 460);
      gradient.addColorStop(0, '#034268');
      gradient.addColorStop(1, '#fc9444');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 640, 480);
      ctx.fillStyle = '#f2c983';
      ctx.beginPath();
      ctx.arc(360, 180, 95, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ['#a37669','#995f62','#704a58','#473f51','#2c3047','#1f2537'][i];
        ctx.beginPath();
        ctx.moveTo(0, 480);
        for (let x = 0; x <= 640; x++) {
          ctx.lineTo(x, 240 + 32 * i + Math.sin(.012*x + i) * 28 + Math.sin(.026*x + i * 3) * 7);
        }
        ctx.lineTo(640, 480);
        ctx.fill();
      }
      return canvas.toDataURL().split(',')[1];
    });
    await pick('art.png', 'image/png', Buffer.from(art, 'base64'));
    await perform('静态底图');
    await inspect(rows.last(), [480,480], Array(48).fill(50));
    assert.ok(await rows.last().locator('[data-upload]').isHidden());
    assert.equal(await page.locator('[data-scene]').count(), 0);
    await s('clear').click();
    await pick('move.gif', 'image/gif', gif);
    await perform('第一集\n第二集');
    const one = await inspect(rows.nth(0), [480,480], [40,70,90]);
    const two = await inspect(rows.nth(1), [480,480], [40,70,90]);
    assert.match(one.name, /EP 01 · 第一集/);
    assert.match(two.name, /EP 02 · 第二集/);
    assert.equal(await rows.count(), 2);
    assert.equal(await page.locator('#ncm-dm-pane-studio').evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await rows.last().getByText('移除').click();
    assert.equal(await rows.count(), 1);
    await s('clear').click();
    assert.equal(await rows.count(), 0);
    assert.equal(await s('results').locator('article:visible').count(), 0);
    await pick('move.gif', 'image/gif', gif);
    const titles = Array.from({ length: 12 }, (_, i) => '标题 ' + (i + 1));
    await perform(titles.join('\n'));
    assert.equal(await rows.count(), 10);
    assert.equal(await s('lines').inputValue(), '标题 11\n标题 12');
    await s('run').click();
    await page.waitForFunction(() => !document.querySelector('[data-s="run"]').disabled);
    assert.equal(await rows.count(), 12);
    assert.match(await rows.last().innerText(), /EP 12 · 标题 12/);
    await s('clear').click();
    await pick('art.png', 'image/png', Buffer.from(art, 'base64'));
    await s('lines').fill('取消测试');
    await page.evaluate(() => {
      document.querySelector('[data-s=run]').click();
      document.querySelector('[data-s=cancel]').click();
    });
    await s('report').filter({ hasText: '已停止' }).waitFor();
    assert.equal(await rows.count(), 0);
    await s('run').click();
    await s('report').filter({ hasText: '已生成 1 张' }).waitFor();
    assert.match(await rows.last().innerText(), /EP 01 · 取消测试/);
    assert.deepEqual(errors, []);
    console.log('PASS 8 entry points, decoded motion, unlinked upload disabled, batch and cancellation');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
