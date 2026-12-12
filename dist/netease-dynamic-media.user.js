// ==UserScript==
// @name         网易云动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面）
// @namespace    https://github.com/LGDXT/netease-dynamic-media
// @version      1.3.2
// @description  在网易云音乐网页版设置动态头像、歌单与播客封面、主页背景。可制作单集封面、上传动态配图，确认后发布笔记或随作品分享卡片。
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

/* gifenc 1.0.3 · https://github.com/mattdesl/gifenc · dist/gifenc.js (CommonJS wrapper for browsers)
The MIT License (MIT)
Copyright (c) 2017 Matt DesLauriers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.
*/
var NcmDynamicGifEncoder = (() => {
const exports = {};
var __defProp = Object.defineProperty;
var __markAsModule = (target) => __defProp(target, "__esModule", {value: true});
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {get: all[name], enumerable: true});
};

// src/index.js
__markAsModule(exports);
__export(exports, {
  GIFEncoder: () => GIFEncoder,
  applyPalette: () => applyPalette,
  default: () => src_default,
  nearestColor: () => nearestColor,
  nearestColorIndex: () => nearestColorIndex,
  nearestColorIndexWithDistance: () => nearestColorIndexWithDistance,
  prequantize: () => prequantize,
  quantize: () => quantize,
  snapColorsToPalette: () => snapColorsToPalette
});

// src/constants.js
var constants_default = {
  signature: "GIF",
  version: "89a",
  trailer: 59,
  extensionIntroducer: 33,
  applicationExtensionLabel: 255,
  graphicControlExtensionLabel: 249,
  imageSeparator: 44,
  signatureSize: 3,
  versionSize: 3,
  globalColorTableFlagMask: 128,
  colorResolutionMask: 112,
  sortFlagMask: 8,
  globalColorTableSizeMask: 7,
  applicationIdentifierSize: 8,
  applicationAuthCodeSize: 3,
  disposalMethodMask: 28,
  userInputFlagMask: 2,
  transparentColorFlagMask: 1,
  localColorTableFlagMask: 128,
  interlaceFlagMask: 64,
  idSortFlagMask: 32,
  localColorTableSizeMask: 7
};

// src/stream.js
function createStream(initialCapacity = 256) {
  let cursor = 0;
  let contents = new Uint8Array(initialCapacity);
  return {
    get buffer() {
      return contents.buffer;
    },
    reset() {
      cursor = 0;
    },
    bytesView() {
      return contents.subarray(0, cursor);
    },
    bytes() {
      return contents.slice(0, cursor);
    },
    writeByte(byte) {
      expand(cursor + 1);
      contents[cursor] = byte;
      cursor++;
    },
    writeBytes(data, offset = 0, byteLength = data.length) {
      expand(cursor + byteLength);
      for (let i = 0; i < byteLength; i++) {
        contents[cursor++] = data[i + offset];
      }
    },
    writeBytesView(data, offset = 0, byteLength = data.byteLength) {
      expand(cursor + byteLength);
      contents.set(data.subarray(offset, offset + byteLength), cursor);
      cursor += byteLength;
    }
  };
  function expand(newCapacity) {
    var prevCapacity = contents.length;
    if (prevCapacity >= newCapacity)
      return;
    var CAPACITY_DOUBLING_MAX = 1024 * 1024;
    newCapacity = Math.max(newCapacity, prevCapacity * (prevCapacity < CAPACITY_DOUBLING_MAX ? 2 : 1.125) >>> 0);
    if (prevCapacity != 0)
      newCapacity = Math.max(newCapacity, 256);
    const oldContents = contents;
    contents = new Uint8Array(newCapacity);
    if (cursor > 0)
      contents.set(oldContents.subarray(0, cursor), 0);
  }
}

// src/lzwEncode.js
var BITS = 12;
var DEFAULT_HSIZE = 5003;
var MASKS = [
  0,
  1,
  3,
  7,
  15,
  31,
  63,
  127,
  255,
  511,
  1023,
  2047,
  4095,
  8191,
  16383,
  32767,
  65535
];
function lzwEncode(width, height, pixels, colorDepth, outStream = createStream(512), accum = new Uint8Array(256), htab = new Int32Array(DEFAULT_HSIZE), codetab = new Int32Array(DEFAULT_HSIZE)) {
  const hsize = htab.length;
  const initCodeSize = Math.max(2, colorDepth);
  accum.fill(0);
  codetab.fill(0);
  htab.fill(-1);
  let cur_accum = 0;
  let cur_bits = 0;
  const init_bits = initCodeSize + 1;
  const g_init_bits = init_bits;
  let clear_flg = false;
  let n_bits = g_init_bits;
  let maxcode = (1 << n_bits) - 1;
  const ClearCode = 1 << init_bits - 1;
  const EOFCode = ClearCode + 1;
  let free_ent = ClearCode + 2;
  let a_count = 0;
  let ent = pixels[0];
  let hshift = 0;
  for (let fcode = hsize; fcode < 65536; fcode *= 2) {
    ++hshift;
  }
  hshift = 8 - hshift;
  outStream.writeByte(initCodeSize);
  output(ClearCode);
  const length = pixels.length;
  for (let idx = 1; idx < length; idx++) {
    next_block: {
      const c = pixels[idx];
      const fcode = (c << BITS) + ent;
      let i = c << hshift ^ ent;
      if (htab[i] === fcode) {
        ent = codetab[i];
        break next_block;
      }
      const disp = i === 0 ? 1 : hsize - i;
      while (htab[i] >= 0) {
        i -= disp;
        if (i < 0)
          i += hsize;
        if (htab[i] === fcode) {
          ent = codetab[i];
          break next_block;
        }
      }
      output(ent);
      ent = c;
      if (free_ent < 1 << BITS) {
        codetab[i] = free_ent++;
        htab[i] = fcode;
      } else {
        htab.fill(-1);
        free_ent = ClearCode + 2;
        clear_flg = true;
        output(ClearCode);
      }
    }
  }
  output(ent);
  output(EOFCode);
  outStream.writeByte(0);
  return outStream.bytesView();
  function output(code) {
    cur_accum &= MASKS[cur_bits];
    if (cur_bits > 0)
      cur_accum |= code << cur_bits;
    else
      cur_accum = code;
    cur_bits += n_bits;
    while (cur_bits >= 8) {
      accum[a_count++] = cur_accum & 255;
      if (a_count >= 254) {
        outStream.writeByte(a_count);
        outStream.writeBytesView(accum, 0, a_count);
        a_count = 0;
      }
      cur_accum >>= 8;
      cur_bits -= 8;
    }
    if (free_ent > maxcode || clear_flg) {
      if (clear_flg) {
        n_bits = g_init_bits;
        maxcode = (1 << n_bits) - 1;
        clear_flg = false;
      } else {
        ++n_bits;
        maxcode = n_bits === BITS ? 1 << n_bits : (1 << n_bits) - 1;
      }
    }
    if (code == EOFCode) {
      while (cur_bits > 0) {
        accum[a_count++] = cur_accum & 255;
        if (a_count >= 254) {
          outStream.writeByte(a_count);
          outStream.writeBytesView(accum, 0, a_count);
          a_count = 0;
        }
        cur_accum >>= 8;
        cur_bits -= 8;
      }
      if (a_count > 0) {
        outStream.writeByte(a_count);
        outStream.writeBytesView(accum, 0, a_count);
        a_count = 0;
      }
    }
  }
}
var lzwEncode_default = lzwEncode;

// src/rgb-packing.js
function rgb888_to_rgb565(r, g, b) {
  return r << 8 & 63488 | g << 2 & 992 | b >> 3;
}
function rgba8888_to_rgba4444(r, g, b, a) {
  return r >> 4 | g & 240 | (b & 240) << 4 | (a & 240) << 8;
}
function rgb888_to_rgb444(r, g, b) {
  return r >> 4 << 8 | g & 240 | b >> 4;
}

// src/pnnquant2.js
function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
function sqr(value) {
  return value * value;
}
function find_nn(bins, idx, hasAlpha) {
  var nn = 0;
  var err = 1e100;
  const bin1 = bins[idx];
  const n1 = bin1.cnt;
  const wa = bin1.ac;
  const wr = bin1.rc;
  const wg = bin1.gc;
  const wb = bin1.bc;
  for (var i = bin1.fw; i != 0; i = bins[i].fw) {
    const bin = bins[i];
    const n2 = bin.cnt;
    const nerr2 = n1 * n2 / (n1 + n2);
    if (nerr2 >= err)
      continue;
    var nerr = 0;
    if (hasAlpha) {
      nerr += nerr2 * sqr(bin.ac - wa);
      if (nerr >= err)
        continue;
    }
    nerr += nerr2 * sqr(bin.rc - wr);
    if (nerr >= err)
      continue;
    nerr += nerr2 * sqr(bin.gc - wg);
    if (nerr >= err)
      continue;
    nerr += nerr2 * sqr(bin.bc - wb);
    if (nerr >= err)
      continue;
    err = nerr;
    nn = i;
  }
  bin1.err = err;
  bin1.nn = nn;
}
function create_bin() {
  return {
    ac: 0,
    rc: 0,
    gc: 0,
    bc: 0,
    cnt: 0,
    nn: 0,
    fw: 0,
    bk: 0,
    tm: 0,
    mtm: 0,
    err: 0
  };
}
function create_bin_list(data, format) {
  const bincount = format === "rgb444" ? 4096 : 65536;
  const bins = new Array(bincount);
  const size = data.length;
  if (format === "rgba4444") {
    for (let i = 0; i < size; ++i) {
      const color = data[i];
      const a = color >> 24 & 255;
      const b = color >> 16 & 255;
      const g = color >> 8 & 255;
      const r = color & 255;
      const index = rgba8888_to_rgba4444(r, g, b, a);
      let bin = index in bins ? bins[index] : bins[index] = create_bin();
      bin.rc += r;
      bin.gc += g;
      bin.bc += b;
      bin.ac += a;
      bin.cnt++;
    }
  } else if (format === "rgb444") {
    for (let i = 0; i < size; ++i) {
      const color = data[i];
      const b = color >> 16 & 255;
      const g = color >> 8 & 255;
      const r = color & 255;
      const index = rgb888_to_rgb444(r, g, b);
      let bin = index in bins ? bins[index] : bins[index] = create_bin();
      bin.rc += r;
      bin.gc += g;
      bin.bc += b;
      bin.cnt++;
    }
  } else {
    for (let i = 0; i < size; ++i) {
      const color = data[i];
      const b = color >> 16 & 255;
      const g = color >> 8 & 255;
      const r = color & 255;
      const index = rgb888_to_rgb565(r, g, b);
      let bin = index in bins ? bins[index] : bins[index] = create_bin();
      bin.rc += r;
      bin.gc += g;
      bin.bc += b;
      bin.cnt++;
    }
  }
  return bins;
}
function quantize(rgba, maxColors, opts = {}) {
  const {
    format = "rgb565",
    clearAlpha = true,
    clearAlphaColor = 0,
    clearAlphaThreshold = 0,
    oneBitAlpha = false
  } = opts;
  if (!rgba || !rgba.buffer) {
    throw new Error("quantize() expected RGBA Uint8Array data");
  }
  if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
    throw new Error("quantize() expected RGBA Uint8Array data");
  }
  const data = new Uint32Array(rgba.buffer);
  let useSqrt = opts.useSqrt !== false;
  const hasAlpha = format === "rgba4444";
  const bins = create_bin_list(data, format);
  const bincount = bins.length;
  const bincountMinusOne = bincount - 1;
  const heap = new Uint32Array(bincount + 1);
  var maxbins = 0;
  for (var i = 0; i < bincount; ++i) {
    const bin = bins[i];
    if (bin != null) {
      var d = 1 / bin.cnt;
      if (hasAlpha)
        bin.ac *= d;
      bin.rc *= d;
      bin.gc *= d;
      bin.bc *= d;
      bins[maxbins++] = bin;
    }
  }
  if (sqr(maxColors) / maxbins < 0.022) {
    useSqrt = false;
  }
  var i = 0;
  for (; i < maxbins - 1; ++i) {
    bins[i].fw = i + 1;
    bins[i + 1].bk = i;
    if (useSqrt)
      bins[i].cnt = Math.sqrt(bins[i].cnt);
  }
  if (useSqrt)
    bins[i].cnt = Math.sqrt(bins[i].cnt);
  var h, l, l2;
  for (i = 0; i < maxbins; ++i) {
    find_nn(bins, i, false);
    var err = bins[i].err;
    for (l = ++heap[0]; l > 1; l = l2) {
      l2 = l >> 1;
      if (bins[h = heap[l2]].err <= err)
        break;
      heap[l] = h;
    }
    heap[l] = i;
  }
  var extbins = maxbins - maxColors;
  for (i = 0; i < extbins; ) {
    var tb;
    for (; ; ) {
      var b1 = heap[1];
      tb = bins[b1];
      if (tb.tm >= tb.mtm && bins[tb.nn].mtm <= tb.tm)
        break;
      if (tb.mtm == bincountMinusOne)
        b1 = heap[1] = heap[heap[0]--];
      else {
        find_nn(bins, b1, false);
        tb.tm = i;
      }
      var err = bins[b1].err;
      for (l = 1; (l2 = l + l) <= heap[0]; l = l2) {
        if (l2 < heap[0] && bins[heap[l2]].err > bins[heap[l2 + 1]].err)
          l2++;
        if (err <= bins[h = heap[l2]].err)
          break;
        heap[l] = h;
      }
      heap[l] = b1;
    }
    var nb = bins[tb.nn];
    var n1 = tb.cnt;
    var n2 = nb.cnt;
    var d = 1 / (n1 + n2);
    if (hasAlpha)
      tb.ac = d * (n1 * tb.ac + n2 * nb.ac);
    tb.rc = d * (n1 * tb.rc + n2 * nb.rc);
    tb.gc = d * (n1 * tb.gc + n2 * nb.gc);
    tb.bc = d * (n1 * tb.bc + n2 * nb.bc);
    tb.cnt += nb.cnt;
    tb.mtm = ++i;
    bins[nb.bk].fw = nb.fw;
    bins[nb.fw].bk = nb.bk;
    nb.mtm = bincountMinusOne;
  }
  let palette = [];
  var k = 0;
  for (i = 0; ; ++k) {
    let r = clamp(Math.round(bins[i].rc), 0, 255);
    let g = clamp(Math.round(bins[i].gc), 0, 255);
    let b = clamp(Math.round(bins[i].bc), 0, 255);
    let a = 255;
    if (hasAlpha) {
      a = clamp(Math.round(bins[i].ac), 0, 255);
      if (oneBitAlpha) {
        const threshold = typeof oneBitAlpha === "number" ? oneBitAlpha : 127;
        a = a <= threshold ? 0 : 255;
      }
      if (clearAlpha && a <= clearAlphaThreshold) {
        r = g = b = clearAlphaColor;
        a = 0;
      }
    }
    const color = hasAlpha ? [r, g, b, a] : [r, g, b];
    const exists = existsInPalette(palette, color);
    if (!exists)
      palette.push(color);
    if ((i = bins[i].fw) == 0)
      break;
  }
  return palette;
}
function existsInPalette(palette, color) {
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    let matchesRGB = p[0] === color[0] && p[1] === color[1] && p[2] === color[2];
    let matchesAlpha = p.length >= 4 && color.length >= 4 ? p[3] === color[3] : true;
    if (matchesRGB && matchesAlpha)
      return true;
  }
  return false;
}

// src/color.js
function euclideanDistanceSquared(a, b) {
  var sum = 0;
  var n;
  for (n = 0; n < a.length; n++) {
    const dx = a[n] - b[n];
    sum += dx * dx;
  }
  return sum;
}

// src/palettize.js
function roundStep(byte, step) {
  return step > 1 ? Math.round(byte / step) * step : byte;
}
function prequantize(rgba, {roundRGB = 5, roundAlpha = 10, oneBitAlpha = null} = {}) {
  const data = new Uint32Array(rgba.buffer);
  for (let i = 0; i < data.length; i++) {
    const color = data[i];
    let a = color >> 24 & 255;
    let b = color >> 16 & 255;
    let g = color >> 8 & 255;
    let r = color & 255;
    a = roundStep(a, roundAlpha);
    if (oneBitAlpha) {
      const threshold = typeof oneBitAlpha === "number" ? oneBitAlpha : 127;
      a = a <= threshold ? 0 : 255;
    }
    r = roundStep(r, roundRGB);
    g = roundStep(g, roundRGB);
    b = roundStep(b, roundRGB);
    data[i] = a << 24 | b << 16 | g << 8 | r << 0;
  }
}
function applyPalette(rgba, palette, format = "rgb565") {
  if (!rgba || !rgba.buffer) {
    throw new Error("quantize() expected RGBA Uint8Array data");
  }
  if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
    throw new Error("quantize() expected RGBA Uint8Array data");
  }
  if (palette.length > 256) {
    throw new Error("applyPalette() only works with 256 colors or less");
  }
  const data = new Uint32Array(rgba.buffer);
  const length = data.length;
  const bincount = format === "rgb444" ? 4096 : 65536;
  const index = new Uint8Array(length);
  const cache = new Array(bincount);
  const hasAlpha = format === "rgba4444";
  if (format === "rgba4444") {
    for (let i = 0; i < length; i++) {
      const color = data[i];
      const a = color >> 24 & 255;
      const b = color >> 16 & 255;
      const g = color >> 8 & 255;
      const r = color & 255;
      const key = rgba8888_to_rgba4444(r, g, b, a);
      const idx = key in cache ? cache[key] : cache[key] = nearestColorIndexRGBA(r, g, b, a, palette);
      index[i] = idx;
    }
  } else {
    const rgb888_to_key = format === "rgb444" ? rgb888_to_rgb444 : rgb888_to_rgb565;
    for (let i = 0; i < length; i++) {
      const color = data[i];
      const b = color >> 16 & 255;
      const g = color >> 8 & 255;
      const r = color & 255;
      const key = rgb888_to_key(r, g, b);
      const idx = key in cache ? cache[key] : cache[key] = nearestColorIndexRGB(r, g, b, palette);
      index[i] = idx;
    }
  }
  return index;
}
function nearestColorIndexRGBA(r, g, b, a, palette) {
  let k = 0;
  let mindist = 1e100;
  for (let i = 0; i < palette.length; i++) {
    const px2 = palette[i];
    const a2 = px2[3];
    let curdist = sqr2(a2 - a);
    if (curdist > mindist)
      continue;
    const r2 = px2[0];
    curdist += sqr2(r2 - r);
    if (curdist > mindist)
      continue;
    const g2 = px2[1];
    curdist += sqr2(g2 - g);
    if (curdist > mindist)
      continue;
    const b2 = px2[2];
    curdist += sqr2(b2 - b);
    if (curdist > mindist)
      continue;
    mindist = curdist;
    k = i;
  }
  return k;
}
function nearestColorIndexRGB(r, g, b, palette) {
  let k = 0;
  let mindist = 1e100;
  for (let i = 0; i < palette.length; i++) {
    const px2 = palette[i];
    const r2 = px2[0];
    let curdist = sqr2(r2 - r);
    if (curdist > mindist)
      continue;
    const g2 = px2[1];
    curdist += sqr2(g2 - g);
    if (curdist > mindist)
      continue;
    const b2 = px2[2];
    curdist += sqr2(b2 - b);
    if (curdist > mindist)
      continue;
    mindist = curdist;
    k = i;
  }
  return k;
}
function snapColorsToPalette(palette, knownColors, threshold = 5) {
  if (!palette.length || !knownColors.length)
    return;
  const paletteRGB = palette.map((p) => p.slice(0, 3));
  const thresholdSq = threshold * threshold;
  const dim = palette[0].length;
  for (let i = 0; i < knownColors.length; i++) {
    let color = knownColors[i];
    if (color.length < dim) {
      color = [color[0], color[1], color[2], 255];
    } else if (color.length > dim) {
      color = color.slice(0, 3);
    } else {
      color = color.slice();
    }
    const r = nearestColorIndexWithDistance(paletteRGB, color.slice(0, 3), euclideanDistanceSquared);
    const idx = r[0];
    const distanceSq = r[1];
    if (distanceSq > 0 && distanceSq <= thresholdSq) {
      palette[idx] = color;
    }
  }
}
function sqr2(a) {
  return a * a;
}
function nearestColorIndex(colors, pixel, distanceFn = euclideanDistanceSquared) {
  let minDist = Infinity;
  let minDistIndex = -1;
  for (let j = 0; j < colors.length; j++) {
    const paletteColor = colors[j];
    const dist = distanceFn(pixel, paletteColor);
    if (dist < minDist) {
      minDist = dist;
      minDistIndex = j;
    }
  }
  return minDistIndex;
}
function nearestColorIndexWithDistance(colors, pixel, distanceFn = euclideanDistanceSquared) {
  let minDist = Infinity;
  let minDistIndex = -1;
  for (let j = 0; j < colors.length; j++) {
    const paletteColor = colors[j];
    const dist = distanceFn(pixel, paletteColor);
    if (dist < minDist) {
      minDist = dist;
      minDistIndex = j;
    }
  }
  return [minDistIndex, minDist];
}
function nearestColor(colors, pixel, distanceFn = euclideanDistanceSquared) {
  return colors[nearestColorIndex(colors, pixel, distanceFn)];
}

// src/index.js
function GIFEncoder(opt = {}) {
  const {initialCapacity = 4096, auto = true} = opt;
  const stream = createStream(initialCapacity);
  const HSIZE = 5003;
  const accum = new Uint8Array(256);
  const htab = new Int32Array(HSIZE);
  const codetab = new Int32Array(HSIZE);
  let hasInit = false;
  return {
    reset() {
      stream.reset();
      hasInit = false;
    },
    finish() {
      stream.writeByte(constants_default.trailer);
    },
    bytes() {
      return stream.bytes();
    },
    bytesView() {
      return stream.bytesView();
    },
    get buffer() {
      return stream.buffer;
    },
    get stream() {
      return stream;
    },
    writeHeader,
    writeFrame(index, width, height, opts = {}) {
      const {
        transparent = false,
        transparentIndex = 0,
        delay = 0,
        palette = null,
        repeat = 0,
        colorDepth = 8,
        dispose = -1
      } = opts;
      let first = false;
      if (auto) {
        if (!hasInit) {
          first = true;
          writeHeader();
          hasInit = true;
        }
      } else {
        first = Boolean(opts.first);
      }
      width = Math.max(0, Math.floor(width));
      height = Math.max(0, Math.floor(height));
      if (first) {
        if (!palette) {
          throw new Error("First frame must include a { palette } option");
        }
        encodeLogicalScreenDescriptor(stream, width, height, palette, colorDepth);
        encodeColorTable(stream, palette);
        if (repeat >= 0) {
          encodeNetscapeExt(stream, repeat);
        }
      }
      const delayTime = Math.round(delay / 10);
      encodeGraphicControlExt(stream, dispose, delayTime, transparent, transparentIndex);
      const useLocalColorTable = Boolean(palette) && !first;
      encodeImageDescriptor(stream, width, height, useLocalColorTable ? palette : null);
      if (useLocalColorTable)
        encodeColorTable(stream, palette);
      encodePixels(stream, index, width, height, colorDepth, accum, htab, codetab);
    }
  };
  function writeHeader() {
    writeUTFBytes(stream, "GIF89a");
  }
}
function encodeGraphicControlExt(stream, dispose, delay, transparent, transparentIndex) {
  stream.writeByte(33);
  stream.writeByte(249);
  stream.writeByte(4);
  if (transparentIndex < 0) {
    transparentIndex = 0;
    transparent = false;
  }
  var transp, disp;
  if (!transparent) {
    transp = 0;
    disp = 0;
  } else {
    transp = 1;
    disp = 2;
  }
  if (dispose >= 0) {
    disp = dispose & 7;
  }
  disp <<= 2;
  const userInput = 0;
  stream.writeByte(0 | disp | userInput | transp);
  writeUInt16(stream, delay);
  stream.writeByte(transparentIndex || 0);
  stream.writeByte(0);
}
function encodeLogicalScreenDescriptor(stream, width, height, palette, colorDepth = 8) {
  const globalColorTableFlag = 1;
  const sortFlag = 0;
  const globalColorTableSize = colorTableSize(palette.length) - 1;
  const fields = globalColorTableFlag << 7 | colorDepth - 1 << 4 | sortFlag << 3 | globalColorTableSize;
  const backgroundColorIndex = 0;
  const pixelAspectRatio = 0;
  writeUInt16(stream, width);
  writeUInt16(stream, height);
  stream.writeBytes([fields, backgroundColorIndex, pixelAspectRatio]);
}
function encodeNetscapeExt(stream, repeat) {
  stream.writeByte(33);
  stream.writeByte(255);
  stream.writeByte(11);
  writeUTFBytes(stream, "NETSCAPE2.0");
  stream.writeByte(3);
  stream.writeByte(1);
  writeUInt16(stream, repeat);
  stream.writeByte(0);
}
function encodeColorTable(stream, palette) {
  const colorTableLength = 1 << colorTableSize(palette.length);
  for (let i = 0; i < colorTableLength; i++) {
    let color = [0, 0, 0];
    if (i < palette.length) {
      color = palette[i];
    }
    stream.writeByte(color[0]);
    stream.writeByte(color[1]);
    stream.writeByte(color[2]);
  }
}
function encodeImageDescriptor(stream, width, height, localPalette) {
  stream.writeByte(44);
  writeUInt16(stream, 0);
  writeUInt16(stream, 0);
  writeUInt16(stream, width);
  writeUInt16(stream, height);
  if (localPalette) {
    const interlace = 0;
    const sorted = 0;
    const palSize = colorTableSize(localPalette.length) - 1;
    stream.writeByte(128 | interlace | sorted | 0 | palSize);
  } else {
    stream.writeByte(0);
  }
}
function encodePixels(stream, index, width, height, colorDepth = 8, accum, htab, codetab) {
  lzwEncode_default(width, height, index, colorDepth, stream, accum, htab, codetab);
}
function writeUInt16(stream, short) {
  stream.writeByte(short & 255);
  stream.writeByte(short >> 8 & 255);
}
function writeUTFBytes(stream, text) {
  for (var i = 0; i < text.length; i++) {
    stream.writeByte(text.charCodeAt(i));
  }
}
function colorTableSize(length) {
  return Math.max(Math.ceil(Math.log2(length)), 1);
}
var src_default = GIFEncoder;
return exports;
})();

// ============================================================
// 网易云音乐 · 动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面 / 动态分享）v1.3.2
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

  const VERSION = '1.3.2';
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
  function mediaUrl(value, keepQuery = false) {
    try {
      const url = new URL(toHttps(value));
      if (!value || url.protocol !== 'https:' || url.username || url.password || url.port ||
          !/(?:^|\.)(?:126\.net|127\.net|163\.com)$/i.test(url.hostname)) return '';
      if (!keepQuery) url.search = '';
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

  async function transcodeToAnimatedWebp(srcBuf, srcInfo, opts, onProgress, allowOriginal, template) {
    const canTranscode = await canBrowserTranscodeWebp();
    if (!canTranscode) {
      throw new Error(
        '当前浏览器内核（如 iOS Safari / WebKit）不支持在网页端编码 WebP：请选 ≤5MB 的原始 GIF / APNG / 动画 WebP 直传，或使用 Android / 电脑端浏览器'
      );
    }

    const mime = decoderMimeOf(srcInfo.format);
    const geo = computeGeometry(srcInfo.width, srcInfo.height, opts);
    const sceneLabel = template ? template.label : opts.geometry === 'square' ? '1:1' : '原比例';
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
      const outW = Math.max(1, Math.round((template?.width || geo.outW) * plan.scale));
      const outH = Math.max(1, Math.round((template?.height || geo.outH) * plan.scale));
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
            if (template) template.draw(ctx, image, i / totalFrames);
            else drawFrameWithMask(ctx, image, geo, outW, outH, circleMask);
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
      const output = muxAnimatedWebp(encodedFrames, outW, outH, template ? Infinity : repetitions);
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
      if (!info.hasAlpha) {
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
      if (needCircleMask || hasCustomCover) {
        throw new Error('当前浏览器无法为这种动图裁切圆形或插入首帧。请更换浏览器，或关闭头像处理选项后重新选图');
      }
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

  // 容器标记能验证透明通道，无法证明每个像素的实际透明度。
  function alphaVerifyNote(prepared, results) {
    if (!prepared.staticAlpha && !prepared.info?.hasAlpha) return null;
    if (!results.length) return '⚠️ 已提交，未取得可校验的图片';
    const missing = results.filter((r) => !r.hasAlpha);
    if (missing.length) {
      return `⚠️ 已提交，${missing.map((r) => `${r.label} (${r.format})`).join('、')} 未检出透明通道`;
    }
    if (prepared.info?.animated) return null;
    const formats = results.map((r) => r.format).join('/');
    const labels = results.map((r) => r.label).join('、');
    return `✅ ${labels} 均检测到透明通道或透明标记 (${formats})`;
  }

  // ============================================================
  // 3. 网易云 API 请求、NOS 直传（跳过 /upload/img/op）与风控获取
  // ============================================================
  async function postNeteaseApi(apiPath, paramsObj) {
    const owner = currentUser;
    const request = refreshRequest;
    const W = getW();
    const csrf = getCsrf();
    const qUrl = csrf ? `${apiPath}?csrf_token=${encodeURIComponent(csrf)}` : apiPath;

    const form = new URLSearchParams();
    for (const [k, v] of Object.entries(paramsObj)) form.set(k, String(v));
    if (csrf) form.set('csrf_token', csrf);

    // 发布不能走“明文失败再发加密请求”的重试逻辑，响应丢失时可能发出两条动态。
    const asrsea = W.asrsea || window.asrsea;
    const publish = apiPath === '/api/share/friends/resource';
    if (publish && asrsea) {
      const response = await sendWeapi();
      if (!response.ok) throw new Error('发布结果未知');
      return response.json();
    }
    const r = await W.fetch(qUrl, {
      method: 'POST',
      credentials: 'include',
      redirect: 'error',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const text = await r.text();
    let json = null;
    try {
      json = JSON.parse(text);
      if (json && typeof json === 'object') json._raw = text;
    } catch (_) {}
    if (publish) {
      if (!r.ok || !json) throw new Error('发布结果未知');
      return json;
    }
    if (json && json.code === 200) return json;
    if (asrsea && apiPath.startsWith('/api/')) {
      if (owner !== currentUser || request !== refreshRequest || getCsrf() !== csrf) {
        throw new Error('登录状态已变化或面板已刷新，已停止重试');
      }
      if (/\/(upload|update|alloc)(\/|$)/.test(apiPath)) {
        if (!json || !r.ok) throw new Error('提交结果未知，请刷新核对，未自动重试');
        await assertActiveAccount(owner);
      }
      const wr = await sendWeapi();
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

    function sendWeapi() {
      const payload = { ...paramsObj, csrf_token: csrf };
      const enc = asrsea(JSON.stringify(payload), WEAPI_PUBKEY, WEAPI_MODULUS, WEAPI_NONCE);
      const weapiUrl =
        apiPath.replace(/^\/api\//, '/weapi/') + (csrf ? `?csrf_token=${encodeURIComponent(csrf)}` : '');
      const wForm = new URLSearchParams({ params: enc.encText, encSecKey: enc.encSecKey });
      return W.fetch(weapiUrl, {
        method: 'POST',
        credentials: 'include',
        redirect: 'error',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: wForm.toString(),
      });
    }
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

  async function uploadBufferToNos(buffer, contentType, onProgress, ext = 'jpg') {
    if (onProgress) onProgress('申请 NOS 上传凭证...');
    const alloc = await postNeteaseApi('/api/nos/token/alloc', {
      filename: 'a.' + ext,
      ext,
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

  async function verifyCdnUrls(baseUrl, sizeParams, keepQuery = false) {
    const cleanBase = mediaUrl(baseUrl, keepQuery);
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
    status.textContent = message + (prepared.modeNote ? ' · 本地处理：' + prepared.modeNote : '');
  }

  // 每次刷新都会替换 currentUser 对象；另查一次当前登录账号，覆盖其他标签页换号的情况。
  async function assertActiveAccount(user) {
    const csrf = getCsrf();
    const latest = user && user === currentUser ? await fetchCurrentUser() : null;
    if (!latest || user !== currentUser || csrf !== getCsrf() || String(latest.uid) !== String(user.uid)) {
      throw new Error('账号已变化或面板已刷新，操作已停止，请确认当前账号后重试');
    }
  }

  async function prepareAccountUpload(user, file, opts, onProgress) {
    const prepared = await prepareUploadPayload(file, opts, onProgress);
    await assertActiveAccount(user);
    const upload = await uploadBufferToNos(prepared.buffer, prepared.contentType, onProgress);
    return { ...upload, prepared };
  }

  // 详情接口可能滞后。只有资源 ID 或地址与此次提交一致，才能把回读归到这次修改。
  async function verifyBoundImage(upload, boundUrl, detailUrl, detailId, sizes) {
    const expectedUrl = mediaUrl(boundUrl) || mediaUrl(`https://p1.music.126.net/${upload.objectKey}.jpg`);
    const observedUrl = mediaUrl(detailUrl);
    const hasExactId = typeof detailId === 'string' || Number.isSafeInteger(detailId);
    const matches = hasExactId
      ? String(detailId) === String(upload.docId)
      : observedUrl && expectedUrl && new URL(observedUrl).pathname === new URL(expectedUrl).pathname;
    if (!matches || !observedUrl) {
      return { cleanBase: '', results: [{ label: '当前图片', error: '详情尚未同步或无法确认新图，请稍后刷新' }] };
    }
    return verifyCdnUrls(observedUrl, sizes);
  }

  async function setDynamicAvatarFlow(file, transcodeOpts, onProgress) {
    const user = currentUser;
    const { prepared, objectKey, docId } = await prepareAccountUpload(user, file, transcodeOpts, onProgress);

    if (onProgress) onProgress('生成风控签名并绑定动态头像...');
    const checkToken = await acquireRiskCheckToken();
    if (!checkToken) {
      throw new Error('未能从页面获取 WM.getToken 风控签名，请确认已开启「桌面版网站」并刷新页面后再试');
    }

    await assertActiveAccount(user);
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
    const user = currentUser;
    const upload = await prepareAccountUpload(user, file, transcodeOpts, onProgress);
    const { prepared, docId } = upload;

    await assertActiveAccount(user);
    if (onProgress) onProgress(`绑定歌单封面 (docId=${docId})...`);
    let bindRes = await postNeteaseApi('/api/playlist/cover/update', {
      id: String(playlistId),
      coverImgId: String(docId),
    });
    if (!bindRes || bindRes.code !== 200) {
      const checkToken = await acquireRiskCheckToken();
      if (checkToken) {
        await assertActiveAccount(user);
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
    let playlist;
    try {
      const detail = await postNeteaseApi('/api/v6/playlist/detail', { id: String(playlistId), n: '0' });
      playlist = detail?.playlist;
    } catch (_) {}
    const verified = await verifyBoundImage(upload, bindRes.url || bindRes.data?.url,
      playlist?.coverImgUrl, playlist?.coverImgId_str || playlist?.coverImgId, ['', '200y200']);
    return { docId, coverUrl: verified.cleanBase, prepared, verified: verified.results };
  }

  async function restorePlaylistCover(playlistId, oldCoverImgId) {
    await assertActiveAccount(currentUser);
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
    const user = currentUser;
    const upload = await prepareAccountUpload(user, file, { ...transcodeOpts, scene: 'background' }, onProgress);
    const { prepared, docId } = upload;

    await assertActiveAccount(user);
    if (onProgress) onProgress(`绑定个人主页背景图 (docId=${docId})...`);
    let res = await postNeteaseApi('/api/user/background/upload/v1', { imgid: String(docId) });
    if (!res || res.code !== 200) {
      const checkToken = await acquireRiskCheckToken();
      if (checkToken) {
        await assertActiveAccount(user);
        res = await postNeteaseApi('/api/user/background/upload/v1', { imgid: String(docId), checkToken });
      }
    }
    if (!res || res.code !== 200) {
      throw new Error(
        `设置主页背景失败 (code=${res && res.code}): ${(res && (res.message || res.msg)) || JSON.stringify(res)}`
      );
    }

    if (onProgress) onProgress('回读个人主页背景与缩略图校验...');
    let profile;
    try {
      const det = await postNeteaseApi(`/api/v1/user/detail/${uid}`, {});
      profile = det?.profile;
    } catch (_) {}
    const verified = await verifyBoundImage(upload, res.url || res.backgroundUrl,
      profile?.backgroundUrl, profile?.backgroundImgIdStr || profile?.backgroundImgId, ['', '400y400']);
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
    const user = currentUser;
    const upload = await prepareAccountUpload(user, file, transcodeOpts, onProgress);
    const { prepared, docId } = upload;

    await assertActiveAccount(user);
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
    let detail;
    try {
      detail = await fetchVoicelistDetail(voicelistId);
    } catch (_) {}
    const verified = await verifyBoundImage(upload, res.url || res.data?.url,
      detail?.coverUrl, detail?.coverImgIdStr || detail?.coverImgId, ['', '200y200']);
    return { docId, coverUrl: verified.cleanBase, prepared, verified: verified.results };
  }

  async function setVoiceCoverFlow(voicelistId, voiceIds, applyAll, file, transcodeOpts, onProgress) {
    const user = currentUser;
    const { prepared, objectKey, docId } = await prepareAccountUpload(user, file, transcodeOpts, onProgress);

    await assertActiveAccount(user);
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

  // 动态配图先登记图片，再单独确认发布。使用网页版的字符串 ID，防止 18 位数字被舍入。
  function exactId(value) {
    if (typeof value !== 'string' && !Number.isSafeInteger(value)) return '';
    return /^[1-9]\d*$/.test(value) ? String(value) : '';
  }

  async function registerEventPicture(docId, info) {
    const format = info.format.toLowerCase();
    const query = new URLSearchParams({ imgid: docId, format });
    const res = await getW().fetch('/upload/event/img/v1?' + query, {
      credentials: 'include', cache: 'no-store', redirect: 'error',
    });
    if (!res.ok) throw new Error('配图登记失败，HTTP ' + res.status);
    const data = JSON.parse(await res.text(), (key, value, context) => {
      if (/Id$/.test(key) && typeof value === 'number' && context?.source) return context.source;
      return value;
    });
    const pic = data?.picInfo;
    if (data?.code !== 200 || !pic) throw new Error('配图登记失败，返回码 ' + (data?.code || '未知') + '。可尝试原始 GIF。');
    const read = key => exactId(pic[key + 'Str']) || exactId(pic[key]);
    const originId = read('originId'), squareId = read('squareId'), rectangleId = read('rectangleId');
    if (!originId || !squareId || !rectangleId) throw new Error('缺少精确的原图或缩略图 ID，已停止。');
    const result = {
      originId, squareId, rectangleId,
      width: Number(pic.width) || info.width, height: Number(pic.height) || info.height,
      format: pic.format || format, index: 0,
    };
    // PC 和静态派生图使用独立的资源 ID，缺失时不能拿其他尺寸或动画的 ID 代填。
    for (const key of ['pcSquareId', 'pcRectangleId', 'originJpgId']) {
      const id = read(key);
      if (id) result[key] = id;
    }
    return result;
  }

  async function uploadEventPicture(user, buffer, report) {
    const info = inspectImageBuffer(buffer);
    if (!info.animated || !info.width || !info.height) {
      throw new Error('请选择多帧 GIF、APNG 或 WebP。');
    }
    const ext = info.format.toLowerCase();
    await assertActiveAccount(user);
    const { docId, objectKey } = await uploadBufferToNos(buffer, mimeOfFormat(info.format), report, ext);
    if (!exactId(docId)) throw new Error('未取得精确的上传 ID。');
    await assertActiveAccount(user);
    report('正在登记动态配图…');
    const pic = await registerEventPicture(docId, info);
    report('正在回读上传的原文件…');
    const key = objectKey.split('/').map(encodeURIComponent).join('/');
    const url = 'https://p1.music.126.net/' + key + (/\.\w+$/.test(key) ? '' : '.' + ext);
    // 缩放结果只是探测。发布后单独回读笔记实际使用的图片。
    const sizes = ['', '360y360'];
    const verified = await verifyUploadedImage(mediaUrl(url), docId, docId, sizes);
    if (!verified) throw new Error('上传原图的地址与图片 ID 不一致，已停止。');
    let [original, scaled] = verified;
    if (original.error && !url.endsWith('.jpg')) {
      const fallback = await verifyUploadedImage(mediaUrl(url.replace(/\.\w+$/, '.jpg')), docId, docId, sizes);
      if (fallback && !fallback[0].error) [original, scaled] = fallback;
    }
    return { docId, pic, original, scaled };
  }

  // 即使返回了新 ID，图片 URL 仍可能指向旧图。两个来源都能读到时必须一致。
  async function verifyUploadedImage(url, id, expected, sizes, keepQuery = false) {
    if (!url) return null;
    const pathId = new URL(url).pathname.match(/\/(\d+)(?:\.\w+)?$/)?.[1];
    if ((!id && !pathId) || (id && id !== expected) || (pathId && pathId !== expected)) return null;
    const { results } = await verifyCdnUrls(url, sizes, keepQuery);
    return results;
  }

  // 只核对服务端返回的这条动态及本次配图，不能用 NOS 文件替代已发布结果。
  async function verifyEventPicture(user, eventId, event, pic, registered) {
    if (event?.user?.userId && String(event.user.userId) !== String(user.uid)) return null;
    if (eventId && event?.id && (exactId(event.idStr) || exactId(event.id)) !== eventId) return null;
    const variants = [['origin', '动态原图'], ['square', '方形预览'], ['rectangle', '横向预览'],
      ['pcSquare', '电脑方图'], ['pcRectangle', '电脑横图']];
    const receipt = event?.pics?.[0];
    const imageUrl = (img, key) => mediaUrl(img?.[key + 'Url'] || img?.picInfo?.[key + 'Url'], true);
    let fresh;
    if (eventId && variants.some(([key]) => !imageUrl(receipt, key))) {
      await assertActiveAccount(user);
      try {
        const feed = await postNeteaseApi('/api/event/get/' + user.uid, { time: -1, limit: 20, getcounts: true });
        const match = feed.code === 200 && feed.events?.find(item => (exactId(item.idStr) || exactId(item.id)) === eventId);
        if (match && (!match.user?.userId || String(match.user.userId) === String(user.uid))) fresh = match.pics?.[0];
      } catch (_) { /* 列表未同步时保留发布回执中的图片 */ }
    }
    if (!receipt && !fresh) return null;
    // 预览与原图可能共用 URL，但不同缩放参数会改变帧数。只合并完全相同的请求。
    const requests = new Map();
    return Promise.all(variants.map(async ([key, label]) => {
      const image = imageUrl(receipt, key) ? receipt : fresh;
      const url = imageUrl(image, key);
      const expected = pic[key + 'Id'];
      if (!url || !expected) return { label };
      const ids = [image, image.picInfo].map(obj =>
        exactId(obj?.[key + 'IdStr']) || exactId(obj?.[key + 'Id'])).filter(Boolean);
      const returned = ids[0] || new URL(url).pathname.match(/\/(\d+)(?:\.\w+)?$/)?.[1];
      const reverted = key !== 'origin' && returned !== expected && returned === registered[key + 'Id'];
      if (!returned || (returned !== expected && !reverted) || ids.some(id => id !== returned)) return { label };
      const cacheKey = returned + ' ' + url;
      if (!requests.has(cacheKey)) requests.set(cacheKey, verifyUploadedImage(url, returned, returned, [''], true));
      const results = await requests.get(cacheKey);
      return { ...results?.[0], label, reverted };
    }));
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
    // 页面缓存的 GUser 可能仍属于已退出的账号。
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

  function parseResourceInput(raw, kind) {
    const s = String(raw || '').trim();
    if (/^[1-9]\d*$/.test(s)) return s;
    try {
      const url = new URL(s);
      if (!/^https?:$/.test(url.protocol) || !/^(?:y\.)?music\.163\.com$/i.test(url.hostname)) return '';
      const page = url.hash.startsWith('#/') ? new URL(url.hash.slice(1), url.origin) : url;
      const match = /^\/(?:m\/)?(playlist|song|album)(?:\/(\d+))?\/?$/.exec(page.pathname);
      const id = match && match[1] === kind && (match[2] || page.searchParams.get('id'));
      return /^[1-9]\d*$/.test(id || '') ? id : '';
    } catch (_) {
      return '';
    }
  }

  // ============================================================
  // 4. UI 组件：桌面 & 手机浏览器自适应胶囊启动器与主面板
  // ============================================================
  let currentUser = null;
  const backupCoverIds = new Map();
  const changedPlaylists = new Set();

  document.getElementById(LAUNCHER_ID)?.remove();
  document.getElementById(PANEL_ID)?.remove();

  const launcher = document.createElement('button');
  launcher.id = LAUNCHER_ID;
  launcher.type = 'button';
  launcher.title = '打开网易云动态图助手（账号图片 / 动图制作）';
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
      当前浏览器缺少动画转码能力。请从「文件」选取原始 GIF、APNG 或动画 WebP。动态分享可选「保留原文件」。头像、封面和背景限 5 MiB，头像与封面建议选正方形。
    </div>

    <style>
      #ncm-dm-home { padding:14px;overflow:auto;overscroll-behavior:contain }
      #ncm-dm-home h3 { color:#c2c2cf;font:600 12px/1.5 sans-serif;margin:0 0 9px }
      #ncm-dm-home .dm-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px }
      #ncm-dm-home button { display:flex;align-items:center;text-align:left;gap:9px;padding:10px;border:1px solid #3a3a45;border-radius:9px;background:#25252e;color:#fafafa;cursor:pointer;font:600 13px/1.5 sans-serif }
      #ncm-dm-home button:hover { border-color:#ec6377;background:#32262e }
      #ncm-dm-home svg { flex-shrink:0;width:19px;height:19px;fill:none;stroke:#ff8093;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round }
      #ncm-dm-home small { display:block;color:#aaaabb;font:11px/1.45 sans-serif }
      #ncm-dm-home #ncm-dm-account button { background:#30242c }
      #ncm-dm-home #ncm-dm-account button:hover { background:#412933 }
      #ncm-dm-home [data-tab=note] { grid-column:1/-1 }
      .ncm-dm-share { flex-direction:column;gap:10px;padding:14px;overflow:auto;overscroll-behavior:contain }
      .ncm-dm-share > * { min-width:0;flex-shrink:0 }
      .ncm-dm-share :is(input,textarea,select,button) { box-sizing:border-box;padding:8px 10px;border:1px solid #464651;border-radius:8px;font:inherit;color:#fafafa;background:#292931;min-width:0 }
      .ncm-dm-share :is(button,select) { cursor:pointer }
      .ncm-dm-share small { font:12px/1.55 sans-serif;color:#bcbccb;overflow-wrap:anywhere;white-space:pre-wrap }
      .ncm-dm-share .dm-fields { display:flex;gap:7px;flex-wrap:wrap }
      .ncm-dm-share .dm-fields > :last-child { flex:1 }
      .ncm-dm-share [data-share=publish] { background:#cf1134;border-color:#cf1134;font-weight:bold }
      .ncm-dm-share button:disabled { opacity:.5;cursor:default }
      .ncm-dm-share [data-share=picker] { border-radius:8px;background:#101014;padding:10px;display:grid;gap:8px }
      .ncm-dm-share [hidden] { display:none !important }
      .ncm-dm-share [data-share=picker] canvas { display:block;margin:auto;max-width:100%;max-height:190px }
      .ncm-dm-share input[type=range] { accent-color:#e60026;padding:0;flex:1 }
      .ncm-dm-share .dm-image-options { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px }
      .ncm-dm-share .dm-image-options label { display:grid;min-width:0;gap:4px;color:#c7c7d5;font-size:12px }
      .ncm-dm-share .dm-image-options select { width:100%;padding:7px }
      .ncm-dm-share .dm-slider { display:flex;align-items:center;gap:8px }
      .ncm-dm-share [data-share=coverFile] { width:100% }
      .ncm-dm-share a { color:#ff9aab }
    </style>
    <div id="ncm-dm-home">
      <h3>账号图片</h3>
      <div class="dm-grid" id="ncm-dm-account"></div>
      <div id="ncm-dm-scenes" style="display:grid;margin-top:8px"></div>
      <h3 style="margin-top:15px">动态分享 · 测试版</h3>
      <div class="dm-grid" id="ncm-dm-shares"></div>
      <div style="margin-top:11px;color:#aaaabb;font-size:11.5px">请先核对登录账号。提交后，审核状态与播放效果以网易云客户端为准。</div>
    </div>
    <div id="ncm-dm-tabbar" style="display:none;background:#202027;padding:8px 13px;align-items:center;gap:14px;border-bottom:1px solid #36363f">
      <button type="button" id="ncm-dm-back" style="border:1px solid #454552;background:#2d2d36;color:#eee;padding:5px 9px;border-radius:6px;cursor:pointer">‹ 全部功能</button>
      <strong style="font-size:13px"></strong>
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

    <div id="ncm-dm-pane-studio" style="display:none;flex-direction:column;overflow:auto;overscroll-behavior:contain;padding:14px;gap:10px;"></div>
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

  // ---- 动图制作与上传 ----
  let studio;
  function openEpisodeTemplates(episodes) {
    navigate('studio');
    studio.episodes(episodes);
  }

  function makeCoverTemplate(info, title, tag, alignPercent, kind = 'episode', lines = [], shareGeometry) {
    const label = { episode: '单集封面', card: '音乐卡片', lyrics: '歌词分享卡' }[kind];
    const geo = shareGeometry || computeGeometry(info.width, info.height, { geometry: 'square', alignPercent });
    const width = shareGeometry ? geo.outW : 480, height = shareGeometry ? geo.outH : 480;
    function draw(ctx, image, progress) {
      const x = ctx.canvas.width, y = ctx.canvas.height;
      const angle = progress * Math.PI * 2;
      const pulse = (1 - Math.cos(angle)) / 2;
      ctx.clearRect(0, 0, x, y);
      ctx.save();
      ctx.scale(x / width, y / height);
      // 分享不放大底图，静图动效由字幕和进度线提供。
      const zoom = kind === 'episode' && !info.animated ? 1 + pulse * 0.055 : 1;
      ctx.drawImage(image, geo.sx, geo.sy, geo.sw, geo.sh,
        width * (1 - zoom) / 2, height * (1 - zoom) / 2, width * zoom, height * zoom);
      const unit = Math.min(width, height);
      const pad = unit * 0.075;
      const text = (value, left, baseline, size, color = 'white', max = width - pad * 2) => {
        ctx.font = 'bold ' + size + 'px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = color;
        ctx.fillText(value, left, baseline, max);
      };
      const shade = ctx.createLinearGradient(0, 0, 0, height);
      if (kind === 'episode') {
        shade.addColorStop(0, 'rgba(16,12,24,.28)');
        shade.addColorStop(0.38, 'rgba(16,12,24,.08)');
      } else {
        shade.addColorStop(Math.max(0, 1 - unit * (kind === 'lyrics' ? .31 + .103 * lines.length : .36) / height), 'rgba(16,12,24,0)');
      }
      shade.addColorStop(1, 'rgba(12,9,20,.96)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, height);
      const accent = '#ff667c';
      if (kind === 'episode') {
        ctx.fillStyle = '#14121ce0';
        ctx.fillRect(pad, pad, unit * .31, unit * .084);
        text(tag, pad + unit * .03, pad + unit * .057, unit * .041, '#fff', unit * .24);
        for (let j = 0; j < 18; j++) {
          const len = unit * (.012 + .06 * Math.pow(Math.sin(j * .84 + angle), 2));
          ctx.fillStyle = j % 4 ? '#fff' : accent;
          ctx.fillRect(width - pad - (j + 1) * unit * .012, pad + unit * .04 - len / 2, unit * .006, len);
        }
      }
      if (kind === 'lyrics') {
        const scale = unit / 540;
        const active = Math.floor(progress * lines.length);
        lines.forEach((line, i) => {
          const base = height - pad - (lines.length - i) * unit * .103;
          if (i === active) {
            ctx.fillStyle = accent;
            ctx.fillRect(pad, base - 29 * scale, 5 * scale, 32 * scale);
          }
          text(line, pad + 17 * scale, base, (i === active ? 35 : 29) * scale, i === active ? '#fff' : '#dfdce5', width - pad * 2 - 17 * scale);
        });
        text(title, pad, height - pad, 21 * scale, '#ffb3bf');
      } else {
        text(title, pad, height - pad - unit * (lines.length ? .098 : .035), unit * .09);
        if (lines.length) text(lines[0], pad, height - pad, unit * .046, '#efdfe6');
      }
      ctx.fillStyle = accent;
      ctx.fillRect(pad, height - pad * .45, unit * (.08 + pulse * .22), Math.max(1, unit / 120));
      ctx.restore();
    }
    return { width, height, label, draw };
  }

  async function renderTemplate(source, template, report) {
    const { info, buffer, bitmap } = source;
    if (info.animated) {
      return transcodeToAnimatedWebp(buffer, info, { geometry: 'preserve' }, report, false, template);
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    // 使用固定时间步长合成静态素材，每轮 2.4 秒，超限先缩小画面。
    for (const scale of [1, .8, .6, .4]) {
      canvas.width = Math.round(template.width * scale) || 1;
      canvas.height = Math.round(template.height * scale) || 1;
      const encoded = [];
      let bytes = 44;
      for (let i = 0; i < 48; i++) {
        if (i % 4 === 0) report('合成第 ' + (i + 1) + ' / 48 帧');
        template.draw(ctx, bitmap, i / 48);
        const frame = extractSingleFrameWebpPayload(await canvasToWebpBuffer(canvas, .83));
        bytes += 24 + frame.imageChunk.length + (frame.alphChunk?.length || 0);
        if (bytes > MAX_BYTES) break;
        encoded.push({ ...frame, durationMs: 50 });
      }
      if (encoded.length === 48) {
        const equal = (a, b) => a === b || (a && b && a.length === b.length && a.every((v, i) => v === b[i]));
        if (encoded.every(f => equal(f.imageChunk, encoded[0].imageChunk) && equal(f.alphChunk, encoded[0].alphChunk))) {
          throw new Error('裁切后画面没有变化，请加一句文字或换一张有细节的底图');
        }
        return muxAnimatedWebp(encoded, canvas.width, canvas.height);
      }
    }
    throw new Error('文件仍超过 5 MiB，请更换更小的底图');
  }

  async function verifyEpisodeCover(episode, upload) {
    const page = await fetchVoicelistVoices(episode.vid, 50, episode.offset);
    const voice = page.list.find(item => exactId(item.voiceId) === episode.id);
    const url = mediaUrl(voice?.coverUrl || voice?.coverImgUrl);
    const id = exactId(voice?.coverImgIdStr) || exactId(voice?.coverImgId);
    return verifyUploadedImage(url, id, upload.docId, ['', '200y200']);
  }

  function attachEpisodeUpload(row, file, episode) {
    const action = row.querySelector('[data-upload]');
    if (!episode) {
      action.hidden = true;
      return action;
    }
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;font-size:12px;overflow-wrap:anywhere;';
    row.append(box);
    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    box.append(status);
    function message(text, warn = false) {
      status.textContent = text;
      status.style.color = warn ? '#ffbf86' : '#b6dcd1';
    }
    action.textContent = '上传到该单集';
    const id = episode.id;
    message('目标：' + episode.podcast + ' · 单集 ' + id);
    action.onclick = async () => {
      if (action.disabled || !row.isConnected) return;
      const user = currentUser;
      if (!user || String(user.uid) !== episode.owner) return message('账号已变化，请刷新后重新导入单集。', true);
      const dest = episode.podcast + ' / ' + episode.title + '（单集 ' + id + '）';
      if (!window.confirm('账号：' + user.nickname + '（' + user.uid + '）\n位置：' + dest +
          '\n文件：' + file.name + '\n将替换这一个单集的公开封面，确认上传？')) return;
      action.disabled = true;
      message('正在核对当前账号…');
      try {
        await assertActiveAccount(user);
        if (!row.isConnected) return;
        const res = await setVoiceCoverFlow(episode.vid, [id], false, file, {
          geometry: 'square', scene: 'podcast', targetSize: 480, forceTranscode: false,
        }, msg => message(msg));
        if (res.result === false) throw new Error('平台未确认更新，请到创作者中心核对。');
        action.hidden = true;
        const receipt = '已提交单集 ' + id + '，';
        message(receipt + '正在核对新封面…');
        if (user !== currentUser || !row.isConnected) return;
        const images = await verifyEpisodeCover(episode, res).catch(() => null);
        if (!images) {
          message(receipt + '尚未核实新封面，请到创作者中心查看审核与展示。', true);
        } else {
          const detail = images.map(img => img.label + (img.error ? '未能验帧' : ' ' + img.frames + ' 帧')).join(' / ');
          message(receipt + detail + '。公开展示以审核结果为准。', images.some(img => !img.animated));
        }
      } catch (error) {
        message(error.message || String(error), true);
      } finally {
        action.disabled = false;
      }
    };
    return action;
  }

  function createStudio(pane) {
    pane.innerHTML = `
      <style>
        #ncm-dm-pane-studio > * { flex-shrink:0; min-width:0 }
        #ncm-dm-pane-studio :is(input,textarea,select,button,a) { box-sizing:border-box;padding:8px 10px;border:1px solid #40404d;border-radius:8px;font:inherit;color:#f4f4f6;background:#292931;min-width:0 }
        #ncm-dm-pane-studio :is(button,a,select) { cursor:pointer;text-decoration:none }
        #ncm-dm-pane-studio :is(button,a):hover { background:#3b3b47 }
        #ncm-dm-pane-studio button:disabled { opacity:.55;cursor:default }
        #ncm-dm-pane-studio [data-s="run"] { flex:1;background:#d80e32;border-color:#d80e32;font-weight:bold }
        #ncm-dm-pane-studio .dm-row { display:flex;align-items:center;gap:7px;flex-wrap:wrap }
        #ncm-dm-pane-studio [hidden] { display:none }
        #ncm-dm-pane-studio small { color:#b6b6c4;font:12px/1.55 sans-serif;overflow-wrap:anywhere }
        #ncm-dm-pane-studio textarea { resize:vertical;min-height:68px }
        #ncm-dm-pane-studio article { border-top:1px solid #393942;padding:10px 0 }
        #ncm-dm-pane-studio article :is(button,a) { padding:7px 6px }
        #ncm-dm-pane-studio article .dm-row { gap:4px }
      </style>
      <button type="button" data-s="episodes">从我的播客选择单集</button>
      <button type="button" data-s="original" hidden style="background:#c41635;color:white">选已有动图上传</button>
      <small>勾选单集后点「用已选标题制作封面」即可关联上传。手填标题仅制作文件。</small>
      <div class="dm-row">
        <strong style="flex:1">制作新动图</strong>
        <select data-s="align" aria-label="裁切位置"><option value="50">居中裁切</option><option value="0">靠上 / 左</option><option value="100">靠下 / 右</option></select>
      </div>
      <small>480 × 480 · 每行一个标题，每批最多 10 集。</small>
      <div class="dm-row">
        <button type="button" data-s="pick">选择底图</button>
        <small data-s="file" style="flex:1">GIF / APNG / WebP / JPG / PNG</small>
      </div>
      <textarea data-s="lines" aria-label="单集标题" placeholder="输入单集标题，每行一个" rows="3"></textarea>
      <label data-s="number">起始编号　<input aria-label="起始编号" type="number" min="0" max="999999" value="1" style="width:100px"></label>
      <div class="dm-row">
        <button type="button" data-s="run">生成动图</button>
        <button type="button" data-s="cancel" hidden>停止</button>
        <button type="button" data-s="clear">清空本项</button>
      </div>
      <small data-s="report" role="status"></small>
      <small>生成后逐张确认上传。刷新网页或切换账号会清空结果。</small>
      <section data-s="results"></section>
    `;
    const get = key => pane.querySelector('[data-s="' + key + '"]');
    const lines = get('lines'), number = get('number').querySelector('input');
    const run = get('run'), cancel = get('cancel'), report = get('report'), results = get('results');
    let file, active, episodes = [];
    let session = 0;
    const items = new Set();
    const say = (msg, error = false) => {
      report.style.color = error ? '#ff969f' : '#a4dfcb';
      report.textContent = msg;
    };
    const change = () => {
      episodes = [];
      get('original').hidden = true;
      lines.value = '';
      say('');
    };
    get('episodes').onclick = () => navigate('podcast');
    lines.oninput = () => {
      if (!episodes.length) return;
      episodes = [];
      get('original').hidden = true;
      say('标题已编辑，已解除单集关联。要直接上传请重新导入。', true);
    };
    get('original').onclick = async () => {
      const id = session;
      if (episodes.length !== 1) return say('请从我的播客导入一个单集后再上传原图。', true);
      if (items.size >= 20) return say('请先移除部分结果。', true);
      const episode = episodes[0];
      try {
        const original = await pickLocalFile();
        if (!original || id !== session) return;
        if (original.size > MAX_BYTES) throw new Error('原图超过 5 MiB，请用下方制作功能缩小画面。');
        const bytes = await original.arrayBuffer();
        if (id !== session || episodes[0] !== episode) return;
        const apply = showOutput(bytes, original.name.replace(/\.[^.]+$/, ''), episode);
        apply.click();
        apply.scrollIntoView({ block:'center' });
      } catch (error) { if (id === session) say(error.message, true); }
    };
    get('pick').onclick = async () => {
      const id = session;
      const picked = await pickLocalFile();
      if (id !== session || !picked || active) return;
      file = picked;
      get('file').textContent = file.name;
      say('');
    };
    function showOutput(buffer, name, episode) {
      const info = inspectImageBuffer(buffer);
      if (!info.animated || info.frames < 2) throw new Error('未检测到多帧输出，已停止');
      const filename = name.replace(/[\\/:*?"<>|\x00-\x1F]/g, '_').slice(0, 90) + '.' + info.format.toLowerCase();
      const outputFile = new File([buffer], filename, { type: mimeOfFormat(info.format) });
      const url = URL.createObjectURL(outputFile);
      const row = document.createElement('article');
      row.className = 'dm-row';
      row.innerHTML = `<img alt="文件缩略图" style="width:84px;height:84px;object-fit:contain;border-radius:8px;background:#16161b">
        <div style="flex:1;min-width:145px;overflow-wrap:anywhere"><strong></strong><br><small></small>
          <div class="dm-row" style="font-size:12px;margin-top:5px"><button data-upload type="button" style="background:#bb1634"></button><a>保存</a><button data-remove type="button">移除</button></div></div>`;
      const thumb = row.querySelector('img');
      thumb.loading = 'lazy';
      thumb.src = url;
      thumb.title = '点击放大或缩小';
      thumb.style.cursor = 'zoom-in';
      thumb.onclick = () => {
        const expand = thumb.style.width !== '100%';
        thumb.style.width = expand ? '100%' : '84px';
        thumb.style.height = expand ? 'auto' : '84px';
        thumb.style.maxHeight = '50vh';
        thumb.style.cursor = expand ? 'zoom-out' : 'zoom-in';
      };
      row.querySelector('strong').textContent = name;
      row.querySelector('small').textContent = info.width + '×' + info.height + ' · ' + info.frames + ' 帧 · ' +
        info.format + ' · ' + Math.ceil(buffer.byteLength / 1024) + ' KiB';
      const save = row.querySelector('a');
      save.href = url;
      save.download = filename;
      const remove = row.querySelector('[data-remove]');
      const apply = attachEpisodeUpload(row, outputFile, episode);
      const files = [outputFile];
      if (navigator.share && navigator.canShare?.({ files })) {
        const share = document.createElement('button');
        share.type = 'button';
        share.textContent = '系统分享';
        share.onclick = async () => {
          try { await navigator.share({ files }); }
          catch (err) { if (err.name !== 'AbortError') say('分享失败，可改用保存', true); }
        };
        save.after(share);
      }
      remove.onclick = () => {
        URL.revokeObjectURL(url);
        row.remove();
        items.delete(remove);
      };
      items.add(remove);
      results.append(row);
      return apply;
    }
    function reset() {
      session++;
      if (active) active.stopped = true;
      for (const remove of items) remove.click();
      file = null;
      get('file').textContent = 'GIF / APNG / WebP / JPG / PNG';
      number.value = '1';
      change();
    }
    function busy(job) {
      active = job;
      for (const control of pane.querySelectorAll('input,textarea,select[data-s],[data-s="pick"],[data-s="original"],[data-s="run"]')) {
        control.disabled = Boolean(job);
      }
      cancel.hidden = !job;
    }
    cancel.onclick = () => { if (active) active.stopped = true; };
    get('clear').onclick = reset;
    run.onclick = async () => {
      if (active) return;
      const list = lines.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const first = number.valueAsNumber;
      if (!file) return say('请先选择底图', true);
      if (!list.length || !Number.isInteger(first) || !number.validity.valid) return say('请填写单集标题和有效起始编号', true);
      if (first + list.length - 1 > Number(number.max)) return say('最后一集的编号不能超过 999999', true);
      if (list.some(s => Array.from(s).length > 64)) return say('每行请控制在 64 个字以内', true);
      const batch = list.slice(0, 10);
      if (items.size + batch.length > 20) return say('本页最多保留 20 个结果，请先保存并移除一部分', true);
      const job = { stopped: false };
      const source = {};
      const id = session;
      busy(job);
      let finished = 0;
      const reportProgress = msg => {
        if (job.stopped) throw new Error('已停止制作');
        say('[' + (finished + 1) + '/' + batch.length + '] ' + msg);
      };
      try {
        reportProgress('读取底图…');
        source.buffer = await file.arrayBuffer();
        const info = source.info = inspectImageBuffer(source.buffer);
        if (!info.width || !info.height || !mimeOfFormat(info.format)) throw new Error('请选择有效的 GIF / PNG / WebP / JPG 图片');
        if (!(await canBrowserTranscodeWebp())) throw new Error('当前内核无法转码，请使用新版 Edge 或 Chrome');
        if (!info.animated) source.bitmap = await createImageBitmap(new Blob([source.buffer], { type: mimeOfFormat(info.format) }));
        for (const item of batch) {
          reportProgress('准备合成…');
          const tag = 'EP ' + String(first + finished).padStart(2, '0');
          const template = makeCoverTemplate(info, item, tag, Number(get('align').value));
          const output = await renderTemplate(source, template, reportProgress);
          if (job.stopped) throw new Error('已停止制作');
          const linked = episodes[0]?.title === item ? episodes[0] : null;
          showOutput(output, tag + ' · ' + item, linked);
          if (episodes.length) episodes.shift();
          get('original').hidden = episodes.length !== 1;
          finished++;
          lines.value = list.slice(finished).join('\n');
          number.value = String(first + finished);
        }
        say('已生成 ' + finished + ' 张' + (list.length > finished ? '，其余标题已保留，可继续生成' : ''));
      } catch (err) {
        if (session === id) say(err.message || String(err), true);
      } finally {
        source.bitmap?.close();
        busy(null);
      }
    };
    return {
      reset,
      episodes(imported) {
        if (active) return say('请等本次制作结束后再导入标题', true);
        change();
        episodes = imported;
        get('original').hidden = episodes.length !== 1;
        number.value = '1';
        lines.value = imported.map(item => item.title).join('\n');
        pane.scrollTop = 0;
        say('已关联 ' + imported.length + ' 个单集，请核对顺序和起始编号。修改标题将解除关联。');
      },
    };
  }

  // 分享用的 GIF 帧使用独立调色板。预留透明色，避免量化时把透明像素混入实色。
  function writeGifFrame(gif, ctx, delay, repeat) {
    const { width, height } = ctx.canvas;
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const { quantize, applyPalette } = NcmDynamicGifEncoder;
    const palette = quantize(rgba, 255, { format: 'rgb444' });
    const indices = applyPalette(rgba, palette, 'rgb444');
    const transparentIndex = palette.length;
    for (let p = 0; p < indices.length; p++) {
      if (rgba[p * 4 + 3] < 128) indices[p] = transparentIndex;
    }
    palette.push([0, 0, 0]);
    gif.writeFrame(indices, width, height, { palette, delay, repeat, transparent: true, transparentIndex, dispose: 2 });
  }

  // 原 GIF 只在首个图形控制块之前插入一幅带局部调色板的完整图，保留原帧压缩数据和循环扩展。
  function prependGifCover(buffer, ctx, maxBytes) {
    const src = new Uint8Array(buffer);
    let offset = 13 + ((src[10] & 128) ? 3 * (2 << (src[10] & 7)) : 0);
    while (src[offset] === 0x21 && [0xff, 0xfe].includes(src[offset + 1])) {
      offset += 2;
      while (src[offset]) offset += 1 + src[offset];
      offset++;
    }
    if (src[offset] !== 0x2c && !(src[offset] === 0x21 && src[offset + 1] === 0xf9)) return null;
    const gif = NcmDynamicGifEncoder.GIFEncoder({ auto: false });
    writeGifFrame(gif, ctx, 20, 0);
    const cover = gif.bytesView();
    if (src.length + cover.length > maxBytes) return null;
    const out = new Uint8Array(src.length + cover.length);
    out.set(src.subarray(0, offset));
    writeFourCC(out, 0, 'GIF89a');
    out.set(cover, offset);
    out.set(src.subarray(offset), offset + cover.length);
    return out.buffer;
  }

  // 仅添加封面时沿用已有 WebP 的 ANMF 块。封面播放后清空画布，避免污染原本的局部首帧。
  async function prependWebpCover(buffer, canvas, quality, maxBytes) {
    const frame = extractSingleFrameWebpPayload(await canvasToWebpBuffer(canvas, quality));
    const prefix = new Uint8Array(muxAnimatedWebp([{ ...frame, durationMs: 16 }], canvas.width, canvas.height), 44);
    if (buffer.byteLength + prefix.length > maxBytes) return null;
    prefix[23] = 3;
    const src = new Uint8Array(buffer), view = new DataView(buffer);
    const end = view.getUint32(4, true) + 8;
    let flags, anim = false;
    for (let i = 12; i + 8 <= end;) {
      const name = String.fromCharCode(...src.subarray(i, i + 4));
      const bytes = view.getUint32(i + 4, true);
      if (name === 'VP8X' && bytes === 10) flags = i + 8;
      if (name === 'ANIM') anim = true;
      if (name === 'ANMF') {
        if (!anim || !flags) return null;
        const out = new Uint8Array(end + prefix.length);
        out.set(src.subarray(0, i));
        out.set(prefix, i);
        out.set(src.subarray(i, end), i + prefix.length);
        if (frame.hasAlpha) out[flags] |= 0x10;
        writeU32LE(out, 4, out.byteLength - 8);
        return out.buffer;
      }
      i += 8 + bytes + (bytes & 1);
    }
    return null;
  }

  // 预览和输出共用一套逐帧绘制逻辑。只保留当前解码帧，避免长动图占满内存。
  async function prepareShareImage(buffer, info, template, options, coverMode, coverFile, choose, report) {
    if (!info.animated && !template) throw new Error('未检测到多帧动图，请重新选图。');
    const { geo, format, quality, maxBytes } = options;
    const width = geo.outW, height = geo.outH;
    const unchanged = !template && width === info.width && height === info.height;
    const direct = unchanged && (format === 'source' || (format === info.format && !options.recompress));
    if (direct && coverMode === 'none' && buffer.byteLength <= maxBytes) return buffer;
    const gifMode = format === 'GIF' || (format === 'source' && info.format === 'GIF');
    const prefixOnly = direct && !Number.isFinite(maxBytes) && info.format === 'GIF' &&
      coverMode === 'image' && width * height <= 4096 * 4096;
    let decoder, bitmap, poster;
    try {
      if (info.animated && !prefixOnly) {
        const mime = decoderMimeOf(info.format);
        if (typeof ImageDecoder !== 'function' || !(await ImageDecoder.isTypeSupported(mime)) ||
            (!gifMode && !(await canBrowserTranscodeWebp()))) {
          if (unchanged && coverMode === 'none' && buffer.byteLength <= maxBytes &&
              confirm('浏览器无法完成转码。是否改用原始 ' + info.format + ' 动图？部分客户端可能只显示首帧。')) return buffer;
          throw new Error('无法完成转码，请选原文件直传或换用新版 Edge / Chrome。');
        }
        decoder = new ImageDecoder({ data: buffer, type: mime, preferAnimation: true });
        await decoder.tracks.ready;
      } else if (!info.animated) {
        bitmap = await createImageBitmap(new Blob([buffer], { type: mimeOfFormat(info.format) }));
      }
      const count = decoder ? decoder.tracks.selectedTrack?.frameCount : 48;
      if (!(count > 1)) throw new Error('未检测到多帧动图。');
      const loops = template || prefixOnly ? Infinity : decoder.tracks.selectedTrack.repetitionCount;
      const repeat = Number.isFinite(loops) ? (loops || -1) : 0;
      async function paint(ctx, index) {
        const { width: w, height: h } = ctx.canvas;
        ctx.clearRect(0, 0, w, h);
        if (index === -1) {
          const scale = Math.min(w / poster.width, h / poster.height);
          const dw = poster.width * scale, dh = poster.height * scale;
          ctx.drawImage(poster, (w - dw) / 2, (h - dh) / 2, dw, dh);
          return;
        }
        const image = decoder ? (await decoder.decode({ frameIndex: index })).image : bitmap;
        try {
          if (template) template.draw(ctx, image, index / count);
          else ctx.drawImage(image, geo.sx, geo.sy, geo.sw, geo.sh, 0, 0, w, h);
          return decoder ? (image.duration || 100000) / 1000 : 50;
        } finally { if (decoder) image.close(); }
      }

      let cover = 0;
      if (geo.sw !== info.width || geo.sh !== info.height) {
        const crop = await choose({ width, height, count, paint, crop: geo, info });
        if (crop === null) return null;
      }
      if (coverMode !== 'none') {
        if (coverMode === 'image') {
          if (!coverFile) throw new Error('请先选择首帧静图。');
          poster = await createImageBitmap(coverFile);
        }
        cover = await choose({ width, height, count, paint, external: !!poster });
        if (cover === null) return null;
        if (!cover && direct && buffer.byteLength <= maxBytes) return buffer;
      }
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: gifMode });
      if (cover && direct && ['GIF', 'WEBP'].includes(info.format) && width * height <= 4096 * 4096) {
        canvas.width = width;
        canvas.height = height;
        await paint(ctx, cover);
        const prefixed = gifMode ? prependGifCover(buffer, ctx, maxBytes)
          : await prependWebpCover(buffer, canvas, quality, maxBytes);
        if (prefixed) return prefixed;
        if (prefixOnly) throw new Error('添加封面后 GIF 超限或文件结构不支持，请先缩小原图或选择 WebP。');
      }
      for (const factor of (Number.isFinite(maxBytes) ? [1, .9, .8, .7, .6, .5] : [1])) {
        canvas.width = Math.max(1, Math.round(width * factor));
        canvas.height = Math.max(1, Math.round(height * factor));
        ctx.imageSmoothingQuality = 'high';
        const frames = [], gif = gifMode ? NcmDynamicGifEncoder.GIFEncoder() : null;
        let bytes = 44, elapsed = 0, encodedTime = 0;
        for (let i = cover ? -1 : 0; i < count; i++) {
          if (i < 0 || i % 3 === 0) {
            report('编码 ' + (gif ? 'GIF' : 'WebP') + ' · ' + canvas.width + '×' + canvas.height + ' · ' +
              (i < 0 ? '首帧' : (i + 1) + ' / ' + count + ' 帧'));
            await new Promise(resolve => setTimeout(resolve, 0));
          }
          const duration = await paint(ctx, i < 0 ? cover : i);
          elapsed += i < 0 ? (gif ? 20 : 16) : duration;
          const unit = gif ? 10 : 1;
          const delay = Math.max(gif ? 20 : 1, Math.round(elapsed / unit) * unit - encodedTime);
          encodedTime += delay;
          if (gif) {
            writeGifFrame(gif, ctx, delay, repeat);
            bytes = gif.bytesView().length + 1;
          } else {
            const frame = extractSingleFrameWebpPayload(await canvasToWebpBuffer(canvas, quality));
            bytes += 24 + frame.imageChunk.length + (frame.alphChunk?.length || 0);
            frames.push({ ...frame, durationMs: delay });
          }
          if (bytes > maxBytes) break;
        }
        if (bytes > maxBytes) continue;
        if (!gif) return muxAnimatedWebp(frames, canvas.width, canvas.height, loops);
        gif.finish();
        return gif.bytes().buffer;
      }
      throw new Error('缩至一半后仍超过 5 MiB。请关闭体积限制或手动调整画质、长边。');
    } finally {
      decoder?.close();
      bitmap?.close();
      poster?.close();
    }
  }

  function createComposer(pane, kind) {
    const card = kind === 'card', lyrics = kind === 'lyrics', linked = card || lyrics;
    pane.innerHTML = `
      <small>${linked ? '卡片作为动态配图随作品分享。' : '笔记可选关联歌曲。'}手机详情可能只显示首帧。上传后需另行确认发布。</small>
      <div class="dm-fields">
        <select data-share="type" aria-label="关联作品类型">${linked ? '' : '<option value="noresource">不关联</option>'}<option value="song">歌曲</option>${card ? '<option value="album">专辑</option><option value="playlist">歌单</option>' : ''}</select>
        <input data-share="resource" aria-label="关联作品" placeholder="输入作品 ID 或网易云链接">
      </div>
      <label ${linked ? '' : 'hidden'}><input data-share="make" type="checkbox"> 用底图制作${lyrics ? '逐句高亮歌词卡' : '音乐卡片'}</label>
      <input data-share="title" hidden maxlength="80" placeholder="${lyrics ? '歌名 · 歌手（选填）' : '卡片作品名'}">
      <textarea data-share="lines" hidden rows="${lyrics ? 4 : 1}" maxlength="400" placeholder="${lyrics ? '输入 1 至 4 行歌词，每行一句' : '歌手或作者（选填）'}"></textarea>
      <div class="dm-image-options">
        <label>输出格式<select data-share="format"><option value="WEBP">WebP · 动效优先</option><option value="source">保留原文件</option><option value="GIF">GIF · 有限色</option></select></label>
        <label>静态展示<select data-share="cover"><option value="none">保留首帧</option><option value="frame">从动图选首帧</option><option value="image">另选首帧静图</option></select></label>
        <label>画面比例<select data-share="ratio"><option value="">原比例 · 不裁剪</option><option>1:1</option><option>3:4</option><option>4:3</option><option>9:16</option><option>16:9</option></select></label>
        <label>输出长边<select data-share="edge"><option value="0">原图像素</option><option value="1920">1920 px</option><option value="1280">1280 px</option><option value="960">960 px</option><option value="720">720 px</option><option value="480">480 px</option></select></label>
      </div>
      <label class="dm-slider">WebP 编码质量 <input data-share="quality" type="range" min="50" max="100" value="94"><output data-share="qualityValue">94</output></label>
      <label><input type="checkbox" data-share="limit"> 超过 5 MiB 时允许缩小尺寸</label>
      <input type="file" data-share="coverFile" aria-label="首帧静图" accept="image/jpeg,image/png,image/webp" hidden>
      <small data-share="hint"></small>
      <div class="dm-fields">
        <button type="button" data-share="upload">选图并上传验帧</button>
        <button type="button" data-share="clear">清空本项</button>
      </div>
      <div data-share="picker" hidden>
        <canvas aria-label="首帧预览"></canvas>
        <small data-share="counter"></small>
        <div class="dm-fields" data-share="controls">
          <button type="button" data-share="prev" aria-label="上一帧">‹</button>
          <input data-share="slider" type="range" aria-label="选择首帧" min="0">
          <button type="button" data-share="next" aria-label="下一帧" style="flex:none">›</button>
        </div>
        <label class="dm-slider" hidden>裁剪位置<input type="range" data-share="align" min="0" max="100" value="50"></label>
        <div class="dm-fields"><button type="button" data-share="cancel">取消</button><button type="button" data-share="use">使用此首帧</button></div>
      </div>
      <small data-share="file" role="status"></small>
      <a data-share="original" target="_blank" rel="noopener noreferrer" hidden>查看上传原图 ↗</a>
      <label hidden><input data-share="motion" type="checkbox"> 预览直接引用已验帧的动图（实验）</label>
      <label hidden><input data-share="raw" type="checkbox"> 详情直接引用上传原图（实验）</label>
      <small data-share="motionHint" hidden>平台可能重新缩放、忽略或拒绝。关闭实验选项可使用网易云登记的图片。</small>
      <textarea data-share="msg" rows="3" maxlength="1000" placeholder="动态正文（选填）" aria-label="动态正文"></textarea>
      <button type="button" data-share="publish" disabled>确认并公开发布动态</button>
      <small data-share="status" role="status"></small>
      <a data-share="event" target="_blank" rel="noopener noreferrer" hidden>查看此条动态 ↗</a>
      <small>清空或刷新面板会丢弃本页草稿，已上传文件可能保留在网易云。显示效果取决于平台处理和客户端。</small>
    `;
    const field = key => pane.querySelector('[data-share="' + key + '"]');
    const type = field('type'), make = field('make'), title = field('title'), lines = field('lines');
    const upload = field('upload'), publish = field('publish'), raw = field('raw');
    const file = field('file'), status = field('status'), original = field('original'), eventLink = field('event');
    const format = field('format'), cover = field('cover'), coverFile = field('coverFile');
    const ratio = field('ratio'), edge = field('edge'), quality = field('quality'), limit = field('limit');
    const motion = field('motion'), align = field('align');
    let staged, busy = false, session = 0, cancelPicker;
    function sync() {
      title.hidden = lines.hidden = !make.checked;
      coverFile.hidden = cover.value !== 'image';
      field('resource').hidden = type.value === 'noresource';
      const editing = make.checked || !!ratio.value || edge.value !== '0' || limit.checked;
      format.querySelector('[value=source]').disabled = editing;
      if (editing && format.value === 'source') format.value = 'WEBP';
      quality.parentElement.hidden = format.value !== 'WEBP';
      field('qualityValue').value = quality.value;
      field('hint').textContent = (format.value === 'WEBP'
        ? 'GIF / APNG 将转为动画 WebP。无需编辑的 WebP 保留原文件。'
        : format.value === 'GIF' ? 'GIF 可能出现色带，部分预览只显示一帧。' : '不改动原文件。添加首帧时 APNG 会转为 WebP。') +
        (ratio.value ? '选图后可预览并调整裁剪位置。' : '') +
        (cover.value === 'image' ? '先选静图，再选素材。静图按比例完整放入画面。' :
          cover.value === 'frame' ? '选图后可逐帧预览，选中画面会短暂插入开头。' : '') +
        (limit.checked ? '优先保留所有帧，最多缩至一半。' : '超过 5 MiB 会在上传前提示，平台可能拒绝。');
      for (const el of pane.querySelectorAll('input,textarea,button,select')) el.disabled = busy;
      for (const el of [make, title, lines, upload, cover, coverFile, format, ratio, edge, quality, limit]) el.disabled = busy || !!staged;
      type.disabled = busy || !!staged && (linked || staged.sent);
      if (staged?.sent) raw.disabled = motion.disabled = field('resource').disabled = field('msg').disabled = true;
      publish.disabled = busy || !staged || staged.sent;
    }
    function reset() {
      session++;
      cancelPicker?.();
      busy = false;
      staged = null;
      type.selectedIndex = format.selectedIndex = cover.selectedIndex = ratio.selectedIndex = edge.selectedIndex = 0;
      make.checked = raw.checked = limit.checked = motion.checked = false;
      quality.value = '94';
      raw.parentElement.hidden = motion.parentElement.hidden = field('motionHint').hidden = true;
      for (const el of pane.querySelectorAll('input:not([type=checkbox]):not([type=range]),textarea')) el.value = '';
      for (const link of [original, eventLink]) {
        link.hidden = true;
        link.removeAttribute('href');
      }
      file.textContent = status.textContent = '';
      sync();
    }
    function pickCover({ width, height, count, paint, external, crop, info }) {
      const box = field('picker'), slider = field('slider'), use = field('use');
      const canvas = box.querySelector('canvas');
      const scale = Math.min(1, 480 / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      field('controls').hidden = !!external || !!crop;
      align.parentElement.hidden = !crop;
      align.value = '50';
      use.textContent = crop ? '确认裁剪' : '使用此首帧';
      slider.max = String(count - 1);
      slider.value = '0';
      file.textContent = '';
      box.hidden = false;
      for (const el of box.querySelectorAll('button,input')) el.disabled = false;
      box.scrollIntoView({ block: 'nearest' });
      return new Promise(resolve => {
        let sequence = 0, selected = null;
        function finish(value) {
          sequence++;
          cancelPicker = null;
          box.hidden = true;
          slider.oninput = align.oninput = field('prev').onclick = field('next').onclick = null;
          use.onclick = field('cancel').onclick = null;
          canvas.width = 1;
          resolve(value);
        }
        async function show() {
          const seq = ++sequence;
          use.disabled = true;
          const index = external ? -1 : Number(slider.value);
          if (crop) {
            crop.sx = Math.round((info.width - crop.sw) * Number(align.value) / 100);
            crop.sy = Math.round((info.height - crop.sh) * Number(align.value) / 100);
            field('counter').textContent = width + '×' + height + ' · ' +
              (info.width === crop.sw ? '从上到下' : '从左到右') + ' ' + align.value + '%';
          } else {
            field('counter').textContent = external ? '首帧静图 · 完整显示' : '第 ' + (index + 1) + ' / ' + count + ' 帧';
          }
          const preview = document.createElement('canvas');
          preview.width = canvas.width;
          preview.height = canvas.height;
          try {
            await paint(preview.getContext('2d'), index);
            if (sequence !== seq) return;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(preview, 0, 0);
            selected = index;
            use.disabled = false;
          } catch (_) {
            if (sequence === seq) field('counter').textContent = '预览失败，请重新选帧或取消。';
          }
        }
        slider.oninput = align.oninput = show;
        field('prev').onclick = () => { slider.stepDown(); show(); };
        field('next').onclick = () => { slider.stepUp(); show(); };
        use.onclick = () => finish(selected);
        cancelPicker = field('cancel').onclick = () => finish(null);
        show();
      });
    }
    make.onchange = format.onchange = cover.onchange = type.onchange = ratio.onchange = edge.onchange = limit.onchange = sync;
    quality.oninput = () => { field('qualityValue').value = quality.value; };
    field('clear').onclick = reset;
    upload.onclick = async () => {
      const user = currentUser, epoch = session;
      if (!user) return file.textContent = '请先登录并刷新面板。';
      if (busy || staged) return;
      const list = lines.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      if (make.checked && lyrics && (!list.length || list.length > 4)) return file.textContent = '请输入 1 至 4 行歌词。';
      if (make.checked && card && (!title.value.trim() || list.length > 1)) return file.textContent = '请填写作品名，作者最多一行。';
      const name = title.value.trim();
      const poster = cover.value === 'image' ? coverFile.files[0] : null;
      if (cover.value === 'image' && !poster) return file.textContent = '请先选择首帧静图。';
      const report = value => {
        if (epoch !== session) throw new Error('已停止');
        file.textContent = value;
      };
      busy = true;
      sync();
      try {
        const picked = await pickLocalFile();
        if (!picked || epoch !== session) return;
        const source = await picked.arrayBuffer();
        const info = inspectImageBuffer(source);
        if (!info.width || !info.height) throw new Error('无法识别图片。');
        if (poster) {
          const coverInfo = inspectImageBuffer(await poster.arrayBuffer());
          if (coverInfo.animated || !['PNG', 'JPEG', 'WEBP'].includes(coverInfo.format))
            throw new Error('首帧请选 PNG、JPEG 或 WebP 静图。');
        }
        if (epoch !== session) return;
        const geo = computeGeometry(info.width, info.height, {
          geometry: ratio.value ? 'aspect' : 'preserve', aspect: ratio.value.split(':').map(Number),
          targetSize: Number(edge.value), alignPercent: 50,
        });
        const options = {
          geo, format: format.value, quality: Number(quality.value) / 100,
          recompress: format.value === 'WEBP' && quality.value !== quality.defaultValue,
          maxBytes: limit.checked ? MAX_BYTES : Infinity,
        };
        const template = make.checked ? makeCoverTemplate(info, name, '', 50, kind, list, geo) : null;
        let coverLabel = '';
        const buffer = await prepareShareImage(source, info, template, options, cover.value, poster, async options => {
          if (epoch !== session) return null;
          const selected = await pickCover(options);
          if (selected) coverLabel = '首帧：' + (poster ? poster.name : '第 ' + (selected + 1) + ' 帧');
          return selected;
        }, report);
        if (epoch !== session) return;
        if (!buffer) return report('已取消，未上传。');
        const output = inspectImageBuffer(buffer);
        if (!output.animated) throw new Error('未检测到多帧动图，请重新选图。');
        const describe = (meta, bytes) => meta.format + ' · ' + meta.width + '×' + meta.height + ' · ' +
          meta.frames + ' 帧 · ' + (bytes < 1048576 ? (bytes / 1024).toFixed(1) + ' KiB' : (bytes / 1048576).toFixed(2) + ' MiB');
        const description = [picked.name, coverLabel, make.checked ? [name, ...list].join(' / ') : ''].filter(Boolean).join(' · ') +
          (source === buffer ? '\n原文件直传：' : '\n原图：' + describe(info, source.byteLength) + '\n上传：') +
          describe(output, buffer.byteLength);
        if (epoch !== session) return;
        if (!window.confirm('账号：' + user.nickname + '（' + user.uid + '）\n' + description +
            (buffer.byteLength > MAX_BYTES ? '\n超过 5 MiB，平台可能拒绝。当前选择不会自动缩小。' : '') +
            '\n仅上传配图到网易云并验帧，文件可能留存。此步不会发布动态，继续吗？')) return report('已取消上传。');
        const result = await uploadEventPicture(user, buffer, report);
        if (epoch !== session) return;
        const read = result.original;
        staged = { ...result, description, user, sent: false };
        raw.parentElement.hidden = !read.animated || result.docId === result.pic.originId;
        motion.checked = !!read.animated;
        motion.parentElement.hidden = field('motionHint').hidden = !motion.checked;
        if (read.url) {
          original.href = read.url;
          original.hidden = false;
        }
        report('配图已登记，尚未发布。\n' + description + '\n上传原图：' +
          (read.error ? '未能验帧（' + read.error + '）' : read.format + ' · ' + read.frames + ' 帧' + (read.animated ? '' : '，已变为静图')) +
          '\nCDN 360×360 测试：' + (result.scaled.error ? '未能验帧' :
            result.scaled.format + ' · ' + result.scaled.frames + ' 帧' + (result.scaled.animated ? '' : '，缩放后仅剩静图')) +
          (!motion.checked ? '\n未确认上传原图有动画，将使用平台登记的预览图。' : '') +
          (!result.pic.pcSquareId || !result.pic.pcRectangleId ? '\n未返回完整电脑缩略图，电脑端可能不显示。' : ''));
      } catch (err) {
        if (epoch === session) file.textContent = '未发布。' + err.message;
      } finally {
        if (epoch === session) { busy = false; sync(); }
      }
    };
    publish.onclick = async () => {
      if (busy || !staged || staged.sent) return;
      const draft = staged, epoch = session;
      const { user, description } = draft;
      const shareType = type.value;
      const resource = shareType !== 'noresource' ? parseResourceInput(field('resource').value, shareType) : '';
      const resourceName = type.selectedOptions[0].textContent;
      if (shareType !== 'noresource' && !resource) return status.textContent = '请填写有效的' + resourceName + ' ID 或对应链接。';
      const msg = field('msg').value.trim();
      const pic = { ...draft.pic };
      if (raw.checked && draft.original.animated) pic.originId = draft.docId;
      // 平台对 GIF 生成的四种缩略图可能均为静图。只允许引用本次已验帧的原图，
      // 保留 originJpgId，供只读静图的客户端使用登记时生成的首帧。
      const preferMotion = motion.checked && draft.original.animated;
      if (preferMotion) {
        for (const key of ['squareId', 'rectangleId', 'pcSquareId', 'pcRectangleId']) pic[key] = draft.docId;
      }
      const destination = resource ? resourceName + ' ID ' + resource : '不关联作品';
      if (!window.confirm('公开发布到网易云动态？\n账号：' + user.nickname + '（' + user.uid + '）\n' +
          destination + '\n配图：' + description + (raw.checked ? '（实验原图 ID）' : '') +
          (preferMotion ? '\n预览将尝试引用已验帧的原动图，平台可能忽略或拒绝。' : '\n预览使用平台生成的缩略图。') +
          '\n正文：' + (msg || '（空）') + '\n其他用户可能看到这条动态，动效可能丢失。')) return;
      busy = true;
      sync();
      status.textContent = '正在核对账号和网页签名…';
      try {
        const checkToken = await callWmTokenOnce(DEFAULT_RISK_KEY);
        if (!checkToken) throw new Error('未取得网页签名，请在网易云桌面版网页重试。');
        await assertActiveAccount(user);
        if (epoch !== session) return;
        const params = {
          type: shareType, msg, pics: JSON.stringify([pic]), checkToken,
          uuid: 'publish-' + Date.now() + String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000).padStart(5, '0'),
        };
        if (resource) params.id = resource;
        draft.sent = true;
        status.textContent = '正在发布，请勿重复提交…';
        const result = await postNeteaseApi('/api/share/friends/resource', params);
        if (epoch !== session) return;
        if (result?.code !== 200) {
          if (!Number.isInteger(result?.code)) throw new Error('无有效响应');
          status.textContent = '平台未确认发布（' + result.code + '）' + (result.message || result.msg || '') + '，请先核对个人动态。';
          return;
        }
        const id = exactId(result.event?.idStr) || exactId(result.event?.id) || exactId(result.idStr) || exactId(result.id);
        if (!id && !result.event?.pics?.length) throw new Error('未返回动态信息');
        if (id) {
          eventLink.href = 'https://music.163.com/#/event?id=' + id + '&uid=' + user.uid;
          eventLink.hidden = false;
        }
        const receipt = '已提交动态' + (id ? ' ' + id : '') + '。';
        status.textContent = receipt + '正在回读配图…';
        const observed = await verifyEventPicture(user, id, result.event, pic, draft.pic).catch(() => null);
        if (epoch !== session) return;
        status.textContent = receipt + (!observed ? '未能核实发布后的配图，请稍后查看动态。' :
          '\n' + observed.map(img => img.label + '：' + (!img.frames ? '未能核实' :
            img.format + ' · ' + img.frames + ' 帧 · ' + img.width + '×' + img.height +
              (img.animated ? '' : '，已变为静图') + (img.reverted ? '（平台缩略图）' : ''))).join('\n'));
      } catch (err) {
        if (epoch === session) status.textContent = draft.sent ? '发布结果未知，未自动重试。请先核对个人动态。' : '未发布。' + err.message;
      } finally {
        if (epoch === session) { busy = false; sync(); }
      }
    };
    reset();
    return { reset };
  }

  // ---- 统一入口 ----
  const home = panel.querySelector('#ncm-dm-home');
  const nav = panel.querySelector('#ncm-dm-tabbar');
  const panes = {
    avatar: panel.querySelector('#ncm-dm-pane-avatar'),
    playlist: panel.querySelector('#ncm-dm-pane-playlist'),
    background: panel.querySelector('#ncm-dm-pane-background'),
    podcast: panel.querySelector('#ncm-dm-pane-podcast'),
    studio: panel.querySelector('#ncm-dm-pane-studio'),
  };
  const accountNames = { avatar: '动态头像', playlist: '歌单封面', background: '主页背景', podcast: '播客封面' };
  const shares = {
    note: ['动态笔记配图', '先上传验帧，再决定是否公开发布', 'M4 3h16v18H4zM8 8h8M8 12h8M8 16h4'],
    card: ['音乐卡片', '随作品发动态', 'M3 5h18v14H3zM15 13V8l3 1M15 13a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
    lyrics: ['歌词分享卡', '随歌曲发动态', 'M4 5h16M4 10h10M4 15h6M18 17V9l3 1M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
  };
  const composers = new Map();
  function navigate(target) {
    const isStudio = target === 'studio';
    home.style.display = target ? 'none' : 'block';
    nav.style.display = target ? 'flex' : 'none';
    nav.querySelector('strong').textContent = isStudio ? '播客单集封面' : accountNames[target] || shares[target]?.[0] || '';
    if (shares[target] && !composers.has(target)) composers.set(target, createComposer(panes[target], target));
    if (isStudio) studio ||= createStudio(panes.studio);
    panel.querySelector('#ncm-dm-transcode-bar').style.display = accountNames[target] ? 'flex' : 'none';
    for (const [key, pane] of Object.entries(panes)) pane.style.display = key === target ? 'flex' : 'none';
    const align = panel.querySelector('#ncm-dm-align');
    align.disabled = target === 'background';
    align.parentElement.style.opacity = align.disabled ? '0.4' : '1';
  }
  function addEntry(target, path) {
    const isStudio = target === 'studio';
    const entry = document.createElement('button');
    entry.type = 'button';
    entry.dataset.tab = target;
    entry.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg><span></span>';
    const name = entry.querySelector('span');
    name.textContent = isStudio ? '播客单集封面' : accountNames[target] || shares[target][0];
    if (isStudio || shares[target]) {
      const detail = document.createElement('small');
      detail.textContent = isStudio ? '按标题批量制作，逐集确认上传' : shares[target][1];
      name.append(detail);
    }
    entry.onclick = () => navigate(target);
    home.querySelector(shares[target] ? '#ncm-dm-shares' : isStudio ? '#ncm-dm-scenes' : '#ncm-dm-account').append(entry);
  }
  const icons = [
    'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
    'M3 5h12M3 10h9M3 15h7M18 17V5l4 2M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    'M3 4h18v16H3zM3 16l5-5 4 4 4-5 5 6M10 8h.01',
    'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 1 0 14 0M12 17v5M9 22h6',
    'M3 10v4M7 6v12M12 2v20M17 6v12M21 10v4',
  ];
  Object.keys(accountNames).forEach((key, i) => addEntry(key, icons[i]));
  addEntry('studio', icons[4]);
  for (const [kind, [, , icon]] of Object.entries(shares)) {
    const pane = document.createElement('div');
    pane.id = 'ncm-dm-pane-' + kind;
    pane.className = 'ncm-dm-share';
    panel.append(pane);
    panes[kind] = pane;
    addEntry(kind, icon);
  }
  panel.querySelector('#ncm-dm-back').onclick = () => navigate();
  navigate();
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

  async function pickAvatarCoverFrame(file, baseOpts, request) {
    closeAvatarFramePicker();
    if (!(await canBrowserTranscodeWebp())) throw new Error('当前浏览器无法选择动画首帧，请关闭选帧后重试');
    const rawBuf = await file.arrayBuffer();
    const info = inspectImageBuffer(rawBuf);
    if (!info.animated || info.frames <= 1) throw new Error('自选首帧需要多帧动图，请重新选择动图或关闭选帧');
    const mime = decoderMimeOf(info.format);
    if (!(await ImageDecoder.isTypeSupported(mime))) throw new Error('当前浏览器无法预览这种动图，请换用其他格式或关闭选帧');

    const decoder = new ImageDecoder({ data: rawBuf, type: mime, preferAnimation: true });
    try {
      await decoder.tracks.ready;
    } catch (err) {
      decoder.close();
      throw err;
    }
    if (request !== refreshRequest) {
      decoder.close();
      return null;
    }
    const totalFrames = decoder.tracks.selectedTrack?.frameCount || info.frames;
    if (totalFrames <= 1) {
      decoder.close();
      throw new Error('解码后只有一帧，请重新选择动图或关闭选帧');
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
        fpConfirmBtn.disabled = true;
        fpConfirmBtn.textContent = '正在加载预览…';
        circleCtx.clearRect(0, 0, 66, 66);
        squareCtx.clearRect(0, 0, 66, 66);
        const seq = ++renderSeq;
        try {
          const { image } = await decoder.decode({ frameIndex: currentIdx });
          try {
            if (seq !== renderSeq || settled) return;
            drawFrameWithMask(circleCtx, image, geo, 66, 66, true);
            drawFrameWithMask(squareCtx, image, geo, 66, 66, Boolean(baseOpts.circleMask));
            fpConfirmBtn.textContent =
              currentIdx === 0 ? '保持原首帧并上传' : `确认以第 ${currentIdx + 1} 帧为首帧（16ms）并上传`;
            fpConfirmBtn.disabled = false;
          } finally {
            image.close();
          }
        } catch (_) {
          if (seq === renderSeq && !settled) fpConfirmBtn.textContent = '预览失败，请重新选帧或取消';
        }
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
    const request = refreshRequest;
    const href = avBackup.getAttribute('href');
    if (!href || href === '#') return;
    avCheckBtn.disabled = true;
    avStatus.style.color = '#f0b429';
    avStatus.textContent = '正在抓取当前头像 CDN 字节检测帧数...';
    try {
      const v = await verifyCdnUrls(href, ['', '180y180']);
      if (request !== refreshRequest || avUploadBtn.disabled || href !== avBackup.getAttribute('href')) return;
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
      if (request !== refreshRequest || avUploadBtn.disabled || href !== avBackup.getAttribute('href')) return;
      avStatus.style.color = '#ff6b6b';
      avStatus.textContent = '检测失败：' + (err.message || err);
    } finally {
      avCheckBtn.disabled = avUploadBtn.disabled;
    }
  };

  avUploadBtn.onclick = async () => {
    const user = currentUser;
    if (!user) {
      avStatus.textContent = '请先登录网易云音乐，登录后点「刷新」';
      return;
    }
    closeAvatarFramePicker();
    const request = refreshRequest;
    const file = await pickLocalFile();
    if (!file || request !== refreshRequest || currentUser?.uid !== user.uid) return;
    avUploadBtn.disabled = true;
    avCheckBtn.disabled = true;
    avUploadBtn.style.opacity = '0.6';
    avStatus.style.color = '#f0b429';
    try {
      const opts = getTranscodeOptions('avatar');
      if (avPickCoverBox && avPickCoverBox.checked) {
        avStatus.textContent = '正在加载动图帧，请在上方预览器选择首帧...';
        const chosenIdx = await pickAvatarCoverFrame(file, opts, request);
        if (request !== refreshRequest || currentUser?.uid !== user.uid) return;
        if (chosenIdx === null) {
          avStatus.style.color = '#9c9ca8';
          avStatus.textContent = '已取消选择首帧';
          return;
        }
        if (chosenIdx > 0) opts.insertCoverFrameIndex = chosenIdx;
      }
      const res = await setDynamicAvatarFlow(file, opts, (msg) => {
        if (request !== refreshRequest) return;
        avStatus.textContent = msg;
      });
      if (request !== refreshRequest || currentUser?.uid !== user.uid) return;
      updateAvatarPreview(res.avatarUrl);

      showVerification(avStatus, res.prepared, res.verified);
    } catch (err) {
      if (request !== refreshRequest) return;
      avStatus.style.color = '#ff6b6b';
      avStatus.textContent = '❌ ' + (err.message || err);
      console.error('[网易云动态助手] 头像设置失败:', err);
    } finally {
      closeAvatarFramePicker();
      avUploadBtn.disabled = false;
      avCheckBtn.disabled = false;
      avUploadBtn.style.opacity = '1';
    }
  };

  // ---- 歌单 Tab 交互 ----
  const plListEl = panel.querySelector('#ncm-dm-pl-list');
  const plInput = panel.querySelector('#ncm-dm-pl-input');
  const plManualBtn = panel.querySelector('#ncm-dm-pl-manual');
  const pendingPlaylists = new Map();

  function createPlaylistRow(p) {
    const pid = String(p.id);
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

    const statusEl = row.querySelector('[data-role="status"]');
    const replaceBtn = row.querySelector('[data-role="replace"]');
    const restoreBtn = row.querySelector('[data-role="restore"]');

    if (changedPlaylists.has(pid) && backupCoverIds.has(pid)) restoreBtn.style.display = 'inline-block';
    if (!backupCoverIds.has(pid)) statusEl.textContent = '缺少精确的原封面 ID，本次更换无法一键回退';
    // 刷新会重建行，把未完成的任务关联到同账号、同歌单的新行。
    const controls = { row, statusEl, replaceBtn, restoreBtn };
    function attachOperation(op) {
      op.controls = controls;
      replaceBtn.disabled = restoreBtn.disabled = true;
      statusEl.style.color = '#f0b429';
      statusEl.textContent = op.message;
    }
    if (pendingPlaylists.has(pid)) attachOperation(pendingPlaylists.get(pid));

    async function changeCover(file, oldId) {
      if (!row.isConnected || pendingPlaylists.has(pid)) return;
      const op = { message: oldId ? '正在回退原封面…' : '正在处理封面…' };
      pendingPlaylists.set(pid, op);
      attachOperation(op);
      try {
        const result = oldId
          ? { coverUrl: await restorePlaylistCover(pid, oldId) }
          : await setDynamicPlaylistCoverFlow(pid, file, getTranscodeOptions('playlist'), (msg) => {
              op.message = msg;
              op.controls.statusEl.textContent = msg;
            });
        if (pendingPlaylists.get(pid) !== op) return;
        const active = op.controls;
        if (result.coverUrl) {
          const image = active.row.querySelector('[data-role="thumb"]');
          image.src = `${result.coverUrl}?param=200y200&_t=${Date.now()}`;
          image.style.display = 'block';
          active.row.querySelector('a').href = result.coverUrl;
        }
        if (oldId) {
          changedPlaylists.delete(pid);
          active.statusEl.style.color = '#9c9ca8';
          active.statusEl.textContent = '↩️ 已恢复为本次修改前的原封面';
        } else {
          changedPlaylists.add(pid);
          showVerification(active.statusEl, result.prepared, result.verified);
        }
        active.restoreBtn.style.display = !oldId && backupCoverIds.has(pid) ? 'inline-block' : 'none';
      } catch (err) {
        op.controls.statusEl.style.color = '#ff6b6b';
        op.controls.statusEl.textContent = '❌ ' + (err.message || err);
      } finally {
        if (pendingPlaylists.get(pid) === op) pendingPlaylists.delete(pid);
        op.controls.replaceBtn.disabled = op.controls.restoreBtn.disabled = false;
      }
    }
    replaceBtn.onclick = async () => {
      const file = await pickLocalFile();
      if (file) await changeCover(file);
    };
    restoreBtn.onclick = () => {
      const oldId = backupCoverIds.get(pid);
      if (oldId) return changeCover(null, oldId);
    };

    return row;
  }

  plManualBtn.onclick = () => {
    if (!currentUser) {
      alert('请先登录网易云音乐，登录后点「刷新」');
      return;
    }
    const pid = parseResourceInput(plInput.value, 'playlist');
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
    if (!file || currentUser !== user) return;
    bgUploadBtn.disabled = true;
    bgUploadBtn.style.opacity = '0.6';
    bgStatus.style.color = '#f0b429';
    try {
      const opts = getTranscodeOptions('background');
      const res = await setDynamicBackgroundFlow(currentUser.uid, file, opts, (msg) => {
        if (currentUser !== user) return;
        bgStatus.textContent = msg;
      });
      if (currentUser !== user) return;
      if (res.backgroundUrl) updateBackgroundPreview(res.backgroundUrl);

      showVerification(bgStatus, res.prepared, res.verified);
    } catch (err) {
      if (currentUser !== user) return;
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
        <button data-role="templates" type="button" style="margin-top:8px;width:100%;padding:8px;border-radius:7px;border:1px solid #484854;background:#2c2c34;color:#fff;font-size:12px;cursor:pointer;">用已选标题制作封面</button>
        <button data-role="apply" type="button" style="margin-top:8px;width:100%;padding:8px;border-radius:7px;border:none;background:#c20c0c;color:#fff;font-weight:600;font-size:12px;cursor:pointer;">选择图片并应用单集封面</button>
      `;

      const vlist = box.querySelector('[data-role="vlist"]');
      const allBox = box.querySelector('[data-role="all"]');
      const allLabel = box.querySelector('[data-role="all-label"]');
      const moreBtn = box.querySelector('[data-role="more"]');
      const pageStatus = box.querySelector('[data-role="page-status"]');
      const templateBtn = box.querySelector('[data-role="templates"]');
      const applyBtn = box.querySelector('[data-role="apply"]');
      const loadedIds = new Set();
      const selected = new Set();
      let offset = 0;
      let total = null;

      function appendPage(page) {
        const before = loadedIds.size;
        const pageOffset = offset;
        offset += page.list.length;
        if (Number.isSafeInteger(page.total) && page.total >= offset) total = page.total;
        else if (total !== null && total < offset) total = null;
        for (const vo of page.list) {
          if (!vo || !exactId(vo.voiceId)) continue;
          const id = String(vo.voiceId);
          if (loadedIds.has(id)) continue;
          loadedIds.add(id);
          const line = document.createElement('label');
          line.style.cssText =
            'display:flex;align-items:center;gap:6px;padding:3px 4px;font-size:11.5px;color:#d2d2dc;cursor:pointer;border-radius:4px;';
          const title = escHtml(voiceTitle(vo));
          line.innerHTML = `<input type="checkbox" value="${id}" style="accent-color:#e60026;flex-shrink:0;" /><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${title}">${title}</span>`;
          const input = line.querySelector('input');
          input.dataset.offset = String(pageOffset);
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
        templateBtn.textContent = allBox.checked ? '用已选标题制作封面（仅已加载单集）' : '用已选标题制作封面';
        vlist.querySelectorAll('input[type="checkbox"]').forEach((c) => {
          c.checked = allBox.checked || selected.has(c.value);
          c.disabled = allBox.checked;
        });
      };

      templateBtn.onclick = () => {
        if (!row.isConnected || !currentUser) return;
        const titles = Array.from(vlist.querySelectorAll('input:checked'), input => ({
          owner: String(currentUser.uid), vid, id: input.value, offset: Number(input.dataset.offset), podcast: v.voiceListName || vid,
          title: input.nextElementSibling.textContent.trim().replace(/[\r\n]+/g, ' '),
        })).filter(item => item.title);
        if (!titles.length) {
          pageStatus.textContent = '请先勾选要制作封面的单集。';
          return;
        }
        pageStatus.textContent = '';
        openEpisodeTemplates(titles);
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
    for (const composer of composers.values()) composer.reset();
    currentUser = null;
    if (bgUploadBtn.disabled) bgStatus.textContent = '正在刷新账号，请稍后确认背景状态。';
    if (avUploadBtn.disabled || avCheckBtn.disabled) avStatus.textContent = '正在刷新账号，请稍后确认头像状态。';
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
        if (backupOwner !== null) studio?.reset();
        backupOwner = owner;
        pendingPlaylists.clear();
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
