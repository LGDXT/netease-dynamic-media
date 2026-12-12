// Exercise the built script in Edge/Chromium. Every request is handled locally.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const fixtures = require('./media_fixtures.cjs');
const gif = Buffer.from(fixtures.gif, 'base64');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAO0lEQVR4nO3RsREAMAjDQJOlsm32pMsIoqHTD2DuRN3X2XRW1+OBAX+ATIRMhEyETIRMhEyETIRMFPIBbtsCDiwCF6wAAAAASUVORK5CYII=', 'base64');
const doc = '123456789012345671', origin = '123456789012345672', square = '123456789012345673';

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ serviceWorkers:'block', viewport:{width:375,height:720} });
    page.setDefaultTimeout(15000);
    const errors = [], posts = [], allocations = [], uploads = [], registrations = [], reads = [];
    let account = 7, badPic = false, reply = 'normal', allow = false;
    const prompts = [];
    page.on('dialog', async dialog => {
      prompts.push(dialog.message());
      await (allow ? dialog.accept() : dialog.dismiss());
    });
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      const json = value => route.fulfill({json:value});
      const form = Object.fromEntries(new URLSearchParams(req.postData() || ''));
      if (req.isNavigationRequest()) return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Offline</title>'});
      if (url.hostname === 'wanproxy.127.net') return json({upload:[]});
      if (url.hostname === 'nosup-hz1.127.net') {
        uploads.push({buffer:req.postDataBuffer(), mime:req.headers()['content-type']});
        return json({code:200});
      }
      if (url.hostname === 'p1.music.126.net') {
        reads.push(url.pathname + url.search);
        const still = reply === 'flatUpload' || (reply === 'static' && url.pathname.startsWith('/event/')) ||
          (url.pathname.endsWith('.gif') && url.searchParams.get('param') === '360y360');
        const content = still ? png : uploads.at(-1).buffer;
        return route.fulfill({body:content,contentType:'image/jpeg'});
      }
      const event = { id: 444, user: { userId: 7 }, pics: [
        { picInfo:{originIdStr:origin,pcSquareIdStr:'56',rectangleIdStr:'34',rectangleUrl:'https://p1.music.126.net/pc/34.jpg'},
          pcSquareUrl:'https://p1.music.126.net/pc/square.jpg',
          squareIdStr:doc, squareUrl:'https://p1.music.126.net/' + doc + '.jpg?param=360y360',
          originUrl:'https://p1.music.126.net/event/' + (reply === 'stale' ? '111' : origin) + '.jpg' },
      ] };
      switch (url.pathname) {
        case '/api/nuser/account/get':
          if (reply === 'switch') await page.evaluate(() => { document.cookie = '__csrf=changed; path=/'; });
          return json({code:200,profile:{userId:account,nickname:'本地测试'}});
        case '/api/v1/user/detail/7': return json({code:200,profile:{}});
        case '/api/user/playlist': return json({code:200,playlist:[]});
        case '/api/content/my/created/voicelist': return json({code:200,data:[]});
        case '/api/nos/token/alloc':
          allocations.push(form);
          return route.fulfill({contentType:'application/json',body:'{"code":200,"result":{"bucket":"yyimgs","objectKey":"test/'+doc+'","token":"offline","docId":'+doc+'}}'});
        case '/upload/event/img/v1':
          registrations.push([req.method(),url.searchParams.get('imgid'),url.searchParams.get('format')]);
          if (badPic) return json({code:200,picInfo:{originId:'42'}});
          return route.fulfill({contentType:'application/json', body:'{"code":200,"picInfo":{"originId":'+origin+',"originIdStr":"'+origin+'","squareId":'+square+',"rectangleIdStr":"34","pcSquareIdStr":"56"'+
            (url.searchParams.get('format') === 'webp' ? ',"originJpgIdStr":"78"' : '') + '}}'});
        case '/weapi/share/friends/resource':
        case '/api/share/friends/resource':
          posts.push({path:url.pathname,params:form.params ? JSON.parse(form.params) : form});
          if (reply === 'lost') return route.fulfill({status:502,body:'connection lost'});
          if (reply === 'rejected') return json({code:407,message:'未通过'});
          return json({code:200,id:444,event:reply === 'static' ? {} : event});
        case '/api/event/get/7': return json({code:200,events:reply === 'partial' ? [] : [{id:333,pics:[]},event]});
        default: errors.push(url.href); return route.abort();
      }
    });
    await page.goto('https://music.163.com/');
    await page.evaluate(() => {
      window.WM = { getToken: (_,done) => done('fixture') };
      window.asrsea = text => ({encText:text,encSecKey:'fixture'});
    });
    await page.addScriptTag({path:path.join(__dirname,'../dist/netease-dynamic-media.user.js')});
    await page.locator('#ncm-dyn-media-launcher').click();
    await page.locator('#ncm-dm-user').filter({hasText:'本地测试'}).waitFor();
    let pane;
    async function open(key) {
      if (pane) await page.locator('#ncm-dm-back').click();
      await page.locator('[data-tab='+key+']').click();
      pane = page.locator('#ncm-dm-pane-'+key);
    }
    const el = key => pane.locator('[data-share='+key+']');
    const wait = async (key,hasText) => {
      try { await el(key).filter({hasText}).waitFor(); }
      catch (err) { console.error(await pane.innerText(), errors); throw err; }
    };
    const select = async (buffer=gif) => {
      const chooser = page.waitForEvent('filechooser');
      await el('upload').click();
      await (await chooser).setFiles({name:'test.gif',mimeType:'image/gif',buffer});
    };
    const pick = async (expected='配图已登记',buffer=gif) => {
      await select(buffer);
      await wait('file',expected);
    };
    const decode = async upload => page.evaluate(async ({data,mime}) => {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      const decoder = new ImageDecoder({data:bytes,type:mime,preferAnimation:true});
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      const frames = [], durations = [], canvas = document.createElement('canvas');
      let topColors;
      const ctx = canvas.getContext('2d',{willReadFrequently:true});
      for (let i = 0; i < track.frameCount; i++) {
        const {image} = await decoder.decode({frameIndex:i});
        canvas.width = image.displayWidth; canvas.height = image.displayHeight;
        ctx.drawImage(image,0,0);
        if (i === 0) {
          const row = ctx.getImageData(0,Math.round(canvas.width * .115),canvas.width,1).data;
          topColors = new Set(new Uint32Array(row.buffer)).size;
        }
        durations.push(image.duration/1000);
        frames.push(canvas.width < 32 ? canvas.toDataURL() : Array.from(ctx.getImageData(0,0,1,1).data));
        image.close();
      }
      const loop = track.repetitionCount;
      decoder.close();
      return {frames,durations,loop,topColors,width:canvas.width,height:canvas.height};
    },{data:upload.buffer.toString('base64'),mime:upload.mime});
    await open('note');
    assert.equal(await el('format').inputValue(),'WEBP');
    assert.equal(await el('ratio').inputValue(),'');
    assert.equal(await el('edge').inputValue(),'0');
    assert.equal(await el('quality').inputValue(),'94');
    assert.ok(!await el('limit').isChecked());
    await el('format').selectOption('source');
    await pick('取消上传');
    allow = true;
    await pick('未检测到',png);
    assert.equal(allocations.length,0);
    badPic = true;
    await pick('缺少精确');
    assert.ok(await el('publish').isDisabled());
    badPic = false;
    await pick();
    assert.equal(allocations.at(-1).ext,'gif');
    assert.deepEqual(uploads.at(-1),{buffer:gif,mime:'image/gif'});
    assert.deepEqual(registrations.at(-1),['GET',doc,'gif']);
    assert.match(await el('file').innerText(),/上传原图：GIF · 3 帧/);
    assert.match(await el('file').innerText(),/CDN 360×360 测试：PNG · 1 帧，缩放后仅剩静图/);
    assert.ok(await el('motion').isChecked());
    await el('motion').uncheck();
    assert.equal(posts.length,0);
    await el('msg').fill('带图 & 动态');
    allow = false;
    await el('publish').click();
    assert.match(prompts.at(-1),/公开发布.*\n账号：本地测试（7）/);
    assert.equal(posts.length,0);
    allow = true;
    account = 8;
    await el('publish').click();
    await wait('status','账号已变化');
    assert.equal(posts.length,0);
    account = 7;
    reply = 'switch';
    await el('publish').click();
    await wait('status','账号已变化');
    assert.equal(posts.length,0);
    reply = 'partial';
    await el('publish').click();
    await wait('status','动态原图：GIF · 3 帧');
    assert.ok(await el('publish').isDisabled());
    assert.equal(posts.length,1);
    assert.equal(posts[0].path,'/weapi/share/friends/resource');
    const first = posts[0].params;
    assert.equal(first.type,'noresource');
    assert.equal(first.id,undefined);
    assert.equal(first.msg,'带图 & 动态');
    assert.equal(first.checkToken,'fixture');
    assert.match(first.uuid,/^publish-\d+$/);
    const [pic] = JSON.parse(first.pics);
    assert.equal(pic.originId,origin);
    assert.equal(pic.squareId,square);
    assert.equal(pic.pcSquareId,'56');
    assert.equal(pic.pcRectangleId,undefined);
    assert.equal(pic.originJpgId,undefined);
    assert.match(await el('status').innerText(),/电脑方图：GIF · 3 帧/);
    assert.ok(reads.includes('/pc/square.jpg'));
    assert.match(await el('event').getAttribute('href'),/event\?id=444&uid=7$/);

    await open('card');
    await el('type').selectOption('album');
    await el('make').check();
    await el('title').fill('晨光');
    await pick();
    assert.ok(await el('motion').isChecked());
    await el('resource').fill('https://music.163.com/#/song?id=111');
    await el('publish').click();
    await wait('status','有效的专辑');
    assert.equal(posts.length,1);
    await el('resource').fill('https://music.163.com/#/album?id=111');
    reply = 'static';
    await el('publish').click();
    await wait('status','已变为静图');
    assert.equal(posts.at(-1).params.type,'album');
    assert.equal(posts.at(-1).params.id,'111');
    const [motionPic] = JSON.parse(posts.at(-1).params.pics);
    for (const key of ['squareId','rectangleId','pcSquareId','pcRectangleId']) assert.equal(motionPic[key],doc);
    assert.equal(motionPic.originId,origin);
    assert.equal(motionPic.originJpgId,'78');
    assert.ok(reads.includes('/'+doc+'.jpg?param=360y360'));
    assert.match(await el('status').innerText(),/横向预览：WEBP · 3 帧.*平台缩略图/);
    assert.equal(uploads.at(-1).mime,'image/webp');
    assert.deepEqual(registrations.at(-1),['GET',doc,'webp']);
    assert.deepEqual((await decode(uploads.at(-1))).durations,[40,70,90]);
    assert.match(await el('file').innerText(),/上传：WEBP · 12×8 · 3 帧/);

    await open('lyrics');
    await el('make').check();
    await el('format').selectOption('WEBP');
    await el('lines').fill('第一行\n第二行');
    await el('resource').fill('123');
    await pick();
    assert.equal(uploads.at(-1).mime,'image/webp');
    assert.deepEqual(registrations.at(-1),['GET',doc,'webp']);
    assert.match(await el('file').innerText(),/上传：WEBP · 12×8 · 3 帧/);
    assert.ok(await pane.evaluate(p => p.scrollWidth <= p.clientWidth));
    if (process.env.STUDIO_PREVIEWS) await page.locator('#ncm-dyn-media-panel').screenshot({path:path.join(process.env.STUDIO_PREVIEWS,'lyrics.png')});
    reply = 'stale';
    await el('publish').click();
    await wait('status','未能核实');
    assert.equal(posts.at(-1).params.type,'song');
    assert.equal(posts.at(-1).params.id,'123');
    assert.ok(!reads.includes('/event/111.jpg'));

    await el('clear').click();
    await el('format').selectOption('source');
    await pick('配图已登记', Buffer.from(fixtures.apng,'base64'));
    assert.deepEqual(registrations.at(-1),['GET',doc,'png']);
    await el('resource').fill('124');
    await el('raw').check();
    reply = 'lost';
    await el('publish').click();
    await wait('status','发布结果未知');
    assert.equal(posts.length,4);
    assert.equal(JSON.parse(posts.at(-1).params.pics)[0].originId,doc);
    assert.ok(await el('publish').isDisabled());
    await page.evaluate(() => { delete window.asrsea; });
    await el('clear').click();
    await el('resource').fill('125');
    await pick();
    reply = 'rejected';
    await el('publish').click();
    await wait('status','未通过');
    assert.equal(posts.length,5);
    assert.equal(posts.at(-1).path,'/api/share/friends/resource');
    await page.locator('#ncm-dm-refresh').click();
    assert.equal(await el('file').innerText(),'');
    assert.ok(await el('publish').isDisabled());
    await open('note');
    assert.equal(await el('msg').inputValue(),'');
    assert.ok(await el('event').isHidden());
    await el('type').selectOption('song');
    await el('resource').fill('888');
    await el('format').selectOption('GIF');
    await el('cover').selectOption('frame');
    const before = allocations.length;
    await select();
    await el('cancel').click();
    await wait('file','已取消');
    assert.equal(allocations.length,before);
    await select();
    await el('next').click();
    await wait('counter','第 2 / 3 帧');
    await el('use').click();
    await wait('file','配图已登记');
    const original = await decode({buffer:gif,mime:'image/gif'});
    const prefixed = await decode(uploads.at(-1));
    assert.deepEqual(prefixed.durations,[20,40,70,90]);
    assert.deepEqual(prefixed.frames,[original.frames[1],...original.frames]);
    assert.equal(prefixed.loop,original.loop);
    reply = 'normal';
    await el('publish').click();
    await wait('status','动态原图：GIF · 4 帧');
    assert.equal(posts.at(-1).params.type,'song');
    assert.equal(posts.at(-1).params.id,'888');
    await el('clear').click();
    await el('cover').selectOption('image');
    await el('coverFile').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:png});
    await el('format').selectOption('WEBP');
    await select();
    await wait('counter','完整显示');
    assert.ok(await el('controls').isHidden());
    await el('use').click();
    await wait('file','配图已登记');
    const custom = await decode(uploads.at(-1));
    assert.deepEqual(custom.durations,[16,40,70,90]);
    assert.notEqual(custom.frames[0],custom.frames[1]);
    await el('clear').click();
    await el('cover').selectOption('frame');
    await select();
    await el('picker').waitFor();
    const count = allocations.length;
    await page.locator('#ncm-dm-refresh').click();
    assert.ok(await el('picker').isHidden());
    assert.equal(allocations.length,count);
    await page.evaluate(() => { window.savedDecoder = window.ImageDecoder; window.ImageDecoder = undefined; });
    await el('format').selectOption('source');
    await el('cover').selectOption('image');
    await el('coverFile').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png});
    await select();
    await el('use').click();
    await wait('file','配图已登记');
    await page.evaluate(() => { window.ImageDecoder = window.savedDecoder; });
    const staticGif = await decode(uploads.at(-1));
    assert.deepEqual(staticGif.durations,[20,40,70,90]);
    assert.deepEqual(staticGif.frames.slice(1),original.frames);
    await open('card');
    await el('make').check();
    await el('title').fill('静态底图');
    await el('format').selectOption('GIF');
    await pick('配图已登记',png);
    assert.equal(uploads.at(-1).mime,'image/gif');
    const made = await decode(uploads.at(-1));
    assert.deepEqual(made.durations,Array(48).fill(50));
    assert.equal(made.topColors,1,'the solid background should have no label or waveform');
    await open('lyrics');
    await el('make').check();
    await el('lines').fill('第一行\n第二行');
    await el('cover').selectOption('frame');
    await select(png);
    await el('slider').fill('35');
    await wait('counter','第 36 / 48 帧');
    await el('use').click();
    await wait('file','配图已登记');
    const lyrics = await decode(uploads.at(-1));
    assert.equal(lyrics.topColors,1);
    assert.deepEqual(lyrics.durations,[16,...Array(48).fill(50)]);
    await open('note');
    await el('clear').click();
    const webp = Buffer.from(fixtures.webp, 'base64');
    await pick('配图已登记',webp);
    assert.deepEqual(uploads.at(-1).buffer,webp);
    await el('clear').click();
    await el('cover').selectOption('frame');
    await select(webp);
    await el('next').click();
    await el('use').click();
    await wait('file','配图已登记');
    const saved = await decode({buffer:webp,mime:'image/webp'});
    const inserted = await decode(uploads.at(-1));
    assert.deepEqual(inserted.frames.slice(1),saved.frames);
    assert.deepEqual(inserted.durations,[16,...saved.durations]);
    assert.equal(saved.loop,inserted.loop);
    assert.ok(uploads.at(-1).buffer.includes(webp.subarray(webp.indexOf('ANMF'))));
    await el('clear').click();
    await el('ratio').selectOption('1:1');
    await select();
    await el('align').fill('100');
    await wait('counter','从左到右 100%');
    await el('use').click();
    await wait('file','配图已登记');
    const cropped = await decode(uploads.at(-1));
    assert.deepEqual([cropped.width,cropped.height],[8,8]);
    await el('clear').click();
    // An unknown RIFF chunk is legal padding. The original must survive even beyond 5 MiB.
    const large = Buffer.concat([webp, Buffer.from('JUNK'),Buffer.alloc(4 + 5*1024*1024)]);
    large.writeUInt32LE(large.length-8,4);
    large.writeUInt32LE(5*1024*1024,webp.length+4);
    await pick('配图已登记',large);
    assert.ok(uploads.at(-1).buffer.equals(large));
    assert.match(prompts.at(-1),/超过 5 MiB/);
    await el('clear').click();
    await el('limit').check();
    await pick('配图已登记',large);
    assert.ok(uploads.at(-1).buffer.length < 5*1024*1024);
    assert.deepEqual((await decode(uploads.at(-1))).durations,saved.durations);
    await el('clear').click();
    await el('quality').fill('70');
    assert.equal(await el('qualityValue').innerText(),'70');
    reply = 'flatUpload';
    await pick('未确认上传原图有动画',webp);
    assert.ok(!uploads.at(-1).buffer.equals(webp));
    assert.ok(await el('motion').isHidden() && !await el('motion').isChecked());
    assert.ok(await el('raw').isHidden());
    reply = 'normal';
    if (process.env.SHARE_FIXTURE) {
      const sample = fs.readFileSync(process.env.SHARE_FIXTURE);
      const source = await decode({buffer:sample,mime:'image/gif'});
      for (const key of ['note','card','lyrics']) {
        await open(key);
        await el('clear').click();
        if (key !== 'note') {
          await el('make').check();
          await el('title').fill('晴天');
          if (key === 'lyrics') await el('lines').fill('第一行\n第二行');
        }
        await pick('配图已登记',sample);
        const last = uploads.at(-1);
        const result = await decode(last);
        assert.equal(last.mime,'image/webp');
        assert.deepEqual([result.width,result.height],[source.width,source.height]);
        assert.deepEqual(result.durations,source.durations);
        assert.ok(await pane.evaluate(p => p.scrollWidth <= p.clientWidth));
        console.log(key, last.mime, result.width,result.height,result.durations.length,result.durations.reduce((a,b)=>a+b,0),last.buffer.length);
        if (process.env.STUDIO_PREVIEWS) {
          fs.writeFileSync(path.join(process.env.STUDIO_PREVIEWS,key+'.webp'),last.buffer);
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS note, music card, lyrics, original bytes, exact IDs, separate consent, account, CDN, no duplicate posts');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode=1; });
