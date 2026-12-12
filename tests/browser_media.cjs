// Run with Playwright installed: node tests/browser_media.cjs
// Set BROWSER_CHANNEL=msedge to use an installed copy of Edge.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const fixtures = require('./media_fixtures.cjs');

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    await page.route('https://media.test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await page.goto('https://media.test/');
    const source = fs.readFileSync(path.join(__dirname, '../extension/core.js'), 'utf8');
    const media = source.slice(source.indexOf('  function inspectImageBuffer'), source.indexOf('  async function postNeteaseApi'));
    await page.addScriptTag({ content: 'const MAX_BYTES=5*1024*1024,TARGET_SAFE_BYTES=MAX_BYTES-1,log=()=>{};'+media });
    const results = await page.evaluate(async fixtures => {
      const modes = { scene:'background', geometry:'preserve', targetSize:0, forceTranscode:true };
      const result = {};
      let confirms = 0;
      window.confirm = () => { confirms++; return true; };
      for (const [name, encoded] of Object.entries(fixtures)) {
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        const f = new File([bytes], name);
        const output = await prepareUploadPayload(f, modes);
        const decoder = new ImageDecoder({ data: output.buffer, type: output.contentType });
        const original = new ImageDecoder({ data:bytes, type:name.startsWith('apng') ? 'image/png' : 'image/'+name, preferAnimation:true });
        try {
          await Promise.all([decoder.tracks.ready, original.tracks.ready]);
          const times = [];
          const alpha = [];
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          for (let i = 0; i < decoder.tracks.selectedTrack.frameCount; i++) {
            const { image } = await decoder.decode({ frameIndex:i });
            times.push(image.duration / 1000);
            ctx.clearRect(0, 0, 12, 8);
            ctx.drawImage(image, 0, 0);
            alpha.push(ctx.getImageData(0, 0, 1, 1).data[3]);
            image.close();
            const rgba = ctx.getImageData(0, 0, 12, 8).data;
            const sourceFrame = (await original.decode({ frameIndex:i })).image;
            ctx.clearRect(0, 0, 12, 8);
            ctx.drawImage(sourceFrame, 0, 0);
            sourceFrame.close();
            const expected = ctx.getImageData(0, 0, 12, 8).data;
            for (let a = 3; a < expected.length; a += 4) {
              if (rgba[a] !== expected[a]) throw new Error(name+' alpha mismatch in frame '+i);
            }
          }
          result[name] = [output.contentType, output.info.width, output.info.height, times, alpha, decoder.tracks.selectedTrack.repetitionCount];
        } finally { decoder.close(); original.close(); }
        const cut = await prepareUploadPayload(f, { ...modes, scene:'avatar', geometry:'square', targetSize:4, alignPercent:25 });
        result[name+'Crop'] = [cut.info.width, cut.info.height];
        result[name+'Incomplete'] = inspectImageBuffer(bytes.subarray(0, bytes.length-2)).format;
        if (name === 'webp') {
          const pass = await prepareUploadPayload(f, { ...modes, forceTranscode:false });
          result.webpUnchanged = new Uint8Array(pass.buffer).every((b, i) => b === bytes[i]) && !pass.transcoded;
        }
      }
      const c = document.createElement('canvas');
      c.width = 12; c.height = 8;
      c.getContext('2d').fillRect(0, 0, 6, 8);
      for (const mime of ['image/png','image/webp','image/jpeg']) {
        const blob = await new Promise(resolve => c.toBlob(resolve,mime));
        const f = new File([blob], 'test');
        const cut = await prepareUploadPayload(f, { scene:'avatar', geometry:'square', targetSize:4 });
        const pass = await prepareUploadPayload(f, { ...modes, forceTranscode:false });
        result[mime] = [cut.info.width, cut.info.height, cut.contentType, pass.transcoded, pass.info.width, pass.info.height];
      }
      const bitmapFallback = window.createImageBitmap;
      window.createImageBitmap = undefined;
      try {
        const png = await new Promise(resolve => c.toBlob(resolve));
        const cut = await prepareUploadPayload(new File([png],'fallback.png'), { scene:'avatar', geometry:'square', targetSize:4 });
        result.imageFallback = [cut.info.width, cut.info.height, cut.staticAlpha];
      } finally { window.createImageBitmap = bitmapFallback; }
      result.confirms = confirms;
      result.alphaWarning = alphaVerifyNote({ staticAlpha:true }, [{ label:'原图', format:'PNG', hasAlpha:false }]);
      result.alphaOK = alphaVerifyNote({ staticAlpha:true }, [{ label:'原图', format:'PNG', hasAlpha:true }]);
      return result;
    }, fixtures);
    for (const name of Object.keys(fixtures)) {
      const times = name === 'apngPoster' ? [40,70] : [40,70,90];
      assert.deepEqual(results[name], ['image/webp',12,8,times,times.map(() => 0),name === 'gif' ? 3 : 2], name);
      assert.deepEqual(results[name+'Crop'], [4,4]);
      assert.equal(results[name+'Incomplete'], 'UNKNOWN');
    }
    for (const mime of ['image/png','image/webp','image/jpeg']) {
      assert.deepEqual(results[mime], [4,4,'image/png',false,12,8], mime);
    }
    assert.equal(results.confirms, 2);
    assert.equal(results.webpUnchanged, true);
    assert.deepEqual(results.imageFallback, [4,4,true]);
    assert.match(results.alphaWarning, /^⚠/);
    assert.match(results.alphaOK, /^✅/);
    const verification = source.slice(source.indexOf('  function showVerification'), source.indexOf('  async function setDynamicAvatarFlow'));
    const picker = source.slice(source.indexOf('  const fpCounter ='), source.indexOf('  function updateAvatarPreview'));
    await page.addScriptTag({ content: verification });
    const avatar = await page.evaluate(async ({ gif, picker }) => {
      const clip = new File([Uint8Array.from(atob(gif), c => c.charCodeAt(0))], 'avatar.gif');
      const options = { scene:'avatar', geometry:'square', circleMask:true, insertCoverFrameIndex:1 };
      const masked = await prepareUploadPayload(clip, options);
      const decoder = new ImageDecoder({ type:masked.contentType, data:masked.buffer });
      await decoder.tracks.ready;
      const durations = [];
      const corners = [];
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      try {
        for (let i = 0; i < decoder.tracks.selectedTrack.frameCount; i++) {
          const { image } = await decoder.decode({ frameIndex:i });
          durations.push(image.duration / 1000);
          ctx.clearRect(0, 0, 8, 8);
          ctx.drawImage(image, 0, 0);
          corners.push(ctx.getImageData(0, 0, 1, 1).data[3]);
          image.close();
        }
      } finally { decoder.close(); }
      const status = document.createElement('span');
      showVerification(status, masked, [{ label:'180y180', format:'WEBP', frames:4, animated:true, hasAlpha:false }]);
      window.confirm = () => false;
      const jpeg = new File([await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg'))], 'still.jpg');
      let cancelled = false;
      try { await prepareUploadPayload(jpeg, { ...options, insertCoverFrameIndex:0 }); }
      catch (err) { cancelled = err.message.includes('已取消'); }

      const panel = document.createElement('div');
      const element = name => panel.querySelector('#ncm-dm-fp-' + name);
      for (const name of ['counter','circle','square','range','prev','next','confirm','cancel']) {
        const node = document.createElement(['circle','square'].includes(name) ? 'canvas' : 'button');
        node.id = 'ncm-dm-fp-' + name;
        panel.appendChild(node);
      }
      const pick = new Function('panel','avFramePicker','refreshRequest', picker + ';return pickAvatarCoverFrame')(panel, panel, 1);
      const preview = pick(clip, options, 1);
      const confirm = element('confirm');
      const deadline = performance.now() + 5000;
      while (confirm.disabled || !confirm.textContent) {
        if (performance.now() > deadline) throw new Error('First frame preview timed out');
        await new Promise(requestAnimationFrame);
      }
      const originalDecode = ImageDecoder.prototype.decode;
      try {
        ImageDecoder.prototype.decode = async () => { throw new Error('forced preview failure'); };
        const failed = element('next').onclick();
        if (!confirm.disabled) throw new Error('Confirmation was enabled while loading');
        await failed;
        if (!confirm.disabled || !confirm.textContent.includes('失败')) throw new Error('Failed preview was accepted');
      } finally { ImageDecoder.prototype.decode = originalDecode; }
      await element('next').onclick();
      if (confirm.disabled) throw new Error('Successful preview was rejected');
      confirm.click();
      const picked = await preview;
      const supported = ImageDecoder.isTypeSupported;
      let refused = 0;
      try {
        ImageDecoder.isTypeSupported = async () => false;
        for (const task of [pick(clip, options, 1), prepareUploadPayload(clip, options)]) {
          try { await task; } catch (err) { if (err.message.includes('当前浏览器')) refused++; }
        }
      } finally { ImageDecoder.isTypeSupported = supported; }
      return { durations, corners, warning:status.textContent, cancelled, picked, refused };
    }, { gif:fixtures.gif, picker });
    assert.deepEqual(avatar.durations, [16,40,70,90]);
    assert.deepEqual(avatar.corners, [0,0,0,0]);
    assert.match(avatar.warning, /^⚠.*180y180.*未检出透明通道/);
    assert.equal(avatar.cancelled, true);
    assert.equal(avatar.picked, 2);
    assert.equal(avatar.refused, 2);
    const limited = await page.evaluate(async ({ media, gif }) => {
      // Lower only the test budget so a two-frame reduction exercises every codec normally.
      const prepare = new Function('MAX_BYTES','TARGET_SAFE_BYTES','log',media+';return prepareUploadPayload')(10000, 9500, () => {});
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 160;
      const ctx = canvas.getContext('2d');
      const frames = [];
      let seed = 47;
      for (let i = 0; i < 2; i++) {
        const pixels = ctx.createImageData(canvas.width, canvas.height);
        for (let j = 0; j < pixels.data.length; j++) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          pixels.data[j] = j % 4 === 3 ? 255 : seed >>> 24;
        }
        ctx.putImageData(pixels, 0, 0);
        frames.push({ ...extractSingleFrameWebpPayload(await canvasToWebpBuffer(canvas, 0.9)), durationMs:80 });
      }
      const noisy = new File([muxAnimatedWebp(frames, 256, 160)], 'noise.webp');
      const options = { scene:'background', geometry:'preserve', targetSize:0 };
      const small = await prepare(noisy, options);
      const data = Uint8Array.from(atob(gif), c => c.charCodeAt(0));
      const f = new File([data], 'a.gif');
      // A fresh module gets its own capability cache, as a WebKit/incompatible browser would.
      const fallback = new Function('ImageDecoder','MAX_BYTES','TARGET_SAFE_BYTES','log',media+';return prepareUploadPayload')(undefined, data.length, data.length, () => {});
      const unchanged = await fallback(f, options);
      window.confirm = () => false;
      let cancelled = false;
      try { await fallback(f, { scene:'avatar', geometry:'square' }); }
      catch (err) { cancelled = err.message.includes('已取消'); }
      let overLimit = false;
      try { await fallback(noisy, options); }
      catch (err) { overLimit = err.message.includes('超过'); }
      return [small.buffer.byteLength <= 10000, small.info.frames, small.info.width < 256, unchanged.transcoded, cancelled, overLimit];
    }, { media, gif:fixtures.gif });
    assert.deepEqual(limited, [true,2,true,false,true,true]);
    const originalFallback = await page.evaluate(async ({ media, gif }) => {
      const bytes = Uint8Array.from(atob(gif), c => c.charCodeAt(0));
      const file = new File([bytes], 'compact.gif');
      const prepare = new Function('MAX_BYTES', 'log', media+';return prepareUploadPayload')(bytes.length, () => {});
      const options = { scene:'background', geometry:'preserve', targetSize:0 };
      // This 12 × 8 GIF fits exactly. Its WebP frame headers and payloads do not.
      // Force the encoder once to independently establish that no WebP plan fits.
      let forcedOverLimit = false;
      try { await prepare(file, { ...options, forceTranscode:true }); }
      catch (err) {
        if (!/5\s*MB|5\s*MiB/i.test(err.message)) throw err;
        forcedOverLimit = true;
      }
      const output = await prepare(file, options);
      const unchanged = output.buffer.byteLength === bytes.length &&
        new Uint8Array(output.buffer).every((b,i) => b === bytes[i]);
      return [forcedOverLimit, output.contentType, output.transcoded, output.info.frames, unchanged];
    }, { media, gif:fixtures.gif });
    assert.deepEqual(originalFallback, [true,'image/gif',false,3,true]);
    const tiers = await page.evaluate(async media => {
      // Measure actual codec output on this browser so the budget works across libwebp versions.
      const makePrepare = new Function('MAX_BYTES', 'TARGET_SAFE_BYTES', 'log', media + ';return prepareUploadPayload');
      async function encode(file, budget) {
        const prepare = makePrepare(budget, Math.floor(budget * 4.85 / 5), () => {});
        return prepare(file, { scene:'background', geometry:'preserve', forceTranscode:true });
      }
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const frames = [];
      let seed = 17;
      for (let index = 0; index < 6; index++) {
        const pixels = ctx.createImageData(canvas.width, canvas.height);
        for (let i = 0; i < pixels.data.length; i++) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          pixels.data[i] = i % 4 === 3 ? 255 : seed >>> 24;
        }
        ctx.putImageData(pixels, 0, 0);
        // Only the last frame contains this red corner. Its presence is checked after re-decoding.
        ctx.fillStyle = index === 5 ? '#ff0000' : '#000000';
        ctx.fillRect(0, 0, 40, 40);
        frames.push(extractSingleFrameWebpPayload(await canvasToWebpBuffer(canvas, 0.9)));
      }
      function makeClip(times) {
        const timed = frames.map((frame, i) => ({ ...frame, durationMs:times[i] }));
        return new File([muxAnimatedWebp(timed, canvas.width, canvas.height)], 'timing.webp');
      }
      async function timeline(output) {
        const decoder = new ImageDecoder({ data:output.buffer, type:'image/webp', preferAnimation:true });
        try {
          await decoder.tracks.ready;
          const times = [];
          let redAtEnd = false;
          const count = decoder.tracks.selectedTrack.frameCount;
          for (let i = 0; i < count; i++) {
            const { image } = await decoder.decode({ frameIndex:i });
            try {
              times.push(image.duration / 1000);
              if (i === count - 1) {
                ctx.drawImage(image, 0, 0);
                const [r,g,b] = ctx.getImageData(3,3,1,1).data;
                redAtEnd = r > 180 && g < 50 && b < 50;
              }
            } finally { image.close(); }
          }
          return { times, redAtEnd };
        } finally { decoder.close(); }
      }
      const slowTimes = [80,100,120,100,90,110];
      const slowClip = makeClip(slowTimes);
      const full = await encode(slowClip, 5 * 1024 * 1024);
      const firstSize = full.buffer.byteLength;
      // Full output is 98% of this ceiling, equivalent to 4.9 MiB of a 5 MiB budget.
      const edgeBudget = Math.ceil(firstSize / 0.98);
      const edge = await encode(slowClip, edgeBudget);
      // Just above the byte limit: the old policy lowered quality at the same dimensions.
      const justOver = await encode(slowClip, firstSize - 1);
      const shrinkBudget = Math.floor(firstSize * 0.35);
      const shrunk = await encode(slowClip, shrinkBudget);
      // 42 + 42 touches the allowed boundary, while 45 + 40 exceeds it.
      const fastTimes = [42,42,45,40,40,31];
      const fastClip = makeClip(fastTimes);
      // Find a sub-ceiling where removing a high-rate frame is necessary. The
      // thresholds are measured, not hardcoded to one version of the browser encoder.
      let fallback;
      let budget = shrinkBudget;
      while (budget > 200) {
        budget = Math.floor(budget * 0.85);
        try {
          const candidate = await encode(fastClip, budget);
          if (candidate.info.frames < frames.length) {
            fallback = candidate;
            break;
          }
        } catch (err) {
          if (!/5\s*MB|5\s*MiB/i.test(err.message)) throw err;
          break;
        }
      }
      if (!fallback) throw new Error('No usable high-rate frame-reduction tier');
      let slowAtLimit = null;
      try { slowAtLimit = (await timeline(await encode(slowClip, budget))).times; }
      catch (err) { if (!/5\s*MB|5\s*MiB/i.test(err.message)) throw err; }
      return {
        edgeBudget, firstSize, edgeSize:edge.buffer.byteLength, edge:await timeline(edge),
        firstShrink:[justOver.info.width, justOver.info.height], firstShrinkTimes:(await timeline(justOver)).times,
        shrinkBudget, shrinkSize:shrunk.buffer.byteLength, shrinkWidth:shrunk.info.width, shrunk:await timeline(shrunk),
        fast:await timeline(fallback), slowAtLimit, fastTimes, slowTimes
      };
    }, media);
    assert.ok(tiers.firstSize > tiers.edgeBudget * 0.97 && tiers.firstSize <= tiers.edgeBudget);
    assert.equal(tiers.edgeSize, tiers.firstSize, 'first full-frame plan within the hard ceiling should win');
    assert.deepEqual(tiers.edge.times, tiers.slowTimes);
    assert.deepEqual(tiers.firstShrink, [163,109], 'first retry scales both dimensions to 85%');
    assert.deepEqual(tiers.firstShrinkTimes, tiers.slowTimes);
    assert.ok(tiers.shrinkWidth < 192 && tiers.shrinkSize <= tiers.shrinkBudget);
    assert.deepEqual(tiers.shrunk.times, tiers.slowTimes, 'downsize before discarding frames');
    assert.ok(tiers.fast.times.length < tiers.fastTimes.length);
    assert.ok(tiers.fast.times.every(t => t <= 84));
    assert.ok(tiers.fast.times.includes(45), 'a duration that cannot form a permitted pair must stay separate');
    assert.equal(tiers.fast.times.reduce((a,b) => a+b), tiers.fastTimes.reduce((a,b) => a+b));
    assert.equal(tiers.fast.times.at(-1), tiers.fastTimes.at(-1));
    assert.equal(tiers.fast.redAtEnd, true, 'retain the actual final frame');
    if (tiers.slowAtLimit) assert.deepEqual(tiers.slowAtLimit, tiers.slowTimes);
    console.log('PASS browser animation, alpha, crop, byte-preserving paths and malformed input');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
