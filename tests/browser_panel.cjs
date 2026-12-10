// Run against the built userscript. All HTTP responses come from local fixtures.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const script = path.join(__dirname, '../dist/netease-dynamic-media.user.js');
const origin = 'https://music.163.com';
const original = 'https://p1.music.126.net/original.png';
const cover = 'https://p1.music.126.net/cover.png';
const oldCover = '123456789012345678';

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    let loggedIn = true;
    let failThumbnail = false;
    let updated = false;
    const writes = [];
    const unexpected = [];
    const pageErrors = [];
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAen63NgAAAAASUVORK5CYII=', 'base64');
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      const form = new URLSearchParams(req.postData() || '');
      const json = value => route.fulfill({ json: value });
      if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Offline fixture</title>' });
      if (url.hostname === 'p1.music.126.net') {
        return route.fulfill({ status: failThumbnail && url.searchParams.get('param') === '200y200' ? 503 : 200, contentType: 'image/png', body: png });
      }
      if (url.hostname === 'wanproxy.127.net') return json({ upload: [] });
      if (url.hostname === 'nosup-hz1.127.net') return json({ code: 200 });
      const api = url.pathname;
      if (api === '/api/nuser/account/get') return json({ code: 200, profile: loggedIn ? { userId: 7, nickname: '本地测试' } : null });
      if (api === '/api/v1/user/detail/7') return json({ code: 200, profile: { avatarUrl: original, backgroundUrl: cover } });
      if (api === '/api/user/playlist') {
        const second = form.get('offset') !== '0';
        return json({ code: 200, more: !second, playlist: [
          { id: second ? 43 : 42, creator: { userId: '7' }, name: second ? '第二页' : 'A & B', coverImgUrl: original, coverImgId_str: oldCover, trackCount: 3 },
        ] });
      }
      if (api === '/api/content/my/created/voicelist') return json({ code: 200, data: [{ voiceListId: 8, voiceListName: '本地合集', coverUrl: original }] });
      if (api === '/api/voice/workbench/voices/by/voicelist') {
        const start = Number(form.get('offset'));
        return json({ code: 200, data: { total: 51, list: Array.from({ length: start ? 1 : 50 }, (_, i) => ({ voiceId: start + i + 1 })) } });
      }
      if (api === '/api/nos/token/alloc') return json({ code: 200, result: { bucket: 'yyimgs', objectKey: 'fixture', token: 'offline', docId: '234567890123456789' } });
      if (api === '/api/v6/playlist/detail') return json({ code: 200, playlist: { coverImgUrl: updated ? cover : original } });
      if (api === '/api/voice/workbench/voicelist/detail') return json({ code: 200, data: { coverUrl: cover } });
      if (['/api/user/avatar/upload/v1', '/api/playlist/cover/update', '/api/user/background/upload/v1', '/api/content/voicelist/cover/upload', '/api/voice/workbench/voice/update/cover'].includes(api)) {
        writes.push({ api, form });
        if (api === '/api/playlist/cover/update') updated = form.get('coverImgId') !== oldCover;
        return json({ code: 200, url: cover, data: { result: true } });
      }
      unexpected.push(req.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', e => pageErrors.push(e.message));
    await page.goto(origin);
    await page.evaluate(() => { window.WM = { getToken: (_, done) => done('local-fixture') }; });
    await page.addScriptTag({ path: script });
    const el = id => page.locator('#ncm-dm-' + id);
    const tab = key => page.locator('[data-tab="' + key + '"]').click();
    async function submit(button, status, expected) {
      const chooser = page.waitForEvent('filechooser');
      await button.click();
      await (await chooser).setFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: png });
      await status.filter({ hasText: expected }).waitFor();
    }
    await page.locator('#ncm-dyn-media-launcher').click();
    await el('user').filter({ hasText: '本地测试' }).waitFor();
    await el('av-check').click();
    await el('av-status').filter({ hasText: '静态图' }).waitFor();
    assert.equal(await el('av-backup').getAttribute('href'), original);
    await submit(el('av-upload'), el('av-status'), '✅');

    await tab('playlist');
    const row = page.locator('[data-pid="42"]');
    await page.locator('[data-pid="43"]').waitFor();
    failThumbnail = true;
    await submit(row.locator('[data-role="replace"]'), row.locator('[data-role="status"]'), '200y200（HTTP 503）');
    assert.equal(updated, true);
    await el('refresh').click();
    await row.locator('[data-role="restore"]').click();
    await row.locator('[data-role="status"]').filter({ hasText: '已恢复' }).waitFor();
    assert.equal(writes.at(-1).form.get('coverImgId'), oldCover);
    failThumbnail = false;
    await el('pl-input').fill(origin + '/#/song?id=99');
    const warning = page.waitForEvent('dialog').then(async dialog => {
      assert.match(dialog.message(), /歌单链接/);
      await dialog.dismiss();
    });
    await el('pl-manual').click();
    await warning;
    assert.equal(await page.locator('[data-pid="99"]').count(), 0);
    await el('pl-input').fill(origin + '/#/playlist?id=99');
    const manualPick = page.waitForEvent('filechooser');
    await el('pl-manual').click();
    await manualPick;
    await page.locator('input[type=file]').dispatchEvent('cancel');
    assert.equal(await page.locator('input[type=file]').count(), 0);
    assert.equal(await page.locator('[data-pid="99"]').count(), 1);

    await tab('background');
    assert.ok(await el('align').isDisabled());
    await submit(el('bg-upload'), el('bg-status'), '✅');
    await tab('podcast');
    assert.ok(await el('align').isEnabled());
    const podcast = page.locator('[data-podcast="8"]');
    const role = name => podcast.locator('[data-role="' + name + '"]');
    await submit(role('cover'), role('status'), '✅');
    await role('voices').click();
    await role('vlist').locator('input[value="1"]').check();
    await role('more').click();
    await role('vlist').locator('input[value="51"]').check();
    await submit(role('apply'), role('status'), '2 集');
    assert.equal(writes.at(-1).form.get('voiceList'), '1,51');
    await role('all').check();
    await submit(role('apply'), role('status'), '全部 51 集');
    assert.equal(writes.at(-1).form.get('total'), 'true');
    await role('all').uncheck();
    assert.equal(await role('vlist').locator('input:checked').count(), 2);

    loggedIn = false;
    await el('refresh').click();
    await el('user').filter({ hasText: '未登录' }).waitFor();
    assert.equal(await el('av-backup').getAttribute('href'), null);
    assert.equal(await el('bg-preview').getAttribute('src'), null);
    assert.equal(await page.locator('[data-pid]').count(), 0);
    await page.setViewportSize({ width: 375, height: 700 });
    const bounds = await page.locator('#ncm-dyn-media-panel').boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 375);
    await page.setViewportSize({ width: 600, height: 800 });
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 });
      Object.defineProperty(screen, 'width', { configurable: true, value: 375 });
      window.dispatchEvent(new Event('resize'));
    });
    const touchBounds = await page.locator('#ncm-dyn-media-panel').boundingBox();
    assert.ok(touchBounds.x >= 0 && touchBounds.x + touchBounds.width <= 600);
    await el('hide').click();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('ncm-dynamic-media-toggle')));
    assert.ok(await page.locator('#ncm-dyn-media-panel').isVisible());

    await page.goto('https://y.music.163.com/m/');
    await page.addScriptTag({ path: script });
    await page.locator('#ncm-h5-close').click();
    await page.locator('#ncm-dyn-media-launcher').click();
    assert.ok(await page.locator('#ncm-h5-close').isVisible());
    assert.deepEqual(unexpected, []);
    assert.deepEqual(pageErrors, []);
    console.log('PASS four panels, pagination, restore, CDN failure, file cancel, logout and mobile guide (local HTTP fixtures)');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
