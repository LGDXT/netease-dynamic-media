// ==UserScript==
// @name         网易云动态头像 & 歌单封面助手
// @namespace    https://github.com/LGDXT/netease-dynamic-media
// @version      1.0.0
// @description  在网易云音乐网页版一键设置动态头像与批量更换歌单动态封面（内置 GIF 1:1 动画 WebP 浏览器转码、跳过 op 直传 NOS 与字节级验帧）。源自 yuan-dev39/netease-dynamic-avatar 思路扩展改写。
// @author       LGDXT (based on yuan-dev39 / 羽瀕川二八卜)
// @license      MIT
// @match        https://music.163.com/*
// @run-at       document-idle
// @grant        none
// @homepageURL  https://github.com/LGDXT/netease-dynamic-media
// @supportURL   https://github.com/LGDXT/netease-dynamic-media/issues
// @downloadURL  https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js
// @updateURL    https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js
// ==/UserScript==

// ============================================================
// 网易云音乐 · 动态头像 & 歌单动态封面助手 (Core Engine & UI)
//
// 原型致谢:
//   核心绕过思路源自 yuan-dev39 (bilibili: 羽瀕川二八卜) 的开源项目:
//   https://github.com/yuan-dev39/netease-dynamic-avatar (MIT License)
//
// 本改写版包含:
//   1. 动态头像替换 (/api/user/avatar/upload/v1) + 三尺寸字节验帧 + 风控 key 自动扫描兜底
//   2. 歌单动态封面批量替换 (/api/playlist/cover/update) + 自建歌单列表 + 会话内一键回退原封面
//   3. 纯浏览器端 GIF/动图 -> 1:1 动画 WebP 转码器 (WebCodecs ImageDecoder + Canvas + 纯 JS RIFF/WEBP 封装)
//      无需本地安装 Python / Pillow，直接选任意比例 GIF 或大图即可自动裁切压制并上传
//   4. 修复 LBS 返回 http:// 导致的 HTTPS Mixed Content 拦截、18 位 docId 精度丢失，并内置 /weapi 自动降级
// ============================================================
(() => {
  'use strict';

  // 仅在顶层 music.163.com 框架挂载，避免 #g_iframe 内部重复注入
  if (window !== window.top && !window.__NCM_DYN_ALLOW_IFRAME__) return;
  if (!/\.163\.com$/i.test(location.hostname)) return;

  // 若已挂载，直接展开面板
  if (window.NCMDynMedia && typeof window.NCMDynMedia.toggle === 'function') {
    window.NCMDynMedia.open();
    return;
  }

  const VERSION = '1.0.0';
  const LAUNCHER_ID = 'ncm-dyn-media-launcher';
  const PANEL_ID = 'ncm-dyn-media-panel';
  const DEFAULT_RISK_KEY = 'bd5d2f973ef74cd2a61325a412ae54d9';
  const MAX_BYTES = 5 * 1024 * 1024;
  const TARGET_SAFE_BYTES = Math.floor(4.85 * 1024 * 1024);

  const WEAPI_PUBKEY = '010001';
  const WEAPI_NONCE = '0CoJUm6Qyw8W8jud';
  const WEAPI_MODULUS =
    '00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7';

  const log = (...a) => console.log('%c[网易云动态助手]', 'color:#e60026;font-weight:bold', ...a);

  const getW = () => {
    const f = document.querySelector('#g_iframe');
    return (f && f.contentWindow) || window;
  };
  const getCsrf = () => (document.cookie.match(/(?:^|;\s*)__csrf=([^;]+)/) || [])[1] || '';
  const toHttps = (u) => String(u || '').replace(/^http:\/\//i, 'https://');
  const escHtml = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // ============================================================
  // 1. 二进制图像格式、分辨率与真实动画帧数解析（支持 WEBP & GIF）
  // ============================================================
  function inspectImageBuffer(buf) {
    const u = new Uint8Array(buf);
    if (u.length < 12) return { format: 'UNKNOWN', animated: false, frames: 0, width: 0, height: 0 };

    const head4 = String.fromCharCode(u[0], u[1], u[2], u[3]);
    const head6 = head4 + String.fromCharCode(u[4], u[5]);

    // WebP (RIFF....WEBP)
    if (head4 === 'RIFF' && String.fromCharCode(u[8], u[9], u[10], u[11]) === 'WEBP') {
      const dv = new DataView(buf);
      let i = 12;
      let anmf = 0;
      let hasAnim = false;
      let width = 0;
      let height = 0;
      while (i + 8 <= buf.byteLength) {
        const id = String.fromCharCode(u[i], u[i + 1], u[i + 2], u[i + 3]);
        const sz = dv.getUint32(i + 4, true);
        const p = i + 8;
        if (id === 'VP8X' && sz >= 10 && p + 10 <= u.length) {
          width = 1 + (u[p + 4] | (u[p + 5] << 8) | (u[p + 6] << 16));
          height = 1 + (u[p + 7] | (u[p + 8] << 8) | (u[p + 9] << 16));
        } else if (!width && id === 'VP8 ' && sz >= 10 && p + 10 <= u.length) {
          if (u[p + 3] === 0x9d && u[p + 4] === 0x01 && u[p + 5] === 0x2a) {
            width = (u[p + 6] | (u[p + 7] << 8)) & 0x3fff;
            height = (u[p + 8] | (u[p + 9] << 8)) & 0x3fff;
          }
        } else if (!width && id === 'VP8L' && sz >= 5 && p + 5 <= u.length && u[p] === 0x2f) {
          const bits = (u[p + 1] | (u[p + 2] << 8) | (u[p + 3] << 16) | (u[p + 4] << 24)) >>> 0;
          width = 1 + (bits & 0x3fff);
          height = 1 + ((bits >>> 14) & 0x3fff);
        }
        if (id === 'ANIM') hasAnim = true;
        if (id === 'ANMF') anmf++;
        if (sz > buf.byteLength || i + 8 + sz > buf.byteLength + 1) break;
        i += 8 + sz + (sz & 1);
      }
      const frames = anmf > 0 ? anmf : 1;
      return { format: 'WEBP', animated: hasAnim && frames > 1, frames, width, height };
    }

    // GIF (GIF87a / GIF89a)
    if (head6 === 'GIF87a' || head6 === 'GIF89a') {
      if (u.length < 13) return { format: 'GIF', animated: false, frames: 0, width: 0, height: 0 };
      const width = u[6] | (u[7] << 8);
      const height = u[8] | (u[9] << 8);
      let p = 13;
      if (u[10] & 0x80) p += 3 * (1 << ((u[10] & 0x07) + 1));
      let frames = 0;
      while (p < u.length) {
        const intro = u[p];
        if (intro === 0x3b) break;
        if (intro === 0x21) {
          p += 2;
          while (p < u.length && u[p] !== 0) p += 1 + u[p];
          p++;
        } else if (intro === 0x2c) {
          if (p + 10 > u.length) break;
          frames++;
          const packed = u[p + 9];
          p += 10;
          if (packed & 0x80) p += 3 * (1 << ((packed & 0x07) + 1));
          p++;
          while (p < u.length && u[p] !== 0) p += 1 + u[p];
          p++;
        } else {
          break;
        }
      }
      return { format: 'GIF', animated: frames > 1, frames: frames || 1, width, height };
    }

    if (u[0] === 0xff && u[1] === 0xd8) return { format: 'JPEG', animated: false, frames: 1, width: 0, height: 0 };
    if (u[0] === 0x89 && head4.slice(1) === 'PNG') return { format: 'PNG', animated: false, frames: 1, width: 0, height: 0 };
    return { format: head4, animated: false, frames: 1, width: 0, height: 0 };
  }

  // ============================================================
  // 2. 纯浏览器端 GIF/动图 -> 1:1 动画 WebP 转码与 RIFF 容器封装器
  // ============================================================
  function writeFourCC(arr, offset, str) {
    for (let i = 0; i < 4; i++) arr[offset + i] = str.charCodeAt(i);
  }
  function writeU32LE(arr, offset, val) {
    arr[offset] = val & 0xff;
    arr[offset + 1] = (val >>> 8) & 0xff;
    arr[offset + 2] = (val >>> 16) & 0xff;
    arr[offset + 3] = (val >>> 24) & 0xff;
  }
  function writeU24LE(arr, offset, val) {
    arr[offset] = val & 0xff;
    arr[offset + 1] = (val >>> 8) & 0xff;
    arr[offset + 2] = (val >>> 16) & 0xff;
  }

  function extractSingleFrameWebpPayload(singleFrameBuf) {
    const u = new Uint8Array(singleFrameBuf);
    const dv = new DataView(singleFrameBuf);
    if (
      u.length < 16 ||
      String.fromCharCode(u[0], u[1], u[2], u[3]) !== 'RIFF' ||
      String.fromCharCode(u[8], u[9], u[10], u[11]) !== 'WEBP'
    ) {
      throw new Error('Canvas 未输出合法的 WebP 帧（当前浏览器可能不支持 image/webp 编码）');
    }

    let i = 12;
    let alphChunk = null;
    let imageChunk = null;
    let hasAlpha = false;

    while (i + 8 <= u.length) {
      const id = String.fromCharCode(u[i], u[i + 1], u[i + 2], u[i + 3]);
      const sz = dv.getUint32(i + 4, true);
      const paddedTotal = 8 + sz + (sz & 1);
      // 补齐末尾可能省略的偶数对齐字节 0x00
      const chunkBytes = new Uint8Array(paddedTotal);
      chunkBytes.set(u.subarray(i, Math.min(u.length, i + 8 + sz)), 0);

      if (id === 'ALPH') {
        alphChunk = chunkBytes;
        hasAlpha = true;
      } else if (id === 'VP8 ' || id === 'VP8L') {
        imageChunk = chunkBytes;
        if (id === 'VP8L' && sz >= 5 && i + 13 <= u.length) {
          if ((u[i + 8 + 4] & 0x10) !== 0) hasAlpha = true;
        }
      }
      i += paddedTotal;
    }

    if (!imageChunk) throw new Error('单帧 WebP 中未找到 VP8 / VP8L 数据块');
    return { alphChunk, imageChunk, hasAlpha };
  }

  function muxAnimatedWebp(encodedFrames, width, height) {
    if (!encodedFrames.length) throw new Error('没有可封装的动画帧');
    const anyAlpha = encodedFrames.some((f) => f.hasAlpha);
    const anmfChunks = [];
    let totalAnmfLen = 0;

    for (const f of encodedFrames) {
      const alphLen = f.alphChunk ? f.alphChunk.length : 0;
      const subLen = alphLen + f.imageChunk.length;
      const payloadSize = 16 + subLen;
      const anmf = new Uint8Array(8 + payloadSize);

      writeFourCC(anmf, 0, 'ANMF');
      writeU32LE(anmf, 4, payloadSize);
      writeU24LE(anmf, 8, 0); // Frame X = 0
      writeU24LE(anmf, 11, 0); // Frame Y = 0
      writeU24LE(anmf, 14, width - 1);
      writeU24LE(anmf, 17, height - 1);
      const dur = Math.min(0xffffff, Math.max(20, Math.round(f.durationMs || 100)));
      writeU24LE(anmf, 20, dur);
      // Bit 1 = 1 (DO_NOT_BLEND: 全画幅直接覆盖像素，防止透明帧叠影), Bit 0 = 0 (DISPOSE_NONE)
      anmf[23] = 0x02;

      let pos = 24;
      if (f.alphChunk) {
        anmf.set(f.alphChunk, pos);
        pos += f.alphChunk.length;
      }
      anmf.set(f.imageChunk, pos);

      anmfChunks.push(anmf);
      totalAnmfLen += anmf.length;
    }

    // RIFF(12) + VP8X(18) + ANIM(14) + ANMF...
    const totalSize = 12 + 18 + 14 + totalAnmfLen;
    const out = new Uint8Array(totalSize);

    writeFourCC(out, 0, 'RIFF');
    writeU32LE(out, 4, totalSize - 8);
    writeFourCC(out, 8, 'WEBP');

    // VP8X chunk
    writeFourCC(out, 12, 'VP8X');
    writeU32LE(out, 16, 10);
    out[20] = 0x02 | (anyAlpha ? 0x10 : 0x00); // Animation flag + optional Alpha flag
    out[21] = 0;
    out[22] = 0;
    out[23] = 0;
    writeU24LE(out, 24, width - 1);
    writeU24LE(out, 27, height - 1);

    // ANIM chunk (BGRA=0, LoopCount=0 无限循环)
    writeFourCC(out, 30, 'ANIM');
    writeU32LE(out, 34, 6);
    out[38] = 0;
    out[39] = 0;
    out[40] = 0;
    out[41] = 0;
    out[42] = 0;
    out[43] = 0;

    let offset = 44;
    for (const c of anmfChunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out.buffer;
  }

  function canvasToWebpBuffer(canvas, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('canvas.toBlob 输出为空'));
          blob.arrayBuffer().then(resolve, reject);
        },
        'image/webp',
        quality
      );
    });
  }

  async function transcodeToSquareAnimatedWebp(srcBuf, srcInfo, opts, onProgress) {
    if (typeof ImageDecoder !== 'function') {
      throw new Error('当前浏览器不支持 WebCodecs ImageDecoder，请使用 Chrome 94+ / Edge 94+ 或先用 cli/make_animated_webp.py 转码');
    }

    const mime = srcInfo.format === 'GIF' ? 'image/gif' : 'image/webp';
    const alignRatio = Math.min(1, Math.max(0, (opts.alignPercent ?? 50) / 100));
    const baseSide = Math.min(srcInfo.width || 480, srcInfo.height || 480);
    const initialSize = opts.targetSize > 0 ? opts.targetSize : baseSide;

    // 阶梯压缩档位：确保最终产物 < 4.85MB
    const attempts = [
      { size: initialSize, quality: 0.80, step: 1 },
      { size: initialSize, quality: 0.65, step: 1 },
      { size: Math.min(initialSize, 360), quality: 0.66, step: 2 },
      { size: Math.min(initialSize, 260), quality: 0.58, step: 2 },
    ];

    let lastBuf = null;
    for (let aIdx = 0; aIdx < attempts.length; aIdx++) {
      const plan = attempts[aIdx];
      const decoder = new ImageDecoder({ data: srcBuf.slice(0), type: mime });
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      const totalFrames = track.frameCount || srcInfo.frames;

      if (totalFrames <= 1) {
        decoder.close();
        throw new Error('源文件解码后仅有 1 帧，不是多帧动图');
      }

      const canvas = document.createElement('canvas');
      canvas.width = plan.size;
      canvas.height = plan.size;
      const ctx = canvas.getContext('2d', { willReadFrequently: false });

      const encodedFrames = [];
      try {
        for (let i = 0; i < totalFrames; i += plan.step) {
          if (onProgress && (i === 0 || i % 4 === 0 || i + plan.step >= totalFrames)) {
            const tierLabel = aIdx > 0 ? ` (体积超限自动降档 #${aIdx + 1})` : '';
            onProgress(`浏览器转码 1:1 动画 WebP: ${Math.min(i + 1, totalFrames)}/${totalFrames} 帧${tierLabel}...`);
          }

          // 若抽帧 (step > 1)，仍按顺序解码或直取目标帧，并累加被跳过帧的时长以保持原倍速
          let accDurationUs = 0;
          let targetFrame = null;
          for (let sub = 0; sub < plan.step && i + sub < totalFrames; sub++) {
            const dec = await decoder.decode({ frameIndex: i + sub });
            accDurationUs += dec.image.duration || 100000;
            if (sub === 0) {
              targetFrame = dec.image;
            } else {
              dec.image.close();
            }
          }

          if (!targetFrame) continue;
          const fw = targetFrame.displayWidth || targetFrame.codedWidth;
          const fh = targetFrame.displayHeight || targetFrame.codedHeight;
          const sSide = Math.min(fw, fh);
          const sx = Math.round((fw - sSide) * alignRatio);
          const sy = Math.round((fh - sSide) * alignRatio);

          ctx.clearRect(0, 0, plan.size, plan.size);
          ctx.drawImage(targetFrame, sx, sy, sSide, sSide, 0, 0, plan.size, plan.size);
          targetFrame.close();

          let durMs = Math.round(accDurationUs / 1000);
          if (durMs <= 10) durMs = 100;

          const singleWebp = await canvasToWebpBuffer(canvas, plan.quality);
          const parts = extractSingleFrameWebpPayload(singleWebp);
          encodedFrames.push({ ...parts, durationMs: durMs });
        }
      } finally {
        decoder.close();
      }

      if (encodedFrames.length <= 1) {
        throw new Error('抽帧后剩余帧数不足 2 帧，请更换帧数更多的动图');
      }

      lastBuf = muxAnimatedWebp(encodedFrames, plan.size, plan.size);
      log(
        `转码完成 [档位 ${aIdx + 1}]: ${plan.size}x${plan.size}, ${encodedFrames.length} 帧, ${(lastBuf.byteLength / 1024).toFixed(1)} KB`
      );
      if (lastBuf.byteLength <= TARGET_SAFE_BYTES) {
        return lastBuf;
      }
    }

    if (lastBuf && lastBuf.byteLength <= MAX_BYTES) return lastBuf;
    throw new Error(`动图在多轮降档压制后仍达 ${(lastBuf.byteLength / 1024 / 1024).toFixed(2)} MB (>5MB)，请裁剪时长后再试`);
  }

  async function prepareUploadPayload(file, opts, onProgress) {
    const rawBuf = await file.arrayBuffer();
    const info = inspectImageBuffer(rawBuf);
    log('选中文件检查:', file.name, info, `${(rawBuf.byteLength / 1024).toFixed(1)} KB`);

    if (info.format !== 'WEBP' && info.format !== 'GIF') {
      throw new Error(`所选文件「${file.name}」是静态图片 (${info.format})，请选择 GIF 或动画 WebP`);
    }
    if (!info.animated || info.frames <= 1) {
      throw new Error(`所选文件「${file.name}」仅包含 ${info.frames} 帧（静态图），上传后不会有动效`);
    }

    const isSquare = info.width > 0 && info.width === info.height;
    const underLimit = rawBuf.byteLength <= MAX_BYTES;

    // 智能直传：已是 1:1 动画 WebP 且 <= 5MB 且未勾选强制重转码 -> 原字节零损秒传
    if (!opts.forceTranscode && info.format === 'WEBP' && isSquare && underLimit) {
      log('命中零损直传通道：已是 1:1 动画 WebP 且体积合规');
      return {
        buffer: rawBuf,
        contentType: 'image/webp',
        info,
        transcoded: false,
      };
    }

    // 若浏览器不支持 ImageDecoder，且原文件已是 <=5MB 的 1:1 GIF，可降级原字节直传 GIF
    if (typeof ImageDecoder !== 'function' && info.format === 'GIF' && isSquare && underLimit && !opts.forceTranscode) {
      return {
        buffer: rawBuf,
        contentType: 'image/gif',
        info,
        transcoded: false,
      };
    }

    // 其余情况（.gif、非 1:1 长方形动图、>5MB 超限动图、或强制重裁切）一律浏览器内转成 1:1 动画 WebP
    const outBuf = await transcodeToSquareAnimatedWebp(rawBuf, info, opts, onProgress);
    const outInfo = inspectImageBuffer(outBuf);
    return {
      buffer: outBuf,
      contentType: 'image/webp',
      info: outInfo,
      transcoded: true,
    };
  }

  // ============================================================
  // 3. 网易云 API 请求、NOS 直传（跳过 /upload/img/op）与风控获取
  // ============================================================
  async function postNeteaseApi(apiPath, paramsObj) {
    const W = getW();
    const csrf = getCsrf();
    const qUrl = csrf ? `${apiPath}?csrf_token=${encodeURIComponent(csrf)}` : apiPath;

    const form = new URLSearchParams();
    for (const [k, v] of Object.entries(paramsObj)) form.set(k, String(v));
    if (csrf) form.set('csrf_token', csrf);

    const r = await W.fetch(qUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const text = await r.text();
    const json = JSON.parse(text);
    json._raw = text;
    if (json && json.code === 200) return json;

    // 自动回退 weapi 加密通道
    const asrsea = W.asrsea || window.asrsea;
    if (asrsea && apiPath.startsWith('/api/')) {
      const payload = { ...paramsObj, csrf_token: csrf };
      const enc = asrsea(JSON.stringify(payload), WEAPI_PUBKEY, WEAPI_MODULUS, WEAPI_NONCE);
      const weapiUrl =
        apiPath.replace(/^\/api\//, '/weapi/') + (csrf ? `?csrf_token=${encodeURIComponent(csrf)}` : '');
      const wForm = new URLSearchParams({ params: enc.encText, encSecKey: enc.encSecKey });
      const wr = await W.fetch(weapiUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: wForm.toString(),
      });
      const wText = await wr.text();
      const wJson = JSON.parse(wText);
      wJson._raw = wText;
      return wJson;
    }
    return json;
  }

  function callWmTokenOnce(key) {
    return new Promise((resolve) => {
      const W = getW();
      const wm = W.WM || window.WM;
      if (!wm || typeof wm.getToken !== 'function') return resolve('');
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve('');
        }
      }, 3000);
      try {
        wm.getToken(key, (token) => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve(token || '');
          }
        });
      } catch (_) {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve('');
        }
      }
    });
  }

  // 获取风控 checkToken（若默认 key 轮换失效，自动扫描页面加载的网易云脚本提取新 key）
  async function acquireRiskCheckToken() {
    const first = await callWmTokenOnce(DEFAULT_RISK_KEY);
    if (first) return first;

    const scriptUrls = new Set();
    const collectScripts = (doc) => {
      if (!doc) return;
      doc.querySelectorAll('script[src]').forEach((s) => {
        if (/music\.126\.net\/.*(?:profile|core)/i.test(s.src)) scriptUrls.add(s.src);
      });
    };
    collectScripts(document);
    try {
      const f = document.querySelector('#g_iframe');
      if (f && f.contentDocument) collectScripts(f.contentDocument);
    } catch (_) {}

    for (const url of scriptUrls) {
      try {
        const jsText = await (await fetch(toHttps(url))).text();
        const matches = [...jsText.matchAll(/WM\.getToken\(["']([0-9a-f]{32})["']/gi)];
        for (const m of matches) {
          const candidateKey = m[1];
          if (candidateKey === DEFAULT_RISK_KEY) continue;
          const tok = await callWmTokenOnce(candidateKey);
          if (tok) {
            log('自动发现轮换后的 WM.getToken key:', candidateKey);
            return tok;
          }
        }
      } catch (_) {}
    }
    return '';
  }

  async function uploadBufferToNos(buffer, contentType, onProgress) {
    if (onProgress) onProgress('申请 NOS 上传凭证...');
    const alloc = await postNeteaseApi('/api/nos/token/alloc', {
      filename: 'a.jpg',
      ext: 'jpg',
      type: 'image',
      bucket: 'yyimgs',
      local: 'false',
      nos_product: '0',
      return_body: JSON.stringify({ code: 200, size: '$(ObjectSize)' }),
    });
    if (!alloc || alloc.code !== 200 || !alloc.result) {
      throw new Error(`申请 NOS 凭证失败 (code=${alloc && alloc.code}): ${JSON.stringify(alloc)}`);
    }

    const { bucket, objectKey, token } = alloc.result;
    // 直接从原始 JSON 文本提取 18 位十进制 docId，规避 JS Number 精度丢失
    const rawMatch = alloc._raw && alloc._raw.match(/"docId"\s*:\s*"?(\d+)"?/);
    const docId = (rawMatch && rawMatch[1]) || String(objectKey).split('/').pop() || String(alloc.result.docId);

    if (onProgress) onProgress('原始动图字节直传 NOS（跳过 op 裁切）...');
    let host = 'https://nosup-hz1.127.net';
    try {
      const lbs = await (
        await fetch('https://wanproxy.127.net/lbs?version=1.0&bucketname=' + encodeURIComponent(bucket))
      ).json();
      if (Array.isArray(lbs.upload)) {
        for (const cand of lbs.upload) {
          const clean = String(cand).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
          if (clean && !/^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(clean)) {
            host = 'https://' + clean;
            break;
          }
        }
      }
    } catch (_) {}

    const putUrl = `${host}/${bucket}/${objectKey}?offset=0&complete=true&version=1.0`;
    const up = await fetch(putUrl, {
      method: 'POST',
      headers: {
        'x-nos-token': token,
        'Content-Type': contentType || 'image/webp',
      },
      body: buffer,
    });
    const upText = await up.text();
    if (up.status !== 200) {
      throw new Error(`NOS 上传失败 (HTTP ${up.status}): ${upText.slice(0, 160)}`);
    }
    return { bucket, objectKey, docId };
  }

  async function verifyCdnUrls(baseUrl, sizeParams) {
    const cleanBase = toHttps(baseUrl).split('?')[0];
    const results = [];
    for (const param of sizeParams) {
      const targetUrl = param ? `${cleanBase}?param=${param}` : cleanBase;
      const buf = await (await fetch(targetUrl, { cache: 'no-store' })).arrayBuffer();
      const parsed = inspectImageBuffer(buf);
      results.push({ label: param || '原图', url: targetUrl, byteLength: buf.byteLength, ...parsed });
    }
    return { cleanBase, results };
  }

  // ---- 业务 A：设置动态头像 ----
  async function setDynamicAvatarFlow(file, transcodeOpts, onProgress) {
    const prepared = await prepareUploadPayload(file, transcodeOpts, onProgress);
    const { objectKey, docId } = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);

    if (onProgress) onProgress('生成风控签名并绑定动态头像...');
    const checkToken = await acquireRiskCheckToken();
    if (!checkToken) {
      throw new Error('未能从页面获取 WM.getToken 风控签名，请刷新网易云页面后再试');
    }

    const res = await postNeteaseApi('/api/user/avatar/upload/v1', {
      imgid: String(docId),
      checkToken,
    });
    if (!res || res.code !== 200) {
      throw new Error(`设置头像失败 (code=${res && res.code}): ${(res && res.message) || JSON.stringify(res)}`);
    }

    if (onProgress) onProgress('回读 CDN 多尺寸字节校验动画帧...');
    const avatarUrl = toHttps(res.url || `https://p1.music.126.net/${objectKey}.jpg`);
    const verified = await verifyCdnUrls(avatarUrl, ['', '180y180', '60y60']);
    return { docId, avatarUrl: verified.cleanBase, prepared, verified: verified.results };
  }

  // ---- 业务 B：设置歌单动态封面 ----
  async function setDynamicPlaylistCoverFlow(playlistId, file, transcodeOpts, onProgress) {
    const prepared = await prepareUploadPayload(file, transcodeOpts, onProgress);
    const { objectKey, docId } = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);

    if (onProgress) onProgress(`绑定歌单封面 (docId=${docId})...`);
    let bindRes = await postNeteaseApi('/api/playlist/cover/update', {
      id: String(playlistId),
      coverImgId: String(docId),
    });
    if (!bindRes || bindRes.code !== 200) {
      const checkToken = await acquireRiskCheckToken();
      if (checkToken) {
        bindRes = await postNeteaseApi('/api/playlist/cover/update', {
          id: String(playlistId),
          coverImgId: String(docId),
          checkToken,
        });
      }
    }
    if (!bindRes || bindRes.code !== 200) {
      throw new Error(
        `绑定歌单封面失败 (code=${bindRes && bindRes.code}): ${(bindRes && (bindRes.message || bindRes.msg)) || JSON.stringify(bindRes)}`
      );
    }

    if (onProgress) onProgress('回读歌单详情与 200y200 缩略图验帧...');
    let coverUrl = bindRes.url || (bindRes.data && bindRes.data.url) || '';
    try {
      const detail = await postNeteaseApi('/api/v6/playlist/detail', { id: String(playlistId), n: '0' });
      if (detail && detail.playlist && detail.playlist.coverImgUrl) {
        coverUrl = detail.playlist.coverImgUrl;
      }
    } catch (_) {}
    if (!coverUrl) coverUrl = `https://p1.music.126.net/${objectKey}.jpg`;

    const verified = await verifyCdnUrls(coverUrl, ['', '200y200']);
    return { docId, coverUrl: verified.cleanBase, prepared, verified: verified.results };
  }

  async function restorePlaylistCover(playlistId, oldCoverImgId) {
    const res = await postNeteaseApi('/api/playlist/cover/update', {
      id: String(playlistId),
      coverImgId: String(oldCoverImgId),
    });
    if (!res || res.code !== 200) {
      throw new Error(`回退失败 (code=${res && res.code}): ${JSON.stringify(res)}`);
    }
    const detail = await postNeteaseApi('/api/v6/playlist/detail', { id: String(playlistId), n: '0' });
    return toHttps((detail && detail.playlist && detail.playlist.coverImgUrl) || res.url || '');
  }

  // ---- 用户信息与歌单拉取 ----
  async function fetchCurrentUser() {
    const acc = await postNeteaseApi('/api/nuser/account/get', {});
    if (acc && acc.profile && acc.profile.userId) {
      return {
        uid: acc.profile.userId,
        nickname: acc.profile.nickname,
        avatarUrl: toHttps(acc.profile.avatarUrl || ''),
      };
    }
    const W = getW();
    const gu = W.GUser || window.GUser;
    if (gu && gu.userId > 0) {
      return {
        uid: gu.userId,
        nickname: gu.nickname || '当前用户',
        avatarUrl: toHttps(gu.avatarUrl || ''),
      };
    }
    return null;
  }

  async function fetchCreatedPlaylists(uid) {
    const res = await postNeteaseApi('/api/user/playlist', {
      uid: String(uid),
      limit: '1000',
      offset: '0',
    });
    if (!res || res.code !== 200 || !Array.isArray(res.playlist)) {
      throw new Error('拉取歌单失败: ' + JSON.stringify(res));
    }
    return res.playlist.filter((p) => p && ((p.creator && p.creator.userId === uid) || p.userId === uid));
  }

  function pickLocalFile() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/gif,image/webp,image/*';
      input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      input.onchange = () => {
        const f = input.files && input.files[0];
        input.remove();
        resolve(f || null);
      };
      document.body.appendChild(input);
      input.click();
    });
  }

  function parsePlaylistInput(raw) {
    const s = String(raw || '').trim();
    if (/^\d+$/.test(s)) return s;
    const m = s.match(/[?&]id=(\d+)/);
    return m ? m[1] : '';
  }

  // ============================================================
  // 4. UI 组件：右下角胶囊启动器 + 双标签页主面板
  // ============================================================
  let currentUser = null;
  const backupCoverIds = new Map();

  // 清理旧节点
  document.getElementById(LAUNCHER_ID)?.remove();
  document.getElementById(PANEL_ID)?.remove();

  // 右下角常驻悬浮胶囊（高于网易云底部播放栏）
  const launcher = document.createElement('button');
  launcher.id = LAUNCHER_ID;
  launcher.type = 'button';
  launcher.title = '打开网易云动态头像 & 歌单动态封面助手';
  launcher.style.cssText = [
    'position:fixed',
    'right:18px',
    'bottom:76px',
    'z-index:2147483645',
    'display:flex',
    'align-items:center',
    'gap:7px',
    'padding:8px 14px',
    'border-radius:999px',
    'border:1px solid rgba(255,255,255,0.16)',
    'background:linear-gradient(135deg,#d80e23,#9e0818)',
    'color:#fff',
    'font:600 12.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif',
    'box-shadow:0 8px 24px rgba(194,12,12,0.45)',
    'cursor:pointer',
    'transition:transform .15s ease,opacity .15s ease',
  ].join(';');
  launcher.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:#fff;box-shadow:0 0 6px #fff;"></span><span>动态头像 / 歌单封面</span>`;
  launcher.onmouseenter = () => (launcher.style.transform = 'translateY(-2px)');
  launcher.onmouseleave = () => (launcher.style.transform = 'translateY(0)');

  // 主面板
  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  panel.style.cssText = [
    'position:fixed',
    'top:18px',
    'right:18px',
    'width:480px',
    'max-height:86vh',
    'display:none',
    'flex-direction:column',
    'background:#1a1a1f',
    'color:#f2f2f6',
    'border:1px solid #34343e',
    'border-radius:13px',
    'box-shadow:0 18px 48px rgba(0,0,0,0.6)',
    'z-index:2147483646',
    'font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif',
    'overflow:hidden',
  ].join(';');

  panel.innerHTML = `
    <div style="padding:12px 16px;background:#232329;border-bottom:1px solid #32323c;display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <div style="min-width:0;">
        <div style="font-weight:700;font-size:14px;color:#fff;display:flex;align-items:center;gap:7px;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#e60026;"></span>
          <span>网易云动态头像 & 歌单封面助手</span>
          <span style="font-size:10.5px;font-weight:500;padding:1px 6px;border-radius:4px;background:#32323c;color:#aaa;">v${VERSION}</span>
        </div>
        <div id="ncm-dm-user" style="font-size:12px;color:#9c9ca8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">正在检测登录态...</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button id="ncm-dm-refresh" type="button" style="padding:4px 9px;border-radius:6px;border:1px solid #454552;background:#2d2d36;color:#ddd;cursor:pointer;font-size:12px;">刷新</button>
        <button id="ncm-dm-hide" type="button" style="padding:4px 9px;border-radius:6px;border:1px solid #454552;background:#2d2d36;color:#ddd;cursor:pointer;font-size:12px;">收起 ✕</button>
      </div>
    </div>

    <!-- 顶部双 Tab 切换 -->
    <div style="display:flex;background:#1f1f25;border-bottom:1px solid #2e2e38;padding:0 12px;">
      <button data-tab="avatar" type="button" style="flex:1;padding:10px 8px;border:none;border-bottom:2px solid #e60026;background:transparent;color:#fff;font-weight:600;font-size:13px;cursor:pointer;">
        👤 动态头像替换
      </button>
      <button data-tab="playlist" type="button" style="flex:1;padding:10px 8px;border:none;border-bottom:2px solid transparent;background:transparent;color:#9c9ca8;font-weight:600;font-size:13px;cursor:pointer;">
        💿 歌单动态封面（批量）
      </button>
    </div>

    <!-- 共享动图裁切与转码参数栏 -->
    <div style="padding:9px 15px;background:#18181d;border-bottom:1px solid #2b2b34;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;font-size:11.5px;color:#b4b4c0;">
      <label style="display:flex;align-items:center;gap:5px;">
        <span>长方形裁切位置:</span>
        <select id="ncm-dm-align" style="padding:2px 6px;border-radius:5px;border:1px solid #3c3c48;background:#24242c;color:#fff;font-size:11.5px;">
          <option value="50">居中 (50%)</option>
          <option value="25">偏上防切头 (25%)</option>
          <option value="0">顶部/最左 (0%)</option>
          <option value="75">偏下/偏右 (75%)</option>
        </select>
      </label>
      <label style="display:flex;align-items:center;gap:5px;">
        <span>转码边长:</span>
        <select id="ncm-dm-size" style="padding:2px 6px;border-radius:5px;border:1px solid #3c3c48;background:#24242c;color:#fff;font-size:11.5px;">
          <option value="auto">按场景自动 (头像240 / 歌单480)</option>
          <option value="240">240 × 240（轻量）</option>
          <option value="480">480 × 480（高清）</option>
          <option value="0">保持原图短边像素</option>
        </select>
      </label>
      <label style="display:flex;align-items:center;gap:4px;cursor:pointer;" title="不勾选时：已是 ≤5MB 的 1:1 动画 WebP 会零损秒传；若是 GIF / 非正方形 / >5MB 动图则自动在浏览器内裁切并转为动画 WebP">
        <input id="ncm-dm-force" type="checkbox" style="accent-color:#e60026;" />
        <span>已是 1:1 WebP 也强制重压</span>
      </label>
    </div>

    <!-- Tab 1: 动态头像 -->
    <div id="ncm-dm-pane-avatar" style="padding:16px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;align-items:center;gap:16px;padding:12px 14px;background:#23232b;border:1px solid #31313c;border-radius:10px;">
        <div style="display:flex;gap:10px;align-items:center;flex-shrink:0;">
          <div style="text-align:center;">
            <img id="ncm-dm-av-circle" src="" style="width:68px;height:68px;border-radius:50%;object-fit:cover;background:#141418;border:2px solid #444452;display:block;" />
            <div style="font-size:10.5px;color:#8d8d99;margin-top:3px;">圆形展示预览</div>
          </div>
          <div style="text-align:center;">
            <img id="ncm-dm-av-square" src="" style="width:68px;height:68px;border-radius:8px;object-fit:cover;background:#141418;border:1px solid #383844;display:block;" />
            <div style="font-size:10.5px;color:#8d8d99;margin-top:3px;">1:1 原图</div>
          </div>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:600;color:#fff;font-size:13.5px;">当前账号头像</div>
          <div style="font-size:11.5px;color:#9898a6;margin-top:3px;">支持直接选 <b>.gif</b> 或 <b>.webp</b> 动图（自动 1:1 裁切转码并跳过 op 压制）。</div>
          <div style="margin-top:7px;display:flex;gap:8px;flex-wrap:wrap;">
            <a id="ncm-dm-av-backup" href="#" target="_blank" style="font-size:11.5px;color:#63b3ed;text-decoration:none;">查看/备份当前原图 ↗</a>
            <button id="ncm-dm-av-check" type="button" style="padding:1px 7px;border-radius:4px;border:1px solid #444452;background:#2d2d36;color:#ccc;cursor:pointer;font-size:11px;">检测当前头像帧数</button>
          </div>
        </div>
      </div>

      <button id="ncm-dm-av-upload" type="button" style="padding:11px 16px;border-radius:9px;border:none;background:linear-gradient(135deg,#e60026,#b8081c);color:#fff;font-weight:700;font-size:13.5px;cursor:pointer;box-shadow:0 6px 18px rgba(230,0,38,0.3);">
        选择 GIF / 动画 WebP 并设为动态头像
      </button>

      <div id="ncm-dm-av-status" style="padding:10px 12px;border-radius:8px;background:#151519;border:1px solid #2b2b34;font-size:12px;color:#9c9ca8;word-break:break-all;">
        就绪：等待选择动图（上限 5MB，超出自动压制）
      </div>

      <div style="font-size:11.5px;color:#858592;line-height:1.55;">
        • <b>生效提示</b>：显示「✅ 三尺寸字节校验全部通过」后，网页端刷新个人主页即可看到动效；手机 App 与 PC 客户端有头像本地缓存，需<b>彻底退出重开客户端</b>后生效。
      </div>
    </div>

    <!-- Tab 2: 歌单动态封面 -->
    <div id="ncm-dm-pane-playlist" style="display:none;flex-direction:column;flex:1;min-height:0;">
      <div style="padding:10px 14px;background:#202026;border-bottom:1px solid #2e2e38;display:flex;gap:8px;align-items:center;">
        <input id="ncm-dm-pl-input" placeholder="也可直接输入歌单 ID 或粘贴歌单链接..." style="flex:1;padding:6px 10px;border-radius:6px;border:1px solid #3c3c48;background:#141418;color:#fff;font-size:12px;outline:none;" />
        <button id="ncm-dm-pl-manual" type="button" style="padding:6px 11px;border-radius:6px;border:none;background:#c20c0c;color:#fff;font-weight:600;cursor:pointer;font-size:12px;white-space:nowrap;">指定歌单换封面</button>
      </div>
      <div id="ncm-dm-pl-list" style="padding:10px 14px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:8px;">
        <div style="padding:20px;text-align:center;color:#8e8e98;">正在加载自建歌单...</div>
      </div>
    </div>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  // ---- 参数读取 ----
  function getTranscodeOptions(scene) {
    const alignPercent = parseInt(panel.querySelector('#ncm-dm-align').value, 10) || 50;
    const rawSize = panel.querySelector('#ncm-dm-size').value;
    let targetSize = scene === 'avatar' ? 240 : 480;
    if (rawSize !== 'auto') targetSize = parseInt(rawSize, 10) || 0;
    const forceTranscode = panel.querySelector('#ncm-dm-force').checked;
    return { alignPercent, targetSize, forceTranscode };
  }

  // ---- Tab 切换 ----
  const tabBtns = panel.querySelectorAll('[data-tab]');
  const paneAvatar = panel.querySelector('#ncm-dm-pane-avatar');
  const panePlaylist = panel.querySelector('#ncm-dm-pane-playlist');

  tabBtns.forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => {
        const active = b.dataset.tab === target;
        b.style.color = active ? '#fff' : '#9c9ca8';
        b.style.borderBottomColor = active ? '#e60026' : 'transparent';
      });
      paneAvatar.style.display = target === 'avatar' ? 'flex' : 'none';
      panePlaylist.style.display = target === 'playlist' ? 'flex' : 'none';
    };
  });

  // ---- 头像 Tab 交互 ----
  const avCircle = panel.querySelector('#ncm-dm-av-circle');
  const avSquare = panel.querySelector('#ncm-dm-av-square');
  const avBackup = panel.querySelector('#ncm-dm-av-backup');
  const avCheckBtn = panel.querySelector('#ncm-dm-av-check');
  const avUploadBtn = panel.querySelector('#ncm-dm-av-upload');
  const avStatus = panel.querySelector('#ncm-dm-av-status');

  function updateAvatarPreview(url) {
    const clean = toHttps(url || '').split('?')[0];
    if (!clean) return;
    const bust = `${clean}?param=180y180&_t=${Date.now()}`;
    avCircle.src = bust;
    avSquare.src = bust;
    avBackup.href = clean;
  }

  avCheckBtn.onclick = async () => {
    const href = avBackup.getAttribute('href');
    if (!href || href === '#') return;
    avStatus.style.color = '#f0b429';
    avStatus.textContent = '正在抓取当前头像 CDN 字节检测帧数...';
    try {
      const v = await verifyCdnUrls(href, ['', '180y180']);
      const r0 = v.results[0];
      const r1 = v.results[1];
      if (r0.animated) {
        avStatus.style.color = '#3ecf8e';
        avStatus.textContent = `当前头像是动图：原图 ${r0.frames} 帧 (${r0.format}, ${(r0.byteLength / 1024).toFixed(1)} KB) / 180y180 缩略图 ${r1.frames} 帧`;
      } else {
        avStatus.style.color = '#9c9ca8';
        avStatus.textContent = `当前头像是静态图：${r0.format}，共 ${r0.frames} 帧 (${(r0.byteLength / 1024).toFixed(1)} KB)`;
      }
    } catch (err) {
      avStatus.style.color = '#ff6b6b';
      avStatus.textContent = '检测失败：' + (err.message || err);
    }
  };

  avUploadBtn.onclick = async () => {
    const file = await pickLocalFile();
    if (!file) return;
    avUploadBtn.disabled = true;
    avUploadBtn.style.opacity = '0.6';
    avStatus.style.color = '#f0b429';
    try {
      const opts = getTranscodeOptions('avatar');
      const res = await setDynamicAvatarFlow(file, opts, (msg) => {
        avStatus.textContent = msg;
      });
      updateAvatarPreview(res.avatarUrl);

      const summary = res.verified.map((r) => `${r.label}:${r.frames}帧`).join(' / ');
      const allAnim = res.verified.every((r) => r.animated);
      const kb = (res.verified[0].byteLength / 1024).toFixed(1);
      const transTag = res.prepared.transcoded ? '（已自动浏览器转码 1:1 WebP）' : '（原文件零损直传）';

      if (allAnim) {
        avStatus.style.color = '#3ecf8e';
        avStatus.textContent = `✅ 动态头像生效！三尺寸字节校验全部通过 [${summary}]，体积 ${kb} KB ${transTag}`;
      } else {
        avStatus.style.color = '#f0b429';
        avStatus.textContent = `⚠️ 已提交但部分尺寸帧数异常 [${summary}]，建议勾选上方「强制重压」转为标准动画 WebP 再试`;
      }
    } catch (err) {
      avStatus.style.color = '#ff6b6b';
      avStatus.textContent = '❌ ' + (err.message || err);
      console.error('[网易云动态助手] 头像设置失败:', err);
    } finally {
      avUploadBtn.disabled = false;
      avUploadBtn.style.opacity = '1';
    }
  };

  // ---- 歌单 Tab 交互 ----
  const plListEl = panel.querySelector('#ncm-dm-pl-list');
  const plInput = panel.querySelector('#ncm-dm-pl-input');
  const plManualBtn = panel.querySelector('#ncm-dm-pl-manual');

  function createPlaylistRow(p) {
    const pid = String(p.id);
    const origCoverId = String(p.coverImgId_str || p.coverImgId || '');
    if (origCoverId && origCoverId !== '0' && !backupCoverIds.has(pid)) {
      backupCoverIds.set(pid, origCoverId);
    }

    const row = document.createElement('div');
    row.dataset.pid = pid;
    row.style.cssText =
      'display:flex;gap:10px;padding:9px 10px;background:#23232b;border:1px solid #31313c;border-radius:9px;align-items:center;';

    const thumbSrc = p.coverImgUrl ? toHttps(p.coverImgUrl) + '?param=120y120' : '';
    const isLiked = p.specialType === 5;
    const badge = isLiked
      ? '<span style="font-size:10.5px;padding:1px 5px;border-radius:4px;background:#3a282c;color:#ff8f9c;margin-left:5px;" title="「我喜欢的音乐」在部分客户端会被红心首曲封面覆盖">喜欢的音乐</span>'
      : '';

    row.innerHTML = `
      <a href="${p.coverImgUrl ? toHttps(p.coverImgUrl) : 'javascript:void(0)'}" target="_blank" title="点击查看当前封面原图" style="flex-shrink:0;width:52px;height:52px;border-radius:6px;overflow:hidden;background:#141418;border:1px solid #383844;display:block;">
        <img data-role="thumb" src="${thumbSrc}" style="width:100%;height:100%;object-fit:cover;display:${thumbSrc ? 'block' : 'none'};" />
      </a>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escHtml(p.name)}">
          ${escHtml(p.name)}${badge}
        </div>
        <div style="font-size:11.5px;color:#8f8f9b;margin-top:1px;">ID: ${pid} · ${p.trackCount} 首</div>
        <div data-role="status" style="font-size:11.5px;color:#9c9ca8;margin-top:3px;word-break:break-all;">就绪</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <button data-role="replace" type="button" style="padding:5px 10px;border-radius:6px;border:none;background:#c20c0c;color:#fff;font-weight:600;cursor:pointer;font-size:12px;">换动态封面</button>
        <button data-role="restore" type="button" style="display:none;padding:3px 8px;border-radius:5px;border:1px solid #484854;background:#2c2c34;color:#ccc;cursor:pointer;font-size:11px;">回退原封面</button>
      </div>
    `;

    const imgEl = row.querySelector('[data-role="thumb"]');
    const linkEl = row.querySelector('a');
    const statusEl = row.querySelector('[data-role="status"]');
    const replaceBtn = row.querySelector('[data-role="replace"]');
    const restoreBtn = row.querySelector('[data-role="restore"]');

    replaceBtn.onclick = async () => {
      const file = await pickLocalFile();
      if (!file) return;
      replaceBtn.disabled = true;
      replaceBtn.style.opacity = '0.6';
      statusEl.style.color = '#f0b429';
      try {
        const opts = getTranscodeOptions('playlist');
        const res = await setDynamicPlaylistCoverFlow(pid, file, opts, (msg) => {
          statusEl.textContent = msg;
        });
        if (imgEl) {
          imgEl.src = `${res.coverUrl}?param=200y200&_t=${Date.now()}`;
          imgEl.style.display = 'block';
          linkEl.href = res.coverUrl;
        }
        if (backupCoverIds.has(pid)) restoreBtn.style.display = 'inline-block';

        const r0 = res.verified[0];
        const r1 = res.verified[1];
        const kb = (r0.byteLength / 1024).toFixed(1);
        const transTag = res.prepared.transcoded ? ' [已自动转码 WebP]' : '';
        if (r0.animated && r1.animated) {
          statusEl.style.color = '#3ecf8e';
          statusEl.textContent = `✅ 动态生效！原图 ${r0.frames} 帧 / 200y200 缩略图 ${r1.frames} 帧 (${r0.format}, ${kb} KB)${transTag}`;
        } else {
          statusEl.style.color = '#f0b429';
          statusEl.textContent = `⚠️ 原图 ${r0.frames} 帧 / 缩略图 ${r1.frames} 帧，建议勾选上方「强制重压」转为动画 WebP`;
        }
      } catch (err) {
        statusEl.style.color = '#ff6b6b';
        statusEl.textContent = '❌ ' + (err.message || err);
        console.error('[网易云动态助手] 歌单封面失败:', err);
      } finally {
        replaceBtn.disabled = false;
        replaceBtn.style.opacity = '1';
      }
    };

    restoreBtn.onclick = async () => {
      const oldId = backupCoverIds.get(pid);
      if (!oldId) return;
      restoreBtn.disabled = true;
      statusEl.style.color = '#f0b429';
      statusEl.textContent = `正在回退原封面 (${oldId})...`;
      try {
        const oldUrl = await restorePlaylistCover(pid, oldId);
        if (oldUrl && imgEl) {
          imgEl.src = `${oldUrl}?param=120y120&_t=${Date.now()}`;
          linkEl.href = oldUrl;
        }
        statusEl.style.color = '#9c9ca8';
        statusEl.textContent = '↩️ 已恢复为本次修改前的原封面';
        restoreBtn.style.display = 'none';
      } catch (err) {
        statusEl.style.color = '#ff6b6b';
        statusEl.textContent = '❌ ' + (err.message || err);
      } finally {
        restoreBtn.disabled = false;
      }
    };

    return row;
  }

  plManualBtn.onclick = () => {
    const pid = parsePlaylistInput(plInput.value);
    if (!pid) {
      alert('请输入有效的纯数字歌单 ID，或粘贴包含 ?id=xxx 的网易云歌单链接');
      return;
    }
    let card = plListEl.querySelector(`[data-pid="${pid}"]`);
    if (!card) {
      card = createPlaylistRow({
        id: pid,
        name: `手动指定歌单 #${pid}`,
        trackCount: '-',
        coverImgUrl: '',
        coverImgId_str: '',
        specialType: 0,
      });
      plListEl.prepend(card);
    }
    card.querySelector('[data-role="replace"]').click();
  };

  // ---- 数据加载与面板显隐控制 ----
  const userEl = panel.querySelector('#ncm-dm-user');

  async function refreshUserData() {
    userEl.style.color = '#9c9ca8';
    userEl.textContent = '正在同步账号与歌单...';
    plListEl.innerHTML = '<div style="padding:20px;text-align:center;color:#8e8e98;">正在加载自建歌单...</div>';
    try {
      currentUser = await fetchCurrentUser();
      if (!currentUser) {
        userEl.style.color = '#ff6b6b';
        userEl.textContent = '未检测到登录状态，请先登录网页版网易云后点「刷新」';
        plListEl.innerHTML = '<div style="padding:18px;text-align:center;color:#ff6b6b;">请先登录网易云音乐网页版</div>';
        return;
      }
      userEl.style.color = '#9c9ca8';
      userEl.textContent = `当前账号：${currentUser.nickname} (UID: ${currentUser.uid})`;

      if (currentUser.avatarUrl) {
        updateAvatarPreview(currentUser.avatarUrl);
      } else {
        try {
          const det = await postNeteaseApi(`/api/v1/user/detail/${currentUser.uid}`, {});
          if (det && det.profile && det.profile.avatarUrl) updateAvatarPreview(det.profile.avatarUrl);
        } catch (_) {}
      }

      const playlists = await fetchCreatedPlaylists(currentUser.uid);
      playlists.sort((a, b) => (a.specialType === 5 ? 1 : 0) - (b.specialType === 5 ? 1 : 0));

      plListEl.innerHTML = '';
      if (!playlists.length) {
        plListEl.innerHTML = '<div style="padding:18px;text-align:center;color:#8e8e98;">暂无自建歌单，可在上方输入歌单 ID</div>';
        return;
      }
      for (const p of playlists) plListEl.appendChild(createPlaylistRow(p));
    } catch (err) {
      userEl.style.color = '#ff6b6b';
      userEl.textContent = '同步失败：' + (err.message || err);
      plListEl.innerHTML = `<div style="padding:18px;text-align:center;color:#ff6b6b;">加载失败：${escHtml(err.message || err)}</div>`;
    }
  }

  let loadedOnce = false;
  function openPanel() {
    panel.style.display = 'flex';
    launcher.style.display = 'none';
    if (!loadedOnce) {
      loadedOnce = true;
      refreshUserData();
    }
  }
  function closePanel() {
    panel.style.display = 'none';
    launcher.style.display = 'flex';
  }
  function togglePanel() {
    if (panel.style.display === 'none') openPanel();
    else closePanel();
  }

  launcher.onclick = openPanel;
  panel.querySelector('#ncm-dm-hide').onclick = closePanel;
  panel.querySelector('#ncm-dm-refresh').onclick = refreshUserData;
  window.addEventListener('ncm-dynamic-media-toggle', togglePanel);

  window.NCMDynMedia = {
    version: VERSION,
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    reload: refreshUserData,
    inspectImageBuffer,
    muxAnimatedWebp,
    extractSingleFrameWebpPayload,
  };

  // 若用户在页面早已加载完后通过 Console 手动粘贴执行，直接展开面板；扩展/油猴自动注入则保持右下角胶囊不打扰浏览
  if (document.readyState === 'complete' && typeof performance !== 'undefined' && performance.now() > 4500) {
    openPanel();
  }

  log(`v${VERSION} 已挂载（点击右下角「动态头像 / 歌单封面」或扩展图标打开面板）`);
})();
