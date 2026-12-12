// Run against the built userscript. All HTTP responses come from local fixtures.
const assert = require('node:assert/strict');
const path = require('node:path');
const gif = Buffer.from(require('./media_fixtures.cjs').gif, 'base64');
const { chromium } = require('playwright');

const script = path.join(__dirname, process.env.TEST_SOURCE ? '../extension/core.js' : '../dist/netease-dynamic-media.user.js');
const origin = 'https://music.163.com';
const original = 'https://p1.music.126.net/original.png';
const cover = 'https://p1.music.126.net/cover.png';
const oldCover = '123456789012345678';

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    let loggedIn = true;
    let accountId = 7;
    let holdUpload;
    let holdDetail;
    let staleDetail = false;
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
      if (url.hostname === 'nosup-hz1.127.net') {
        if (holdUpload) await holdUpload;
        return json({ code: 200 });
      }
      const api = url.pathname;
      if (api === '/api/nuser/account/get') return json({ code: 200, profile: loggedIn ? { userId: accountId, nickname: '本地测试' } : null });
      if (api === '/api/v1/user/detail/' + accountId) return json({ code: 200, profile: { avatarUrl: original, backgroundUrl: cover } });
      if (api === '/api/user/playlist') {
        const second = form.get('offset') !== '0';
        return json({ code: 200, more: !second, playlist: [
          { id: second ? 43 : 42, creator: { userId: '7' }, name: second ? '第二页' : 'A & B', coverImgUrl: original, coverImgId_str: oldCover, trackCount: 3 },
        ] });
      }
      if (api === '/api/content/my/created/voicelist') return json({ code: 200, data: [{ voiceListId: 8, voiceListName: '本地合集', coverUrl: original }] });
      if (api === '/api/voice/workbench/voices/by/voicelist') {
        const start = Number(form.get('offset'));
        if (start && writes.at(-1)?.form.get('voiceList') === '51') {
          return json({ code: 200, data: { total: 51, list: [
            { voiceId: 51, coverUrl: 'https://p1.music.126.net/episode/234567890123456789.jpg' },
          ] } });
        }
        return json({ code: 200, data: { total: 51, list: Array.from({ length: start ? 1 : 50 }, (_, i) => ({ voiceId: start + i + 1 })) } });
      }
      if (api === '/api/nos/token/alloc') return json({ code: 200, result: { bucket: 'yyimgs', objectKey: 'fixture', token: 'offline', docId: '234567890123456789' } });
      if (api === '/api/v6/playlist/detail') {
        if (holdDetail) await holdDetail;
        if (staleDetail) return json({ code: 200, playlist: { coverImgId_str: oldCover, coverImgUrl: original } });
        return json({ code: 200, playlist: { coverImgUrl: updated ? cover : original } });
      }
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
    const tab = async key => {
      if (await el('back').isVisible()) await el('back').click();
      await page.locator('[data-tab="' + key + '"]').click();
    };
    async function choosePicture(button, animated = false) {
      const chooser = page.waitForEvent('filechooser');
      await button.click();
      await (await chooser).setFiles(animated ? { name:'sample.gif', mimeType:'image/gif', buffer:gif } :
        { name: 'fixture.png', mimeType: 'image/png', buffer: png });
    }
    async function submit(button, status, expected) {
      await choosePicture(button);
      await status.filter({ hasText: expected }).waitFor();
    }
    await page.locator('#ncm-dyn-media-launcher').click();
    await el('user').filter({ hasText: '本地测试' }).waitFor();
    await tab('avatar');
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
    // Refresh between binding and verification. The new row must own the pending operation.
    let releaseDetail;
    staleDetail = true;
    holdDetail = new Promise(resolve => { releaseDetail = resolve; });
    const checking = page.waitForRequest(req => new URL(req.url()).pathname === '/api/v6/playlist/detail');
    await choosePicture(row.locator('[data-role="replace"]'));
    await checking;
    await page.evaluate(() => window.NCMDynMedia.reload());
    assert.ok(await row.locator('[data-role="replace"]').isDisabled());
    releaseDetail();
    await row.locator('[data-role="status"]').filter({ hasText: '详情尚未同步' }).waitFor();
    assert.ok(await row.locator('[data-role="restore"]').isVisible());
    staleDetail = false;
    await row.locator('[data-role="restore"]').click();
    await row.locator('[data-role="status"]').filter({ hasText: '已恢复' }).waitFor();
    assert.equal(writes.at(-1).form.get('coverImgId'), oldCover);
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
    await role('templates').click();
    assert.equal(await page.locator('[data-s="lines"]').inputValue(), '单集 1\n单集 51');
    const results = page.locator('[data-s="results"] article:visible');
    const accept = (expected, confirm = true) => page.waitForEvent('dialog').then(async dialog => {
      const message = dialog.message();
      if (confirm) await dialog.accept();
      else await dialog.dismiss();
      assert.match(message, expected);
    });
    await choosePicture(page.locator('[data-s="pick"]'), true);
    await page.locator('[data-s="run"]').click();
    const target = results.nth(1);
    const before = writes.length;
    const cancel = accept(/本地合集.*单集 51/, false);
    await target.locator('[data-upload]').click();
    await cancel;
    assert.equal(writes.length, before);
    accountId = 8;
    const switched = accept(/本地合集.*单集 51/);
    await target.locator('[data-upload]').click();
    await switched;
    await target.getByText(/账号已变化/).waitFor();
    assert.equal(writes.length, before);
    accountId = 7;
    const prompt = accept(/本地合集.*单集 51/);
    await target.locator('[data-upload]').click();
    await prompt;
    await target.getByText(/已提交单集 51，原图 1 帧.*200y200 1 帧/).waitFor();
    assert.equal(writes.at(-1).form.get('voiceList'), '51');
    assert.equal(writes.at(-1).form.get('total'), 'false');
    assert.equal(writes.at(-1).form.get('radioId'), '8');
    await tab('podcast');
    await role('all').check();
    await role('templates').click();
    assert.equal((await page.locator('[data-s="lines"]').inputValue()).split('\n').length, 51);
    await page.locator('[data-s="lines"]').fill('改过的标题');
    await page.locator('[data-s="run"]').click();
    await results.last().getByText(/改过的标题/).waitFor();
    assert.ok(await results.last().locator('[data-upload]').isHidden());

    // Confirm exactly one imported episode can receive an original animation.
    await tab('podcast');
    await role('all').uncheck();
    await role('vlist').locator('input[value="51"]').uncheck();
    await role('templates').click();
    const originalUpload = accept(/单集 1）/);
    await choosePicture(page.locator('[data-s="original"]'), true);
    await originalUpload;
    await results.last().getByText(/已提交单集 1，尚未核实新封面/).waitFor();
    assert.equal(writes.at(-1).form.get('voiceList'), '1');

    // A different login, with and without a panel refresh, must stop the pending write.
    await tab('background');
    const countBeforeSwitch = writes.length;
    for (const refresh of [false, true]) {
      let releaseUpload;
      holdUpload = new Promise(resolve => { releaseUpload = resolve; });
      const uploading = page.waitForRequest(req => new URL(req.url()).hostname === 'nosup-hz1.127.net');
      await choosePicture(el('bg-upload'));
      await uploading;
      accountId = 8;
      if (refresh) await page.evaluate(() => window.NCMDynMedia.reload());
      releaseUpload();
      await page.waitForFunction(() => !document.querySelector('#ncm-dm-bg-upload').disabled);
      assert.equal(writes.length, countBeforeSwitch);
      if (refresh) assert.match(await el('bg-status').innerText(), /就绪/);
      else assert.match(await el('bg-status').innerText(), /账号已变化/);
      if (refresh) assert.equal(await page.locator('[data-s="lines"]').inputValue(), '');
      accountId = 7;
      await page.evaluate(() => window.NCMDynMedia.reload());
    }
    await page.evaluate(() => { window.GUser = { userId: 7, nickname: '旧缓存' }; });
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
