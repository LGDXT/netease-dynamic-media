// ==UserScript==
// @name         网易云动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面）
// @namespace    https://github.com/LGDXT/netease-dynamic-media
// @version      1.2.2
// @description  在网易云音乐网页版（支持电脑端与手机浏览器桌面模式）一键设置动态头像、歌单与播客（合集/单集）动态封面、个人主页动态背景图；内置 GIF / APNG / 透明底 PNG 浏览器端转码、跳过 op 直传 NOS 与字节级验帧。
// @author       LGDXT (based on yuan-dev39 / 羽瀕川二八卜)
// @license      MIT
// @match        https://music.163.com/*
// @match        https://y.music.163.com/*
// @run-at       document-idle
// @grant        none
// @homepageURL  https://github.com/LGDXT/netease-dynamic-media
// @supportURL   https://github.com/LGDXT/netease-dynamic-media/issues
// @downloadURL  https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js
// @updateURL    https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js
// ==/UserScript==

// MIT License
//
// Copyright (c) 2026 yuan-dev39
// Copyright (c) 2026 LGDXT
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

// ============================================================
// 网易云音乐 · 动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面）v1.2.2
//
// 原型致谢:
//   核心绕过思路源自 yuan-dev39 (bilibili: 羽瀕川二八卜) 的开源项目:
//   https://github.com/yuan-dev39/netease-dynamic-avatar (MIT License)
//
// 本改写版特性:
//   1. 动态头像替换 (/api/user/avatar/upload/v1) + 三尺寸字节验帧 + 风控 key 自动扫描兜底
//   2. 歌单动态封面批量替换 (/api/playlist/cover/update) + 自建歌单列表 + 会话内一键回退原封面
//   3. 纯浏览器端 GIF/APNG/动图 -> 动画 WebP 转码器 (WebCodecs ImageDecoder + Canvas + 纯 JS RIFF/WEBP 封装)
//   4. 手机浏览器完整适配 (v1.1.0):
//      - 识别无 viewport 桌面版网页在手机上的 980px 虚拟视口并自动按屏幕比例放大触控面板
//      - 拦截 y.music.163.com/m 移动 H5 跳转页，提供开启「桌面版网站」与单机手机号登录引导
//      - 实测检测 iOS Safari / WebKit 的 WebP 编码能力，自动降级为 1:1 GIF 原字节直传 + 文件 App 提示
//   5. 修复 LBS http:// Mixed Content 拦截、18 位 docId 精度丢失，内置 /weapi 自动降级
//   6. v1.2.0 新增:
//      - 个人主页动态背景图 (/api/user/background/upload/v1)，保持原图宽高比不强制裁成正方形
//      - 播客合集 (/api/content/voicelist/cover/upload) 与单集 (/api/voice/workbench/voice/update/cover) 动态封面
//      - 透明底静态 PNG / 透明 WebP / APNG 支持：解析 PNG 的 IHDR/tRNS/acTL 判定 Alpha 与帧数，
//        不再误拦静态透明图，原字节直传或 canvas 透明底裁切后以 PNG/WebP 直传，保留 Alpha 通道
// ============================================================
(() => {
  'use strict';

  if (window !== window.top && !window.__NCM_DYN_ALLOW_IFRAME__) return;
  if (!/^(?:y\.)?music\.163\.com$/i.test(location.hostname)) return;

  if (window.NCMDynMedia && typeof window.NCMDynMedia.toggle === 'function') {
    window.NCMDynMedia.open();
    return;
  }

  const VERSION = '1.2.2';
  const LAUNCHER_ID = 'ncm-dyn-media-launcher';
  const PANEL_ID = 'ncm-dyn-media-panel';
  const DEFAULT_RISK_KEY = 'bd5d2f973ef74cd2a61325a412ae54d9';
  const MAX_BYTES = 5 * 1024 * 1024;

  const WEAPI_PUBKEY = '010001';
  const WEAPI_NONCE = '0CoJUm6Qyw8W8jud';
  const WEAPI_MODULUS =
    '00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7';

  const log = (...a) => console.log('%c[网易云动态助手]', 'color:#e60026;font-weight:bold', ...a);

  const isTouchPhoneDevice = () => {
    const coarse =
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 1);
    const minScreen = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
    return Boolean(coarse && minScreen <= 840);
  };

  // ============================================================
  // 0. 移动端 H5 页 (y.music.163.com/m) 桌面模式切换引导卡
  // ============================================================
  const isMobileH5Page =
    /^y\.music\.163\.com$/i.test(location.hostname) || /^\/m(\/|$)/i.test(location.pathname);

  if (isMobileH5Page) {
    document.getElementById(LAUNCHER_ID)?.remove();
    document.getElementById(PANEL_ID)?.remove();

    const pill = document.createElement('button');
    pill.id = LAUNCHER_ID;
    pill.type = 'button';
    pill.style.cssText = [
      'position:fixed',
      'right:14px',
      'bottom:80px',
      'z-index:2147483645',
      'padding:10px 15px',
      'border-radius:999px',
      'border:1px solid rgba(255,255,255,0.2)',
      'background:linear-gradient(135deg,#e60026,#a30719)',
      'color:#fff',
      'font:600 13px/1.2 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
      'box-shadow:0 8px 24px rgba(194,12,12,0.5)',
      'cursor:pointer',
    ].join(';');
    pill.textContent = '动态头像/封面 · 需切桌面模式';

    const guide = document.createElement('div');
    guide.id = PANEL_ID;
    guide.style.cssText = [
      'position:fixed',
      'left:14px',
      'right:14px',
      'bottom:22px',
      'z-index:2147483646',
      'background:#1b1b21',
      'color:#f2f2f6',
      'border:1px solid #383846',
      'border-radius:14px',
      'padding:16px',
      'box-shadow:0 18px 48px rgba(0,0,0,0.68)',
      'font:13.5px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
      'display:block',
    ].join(';');
    guide.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div style="font-weight:700;font-size:15px;color:#fff;">📱 手机端使用需开启「桌面版网站」</div>
        <button id="ncm-h5-close" type="button" style="padding:3px 9px;border-radius:6px;border:1px solid #444;background:#2b2b34;color:#ccc;font-size:12px;">收起</button>
      </div>
      <div style="color:#c2c2ce;font-size:13px;">
        当前位于网易云<b>移动 H5 页 (${location.hostname})</b>，该页面无网页登录框且缺少头像风控组件。请按以下 3 步操作：
      </div>
      <ol style="margin:8px 0 12px 18px;padding:0;color:#e4e4ec;font-size:13px;">
        <li>打开当前浏览器菜单，勾选 <b>「桌面版网站 / 请求桌面网站 / 电脑模式」</b>（Safari 点地址栏左侧菜单 → 请求桌面网站）；</li>
        <li>开启后点击下方按钮跳回桌面版 <code>music.163.com</code>；</li>
        <li>点页面右上角「登录」→ 弹窗底部「选择其他登录模式 → 手机号登录」，无需扫码即可单机操作。</li>
      </ol>
      <a href="https://music.163.com/#/" style="display:block;text-align:center;padding:10px 14px;border-radius:9px;background:linear-gradient(135deg,#e60026,#b8081c);color:#fff;font-weight:700;text-decoration:none;font-size:14px;">
        已开启桌面模式，前往 music.163.com ↗
      </a>
    `;

    document.body.appendChild(pill);
    document.body.appendChild(guide);
    pill.style.display = 'none';

    const openG = () => {
      guide.style.display = 'block';
      pill.style.display = 'none';
    };
    const closeG = () => {
      guide.style.display = 'none';
      pill.style.display = 'block';
    };
    pill.onclick = openG;
    guide.querySelector('#ncm-h5-close').onclick = closeG;
    const toggleG = () => {
      if (guide.style.display === 'none') openG();
      else closeG();
    };
    window.addEventListener('ncm-dynamic-media-toggle', toggleG);
    window.NCMDynMedia = { version: VERSION, open: openG, close: closeG, toggle: toggleG };
    return;
  }

  const getW = () => {
    const f = document.querySelector('#g_iframe');
    return (f && f.contentWindow) || window;
  };
  const getCsrf = () => (document.cookie.match(/(?:^|;\s*)__csrf=([^;]+)/) || [])[1] || '';
  const toHttps = (u) => String(u || '').replace(/^http:\/\//i, 'https://');
  function mediaUrl(value) {
    try {
      const url = new URL(toHttps(value));
      if (!value || url.protocol !== 'https:' || url.username || url.password || url.port ||
          !/(?:^|\.)(?:126\.net|127\.net|163\.com)$/i.test(url.hostname)) return '';
      url.search = '';
      url.hash = '';
      return url.href;
    } catch (_) {
      return '';
    }
  }
  const escHtml = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // ============================================================
  // 1. 解析图像容器中的尺寸、帧数与透明通道标记
  // ============================================================
  function inspectImageBuffer(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const unknown = { format: 'UNKNOWN', animated: false, frames: 0, width: 0, height: 0, hasAlpha: false };
    if (u.length < 12) return unknown;
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);

    const head4 = String.fromCharCode(u[0], u[1], u[2], u[3]);
    const head6 = head4 + String.fromCharCode(u[4], u[5]);

    if (head4 === 'RIFF' && String.fromCharCode(u[8], u[9], u[10], u[11]) === 'WEBP') {
      let i = 12;
      let anmf = 0;
      let hasAnim = false;
      let hasImage = false;
      let hasAlpha = false;
      let width = 0;
      let height = 0;
      const end = dv.getUint32(4, true) + 8;
      if (end < 12 || end > u.length) return unknown;
      while (i + 8 <= end) {
        const id = String.fromCharCode(u[i], u[i + 1], u[i + 2], u[i + 3]);
        const sz = dv.getUint32(i + 4, true);
        const p = i + 8;
        if (p + sz + (sz & 1) > end) return unknown;
        if (id === 'ALPH' && sz > 0) hasAlpha = true;
        if (id === 'VP8X' && sz >= 10) {
          hasAlpha ||= (u[p] & 0x10) !== 0;
          width = 1 + (u[p + 4] | (u[p + 5] << 8) | (u[p + 6] << 16));
          height = 1 + (u[p + 7] | (u[p + 8] << 8) | (u[p + 9] << 16));
        } else if (!width && id === 'VP8 ' && sz >= 10 && p + 10 <= u.length) {
          if (u[p + 3] === 0x9d && u[p + 4] === 0x01 && u[p + 5] === 0x2a) {
            width = (u[p + 6] | (u[p + 7] << 8)) & 0x3fff;
            height = (u[p + 8] | (u[p + 9] << 8)) & 0x3fff;
          }
        } else if (id === 'VP8L' && sz >= 5 && u[p] === 0x2f) {
          const bits = (u[p + 1] | (u[p + 2] << 8) | (u[p + 3] << 16) | (u[p + 4] << 24)) >>> 0;
          hasAlpha ||= (u[p + 4] & 0x10) !== 0;
          if (!width) {
            width = 1 + (bits & 0x3fff);
            height = 1 + ((bits >>> 14) & 0x3fff);
          }
        }
        if (id === 'VP8 ' || id === 'VP8L') hasImage = true;
        if (id === 'ANIM' && sz === 6) hasAnim = true;
        if (id === 'ANMF' && sz >= 24) anmf++;
        i += 8 + sz + (sz & 1);
      }
      if (i !== end || !width || !height || !(hasAnim ? anmf : hasImage)) return unknown;
      const frames = anmf > 0 ? anmf : 1;
      return { format: 'WEBP', animated: hasAnim && frames > 1, frames, width, height, hasAlpha };
    }

    if (dv.getUint32(0) === 0x89504e47 && dv.getUint32(4) === 0x0d0a1a0a) {
      let width = 0, height = 0, frames = 1, hasAlpha = false, animated = false, hasActl = false;
      let frameControls = 0, hasImage = false;
      for (let i = 8; i + 12 <= u.length;) {
        const size = dv.getUint32(i);
        const type = String.fromCharCode(...u.subarray(i + 4, i + 8));
        const p = i + 8;
        if (p + size + 4 > u.length) return unknown;
        if (i === 8 && type !== 'IHDR') return unknown;
        if (type === 'IHDR') {
          if (i !== 8 || size !== 13) return unknown;
          width = dv.getUint32(p);
          height = dv.getUint32(p + 4);
          if (!width || !height) return unknown;
          hasAlpha = u[p + 9] === 4 || u[p + 9] === 6;
        } else if (type === 'tRNS') {
          hasAlpha = true;
        } else if (type === 'acTL') {
          if (size !== 8 || hasActl) return unknown;
          hasActl = true;
          frames = dv.getUint32(p);
          if (!frames) return unknown;
          animated = frames > 1;
        } else if (type === 'fcTL' && size === 26) {
          frameControls++;
        } else if (type === 'IDAT' && size > 0) {
          hasImage = true;
        } else if (type === 'IEND' && size === 0) {
          if (!hasImage || (animated && frameControls !== frames)) return unknown;
          return { format: 'PNG', animated, frames, width, height, hasAlpha };
        }
        i = p + size + 4;
      }
      return unknown;
    }

    if (head6 === 'GIF87a' || head6 === 'GIF89a') {
      if (u.length < 13) return unknown;
      const width = u[6] | (u[7] << 8);
      const height = u[8] | (u[9] << 8);
      let p = 13;
      if (u[10] & 0x80) p += 3 * (1 << ((u[10] & 0x07) + 1));
      let frames = 0;
      let hasAlpha = false;
      while (p < u.length) {
        const intro = u[p];
        if (intro === 0x3b) {
          if (!frames || !width || !height) return unknown;
          return { format: 'GIF', animated: frames > 1, frames, width, height, hasAlpha };
        }
        if (intro === 0x21) {
          if (u[p + 1] === 0xf9 && u[p + 2] === 4 && (u[p + 3] & 1)) hasAlpha = true;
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
      return unknown;
    }

    if (u[0] === 0xff && u[1] === 0xd8) {
      // SOF contains the dimensions for baseline, progressive and lossless JPEG.
      for (let p = 2; p + 4 <= u.length && u[p] === 0xff;) {
        while (u[p] === 0xff) p++;
        const marker = u[p++];
        if (marker === 0xda || marker === 0xd9 || p + 2 > u.length) break;
        const size = dv.getUint16(p);
        if (size < 2 || p + size > u.length) break;
        if (size >= 8 && marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          const height = dv.getUint16(p + 3);
          const width = dv.getUint16(p + 5);
          if (width && height) return { format: 'JPEG', animated: false, frames: 1, width, height, hasAlpha: false };
          break;
        }
        p += size;
      }
      return unknown;
    }
    return unknown;
  }

  // ============================================================
  // 2. 纯浏览器端 GIF/动图 -> 1:1 动画 WebP 转码与内核能力实测探测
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
      throw new Error('当前浏览器内核不支持 Canvas 编码输出 image/webp');
    }

    let i = 12;
    let alphChunk = null;
    let imageChunk = null;
    let hasAlpha = false;

    while (i + 8 <= u.length) {
      const id = String.fromCharCode(u[i], u[i + 1], u[i + 2], u[i + 3]);
      const sz = dv.getUint32(i + 4, true);
      const paddedTotal = 8 + sz + (sz & 1);
      if (paddedTotal > u.length - i) throw new Error('单帧 WebP 数据块不完整');
      const chunkBytes = u.subarray(i, i + paddedTotal);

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

  function muxAnimatedWebp(encodedFrames, width, height, repetitions = Infinity) {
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
      writeU24LE(anmf, 8, 0);
      writeU24LE(anmf, 11, 0);
      writeU24LE(anmf, 14, width - 1);
      writeU24LE(anmf, 17, height - 1);
      const dur = Math.min(0xffffff, Math.max(1, Math.round(f.durationMs || 100)));
      writeU24LE(anmf, 20, dur);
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

    const totalSize = 12 + 18 + 14 + totalAnmfLen;
    const out = new Uint8Array(totalSize);

    writeFourCC(out, 0, 'RIFF');
    writeU32LE(out, 4, totalSize - 8);
    writeFourCC(out, 8, 'WEBP');

    writeFourCC(out, 12, 'VP8X');
    writeU32LE(out, 16, 10);
    out[20] = 0x02 | (anyAlpha ? 0x10 : 0x00);
    out[21] = 0;
    out[22] = 0;
    out[23] = 0;
    writeU24LE(out, 24, width - 1);
    writeU24LE(out, 27, height - 1);

    writeFourCC(out, 30, 'ANIM');
    writeU32LE(out, 34, 6);
    out[38] = 0;
    out[39] = 0;
    out[40] = 0;
    out[41] = 0;
    // WebCodecs counts repeats after the first play. WebP counts total plays; zero loops forever.
    const loops = Number.isFinite(repetitions) ? Math.min(65535, Math.max(1, repetitions + 1)) : 0;
    out[42] = loops & 0xff;
    out[43] = loops >>> 8;

    let offset = 44;
    for (const c of anmfChunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out.buffer;
  }

  function canvasToWebpBuffer(canvas, quality) {
    return canvasToBlobBuffer(canvas, 'image/webp', quality);
  }

  function canvasToBlobBuffer(canvas, mime, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error(`canvas.toBlob 输出为空 (${mime})`));
          blob.arrayBuffer().then(resolve, reject);
        },
        mime,
        quality
      );
    });
  }

  const MIME_OF = { GIF: 'image/gif', PNG: 'image/png', WEBP: 'image/webp', JPEG: 'image/jpeg' };
  const mimeOfFormat = (format) => MIME_OF[format] || '';
  const decoderMimeOf = (format) => (format === 'PNG' ? 'image/png' : format === 'GIF' ? 'image/gif' : 'image/webp');

  // 计算裁切框与输出尺寸：
  //   geometry='square'   头像 / 歌单 / 播客封面：按短边正方形裁切，可指定对齐位置
  //   geometry='preserve' 个人主页背景：完整保留原图宽高比，只按长边限制像素
  //   geometry='aspect'   指定宽:高裁切（如 16:9）
  function computeGeometry(srcW, srcH, opts) {
    const w = Math.max(1, srcW || 1);
    const h = Math.max(1, srcH || 1);
    const mode = opts.geometry || 'square';
    const align = Math.min(100, Math.max(0, opts.alignPercent ?? 50)) / 100;

    let cw = w;
    let ch = h;
    if (mode === 'aspect' && Array.isArray(opts.aspect) && opts.aspect[0] > 0 && opts.aspect[1] > 0) {
      const [rw, rh] = opts.aspect;
      cw = Math.min(w, Math.max(1, Math.round((h * rw) / rh)));
      ch = Math.min(h, Math.max(1, Math.round((w * rh) / rw)));
    } else if (mode === 'square') {
      cw = ch = Math.min(w, h);
    }

    const sx = Math.round((w - cw) * align);
    const sy = Math.round((h - ch) * align);
    const longest = Math.max(cw, ch);
    const target = opts.targetSize > 0 ? opts.targetSize : longest;
    const scale = Math.min(1, target / longest);
    return {
      sx,
      sy,
      sw: cw,
      sh: ch,
      outW: Math.max(1, Math.round(cw * scale)),
      outH: Math.max(1, Math.round(ch * scale)),
    };
  }

  function drawFrameWithMask(ctx, source, geo, outW, outH, circleMask) {
    ctx.clearRect(0, 0, outW, outH);
    if (circleMask) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(outW / 2, outH / 2, Math.min(outW, outH) / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(source, geo.sx, geo.sy, geo.sw, geo.sh, 0, 0, outW, outH);
      ctx.restore();
    } else {
      ctx.drawImage(source, geo.sx, geo.sy, geo.sw, geo.sh, 0, 0, outW, outH);
    }
  }

  // 静态图导出：优先 PNG（无损保留 Alpha），体积超出时依次尝试 WebP、等比缩小
  async function exportStaticCanvas(canvas) {
    let best = { buf: await canvasToBlobBuffer(canvas, 'image/png'), mime: 'image/png' };
    if (inspectImageBuffer(best.buf).format !== 'PNG') {
      throw new Error('当前浏览器无法编码 PNG，请换用电脑端 Chrome / Edge');
    }
    if (best.buf.byteLength > MAX_BYTES) {
      try {
        const webp = await canvasToBlobBuffer(canvas, 'image/webp', 0.92);
        if (inspectImageBuffer(webp).format === 'WEBP' && webp.byteLength < best.buf.byteLength) {
          best = { buf: webp, mime: 'image/webp' };
        }
      } catch (_) {}
    }
    return best;
  }

  function downscaleCanvas(canvas, scale) {
    const w = Math.max(1, Math.round(canvas.width * scale));
    const h = Math.max(1, Math.round(canvas.height * scale));
    const next = document.createElement('canvas');
    next.width = w;
    next.height = h;
    const ctx = next.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(canvas, 0, 0, w, h);
    return next;
  }

  // 实测探测当前浏览器是否同时支持 ImageDecoder 与 Canvas WebP 编码
  // （iOS Safari 请求桌面网站时会伪装成 macOS UA，但实测 toBlob('image/webp') 会回退输出 PNG 魔数）
  let _webpTranscodeCap = null;
  async function canBrowserTranscodeWebp() {
    if (_webpTranscodeCap !== null) return _webpTranscodeCap;
    if (typeof ImageDecoder !== 'function') {
      _webpTranscodeCap = false;
      return false;
    }
    try {
      const c = document.createElement('canvas');
      c.width = 2;
      c.height = 2;
      const buf = await canvasToWebpBuffer(c, 0.8);
      const u = new Uint8Array(buf);
      _webpTranscodeCap =
        u.length >= 12 &&
        String.fromCharCode(u[0], u[1], u[2], u[3]) === 'RIFF' &&
        String.fromCharCode(u[8], u[9], u[10], u[11]) === 'WEBP';
    } catch (_) {
      _webpTranscodeCap = false;
    }
    return _webpTranscodeCap;
  }

  async function transcodeToAnimatedWebp(srcBuf, srcInfo, opts, onProgress, allowOriginal) {
    const canTranscode = await canBrowserTranscodeWebp();
    if (!canTranscode) {
      throw new Error(
        '当前浏览器内核（如 iOS Safari / WebKit）不支持在网页端编码 WebP：请选 ≤5MB 的原始 GIF / APNG / 动画 WebP 直传，或使用 Android / 电脑端浏览器'
      );
    }

    const mime = decoderMimeOf(srcInfo.format);
    const geo = computeGeometry(srcInfo.width, srcInfo.height, opts);
    const sceneLabel = opts.geometry === 'square' ? '1:1' : '原比例';
    const circleMask = Boolean(opts.circleMask);
    const coverIdx =
      Number.isInteger(opts.insertCoverFrameIndex) && opts.insertCoverFrameIndex > 0
        ? opts.insertCoverFrameIndex
        : -1;

    const attempts = [
      { scale: 1, quality: 0.8 },
      { scale: 0.85, quality: 0.8 },
      { scale: 0.72, quality: 0.8 },
      { scale: 0.52, quality: 0.8 },
      { scale: 0.52, quality: 0.58 },
      { scale: 0.38, quality: 0.48 },
      { scale: 0.38, quality: 0.48, mergeShortFrames: true },
    ];

    let lastBytes = 0;
    for (let aIdx = 0; aIdx < attempts.length; aIdx++) {
      const plan = attempts[aIdx];
      if (plan.mergeShortFrames && allowOriginal) return srcBuf;
      const outW = Math.max(1, Math.round(geo.outW * plan.scale));
      const outH = Math.max(1, Math.round(geo.outH * plan.scale));
      const decoder = new ImageDecoder({ data: srcBuf, type: mime, preferAnimation: true });
      const encodedFrames = [];
      let encodedBytes = 44; // RIFF + VP8X + ANIM
      let repetitions;
      try {
        await decoder.tracks.ready;
        const track = decoder.tracks.selectedTrack;
        const totalFrames = track?.frameCount || srcInfo.frames;
        repetitions = track?.repetitionCount;
        if (totalFrames <= 1) throw new Error('源文件解码后仅有 1 帧，不是多帧动图');
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        const hasCoverPrefix = coverIdx > 0 && coverIdx < totalFrames;
        if (hasCoverPrefix) {
          if (onProgress) onProgress(`插入自定义首帧 (#${coverIdx + 1}, 16ms)...`);
          const { image: coverImage } = await decoder.decode({ frameIndex: coverIdx });
          try {
            drawFrameWithMask(ctx, coverImage, geo, outW, outH, circleMask);
          } finally {
            coverImage.close();
          }
          const coverWebp = await canvasToWebpBuffer(canvas, plan.quality);
          const coverParts = extractSingleFrameWebpPayload(coverWebp);
          encodedBytes += 24 + (coverParts.alphChunk?.length || 0) + coverParts.imageChunk.length;
          encodedFrames.push({ ...coverParts, durationMs: 16 });
        }
        let elapsedUs = 0;
        let previousMerged = false;
        for (let i = 0; i < totalFrames; i++) {
          if (onProgress && (i % 4 === 0 || i === totalFrames - 1)) {
            const tierLabel = aIdx > 0 ? ` (体积超限自动降档 #${aIdx + 1})` : '';
            const dimLabel = `${outW}×${outH}`;
            onProgress(
              `浏览器转码 ${sceneLabel} 动画 WebP (${dimLabel}): ${Math.min(i + 1, totalFrames)}/${totalFrames} 帧${tierLabel}...`
            );
          }

          const { image } = await decoder.decode({ frameIndex: i });
          let durationMs;
          try {
            const startMs = Math.round(elapsedUs / 1000);
            elapsedUs += image.duration || 100000;
            durationMs = Math.max(1, Math.round(elapsedUs / 1000) - startMs);
            const previous = encodedFrames[encodedFrames.length - 1];
            const isCoverSlot = hasCoverPrefix && encodedFrames.length === 1;
            if (plan.mergeShortFrames && previous && !isCoverSlot && !previousMerged && i < totalFrames - 1 &&
                previous.durationMs + durationMs <= 84) {
              previous.durationMs += durationMs;
              previousMerged = true;
              continue;
            }
            previousMerged = false;
            drawFrameWithMask(ctx, image, geo, outW, outH, circleMask);
          } finally {
            image.close();
          }
          const singleWebp = await canvasToWebpBuffer(canvas, plan.quality);
          const parts = extractSingleFrameWebpPayload(singleWebp);
          encodedBytes += 24 + (parts.alphChunk?.length || 0) + parts.imageChunk.length;
          if (encodedBytes > MAX_BYTES) break;
          encodedFrames.push({ ...parts, durationMs });
        }
      } finally {
        decoder.close();
      }

      lastBytes = encodedBytes;
      if (encodedBytes > MAX_BYTES) continue;
      const output = muxAnimatedWebp(encodedFrames, outW, outH, repetitions);
      log(
        `转码完成 [档位 ${aIdx + 1}]: ${outW}x${outH}, ${encodedFrames.length} 帧, ${(output.byteLength / 1024).toFixed(1)} KB`
      );
      if (output.byteLength <= MAX_BYTES) return output;
    }

    throw new Error(`动图降档后仍超过 5 MB（已编码部分 ${(lastBytes / 1024 / 1024).toFixed(2)} MB），请裁剪时长后再试`);
  }

  // 静态图按场景裁切 / 缩放后导出，全程 clearRect 透明底以保留 Alpha 通道
  async function reencodeStaticImage(rawBuf, info, opts, onProgress) {
    if (!info.width || !info.height) {
      throw new Error(`无法读取「${info.rawName || '所选图片'}」的像素尺寸，请换一张图片再试`);
    }
    if (onProgress) onProgress('静态图裁切导出中（保留透明通道）...');

    let bitmap;
    const blob = new Blob([rawBuf], { type: mimeOfFormat(info.format) });
    try {
      bitmap = await createImageBitmap(blob);
    } catch (_) {
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        bitmap = img;
      } catch (_) {
        throw new Error('当前浏览器无法解码该静态图片，请改用 PNG / WebP / JPEG');
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    // createImageBitmap applies EXIF orientation, so use its displayed dimensions.
    const geo = computeGeometry(bitmap.width, bitmap.height, opts);
    let canvas = document.createElement('canvas');
    canvas.width = geo.outW;
    canvas.height = geo.outH;
    const ctx = canvas.getContext('2d');
    try {
      drawFrameWithMask(ctx, bitmap, geo, geo.outW, geo.outH, Boolean(opts.circleMask));
    } finally {
      if (bitmap.close) bitmap.close();
    }

    let exported = await exportStaticCanvas(canvas);
    for (let guard = 0; exported.buf.byteLength > MAX_BYTES && guard < 4; guard++) {
      canvas = downscaleCanvas(canvas, 0.75);
      exported = await exportStaticCanvas(canvas);
    }
    if (exported.buf.byteLength > MAX_BYTES) {
      throw new Error(
        `静态图压缩后仍有 ${(exported.buf.byteLength / 1024 / 1024).toFixed(2)} MB (>5MB)，请先手动缩小图片尺寸后再上传`
      );
    }

    const outInfo = inspectImageBuffer(exported.buf);
    const fmtLabel = exported.mime === 'image/png' ? 'PNG' : 'WebP';
    const maskTag = opts.circleMask ? '圆形透明' : outInfo.hasAlpha ? '保留透明' : '';
    return {
      buffer: exported.buf,
      contentType: exported.mime,
      info: outInfo,
      transcoded: true,
      staticAlpha: (outInfo.format === 'PNG' || outInfo.format === 'WEBP') && outInfo.hasAlpha,
      modeNote: `裁切为 ${outInfo.width}×${outInfo.height} ${fmtLabel}${maskTag ? '（' + maskTag + '）' : ''}`,
    };
  }

  async function prepareUploadPayload(file, opts, onProgress) {
    const rawBuf = await file.arrayBuffer();
    const info = inspectImageBuffer(rawBuf);
    info.rawName = file.name;
    const scene = opts.scene || 'square';
    log('选中文件检查:', file.name, info, `${(rawBuf.byteLength / 1024).toFixed(1)} KB`);

    if (info.format === 'UNKNOWN' || !mimeOfFormat(info.format)) {
      throw new Error(`无法识别的图片格式（${info.format || '未知'}）：请使用 GIF / PNG / APNG / WebP / JPEG`);
    }

    const underLimit = rawBuf.byteLength <= MAX_BYTES;
    const animated = Boolean(info.animated) && info.frames > 1;
    const isSquare = info.width > 0 && info.width === info.height;
    // 个人主页背景图按原比例上传，任何宽高比都合法；头像 / 歌单 / 播客封面要求 1:1
    const ratioFits = scene === 'background' ? true : isSquare;
    const needCircleMask = Boolean(opts.circleMask);
    const hasCustomCover = Number.isInteger(opts.insertCoverFrameIndex) && opts.insertCoverFrameIndex > 0;

    // ---------- A. 静态图（含透明底 PNG / 透明 WebP） ----------
    if (!animated) {
      if (!info.hasAlpha && !needCircleMask) {
        const ok = confirm(
          `检测到「${file.name}」是普通不透明静态图（既无动效也无透明底）。\n上传后头像 / 封面 / 背景不会产生动画，确定仍要上传吗？`
        );
        if (!ok) throw new Error('已取消上传不透明静态图');
      } else if (!underLimit) {
        log('静态图体积超限，将裁切压缩后再上传');
      }

      // 比例已符合场景 + ≤5MB + 无需圆形透明裁切：原字节零损直传，Alpha 通道 100% 保留
      if (ratioFits && underLimit && !opts.forceTranscode && !needCircleMask) {
        const alphaFormat = info.format === 'PNG' || info.format === 'WEBP';
        log('命中静态原图零损直传通道', info.format);
        return {
          buffer: rawBuf,
          contentType: mimeOfFormat(info.format),
          info,
          transcoded: false,
          staticAlpha: Boolean(info.hasAlpha) && alphaFormat,
          modeNote: `静态${info.hasAlpha && alphaFormat ? '透明底 ' : ''}${info.format} 原字节直传`,
        };
      }

      return await reencodeStaticImage(rawBuf, info, opts, onProgress);
    }

    // ---------- B. 动画：已是 ≤5MB 且比例合规的动画 WebP 零损直传 ----------
    if (info.format === 'WEBP' && ratioFits && underLimit && !opts.forceTranscode && !needCircleMask && !hasCustomCover) {
      log('命中零损直传通道：动画 WebP 原字节直传');
      return {
        buffer: rawBuf,
        contentType: 'image/webp',
        info,
        transcoded: false,
        staticAlpha: false,
        modeNote: '原 WebP 零损直传',
      };
    }

    // ---------- C. iOS Safari / WebKit 等不支持网页编码 WebP 的内核：原字节直传降级 ----------
    if (!(await canBrowserTranscodeWebp()) || !(await ImageDecoder.isTypeSupported(decoderMimeOf(info.format)))) {
      if (!underLimit) {
        throw new Error(
          `文件体积 ${(rawBuf.byteLength / 1024 / 1024).toFixed(2)} MB 超过 5MB 上限，且当前浏览器内核（如 iOS/WebKit）不支持网页端压制动画 WebP，请先压缩至 ≤5MB 或使用 Android / 电脑端`
        );
      }
      if (!ratioFits) {
        const ok = confirm(
          `当前浏览器内核（如 iOS Safari）不支持在网页内做 1:1 裁切转码。\n所选动图尺寸为 ${info.width}×${info.height}（非 1:1 正方形），直接原图上传在客户端可能会被拉伸或裁边。\n\n是否仍以原文件字节直接上传？`
        );
        if (!ok) throw new Error('已取消非正方形原图上传');
      }
      log('WebKit 兼容降级：使用原文件字节直传 NOS', info.format);
      return {
        buffer: rawBuf,
        contentType: mimeOfFormat(info.format),
        info,
        transcoded: false,
        staticAlpha: false,
        modeNote: `当前内核无法转码，原 ${info.format} 直传`,
      };
    }

    // ---------- D. Chromium / 支持 WebCodecs + WebP 编码：自动裁切压制为动画 WebP ----------
    const outBuf = await transcodeToAnimatedWebp(rawBuf, info, opts, onProgress,
      underLimit && ratioFits && !opts.forceTranscode && !needCircleMask && !hasCustomCover);
    if (outBuf === rawBuf) {
      return { buffer: rawBuf, contentType: mimeOfFormat(info.format), info, transcoded: false,
        staticAlpha: false, modeNote: `保留原 ${info.format} 全部 ${info.frames} 帧` };
    }
    const outInfo = inspectImageBuffer(outBuf);
    outInfo.rawName = file.name;
    const extras = [];
    if (needCircleMask) extras.push('圆形透明');
    if (hasCustomCover) extras.push(`插帧#${opts.insertCoverFrameIndex + 1}(16ms)`);
    const extraTag = extras.length ? `，${extras.join(' + ')}` : '';
    return {
      buffer: outBuf,
      contentType: 'image/webp',
      info: outInfo,
      transcoded: true,
      staticAlpha: false,
      modeNote: `动画 WebP ${outInfo.width}×${outInfo.height}，原 ${info.frames} 帧 → 输出 ${outInfo.frames} 帧${extraTag}`,
    };
  }

  // 静态透明图上传后，回读 CDN 校验是否仍保留透明格式（未被压成 JPEG）
  function alphaVerifyNote(prepared, results) {
    if (!prepared.staticAlpha) return null;
    if (!results.length) return '⚠️ 已提交，未取得可校验的图片';
    const kept = results.every((r) => (r.format === 'PNG' || r.format === 'WEBP') && r.hasAlpha);
    const formats = results.map((r) => r.format).join('/');
    const labels = results.map((r) => r.label).join('、');
    if (kept) return `✅ ${labels} 均检测到透明通道或透明标记 (${formats})`;
    const missing = results.filter((r) => !r.hasAlpha || !['PNG', 'WEBP'].includes(r.format));
    return `⚠️ 已提交，${missing.map((r) => `${r.label} (${r.format})`).join('、')} 未检出透明通道`;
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
    let json = null;
    try {
      json = JSON.parse(text);
      if (json && typeof json === 'object') json._raw = text;
    } catch (_) {}
    if (json && json.code === 200) return json;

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
      let wJson = null;
      try {
        wJson = JSON.parse(wText);
        if (wJson && typeof wJson === 'object') wJson._raw = wText;
      } catch (_) {}
      if (wJson) return wJson;
      if (!json) throw new Error(`接口 ${apiPath} 返回非 JSON 内容 (HTTP ${wr.status})`);
    }
    if (!json) throw new Error(`接口 ${apiPath} 返回非 JSON 内容 (HTTP ${r.status})`);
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
      throw new Error(`申请 NOS 凭证失败 (code=${Number(alloc?.code) || '未知'})`);
    }

    const { bucket, objectKey, token } = alloc.result;
    if (bucket !== 'yyimgs' || typeof token !== 'string' || !token ||
        typeof objectKey !== 'string' || objectKey.split('/').some((s) => !s || s === '.' || s === '..')) {
      throw new Error('上传凭证中的存储桶、对象路径或令牌无效');
    }
    const rawMatch = alloc._raw && alloc._raw.match(/"docId"\s*:\s*"?(\d+)"?/);
    const docId = (rawMatch && rawMatch[1]) || String(objectKey).split('/').pop() || String(alloc.result.docId);

    if (onProgress) onProgress('原始动图字节直传 NOS（跳过 op 裁切）...');
    let host = 'https://nosup-hz1.127.net';
    try {
      const lbs = await (
        await fetch('https://wanproxy.127.net/lbs?version=1.0&bucketname=' + encodeURIComponent(bucket),
          { credentials: 'omit', redirect: 'error' })
      ).json();
      if (Array.isArray(lbs.upload)) {
        for (const cand of lbs.upload) {
          const match = /^(?:https?:\/\/)?(nosup(?:-[a-z0-9]+)*\.127\.net)\/?$/i.exec(String(cand).trim());
          if (match) {
            host = 'https://' + match[1].toLowerCase();
            break;
          }
        }
      }
    } catch (_) {}

    const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/');
    const putUrl = `${host}/${bucket}/${encodedKey}?offset=0&complete=true&version=1.0`;
    const up = await fetch(putUrl, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      headers: {
        'x-nos-token': token,
        'Content-Type': contentType || 'image/webp',
      },
      body: buffer,
    });
    if (up.status !== 200) {
      throw new Error(`NOS 上传失败 (HTTP ${up.status})`);
    }
    return { bucket, objectKey, docId };
  }

  async function verifyCdnUrls(baseUrl, sizeParams) {
    const cleanBase = mediaUrl(baseUrl);
    const results = await Promise.all(sizeParams.map(async (param) => {
      const targetUrl = param ? `${cleanBase}?param=${param}` : cleanBase;
      const label = param || '原图';
      try {
        if (!cleanBase) throw new Error('图片地址无效');
        const response = await fetch(targetUrl, { cache: 'no-store', redirect: 'error' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buf = await response.arrayBuffer();
        const parsed = inspectImageBuffer(buf);
        if (parsed.format === 'UNKNOWN' || !parsed.frames) throw new Error('无法识别图片内容');
        return { label, url: targetUrl, byteLength: buf.byteLength, ...parsed };
      } catch (err) {
        return { label, error: err.message || String(err) };
      }
    }));
    return { cleanBase, results };
  }

  function showVerification(status, prepared, results) {
    const failed = results.filter((r) => r.error);
    let message;
    if (failed.length) {
      message = '⚠️ 已提交，以下尺寸未能验证：' + failed.map((r) => r.label + '（' + r.error + '）').join('、');
    } else {
      const alpha = alphaVerifyNote(prepared, results);
      const summary = results.map((r) => `${r.label} ${r.format} ${r.frames}帧`).join(' / ');
      if (prepared.info.animated && results.some((r) => !r.animated)) {
        message = '⚠️ 已提交，回读结果中有静态图：' + summary;
      } else {
        message = alpha || ('✅ 已提交，CDN 回读：' + summary);
      }
    }
    status.style.color = message.startsWith('✅') ? '#3ecf8e' : '#f0b429';
    status.textContent = message + (prepared.modeNote ? ' · ' + prepared.modeNote : '');
  }

  async function setDynamicAvatarFlow(file, transcodeOpts, onProgress) {
    const prepared = await prepareUploadPayload(file, transcodeOpts, onProgress);
    const { objectKey, docId } = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);

    if (onProgress) onProgress('生成风控签名并绑定动态头像...');
    const checkToken = await acquireRiskCheckToken();
    if (!checkToken) {
      throw new Error('未能从页面获取 WM.getToken 风控签名，请确认已开启「桌面版网站」并刷新页面后再试');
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
    try {
      const detail = await postNeteaseApi('/api/v6/playlist/detail', { id: String(playlistId), n: '0' });
      return mediaUrl(detail?.playlist?.coverImgUrl || res.url);
    } catch (_) {
      return mediaUrl(res.url);
    }
  }

  // ---- v1.2.0：个人主页动态背景图（保持原图宽高比） ----
  async function setDynamicBackgroundFlow(uid, file, transcodeOpts, onProgress) {
    const prepared = await prepareUploadPayload(file, { ...transcodeOpts, scene: 'background' }, onProgress);
    const { objectKey, docId } = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);

    if (onProgress) onProgress(`绑定个人主页背景图 (docId=${docId})...`);
    let res = await postNeteaseApi('/api/user/background/upload/v1', { imgid: String(docId) });
    if (!res || res.code !== 200) {
      const checkToken = await acquireRiskCheckToken();
      if (checkToken) {
        res = await postNeteaseApi('/api/user/background/upload/v1', { imgid: String(docId), checkToken });
      }
    }
    if (!res || res.code !== 200) {
      throw new Error(
        `设置主页背景失败 (code=${res && res.code}): ${(res && (res.message || res.msg)) || JSON.stringify(res)}`
      );
    }

    if (onProgress) onProgress('回读个人主页背景与缩略图校验...');
    let bgUrl = toHttps(res.url || res.backgroundUrl || '');
    try {
      const det = await postNeteaseApi(`/api/v1/user/detail/${uid}`, {});
      if (det && det.profile && det.profile.backgroundUrl) bgUrl = toHttps(det.profile.backgroundUrl);
    } catch (_) {}
    if (!bgUrl) bgUrl = `https://p1.music.126.net/${objectKey}.jpg`;

    const verified = await verifyCdnUrls(bgUrl, ['', '400y400']);
    return { docId, backgroundUrl: verified.cleanBase, prepared, verified: verified.results };
  }

  // ---- v1.2.0：播客合集（专辑）与单集动态封面 ----
  async function fetchCreatedVoicelists() {
    const res = await postNeteaseApi('/api/content/my/created/voicelist', { needFee: 'true' });
    if (!res || res.code !== 200) {
      throw new Error(
        `拉取自建播客合集失败 (code=${res && res.code}): ${(res && (res.message || res.msg)) || JSON.stringify(res).slice(0, 200)}`
      );
    }
    const raw = res.data && Array.isArray(res.data.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
    return raw.filter((v) => v && v.voiceListId);
  }

  async function fetchVoicelistDetail(voicelistId) {
    const res = await postNeteaseApi('/api/voice/workbench/voicelist/detail', { id: String(voicelistId) });
    if (!res || res.code !== 200) {
      throw new Error(`读取播客合集详情失败 (code=${res && res.code})`);
    }
    return res.data || {};
  }

  async function fetchVoicelistVoices(voicelistId, limit = 50, offset = 0) {
    const res = await postNeteaseApi('/api/voice/workbench/voices/by/voicelist', {
      voiceListId: String(voicelistId),
      limit: String(limit),
      offset: String(offset),
    });
    if (!res || res.code !== 200) {
      throw new Error(
        `拉取播客单集失败 (code=${res && res.code}): ${(res && (res.message || res.msg)) || JSON.stringify(res).slice(0, 200)}`
      );
    }
    const data = res.data || {};
    return {
      list: Array.isArray(data.list) ? data.list : [],
      total: data.total != null && Number.isSafeInteger(Number(data.total)) && Number(data.total) >= 0
        ? Number(data.total) : null,
    };
  }

  async function setVoicelistCoverFlow(voicelistId, file, transcodeOpts, onProgress) {
    const prepared = await prepareUploadPayload(file, transcodeOpts, onProgress);
    const { objectKey, docId } = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);

    if (onProgress) onProgress(`绑定播客合集封面 (docId=${docId})...`);
    const res = await postNeteaseApi('/api/content/voicelist/cover/upload', {
      id: String(voicelistId),
      coverImgId: String(docId),
      coverSource: '',
    });
    if (!res || res.code !== 200) {
      throw new Error(
        `设置播客合集封面失败 (code=${res && res.code}): ${(res && (res.message || res.msg)) || JSON.stringify(res).slice(0, 200)}`
      );
    }

    if (onProgress) onProgress('回读播客合集详情与 200y200 缩略图...');
    let coverUrl = '';
    try {
      const detail = await fetchVoicelistDetail(voicelistId);
      coverUrl = toHttps(detail.coverUrl || '');
    } catch (_) {}
    if (!coverUrl) coverUrl = `https://p1.music.126.net/${objectKey}.jpg`;

    const verified = await verifyCdnUrls(coverUrl, ['', '200y200']);
    return { docId, coverUrl: verified.cleanBase, prepared, verified: verified.results };
  }

  async function setVoiceCoverFlow(voicelistId, voiceIds, applyAll, file, transcodeOpts, onProgress) {
    const prepared = await prepareUploadPayload(file, transcodeOpts, onProgress);
    const { objectKey, docId } = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);

    if (onProgress) onProgress(`提交单集封面 (${applyAll ? '该播客全部单集' : voiceIds.length + ' 集'})...`);
    const res = await postNeteaseApi('/api/voice/workbench/voice/update/cover', {
      total: applyAll ? 'true' : 'false',
      coverImgId: String(docId),
      radioId: String(voicelistId),
      voiceList: applyAll ? '' : voiceIds.join(','),
      filterVoiceList: '',
    });
    if (!res || res.code !== 200) {
      throw new Error(
        `设置单集封面失败 (code=${res && res.code}): ${(res && (res.message || res.msg)) || JSON.stringify(res).slice(0, 200)}`
      );
    }
    const data = res.data || {};
    return {
      docId,
      prepared,
      executeType: data.executeType || '',
      result: data.result,
      objectKey,
    };
  }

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
    const lists = new Map();
    let offset = 0;
    while (true) {
      const res = await postNeteaseApi('/api/user/playlist', { uid: String(uid), limit: '1000', offset: String(offset) });
      if (!res || res.code !== 200 || !Array.isArray(res.playlist)) throw new Error('拉取歌单失败');
      const before = lists.size;
      for (const p of res.playlist) {
        if (p && p.id) lists.set(String(p.id), p);
      }
      offset += res.playlist.length;
      if (!res.more || !res.playlist.length) break;
      if (before === lists.size) throw new Error('歌单分页返回重复数据，请刷新重试');
    }
    return [...lists.values()].filter((p) => String(p.creator?.userId) === String(uid) || String(p.userId) === String(uid));
  }

  function pickLocalFile() {
    document.querySelectorAll('input[data-ncm-dm-picker]').forEach((el) => el.remove());
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.dataset.ncmDmPicker = '1';
      // 显式附加扩展名，兼容 Android 部分文件选择器按扩展名过滤（v1.2.0 增加 PNG/APNG 透明底支持）
      input.accept = 'image/webp,image/gif,image/png,image/apng,.webp,.gif,.png,.apng,image/*';
      input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      let settled = false;
      const finish = (file) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('focus', onFocus);
        input.remove();
        resolve(file || null);
      };
      const onFocus = () => {
        setTimeout(() => {
          if (!settled && !(input.files && input.files.length)) finish(null);
        }, 600);
      };
      input.onchange = () => finish(input.files && input.files[0]);
      input.oncancel = () => finish(null);
      window.addEventListener('focus', onFocus, { once: true });
      document.body.appendChild(input);
      input.click();
    });
  }

  function parsePlaylistInput(raw) {
    const s = String(raw || '').trim();
    if (/^[1-9]\d*$/.test(s)) return s;
    try {
      const url = new URL(s);
      if (!/^https?:$/.test(url.protocol) || !/^(?:y\.)?music\.163\.com$/i.test(url.hostname)) return '';
      const page = url.hash.startsWith('#/') ? new URL(url.hash.slice(1), url.origin) : url;
      const match = /^\/(?:m\/)?playlist(?:\/(\d+))?\/?$/.exec(page.pathname);
      const id = match && (match[1] || page.searchParams.get('id'));
      return /^[1-9]\d*$/.test(id || '') ? id : '';
    } catch (_) {
      return '';
    }
  }

  // ============================================================
  // 4. UI 组件：桌面 & 手机浏览器自适应胶囊启动器与双标签页主面板
  // ============================================================
  let currentUser = null;
  const backupCoverIds = new Map();
  const changedPlaylists = new Set();

  document.getElementById(LAUNCHER_ID)?.remove();
  document.getElementById(PANEL_ID)?.remove();

  const launcher = document.createElement('button');
  launcher.id = LAUNCHER_ID;
  launcher.type = 'button';
  launcher.title = '打开网易云动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面）';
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
    'touch-action:manipulation',
  ].join(';');
  launcher.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:#fff;box-shadow:0 0 6px #fff;"></span><span>动态图助手</span>`;

  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  panel.style.cssText = [
    'position:fixed',
    'top:18px',
    'right:18px',
    'width:480px',
    'max-width:calc(100vw - 20px)',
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
    'touch-action:manipulation',
  ].join(';');

  panel.innerHTML = `
    <div style="padding:12px 16px;background:#232329;border-bottom:1px solid #32323c;display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <div style="min-width:0;">
        <div style="font-weight:700;font-size:14px;color:#fff;display:flex;align-items:center;gap:7px;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#e60026;"></span>
          <span>网易云动态图助手</span>
          <span style="font-size:10.5px;font-weight:500;padding:1px 6px;border-radius:4px;background:#32323c;color:#aaa;">v${VERSION}</span>
        </div>
        <div id="ncm-dm-user" style="font-size:12px;color:#9c9ca8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">正在检测登录态...</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button id="ncm-dm-refresh" type="button" style="padding:5px 10px;border-radius:6px;border:1px solid #454552;background:#2d2d36;color:#ddd;cursor:pointer;font-size:12px;">刷新</button>
        <button id="ncm-dm-hide" type="button" style="padding:5px 10px;border-radius:6px;border:1px solid #454552;background:#2d2d36;color:#ddd;cursor:pointer;font-size:12px;">收起 ✕</button>
      </div>
    </div>

    <!-- iOS / WebKit 内核实测兼容提示条（仅在不支持 WebP 编码的浏览器自动显现） -->
    <div id="ncm-dm-webkit-tip" style="display:none;padding:8px 14px;background:#2d2416;border-bottom:1px solid #4a3a1e;color:#f5c76b;font-size:11.5px;line-height:1.45;">
      当前浏览器缺少动画转码能力。可从「文件」选取 ≤5 MiB 的原始 GIF、APNG 或动画 WebP。头像与封面建议选正方形，背景可保留原比例。静态图仍可裁切。
    </div>

    <!-- 顶部四 Tab 切换 -->
    <div id="ncm-dm-tabbar" style="display:flex;background:#1f1f25;border-bottom:1px solid #2e2e38;padding:0 6px;">
      <button data-tab="avatar" type="button" title="动态头像替换" style="flex:1;padding:9px 4px;border:none;border-bottom:2px solid #e60026;background:transparent;color:#fff;font-weight:600;font-size:12px;line-height:1.25;cursor:pointer;white-space:nowrap;">
        👤 头像
      </button>
      <button data-tab="playlist" type="button" title="歌单动态封面（批量）" style="flex:1;padding:9px 4px;border:none;border-bottom:2px solid transparent;background:transparent;color:#9c9ca8;font-weight:600;font-size:12px;line-height:1.25;cursor:pointer;white-space:nowrap;">
        💿 歌单封面
      </button>
      <button data-tab="background" type="button" title="个人主页动态背景图" style="flex:1;padding:9px 4px;border:none;border-bottom:2px solid transparent;background:transparent;color:#9c9ca8;font-weight:600;font-size:12px;line-height:1.25;cursor:pointer;white-space:nowrap;">
        🖼️ 主页背景
      </button>
      <button data-tab="podcast" type="button" title="播客合集与单集动态封面" style="flex:1;padding:9px 4px;border:none;border-bottom:2px solid transparent;background:transparent;color:#9c9ca8;font-weight:600;font-size:12px;line-height:1.25;cursor:pointer;white-space:nowrap;">
        🎙️ 播客封面
      </button>
    </div>

    <!-- 共享动图裁切与转码参数栏 -->
    <div id="ncm-dm-transcode-bar" style="padding:9px 15px;background:#18181d;border-bottom:1px solid #2b2b34;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;font-size:11.5px;color:#b4b4c0;">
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
        <span>转码长边:</span>
        <select id="ncm-dm-size" title="按场景自动：头像 240 / 歌单与播客封面 480 / 主页背景 1280（仅限制长边，不改变宽高比）" style="padding:2px 6px;border-radius:5px;border:1px solid #3c3c48;background:#24242c;color:#fff;font-size:11.5px;">
          <option value="auto">自动（按场景）</option>
          <option value="240">240 px</option>
          <option value="480">480 px</option>
          <option value="1280">1280 px</option>
          <option value="0">原图像素</option>
        </select>
      </label>
      <label style="display:flex;align-items:center;gap:4px;cursor:pointer;" title="不勾选时：比例已合规且 ≤5MB 的动画 WebP / 透明 PNG 会零损秒传；GIF / APNG / 非正方形 / >5MB 则自动在浏览器内裁切并转为 WebP">
        <input id="ncm-dm-force" type="checkbox" style="accent-color:#e60026;" />
        <span>强制重压转码</span>
      </label>
    </div>

    <!-- Tab 1: 动态头像 -->
    <div id="ncm-dm-pane-avatar" style="padding:16px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;flex:1;display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;align-items:center;gap:14px;padding:12px 14px;background:#23232b;border:1px solid #31313c;border-radius:10px;flex-wrap:wrap;">
        <div style="display:flex;gap:10px;align-items:center;flex-shrink:0;">
          <div style="text-align:center;">
            <img id="ncm-dm-av-circle" src="" style="width:66px;height:66px;border-radius:50%;object-fit:cover;background:#141418;border:2px solid #444452;display:block;" />
            <div style="font-size:10.5px;color:#8d8d99;margin-top:3px;">圆形预览</div>
          </div>
          <div style="text-align:center;">
            <img id="ncm-dm-av-square" src="" style="width:66px;height:66px;border-radius:8px;object-fit:cover;background:#141418;border:1px solid #383844;display:block;" />
            <div style="font-size:10.5px;color:#8d8d99;margin-top:3px;">1:1 原图</div>
          </div>
        </div>
        <div style="flex:1;min-width:170px;">
          <div style="font-weight:600;color:#fff;font-size:13.5px;">当前账号头像</div>
          <div style="font-size:11.5px;color:#9898a6;margin-top:3px;">支持直接选 <b>.gif</b> / <b>.webp</b> / <b>.apng</b> 动图或<b>透明底 .png</b>，跳过 op 裁切保留动画帧与透明通道。</div>
          <div style="margin-top:7px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <a id="ncm-dm-av-backup" href="#" target="_blank" style="font-size:11.5px;color:#63b3ed;text-decoration:none;">查看/备份原图 ↗</a>
            <button id="ncm-dm-av-check" type="button" style="padding:2px 8px;border-radius:4px;border:1px solid #444452;background:#2d2d36;color:#ccc;cursor:pointer;font-size:11px;">检测当前帧数</button>
          </div>
        </div>
      </div>

      <div id="ncm-dm-av-options" style="padding:10px 12px;border-radius:9px;background:#202028;border:1px solid #30303b;display:flex;flex-direction:column;gap:7px;font-size:12px;color:#d2d2dc;">
        <label style="display:flex;align-items:flex-start;gap:7px;cursor:pointer;">
          <input id="ncm-dm-av-circle-mask" type="checkbox" checked style="accent-color:#e60026;margin-top:2px;flex-shrink:0;" />
          <span><b>圆形透明裁切</b><span style="color:#9898a6;">（四角透明，防部分客户端动态头像露出四个白角）</span></span>
        </label>
        <label style="display:flex;align-items:flex-start;gap:7px;cursor:pointer;">
          <input id="ncm-dm-av-pick-cover" type="checkbox" style="accent-color:#e60026;margin-top:2px;flex-shrink:0;" />
          <span><b>上传前自选首帧</b><span style="color:#9898a6;">（插入 16ms 封面帧，优化评论区静态首帧展示）</span></span>
        </label>
      </div>

      <div id="ncm-dm-av-frame-picker" style="display:none;padding:12px;border-radius:10px;background:#23232b;border:1px solid #444455;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="font-weight:600;color:#fff;font-size:12.5px;">选择评论区展示的首帧（16ms 插帧）</div>
          <span id="ncm-dm-fp-counter" style="font-size:11.5px;color:#f0b429;">第 1 / 1 帧</span>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="display:flex;gap:8px;flex-shrink:0;">
            <div style="text-align:center;">
              <canvas id="ncm-dm-fp-circle" width="66" height="66" style="width:66px;height:66px;border-radius:50%;background:#141418;border:2px solid #e60026;display:block;"></canvas>
              <div style="font-size:10px;color:#8d8d99;margin-top:3px;">评论区圆形</div>
            </div>
            <div style="text-align:center;">
              <canvas id="ncm-dm-fp-square" width="66" height="66" style="width:66px;height:66px;border-radius:8px;background:#141418;border:1px solid #383844;display:block;"></canvas>
              <div style="font-size:10px;color:#8d8d99;margin-top:3px;">方形原帧</div>
            </div>
          </div>
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:7px;">
            <input id="ncm-dm-fp-range" type="range" min="0" max="0" value="0" style="width:100%;accent-color:#e60026;cursor:pointer;" />
            <div style="display:flex;gap:6px;">
              <button id="ncm-dm-fp-prev" type="button" style="flex:1;padding:4px 8px;border-radius:5px;border:1px solid #484854;background:#2c2c34;color:#ddd;cursor:pointer;font-size:11.5px;">◀ 上一帧</button>
              <button id="ncm-dm-fp-next" type="button" style="flex:1;padding:4px 8px;border-radius:5px;border:1px solid #484854;background:#2c2c34;color:#ddd;cursor:pointer;font-size:11.5px;">下一帧 ▶</button>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="ncm-dm-fp-confirm" type="button" style="flex:1;padding:8px 12px;border-radius:7px;border:none;background:linear-gradient(135deg,#e60026,#b8081c);color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">确认以此帧为首帧并上传</button>
          <button id="ncm-dm-fp-cancel" type="button" style="padding:8px 12px;border-radius:7px;border:1px solid #484854;background:#2c2c34;color:#ccc;cursor:pointer;font-size:12px;">取消</button>
        </div>
      </div>

      <button id="ncm-dm-av-upload" type="button" style="padding:12px 16px;border-radius:9px;border:none;background:linear-gradient(135deg,#e60026,#b8081c);color:#fff;font-weight:700;font-size:13.5px;cursor:pointer;box-shadow:0 6px 18px rgba(230,0,38,0.3);">
        选择 GIF / 动画 WebP / 透明 PNG 并设为动态头像
      </button>

      <div id="ncm-dm-av-status" style="padding:10px 12px;border-radius:8px;background:#151519;border:1px solid #2b2b34;font-size:12px;color:#9c9ca8;word-break:break-all;">
        就绪：等待选择动图（上限 5MB）
      </div>

      <div style="font-size:11.5px;color:#858592;line-height:1.55;">
        • <b>校验范围</b>：面板显示 CDN 原图和两种缩略图的回读结果。网页与客户端可能仍显示缓存中的旧图。
      </div>
    </div>

    <!-- Tab 2: 歌单动态封面 -->
    <div id="ncm-dm-pane-playlist" style="display:none;flex-direction:column;flex:1;min-height:0;">
      <div style="padding:10px 14px;background:#202026;border-bottom:1px solid #2e2e38;display:flex;gap:8px;align-items:center;">
        <input id="ncm-dm-pl-input" placeholder="也可直接输入歌单 ID 或粘贴歌单链接..." style="flex:1;min-width:0;padding:7px 10px;border-radius:6px;border:1px solid #3c3c48;background:#141418;color:#fff;font-size:12px;outline:none;" />
        <button id="ncm-dm-pl-manual" type="button" style="padding:7px 11px;border-radius:6px;border:none;background:#c20c0c;color:#fff;font-weight:600;cursor:pointer;font-size:12px;white-space:nowrap;">指定歌单换封面</button>
      </div>
      <div id="ncm-dm-pl-list" style="padding:10px 14px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;flex:1;display:flex;flex-direction:column;gap:8px;">
        <div style="padding:20px;text-align:center;color:#8e8e98;">正在加载自建歌单...</div>
      </div>
    </div>

    <!-- Tab 3: 个人主页动态背景图 -->
    <div id="ncm-dm-pane-background" style="display:none;flex-direction:column;flex:1;min-height:0;padding:14px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;gap:12px;">
      <div style="border:1px solid #31313c;border-radius:10px;overflow:hidden;background:#141418;">
        <img id="ncm-dm-bg-preview" src="" alt="" style="width:100%;height:150px;object-fit:cover;display:block;background:#101014;" />
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#9898a6;gap:8px;">
        <span style="min-width:0;">当前主页背景（原图宽高比，未强制裁成正方形）</span>
        <a id="ncm-dm-bg-backup" href="#" target="_blank" style="color:#63b3ed;text-decoration:none;flex-shrink:0;">查看原图 ↗</a>
      </div>
      <button id="ncm-dm-bg-upload" type="button" style="padding:12px 16px;border-radius:9px;border:none;background:linear-gradient(135deg,#e60026,#b8081c);color:#fff;font-weight:700;font-size:13.5px;cursor:pointer;box-shadow:0 6px 18px rgba(230,0,38,0.3);">
        选择动图 / 透明底 PNG 并设为主页背景
      </button>
      <div id="ncm-dm-bg-status" style="padding:10px 12px;border-radius:8px;background:#151519;border:1px solid #2b2b34;font-size:12px;color:#9c9ca8;word-break:break-all;">
        就绪：背景图支持任意宽高比（上限 5MB）
      </div>
      <div style="font-size:11.5px;color:#858592;line-height:1.6;">
        • <b>宽高比</b>：背景图按原图比例上传，转码时只限制长边像素（默认 1280），不会被裁成正方形；<br />
        • <b>透明底</b>：抠图 PNG / 透明 WebP / APNG 均可直传，Alpha 通道原样保留；<br />
        • <b>生效提示</b>：显示「✅」后刷新个人主页即可查看，客户端可能有本地缓存。
      </div>
    </div>

    <!-- Tab 4: 播客合集 & 单集动态封面 -->
    <div id="ncm-dm-pane-podcast" style="display:none;flex-direction:column;flex:1;min-height:0;">
      <div style="padding:8px 14px;background:#2d2416;border-bottom:1px solid #4a3a1e;color:#f5c76b;font-size:11px;line-height:1.45;">
        🎙️ 播客与单集属创作者公开发布内容，封面提交后可能需经平台常规审核才对外刷新。
      </div>
      <div id="ncm-dm-pd-list" style="padding:10px 14px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;flex:1;display:flex;flex-direction:column;gap:8px;">
        <div style="padding:20px;text-align:center;color:#8e8e98;">正在加载自建播客合集...</div>
      </div>
    </div>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  // ---- 移动端视口智能缩放适配（解决 music.163.com 无 viewport 标签在手机桌面模式下被缩到 980px 导致面板过小的问题） ----
  function applyResponsiveLayout() {
    const vw = window.innerWidth || document.documentElement.clientWidth || 980;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const touchPhone = isTouchPhoneDevice();

    if (touchPhone && vw > 560) {
      // 手机浏览器「桌面版网站」常见 980px 虚拟视口：按视口比例等比放大使面板铺满手机屏幕宽度
      const z = Math.min(1.95, Math.floor(((vw - 28) / 480) * 100) / 100);
      panel.style.zoom = String(z);
      panel.style.width = '480px';
      panel.style.left = 'auto';
      panel.style.right = Math.round(12 / z) + 'px';
      panel.style.top = Math.round(14 / z) + 'px';
      panel.style.maxWidth = 'none';
      panel.style.maxHeight = Math.floor((vh * 0.86) / z) + 'px';

      launcher.style.zoom = String(Math.min(1.85, z));
      launcher.style.right = '12px';
      launcher.style.bottom = '64px';
    } else if (vw <= 560) {
      // 窄视口手机模式
      panel.style.zoom = '1';
      panel.style.left = '10px';
      panel.style.right = '10px';
      panel.style.top = '10px';
      panel.style.width = 'auto';
      panel.style.maxWidth = 'none';
      panel.style.maxHeight = Math.floor(vh * 0.88) + 'px';

      launcher.style.zoom = '1';
      launcher.style.right = '14px';
      launcher.style.bottom = '72px';
    } else {
      // 常规电脑桌面视口
      panel.style.zoom = '1';
      panel.style.left = 'auto';
      panel.style.right = '18px';
      panel.style.top = '18px';
      panel.style.width = '480px';
      panel.style.maxWidth = 'calc(100vw - 24px)';
      panel.style.maxHeight = '86vh';

      launcher.style.zoom = '1';
      launcher.style.right = '18px';
      launcher.style.bottom = '76px';
    }
  }

  applyResponsiveLayout();
  window.addEventListener('resize', applyResponsiveLayout);
  window.addEventListener('orientationchange', () => setTimeout(applyResponsiveLayout, 150));

  // 检测内核 WebP 编码能力，在 iOS / WebKit 上自动展示提示并禁用不支持的转码选项
  canBrowserTranscodeWebp().then((supported) => {
    if (!supported) {
      const tip = panel.querySelector('#ncm-dm-webkit-tip');
      if (tip) tip.style.display = 'block';
      const avOpts = panel.querySelector('#ncm-dm-av-options');
      if (avOpts) avOpts.style.display = 'none';
      const cm = panel.querySelector('#ncm-dm-av-circle-mask');
      if (cm) cm.checked = false;
      const pc = panel.querySelector('#ncm-dm-av-pick-cover');
      if (pc) pc.checked = false;
    }
  });

  function getTranscodeOptions(scene) {
    const alignPercent = Number(panel.querySelector('#ncm-dm-align').value);
    const rawSize = panel.querySelector('#ncm-dm-size').value;
    const defaults = { avatar: 240, playlist: 480, podcast: 480, background: 1280 };
    let targetSize = defaults[scene] || 480;
    if (rawSize !== 'auto') targetSize = parseInt(rawSize, 10) || 0;
    const forceTranscode = panel.querySelector('#ncm-dm-force').checked;
    const circleMask = scene === 'avatar' && Boolean(panel.querySelector('#ncm-dm-av-circle-mask')?.checked);
    // 背景图保留原图宽高比，其余场景裁切为 1:1
    return {
      scene,
      geometry: scene === 'background' ? 'preserve' : 'square',
      alignPercent,
      targetSize,
      forceTranscode,
      circleMask,
    };
  }

  // ---- Tab 切换 ----
  const tabBtns = panel.querySelectorAll('[data-tab]');
  const panes = {
    avatar: panel.querySelector('#ncm-dm-pane-avatar'),
    playlist: panel.querySelector('#ncm-dm-pane-playlist'),
    background: panel.querySelector('#ncm-dm-pane-background'),
    podcast: panel.querySelector('#ncm-dm-pane-podcast'),
  };

  tabBtns.forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => {
        const active = b.dataset.tab === target;
        b.style.color = active ? '#fff' : '#9c9ca8';
        b.style.borderBottomColor = active ? '#e60026' : 'transparent';
      });
      for (const key of Object.keys(panes)) {
        if (panes[key]) panes[key].style.display = key === target ? 'flex' : 'none';
      }
      // 背景图按原图比例上传，裁切位置选项对其无效，置灰以免误解
      const alignLabel = panel.querySelector('#ncm-dm-align');
      if (alignLabel) {
        const bg = target === 'background';
        alignLabel.disabled = bg;
        if (alignLabel.parentElement) alignLabel.parentElement.style.opacity = bg ? '0.4' : '1';
      }
    };
  });

  // ---- 头像 Tab 交互 ----
  const avCircle = panel.querySelector('#ncm-dm-av-circle');
  const avSquare = panel.querySelector('#ncm-dm-av-square');
  const avBackup = panel.querySelector('#ncm-dm-av-backup');
  const avCheckBtn = panel.querySelector('#ncm-dm-av-check');
  const avUploadBtn = panel.querySelector('#ncm-dm-av-upload');
  const avStatus = panel.querySelector('#ncm-dm-av-status');
  const avPickCoverBox = panel.querySelector('#ncm-dm-av-pick-cover');
  const avFramePicker = panel.querySelector('#ncm-dm-av-frame-picker');
  const fpCounter = panel.querySelector('#ncm-dm-fp-counter');
  const fpCircleCanvas = panel.querySelector('#ncm-dm-fp-circle');
  const fpSquareCanvas = panel.querySelector('#ncm-dm-fp-square');
  const fpRange = panel.querySelector('#ncm-dm-fp-range');
  const fpPrevBtn = panel.querySelector('#ncm-dm-fp-prev');
  const fpNextBtn = panel.querySelector('#ncm-dm-fp-next');
  const fpConfirmBtn = panel.querySelector('#ncm-dm-fp-confirm');
  const fpCancelBtn = panel.querySelector('#ncm-dm-fp-cancel');
  let activeFramePickerCleanup = null;

  function closeAvatarFramePicker() {
    if (activeFramePickerCleanup) {
      const fn = activeFramePickerCleanup;
      activeFramePickerCleanup = null;
      fn();
    }
    avFramePicker.style.display = 'none';
  }

  async function pickAvatarCoverFrame(file, baseOpts) {
    closeAvatarFramePicker();
    if (!(await canBrowserTranscodeWebp())) return 0;
    const rawBuf = await file.arrayBuffer();
    const info = inspectImageBuffer(rawBuf);
    if (!info.animated || info.frames <= 1) return 0;
    const mime = decoderMimeOf(info.format);
    if (!(await ImageDecoder.isTypeSupported(mime))) return 0;

    const decoder = new ImageDecoder({ data: rawBuf, type: mime, preferAnimation: true });
    await decoder.tracks.ready;
    const totalFrames = decoder.tracks.selectedTrack?.frameCount || info.frames;
    if (totalFrames <= 1) {
      decoder.close();
      return 0;
    }

    return await new Promise((resolve) => {
      let currentIdx = 0;
      let renderSeq = 0;
      let settled = false;
      const geo = computeGeometry(info.width, info.height, baseOpts);
      const circleCtx = fpCircleCanvas.getContext('2d');
      const squareCtx = fpSquareCanvas.getContext('2d');

      const finish = (result) => {
        if (settled) return;
        settled = true;
        activeFramePickerCleanup = null;
        avFramePicker.style.display = 'none';
        try {
          decoder.close();
        } catch (_) {}
        resolve(result);
      };
      activeFramePickerCleanup = () => finish(null);

      const renderFrame = async (idx) => {
        currentIdx = Math.max(0, Math.min(totalFrames - 1, idx));
        fpRange.value = String(currentIdx);
        fpCounter.textContent = `第 ${currentIdx + 1} / ${totalFrames} 帧`;
        fpConfirmBtn.textContent =
          currentIdx === 0 ? '保持原首帧并上传' : `确认以第 ${currentIdx + 1} 帧为首帧（16ms）并上传`;
        const seq = ++renderSeq;
        try {
          const { image } = await decoder.decode({ frameIndex: currentIdx });
          try {
            if (seq !== renderSeq || settled) return;
            drawFrameWithMask(circleCtx, image, geo, 66, 66, true);
            drawFrameWithMask(squareCtx, image, geo, 66, 66, Boolean(baseOpts.circleMask));
          } finally {
            image.close();
          }
        } catch (_) {}
      };

      fpRange.min = '0';
      fpRange.max = String(totalFrames - 1);
      fpRange.value = '0';
      fpRange.oninput = () => renderFrame(parseInt(fpRange.value, 10) || 0);
      fpPrevBtn.onclick = () => renderFrame(currentIdx - 1);
      fpNextBtn.onclick = () => renderFrame(currentIdx + 1);
      fpConfirmBtn.onclick = () => finish(currentIdx);
      fpCancelBtn.onclick = () => finish(null);

      avFramePicker.style.display = 'flex';
      renderFrame(0);
    });
  }

  function updateAvatarPreview(url) {
    const clean = mediaUrl(url);
    if (!clean) {
      avCircle.removeAttribute('src');
      avSquare.removeAttribute('src');
      avBackup.removeAttribute('href');
      return;
    }
    const bust = `${clean}?param=180y180&_t=${Date.now()}`;
    avCircle.src = bust;
    avSquare.src = clean;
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
      const failed = v.results.filter((r) => r.error);
      if (failed.length) throw new Error(failed.map((r) => r.label + '：' + r.error).join('、'));
      if (r0.animated) {
        avStatus.style.color = '#3ecf8e';
        avStatus.textContent = `当前头像是动图：原图 ${r0.frames} 帧 (${r0.format}, ${(r0.byteLength / 1024).toFixed(1)} KB) / 180y180 缩略图 ${r1.frames} 帧`;
      } else {
        const alphaTag = r0.hasAlpha && (r0.format === 'PNG' || r0.format === 'WEBP') ? '，含透明通道' : '';
        avStatus.style.color = alphaTag ? '#3ecf8e' : '#9c9ca8';
        avStatus.textContent = `当前头像是静态图：${r0.format}${alphaTag}，共 ${r0.frames} 帧 (${(r0.byteLength / 1024).toFixed(1)} KB)`;
      }
    } catch (err) {
      avStatus.style.color = '#ff6b6b';
      avStatus.textContent = '检测失败：' + (err.message || err);
    }
  };

  avUploadBtn.onclick = async () => {
    const user = currentUser;
    if (!user) {
      avStatus.textContent = '请先登录网易云音乐，登录后点「刷新」';
      return;
    }
    closeAvatarFramePicker();
    const file = await pickLocalFile();
    if (!file || currentUser?.uid !== user.uid) return;
    avUploadBtn.disabled = true;
    avUploadBtn.style.opacity = '0.6';
    avStatus.style.color = '#f0b429';
    try {
      const opts = getTranscodeOptions('avatar');
      if (avPickCoverBox && avPickCoverBox.checked) {
        avStatus.textContent = '正在加载动图帧，请在上方预览器选择首帧...';
        const chosenIdx = await pickAvatarCoverFrame(file, opts);
        if (chosenIdx === null || currentUser?.uid !== user.uid) {
          avStatus.style.color = '#9c9ca8';
          avStatus.textContent = '已取消选择首帧';
          return;
        }
        if (chosenIdx > 0) opts.insertCoverFrameIndex = chosenIdx;
      }
      const res = await setDynamicAvatarFlow(file, opts, (msg) => {
        avStatus.textContent = msg;
      });
      if (currentUser?.uid !== user.uid) return;
      updateAvatarPreview(res.avatarUrl);

      showVerification(avStatus, res.prepared, res.verified);
    } catch (err) {
      avStatus.style.color = '#ff6b6b';
      avStatus.textContent = '❌ ' + (err.message || err);
      console.error('[网易云动态助手] 头像设置失败:', err);
    } finally {
      closeAvatarFramePicker();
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
    const ownerAtCreation = backupOwner;
    const origCoverId = p.coverImgId_str || (typeof p.coverImgId === 'string' || Number.isSafeInteger(p.coverImgId) ? String(p.coverImgId) : '');
    if (/^[1-9]\d*$/.test(origCoverId) && !changedPlaylists.has(pid) && !backupCoverIds.has(pid)) {
      backupCoverIds.set(pid, origCoverId);
    }

    const row = document.createElement('div');
    row.dataset.pid = pid;
    row.style.cssText =
      'display:flex;gap:10px;padding:9px 10px;background:#23232b;border:1px solid #31313c;border-radius:9px;align-items:center;';

    const thumb = mediaUrl(p.coverImgUrl);
    const isLiked = p.specialType === 5;
    const badge = isLiked
      ? '<span style="font-size:10.5px;padding:1px 5px;border-radius:4px;background:#3a282c;color:#ff8f9c;margin-left:5px;" title="「我喜欢的音乐」在部分客户端会被红心首曲封面覆盖">喜欢的音乐</span>'
      : '';

    row.innerHTML = `
      <a ${thumb ? 'href="' + escHtml(thumb) + '"' : ''} target="_blank" title="点击查看当前封面原图" style="flex-shrink:0;width:52px;height:52px;border-radius:6px;overflow:hidden;background:#141418;border:1px solid #383844;display:block;">
        <img data-role="thumb" ${thumb ? 'src="' + escHtml(thumb) + '?param=120y120"' : ''} style="width:100%;height:100%;object-fit:cover;display:${thumb ? 'block' : 'none'};" />
      </a>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escHtml(p.name)}">
          ${escHtml(p.name)}${badge}
        </div>
        <div style="font-size:11.5px;color:#8f8f9b;margin-top:1px;">ID: ${escHtml(pid)} · ${escHtml(String(p.trackCount))} 首</div>
        <div data-role="status" style="font-size:11.5px;color:#9c9ca8;margin-top:3px;word-break:break-all;">就绪</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <button data-role="replace" type="button" style="padding:6px 10px;border-radius:6px;border:none;background:#c20c0c;color:#fff;font-weight:600;cursor:pointer;font-size:12px;">换动态封面</button>
        <button data-role="restore" type="button" style="display:none;padding:4px 8px;border-radius:5px;border:1px solid #484854;background:#2c2c34;color:#ccc;cursor:pointer;font-size:11px;">回退原封面</button>
      </div>
    `;

    const imgEl = row.querySelector('[data-role="thumb"]');
    const linkEl = row.querySelector('a');
    const statusEl = row.querySelector('[data-role="status"]');
    const replaceBtn = row.querySelector('[data-role="replace"]');
    const restoreBtn = row.querySelector('[data-role="restore"]');

    if (changedPlaylists.has(pid) && backupCoverIds.has(pid)) restoreBtn.style.display = 'inline-block';
    if (!backupCoverIds.has(pid)) statusEl.textContent = '缺少精确的原封面 ID，本次更换无法一键回退';
    replaceBtn.onclick = async () => {
      const file = await pickLocalFile();
      if (!file || !row.isConnected) return;
      replaceBtn.disabled = true;
      restoreBtn.disabled = true;
      replaceBtn.style.opacity = '0.6';
      statusEl.style.color = '#f0b429';
      try {
        const opts = getTranscodeOptions('playlist');
        const res = await setDynamicPlaylistCoverFlow(pid, file, opts, (msg) => {
          statusEl.textContent = msg;
        });
        if (backupOwner !== ownerAtCreation) return;
        if (imgEl && res.coverUrl) {
          imgEl.src = `${res.coverUrl}?param=200y200&_t=${Date.now()}`;
          imgEl.style.display = 'block';
          linkEl.href = res.coverUrl;
        }
        changedPlaylists.add(pid);
        if (backupCoverIds.has(pid)) restoreBtn.style.display = 'inline-block';

        showVerification(statusEl, res.prepared, res.verified);
      } catch (err) {
        statusEl.style.color = '#ff6b6b';
        statusEl.textContent = '❌ ' + (err.message || err);
        console.error('[网易云动态助手] 歌单封面失败:', err);
      } finally {
        replaceBtn.disabled = false;
        restoreBtn.disabled = false;
        replaceBtn.style.opacity = '1';
      }
    };

    restoreBtn.onclick = async () => {
      const oldId = backupCoverIds.get(pid);
      if (!oldId) return;
      restoreBtn.disabled = true;
      replaceBtn.disabled = true;
      statusEl.style.color = '#f0b429';
      statusEl.textContent = `正在回退原封面 (${oldId})...`;
      try {
        const oldUrl = await restorePlaylistCover(pid, oldId);
        if (backupOwner !== ownerAtCreation) return;
        if (oldUrl && imgEl) {
          imgEl.src = `${oldUrl}?param=120y120&_t=${Date.now()}`;
          linkEl.href = oldUrl;
        }
        statusEl.style.color = '#9c9ca8';
        statusEl.textContent = '↩️ 已恢复为本次修改前的原封面';
        restoreBtn.style.display = 'none';
        changedPlaylists.delete(pid);
      } catch (err) {
        statusEl.style.color = '#ff6b6b';
        statusEl.textContent = '❌ ' + (err.message || err);
      } finally {
        replaceBtn.disabled = false;
        restoreBtn.disabled = false;
      }
    };

    return row;
  }

  plManualBtn.onclick = () => {
    if (!currentUser) {
      alert('请先登录网易云音乐，登录后点「刷新」');
      return;
    }
    const pid = parsePlaylistInput(plInput.value);
    if (!pid) {
      alert('请输入歌单数字 ID，或粘贴网易云音乐的歌单链接');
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

  // ---- 主页背景 Tab 交互 ----
  const bgPreview = panel.querySelector('#ncm-dm-bg-preview');
  const bgBackup = panel.querySelector('#ncm-dm-bg-backup');
  const bgUploadBtn = panel.querySelector('#ncm-dm-bg-upload');
  const bgStatus = panel.querySelector('#ncm-dm-bg-status');

  function updateBackgroundPreview(url) {
    const clean = mediaUrl(url);
    if (!clean) {
      bgPreview.removeAttribute('src');
      bgBackup.removeAttribute('href');
      return;
    }
    bgPreview.src = `${clean}?param=640y320&_t=${Date.now()}`;
    bgBackup.href = clean;
  }

  bgUploadBtn.onclick = async () => {
    if (!currentUser) {
      bgStatus.style.color = '#ff6b6b';
      bgStatus.textContent = '请先在网页登录网易云音乐，登录后点右上角「刷新」';
      return;
    }
    const user = currentUser;
    const file = await pickLocalFile();
    if (!file || currentUser?.uid !== user.uid) return;
    bgUploadBtn.disabled = true;
    bgUploadBtn.style.opacity = '0.6';
    bgStatus.style.color = '#f0b429';
    try {
      const opts = getTranscodeOptions('background');
      const res = await setDynamicBackgroundFlow(currentUser.uid, file, opts, (msg) => {
        bgStatus.textContent = msg;
      });
      if (currentUser?.uid !== user.uid) return;
      updateBackgroundPreview(res.backgroundUrl);

      showVerification(bgStatus, res.prepared, res.verified);
    } catch (err) {
      bgStatus.style.color = '#ff6b6b';
      bgStatus.textContent = '❌ ' + (err.message || err);
      console.error('[网易云动态助手] 主页背景设置失败:', err);
    } finally {
      bgUploadBtn.disabled = false;
      bgUploadBtn.style.opacity = '1';
    }
  };

  // ---- 播客 Tab 交互 ----
  const pdListEl = panel.querySelector('#ncm-dm-pd-list');

  function voiceTitle(vo) {
    return vo.name || vo.title || vo.voiceName || vo.programName || `单集 ${vo.voiceId}`;
  }

  function createVoicelistRow(v) {
    const vid = String(v.voiceListId);
    const thumb = mediaUrl(v.coverUrl);

    const row = document.createElement('div');
    row.dataset.podcast = vid;
    row.style.cssText = 'background:#23232b;border:1px solid #31313c;border-radius:9px;overflow:hidden;';
    row.innerHTML = `
      <div style="display:flex;gap:10px;padding:9px 10px;align-items:center;">
        <a ${thumb ? 'href="' + escHtml(thumb) + '"' : ''} target="_blank" title="查看当前封面原图" style="flex-shrink:0;width:52px;height:52px;border-radius:6px;overflow:hidden;background:#141418;border:1px solid #383844;display:block;">
          <img data-role="thumb" ${thumb ? 'src="' + escHtml(thumb) + '?param=120y120"' : ''} style="width:100%;height:100%;object-fit:cover;display:${thumb ? 'block' : 'none'};" />
        </a>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escHtml(v.voiceListName || '')}">
            ${escHtml(v.voiceListName || '未命名播客')}
          </div>
          <div style="font-size:11.5px;color:#8f8f9b;margin-top:1px;">ID: ${escHtml(vid)}</div>
          <div data-role="status" style="font-size:11.5px;color:#9c9ca8;margin-top:3px;word-break:break-all;">就绪</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
          <button data-role="cover" type="button" style="padding:6px 9px;border-radius:6px;border:none;background:#c20c0c;color:#fff;font-weight:600;cursor:pointer;font-size:11.5px;white-space:nowrap;">合集封面</button>
          <button data-role="voices" type="button" style="padding:4px 8px;border-radius:5px;border:1px solid #484854;background:#2c2c34;color:#ccc;cursor:pointer;font-size:11px;white-space:nowrap;">单集封面</button>
        </div>
      </div>
      <div data-role="voicebox" style="display:none;padding:0 10px 10px;"></div>
    `;

    const imgEl = row.querySelector('[data-role="thumb"]');
    const linkEl = row.querySelector('a');
    const statusEl = row.querySelector('[data-role="status"]');
    const coverBtn = row.querySelector('[data-role="cover"]');
    const voicesBtn = row.querySelector('[data-role="voices"]');
    const box = row.querySelector('[data-role="voicebox"]');

    coverBtn.onclick = async () => {
      const file = await pickLocalFile();
      if (!file || !row.isConnected) return;
      coverBtn.disabled = true;
      coverBtn.style.opacity = '0.6';
      statusEl.style.color = '#f0b429';
      try {
        const opts = getTranscodeOptions('podcast');
        const res = await setVoicelistCoverFlow(vid, file, opts, (msg) => {
          statusEl.textContent = msg;
        });
        if (imgEl && res.coverUrl) {
          imgEl.src = `${res.coverUrl}?param=120y120&_t=${Date.now()}`;
          imgEl.style.display = 'block';
          linkEl.href = res.coverUrl;
        }

        showVerification(statusEl, res.prepared, res.verified);
      } catch (err) {
        statusEl.style.color = '#ff6b6b';
        statusEl.textContent = '❌ ' + (err.message || err);
        console.error('[网易云动态助手] 播客合集封面失败:', err);
      } finally {
        coverBtn.disabled = false;
        coverBtn.style.opacity = '1';
      }
    };

    let loadingVoices = false;
    const renderVoices = async () => {
      box.style.display = 'block';
      if (loadingVoices) return;
      loadingVoices = true;
      box.innerHTML = '<div style="padding:8px 0;color:#8e8e98;font-size:11.5px;">正在加载单集列表...</div>';

      let data;
      try {
        data = await fetchVoicelistVoices(vid, 50, 0);
      } catch (err) {
        box.innerHTML = `<div style="padding:8px 0;color:#ff6b6b;font-size:11.5px;">${escHtml(err.message || err)}</div>`;
        return;
      } finally {
        loadingVoices = false;
      }
      if (!data.list.length) {
        box.innerHTML = '<div style="padding:8px 0;color:#8e8e98;font-size:11.5px;">该播客下暂无单集</div>';
        return;
      }

      box.innerHTML = `
        <label style="display:flex;align-items:center;gap:5px;padding:8px 0 6px;font-size:11.5px;color:#b4b4c0;cursor:pointer;border-top:1px dashed #34343f;">
          <input type="checkbox" data-role="all" style="accent-color:#e60026;flex-shrink:0;" />
          <span data-role="all-label">应用到该播客全部单集</span>
        </label>
        <div data-role="vlist" style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;"></div>
        <button data-role="more" type="button" style="margin-top:6px;width:100%;padding:5px 10px;border-radius:6px;border:1px solid #484854;background:#2c2c34;color:#d2d2dc;cursor:pointer;font-size:11.5px;">加载更多单集</button>
        <div data-role="page-status" aria-live="polite" style="color:#aaa;font-size:11.5px;"></div>
        <button data-role="apply" type="button" style="margin-top:8px;width:100%;padding:8px;border-radius:7px;border:none;background:#c20c0c;color:#fff;font-weight:600;font-size:12px;cursor:pointer;">选择图片并应用单集封面</button>
      `;

      const vlist = box.querySelector('[data-role="vlist"]');
      const allBox = box.querySelector('[data-role="all"]');
      const allLabel = box.querySelector('[data-role="all-label"]');
      const moreBtn = box.querySelector('[data-role="more"]');
      const pageStatus = box.querySelector('[data-role="page-status"]');
      const applyBtn = box.querySelector('[data-role="apply"]');
      const loadedIds = new Set();
      const selected = new Set();
      let offset = 0;
      let total = null;

      function appendPage(page) {
        const before = loadedIds.size;
        offset += page.list.length;
        if (Number.isSafeInteger(page.total) && page.total >= offset) total = page.total;
        else if (total !== null && total < offset) total = null;
        for (const vo of page.list) {
          if (!vo || !/^\d+$/.test(String(vo.voiceId))) continue;
          const id = String(vo.voiceId);
          if (loadedIds.has(id)) continue;
          loadedIds.add(id);
          const line = document.createElement('label');
          line.style.cssText =
            'display:flex;align-items:center;gap:6px;padding:3px 4px;font-size:11.5px;color:#d2d2dc;cursor:pointer;border-radius:4px;';
          const title = escHtml(voiceTitle(vo));
          line.innerHTML = `<input type="checkbox" value="${id}" style="accent-color:#e60026;flex-shrink:0;" /><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${title}">${title}</span>`;
          const input = line.querySelector('input');
          input.checked = input.disabled = allBox.checked;
          input.onchange = () => {
            if (input.checked) selected.add(id);
            else selected.delete(id);
          };
          vlist.appendChild(line);
        }
        const hasMore = total === null ? page.list.length === 50 : offset < total;
        const stalled = loadedIds.size === before && hasMore;
        moreBtn.hidden = !hasMore || stalled;
        pageStatus.textContent = stalled ? '未读到更多单集，请刷新列表后再试。' : '';
        allLabel.textContent = '应用到该播客全部单集' + (total === null ? '' : `（共 ${total} 集）`);
      }

      appendPage(data);
      moreBtn.onclick = async () => {
        moreBtn.disabled = true;
        pageStatus.textContent = '正在加载单集…';
        try {
          appendPage(await fetchVoicelistVoices(vid, 50, offset));
        } catch (err) {
          pageStatus.textContent = '加载失败，可点击重试：' + (err.message || err);
        } finally {
          moreBtn.disabled = false;
        }
      };

      allBox.onchange = () => {
        vlist.querySelectorAll('input[type="checkbox"]').forEach((c) => {
          c.checked = allBox.checked || selected.has(c.value);
          c.disabled = allBox.checked;
        });
      };

      applyBtn.onclick = async () => {
        const applyAll = allBox.checked;
        const ids = Array.from(applyAll ? loadedIds : selected);
        if (!applyAll && !ids.length) {
          statusEl.style.color = '#f0b429';
          statusEl.textContent = '请先勾选至少一个单集，或勾选「全部单集」';
          return;
        }
        const file = await pickLocalFile();
        if (!file || !row.isConnected) return;
        applyBtn.disabled = true;
        applyBtn.style.opacity = '0.6';
        statusEl.style.color = '#f0b429';
        try {
          const opts = getTranscodeOptions('podcast');
          const res = await setVoiceCoverFlow(vid, ids, applyAll, file, opts, (msg) => {
            statusEl.textContent = msg;
          });
          const countLabel = applyAll ? (total === null ? '全部单集' : `全部 ${total} 集`) : `${ids.length} 集`;
          const modeTag = res.prepared.modeNote ? ` [${res.prepared.modeNote}]` : '';
          if (res.result === false) {
            statusEl.style.color = '#f0b429';
            statusEl.textContent = `⚠️ 服务端返回 result=false（${countLabel}），请稍后到创作者中心确认是否生效`;
          } else {
            statusEl.style.color = '#3ecf8e';
            statusEl.textContent = `已提交封面（${countLabel}）${modeTag}${res.executeType ? ' · ' + res.executeType : ''}。可在创作者中心查看处理结果。`;
          }
        } catch (err) {
          statusEl.style.color = '#ff6b6b';
          statusEl.textContent = '❌ ' + (err.message || err);
          console.error('[网易云动态助手] 单集封面失败:', err);
        } finally {
          applyBtn.disabled = false;
          applyBtn.style.opacity = '1';
        }
      };
    };

    voicesBtn.onclick = () => {
      if (box.style.display !== 'none') box.style.display = 'none';
      else if (box.querySelector('[data-role="vlist"]')) box.style.display = 'block';
      else renderVoices();
    };

    return row;
  }

  let refreshRequest = 0;
  let podcastRequest = 0;
  let backupOwner = null;

  async function loadPodcasts() {
    const request = ++podcastRequest;
    pdListEl.innerHTML = '<div style="padding:20px;text-align:center;color:#8e8e98;">正在加载自建播客合集...</div>';
    try {
      const lists = await fetchCreatedVoicelists();
      if (request !== podcastRequest) return;
      pdListEl.innerHTML = '';
      if (!lists.length) {
        pdListEl.innerHTML =
          '<div style="padding:18px;text-align:center;color:#8e8e98;line-height:1.6;">当前账号暂无可管理的自建播客合集。<br/>请先在网易云音乐客户端或创作者中心创建播客，再回来刷新。</div>';
        return;
      }
      for (const v of lists) pdListEl.appendChild(createVoicelistRow(v));
    } catch (err) {
      if (request !== podcastRequest) return;
      pdListEl.innerHTML = `<div style="padding:18px;text-align:center;color:#ff6b6b;">加载失败：${escHtml(err.message || err)}</div>`;
    }
  }

  const userEl = panel.querySelector('#ncm-dm-user');

  async function refreshUserData() {
    const request = ++refreshRequest;
    ++podcastRequest;
    closeAvatarFramePicker();
    currentUser = null;
    updateAvatarPreview('');
    updateBackgroundPreview('');
    userEl.style.color = '#9c9ca8';
    userEl.textContent = '正在同步账号、歌单与播客...';
    plListEl.innerHTML = '<div style="padding:20px;text-align:center;color:#8e8e98;">正在加载自建歌单...</div>';
    pdListEl.textContent = '正在同步账号…';
    let user;
    try {
      user = await fetchCurrentUser();
      if (request !== refreshRequest) return;
      currentUser = user;
      const owner = user ? String(user.uid) : null;
      if (owner !== backupOwner) {
        backupOwner = owner;
        changedPlaylists.clear();
        backupCoverIds.clear();
        plInput.value = '';
        avStatus.style.color = '#9c9ca8';
        avStatus.textContent = '就绪：等待选择动图或透明 PNG（上限 5MB）';
        bgStatus.style.color = '#9c9ca8';
        bgStatus.textContent = '就绪：背景图支持任意宽高比（上限 5MB）';
      }
      if (!user) {
        userEl.style.color = '#ff6b6b';
        userEl.textContent = '未登录：请点网页右上角「登录」（手机可点底部其他模式→手机号登录）';
        plListEl.innerHTML =
          '<div style="padding:18px;text-align:center;color:#ff6b6b;">请先在网页登录网易云音乐（手机可点登录框底部「选择其他登录模式 → 手机号登录」），登录后点右上角「刷新」</div>';
        pdListEl.innerHTML = '<div style="padding:18px;text-align:center;color:#ff6b6b;">请先登录后查看自建播客合集</div>';
        return;
      }
      userEl.style.color = '#9c9ca8';
      userEl.textContent = `当前账号：${user.nickname} (UID: ${user.uid})`;
    } catch (err) {
      if (request !== refreshRequest) return;
      userEl.style.color = '#ff6b6b';
      userEl.textContent = '同步失败：' + (err.message || err);
      plListEl.textContent = pdListEl.textContent = '账号加载失败，请刷新重试。';
      return;
    }

    updateAvatarPreview(user.avatarUrl);
    // 各面板独立刷新，只接受最近一次账号请求的结果。
    async function loadProfile() {
      try {
        const detail = await postNeteaseApi(`/api/v1/user/detail/${user.uid}`, {});
        if (request !== refreshRequest || !detail || !detail.profile) return;
        updateAvatarPreview(detail.profile.avatarUrl || user.avatarUrl);
        updateBackgroundPreview(detail.profile.backgroundUrl || '');
      } catch (_) {}
    }
    async function loadPlaylists() {
      try {
        const playlists = await fetchCreatedPlaylists(user.uid);
        if (request !== refreshRequest) return;
        playlists.sort((a, b) => (a.specialType === 5 ? 1 : 0) - (b.specialType === 5 ? 1 : 0));
        plListEl.innerHTML = '';
        if (!playlists.length) {
          plListEl.innerHTML = '<div style="padding:18px;text-align:center;color:#8e8e98;">暂无自建歌单，可在上方输入歌单 ID</div>';
          return;
        }
        for (const p of playlists) plListEl.appendChild(createPlaylistRow(p));
      } catch (err) {
        if (request !== refreshRequest) return;
        plListEl.innerHTML = `<div style="padding:18px;text-align:center;color:#ff6b6b;">歌单加载失败：${escHtml(err.message || err)}</div>`;
      }
    }
    await Promise.all([loadProfile(), loadPlaylists(), loadPodcasts()]);
  }

  let loadedOnce = false;
  function openPanel() {
    applyResponsiveLayout();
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
    canBrowserTranscodeWebp,
    computeGeometry,
    prepareUploadPayload,
    loadPodcasts,
  };

  if (document.readyState === 'complete' && typeof performance !== 'undefined' && performance.now() > 4500) {
    openPanel();
  }

  log(`v${VERSION} 已挂载`);
})();
