#!/usr/bin/env python3
"""可选命令行工具：GIF / 动图 -> 1:1 动画 WebP（同时兼容动态头像与歌单动态封面）。

注：若使用 Chrome / Edge 扩展或油猴脚本，浏览器内已自带纯前端 GIF->WebP 转码器，无需运行本脚本。
本脚本供批量离线预处理、非 Chromium 浏览器用户或命令行自动化使用。

用法:
    # 头像规格 (240x240)
    python cli/make_animated_webp.py input.gif avatar.webp --size 240

    # 歌单封面规格 (480x480，偏上 25% 防人物切头)
    python cli/make_animated_webp.py input.gif cover.webp --size 480 --align 25

    # 批量转换整个文件夹
    python cli/make_animated_webp.py ./gifs ./outputs --size 480
"""

import argparse
import struct
import sys
from collections import Counter
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.stderr.write("缺少 Pillow，请先安装: python -m pip install pillow\n")
    sys.exit(1)


def load_frames(path: Path):
    im = Image.open(path)
    n = getattr(im, "n_frames", 1)
    frames, durations = [], []
    for i in range(n):
        im.seek(i)
        frames.append(im.convert("RGBA"))
        durations.append(im.info.get("duration", 100) or 100)
    loop = im.info.get("loop", 0)
    return im.size, frames, durations, loop


def crop_square(frame: Image.Image, target_size: int, align_percent: int) -> Image.Image:
    w, h = frame.size
    side = min(w, h)
    ratio = min(1.0, max(0.0, align_percent / 100.0))
    left = round((w - side) * ratio)
    top = round((h - side) * ratio)
    sq = frame.crop((left, top, left + side, top + side))
    if target_size and target_size > 0 and side != target_size:
        sq = sq.resize((target_size, target_size), Image.LANCZOS)
    return sq


def webp_chunks(path: Path):
    data = path.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError(f"不是合法的 RIFF/WEBP 文件: head={data[:12]!r}")
    i, out = 12, []
    while i + 8 <= len(data):
        cid = data[i : i + 4].decode("latin1")
        size = struct.unpack("<I", data[i + 4 : i + 8])[0]
        out.append((cid, size))
        i += 8 + size + (size & 1)
    return out


def convert_one(
    src: Path, dst: Path, size: int, align: int, quality: int, method: int, max_frames: int, max_kb: int
) -> int:
    orig_size, frames, durations, loop = load_frames(src)
    print(f"[源图] {src.name}  尺寸={orig_size[0]}x{orig_size[1]}  帧数={len(frames)}  总时长={sum(durations)}ms")
    if len(frames) <= 1:
        sys.stderr.write(f"  -> 错误: {src.name} 只有 {len(frames)} 帧（静态图）\n")
        return 2

    if max_frames and len(frames) > max_frames:
        step = max(1, len(frames) // max_frames)
        keep = list(range(0, len(frames), step))[:max_frames]
        frames = [frames[i] for i in keep]
        durations = [durations[i] * step for i in keep]
        print(f"  -> 抽帧后保留 {len(frames)} 帧")

    out_frames = [crop_square(f, size, align) for f in frames]
    dst.parent.mkdir(parents=True, exist_ok=True)

    qualities = [quality] + [q for q in (78, 70, 62, 54) if q < quality]
    kb = 0.0
    used_q = quality
    for q in qualities:
        used_q = q
        out_frames[0].save(
            dst,
            "WEBP",
            save_all=True,
            append_images=out_frames[1:],
            duration=durations,
            loop=loop,
            quality=q,
            method=method,
        )
        kb = dst.stat().st_size / 1024.0
        if kb <= max_kb:
            break

    chunks = Counter(c[0] for c in webp_chunks(dst))
    nframes = chunks.get("ANMF", 0)
    print(
        f"[输出] {dst.name}  尺寸={out_frames[0].size[0]}x{out_frames[0].size[1]}  "
        f"quality={used_q}  体积={kb:.1f} KB  动画帧(ANMF)={nframes}"
    )
    if nframes <= 1 or chunks.get("ANIM", 0) < 1:
        sys.stderr.write("  -> 错误: 输出缺少 ANIM/ANMF 动画块\n")
        return 2
    if kb > max_kb:
        sys.stderr.write(f"  -> 错误: 体积 {kb:.1f} KB > {max_kb} KB，请调小 --size 或设置 --max-frames\n")
        return 3
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="GIF -> 网易云动态头像/歌单封面动画 WebP 批量转码工具")
    ap.add_argument("src", help="输入 GIF 文件或目录")
    ap.add_argument("dst", help="输出 .webp 文件或目录")
    ap.add_argument("--size", type=int, default=480, help="正方形边长（头像建议 240，歌单建议 480，0 为保持原短边）")
    ap.add_argument("--align", type=int, default=50, help="长方形裁切位置百分比 0-100（默认 50 居中，25 偏上防切头）")
    ap.add_argument("--quality", type=int, default=80, help="起始 WebP 质量 1-100（默认 80）")
    ap.add_argument("--method", type=int, default=4, help="WebP 压缩等级 0-6（默认 4）")
    ap.add_argument("--max-frames", type=int, default=0, help="最大保留帧数，0 为不抽帧")
    ap.add_argument("--max-kb", type=int, default=4800, help="体积上限 KB（默认 4800 < 5MB）")
    args = ap.parse_args()

    src_path, dst_path = Path(args.src), Path(args.dst)
    if not src_path.exists():
        sys.stderr.write(f"输入不存在: {src_path}\n")
        return 1

    if src_path.is_dir():
        gifs = sorted({*src_path.glob("*.gif"), *src_path.glob("*.GIF")})
        if not gifs:
            sys.stderr.write(f"目录内未找到 .gif 文件: {src_path}\n")
            return 1
        rc = 0
        for g in gifs:
            r = convert_one(
                g, dst_path / f"{g.stem}.webp", args.size, args.align, args.quality, args.method, args.max_frames, args.max_kb
            )
            if r != 0:
                rc = r
        return rc

    if dst_path.suffix.lower() != ".webp":
        dst_path = dst_path / f"{src_path.stem}.webp"
    return convert_one(
        src_path, dst_path, args.size, args.align, args.quality, args.method, args.max_frames, args.max_kb
    )


if __name__ == "__main__":
    sys.exit(main())
