#!/usr/bin/env python3
"""将 GIF、APNG、动画 WebP 或透明静态 PNG/WebP 转为 WebP。

注：若使用 Chrome / Edge 扩展或油猴脚本，浏览器内已自带纯前端 GIF->WebP 转码器，无需运行本脚本。
本脚本供批量离线预处理、非 Chromium 浏览器用户或命令行自动化使用。

用法:
    # 头像规格 (240x240)
    python cli/make_animated_webp.py input.gif avatar.webp --size 240

    # 歌单封面规格 (480x480，偏上 25% 防人物切头)
    python cli/make_animated_webp.py input.gif cover.webp --size 480 --align 25

    # 保留背景图宽高比，长边输出 960 像素
    python cli/make_animated_webp.py background.apng background.webp --no-square --size 960

    # 批量转换整个文件夹
    python cli/make_animated_webp.py ./gifs ./outputs --size 480
"""

import argparse
import sys
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

try:
    from PIL import Image, ImageChops, ImageDraw
except ImportError:
    sys.stderr.write("缺少 Pillow，请先安装: python -m pip install pillow\n")
    sys.exit(1)


def apply_circle_mask(frame: Image.Image) -> Image.Image:
    w, h = frame.size
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    draw.ellipse((left, top, left + side - 1, top + side - 1), fill=255)
    out = frame.convert("RGBA")
    r, g, b, a = out.split()
    out.putalpha(ImageChops.darker(a, mask))
    return out


def load_frames(path: Path, aspect, size, align, max_frames, circle: bool = False, cover_frame: int = 0):
    frames, durations = [], []
    with Image.open(path) as im:
        if im.format not in ("GIF", "PNG", "WEBP"):
            raise ValueError("输入需为 GIF、APNG、动画 WebP 或带透明通道的 PNG/WebP")
        n = getattr(im, "n_frames", 1)
        # APNG 可另带一张供普通 PNG 阅读器显示的封面，不参与播放。
        first = 1 if im.format == "PNG" and im.info.get("default_image") else 0
        has_alpha = "A" in im.getbands() or "transparency" in im.info
        if n == 1 and not circle and not (im.format in ("PNG", "WEBP") and has_alpha):
            raise ValueError("静态输入需为带透明通道的 PNG 或 WebP（或启用 --circle 圆形透明裁切）")
        loop = im.info.get("loop", 0)
        if im.format == "GIF":
            # GIF 记录首轮之后的重复次数，WebP 记录总播放次数。
            if "loop" not in im.info:
                loop = 1
            elif loop > 0:
                loop = min(65535, loop + 1)
        if loop > 65535:
            raise ValueError("源动画循环次数超出 WebP 可表示的范围")
        box, output_size = geometry(im.size, aspect, size, align)
        if max(output_size) > 16383:
            raise ValueError("WebP 输出长边最多 16383 像素，请调小 --size")
        count = n - first
        if cover_frame > count:
            raise ValueError(f"--cover-frame {cover_frame} 超出动画总帧数 {count}")
        # 帧数上限包含封面。单帧导出时直接取用户选定的那一帧。
        insert_cover = cover_frame > 1 and max_frames != 1
        keep = min(max_frames - int(insert_cover), count) if max_frames else count
        # 只保留抽中的缩放帧。跳过的帧仍须解码以合成后续画面并累计时长。
        elapsed = 0.0
        cover_img = None
        for i in range(count):
            im.seek(first + i)
            im.load()  # WebP 在 load 后才报告当前帧时长。
            need_keep = i == len(frames) * count // keep
            need_cover = cover_frame > 1 and (i + 1) == cover_frame
            if need_keep or need_cover:
                rendered = im.convert("RGBA").resize(output_size, Image.LANCZOS, box=box)
                if circle:
                    rendered = apply_circle_mask(rendered)
                if need_cover:
                    cover_img = rendered.copy()
                if need_keep:
                    frames.append(rendered)
                    durations.append(0)
            next_elapsed = elapsed + im.info.get("duration", 100)
            durations[-1] += round(next_elapsed) - round(elapsed)
            elapsed = next_elapsed
        if cover_img is not None:
            if insert_cover:
                frames.insert(0, cover_img)
                durations.insert(0, 16)
            else:
                frames[0] = cover_img
        return im.size, count, frames, durations, loop


def parse_aspect(value: str):
    try:
        w, h = (int(part) for part in value.split(":"))
        if w > 0 and h > 0:
            return w, h
    except ValueError:
        pass
    raise argparse.ArgumentTypeError("宽高比格式为两个正整数，如 16:9")


def geometry(source_size, aspect, size, align):
    w, h = source_size
    rw, rh = aspect or source_size
    cw, ch = w, h
    if w * rh > h * rw:
        cw = max(1, round(h * rw / rh))
    else:
        ch = max(1, round(w * rh / rw))
    left, top = round((w - cw) * align / 100), round((h - ch) * align / 100)
    output = (cw, ch)
    if size:
        longest = max(rw, rh)
        output = (max(1, round(size * rw / longest)), max(1, round(size * rh / longest)))
    return (left, top, left + cw, top + ch), output


def convert_one(
    src: Path, dst: Path, size: int, align: int, quality: int, method: int,
    max_frames: int, max_kb: int, aspect=(1, 1), circle: bool = False, cover_frame: int = 0
) -> int:
    orig_size, count, out_frames, durations, loop = load_frames(
        src, aspect, size, align, max_frames, circle=circle, cover_frame=cover_frame
    )
    first_source = 1 if cover_frame > 1 and len(out_frames) > 1 else 0
    source_ms = sum(durations[first_source:])
    print(f"[源图] {src.name}  尺寸={orig_size[0]}x{orig_size[1]}  帧数={count}  总时长={source_ms}ms")
    if len(out_frames) - first_source < count:
        print(f"  -> 抽帧后保留 {len(out_frames) - first_source} 帧原画面")

    qualities = [quality] + [q for q in (78, 70, 62, 54) if q < quality]
    kb = 0.0
    used_q = quality
    for q in qualities:
        used_q = q
        encoded = BytesIO()
        out_frames[0].save(
            encoded,
            "WEBP",
            save_all=True,
            append_images=out_frames[1:],
            duration=durations,
            loop=loop,
            quality=q,
            method=method,
        )
        kb = encoded.tell() / 1024.0
        if kb <= max_kb:
            break

    encoded.seek(0)
    with Image.open(encoded) as result:
        nframes = result.n_frames
    print(
        f"[输出] {dst.name}  尺寸={out_frames[0].size[0]}x{out_frames[0].size[1]}  "
        f"quality={used_q}  体积={kb:.1f} KB  帧数={nframes}"
    )
    if len(out_frames) > 1 and nframes <= 1:
        sys.stderr.write("  -> 错误: 转码后仅余一帧，请调整裁切范围或输出尺寸\n")
        return 2
    if kb > max_kb:
        sys.stderr.write(f"  -> 错误: 体积 {kb:.1f} KB > {max_kb} KB，请调小 --size 或设置 --max-frames\n")
        return 3
    dst.parent.mkdir(parents=True, exist_ok=True)
    temp = NamedTemporaryFile(dir=dst.parent, delete=False)
    try:
        with temp:
            temp.write(encoded.getbuffer())
        Path(temp.name).replace(dst)
    finally:
        Path(temp.name).unlink(missing_ok=True)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="将 GIF、APNG、动画 WebP 或透明 PNG/WebP 转为 WebP")
    ap.add_argument("src", help="输入文件或目录")
    ap.add_argument("dst", help="输出 .webp 文件或目录")
    ap.add_argument("--size", type=int, default=480, help="输出长边像素数，默认 480；0 保持裁切后的尺寸")
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--no-square", action="store_true", help="保留原宽高比和完整画面")
    mode.add_argument("--aspect", type=parse_aspect, default=(1, 1), help="按宽:高裁切，如 16:9（默认 1:1）")
    ap.add_argument("--align", type=int, default=50, help="长方形裁切位置百分比 0-100（默认 50 居中，25 偏上防切头）")
    ap.add_argument("--quality", type=int, default=80, help="起始 WebP 质量 1-100（默认 80）")
    ap.add_argument("--method", type=int, default=4, help="WebP 压缩等级 0-6（默认 4）")
    ap.add_argument("--max-frames", type=int, default=0, help="输出总帧数上限（含封面），0 不抽帧，1 仅导出所选封面或首帧")
    ap.add_argument("--max-kb", type=int, default=4800, help="体积上限 KB（默认 4800 < 5MB）")
    ap.add_argument("--circle", action="store_true", help="圆形透明裁切（将四角裁为透明，防部分客户端露出四个白角）")
    ap.add_argument("--cover-frame", type=int, default=0, help="将指定帧（1-based，如 15）以 16ms 插入到第 0 帧，优化评论区静态展示")
    args = ap.parse_args()
    if not 0 <= args.size <= 16383 or args.max_frames < 0 or args.max_kb <= 0 or args.cover_frame < 0:
        ap.error("尺寸范围为 0–16383，帧数与封面帧序号必须非负，体积上限必须大于零")
    if not 0 <= args.align <= 100 or not 1 <= args.quality <= 100 or not 0 <= args.method <= 6:
        ap.error("align 范围为 0–100，quality 范围为 1–100，method 范围为 0–6")

    src_path, dst_path = Path(args.src), Path(args.dst)
    if not src_path.exists():
        sys.stderr.write(f"输入不存在: {src_path}\n")
        return 1

    if src_path.is_dir():
        extensions = {".gif", ".png", ".apng", ".webp"}
        sources = sorted(p for p in src_path.iterdir() if p.is_file() and p.suffix.lower() in extensions)
        if not sources:
            sys.stderr.write(f"目录内未找到 GIF、PNG、APNG 或 WebP: {src_path}\n")
            return 1
        jobs = [(p, dst_path / f"{p.stem}.webp") for p in sources]
    else:
        if dst_path.is_dir() or dst_path.suffix.lower() != ".webp":
            dst_path = dst_path / f"{src_path.stem}.webp"
        jobs = [(src_path, dst_path)]
    destinations = {dst.resolve() for _, dst in jobs}
    if len(destinations) != len(jobs) or destinations.intersection(src.resolve() for src, _ in jobs):
        ap.error("输出与输入文件或其他输出重名，请调整目录或文件名")
    status = 0
    for src, dst in jobs:
        try:
            code = convert_one(
                src, dst, args.size, args.align, args.quality, args.method,
                args.max_frames, args.max_kb, None if args.no_square else args.aspect,
                circle=args.circle, cover_frame=args.cover_frame,
            )
        except (OSError, ValueError, SyntaxError, EOFError, Image.DecompressionBombError) as exc:
            sys.stderr.write(f"{src.name}: {exc}\n")
            code = 2
        status = max(status, code)
    return status


if __name__ == "__main__":
    sys.exit(main())
