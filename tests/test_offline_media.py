import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image


CLI = Path(__file__).resolve().parents[1] / "cli" / "make_animated_webp.py"


class OfflineMediaTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.frames = [Image.new("RGBA", (48, 32), color)
                       for color in ("red", "green", "blue", "yellow", "purple")]

    def run_cli(self, *args, expected=0):
        result = subprocess.run(
            [sys.executable, str(CLI), *map(str, args)], cwd=self.root,
            env={**os.environ, "PYTHONIOENCODING": "utf-8"}, capture_output=True, encoding="utf-8"
        )
        self.assertEqual(result.returncode, expected, result.stderr + result.stdout)
        self.assertNotIn("Traceback", result.stderr)
        return result

    def test_gif_sampling_timing_and_repeat_count(self):
        for repeats, plays in ((None, 1), (0, 0), (2, 3)):
            with self.subTest(repeats=repeats):
                options = {} if repeats is None else {"loop": repeats}
                self.frames[0].save(self.root / "in.gif", save_all=True, append_images=self.frames[1:],
                                    duration=[30, 70, 20, 90, 40], **options)
                self.run_cli("in.gif", "out.webp", "--no-square", "--size", "0", "--max-frames", "2")
                with Image.open(self.root / "out.webp") as result:
                    self.assertEqual((result.size, result.n_frames, result.info["loop"]), ((48, 32), 2, plays))
                    for index, expected in enumerate([100, 150]):
                        result.seek(index)
                        result.load()
                        self.assertEqual(result.info["duration"], expected)

    def test_apng_poster_excluded_alpha_and_webp_round_trip(self):
        for frame in self.frames:
            frame.paste((0, 0, 0, 0), (2, 2, 18, 18))
        self.frames[0].save(self.root / "in.apng", format="PNG", save_all=True,
                            default_image=True, append_images=self.frames[1:],
                            duration=[50, 60, 70, 80], loop=3)
        self.run_cli("in.apng", "first.webp", "--no-square", "--size", "0")
        self.run_cli("first.webp", "second.webp", "--aspect", "3:2", "--size", "48")
        for name in ("first.webp", "second.webp"):
            with Image.open(self.root / name) as result:
                self.assertEqual((result.n_frames, result.info["loop"], result.size), (4, 3, (48, 32)))
                for index, duration in enumerate([50, 60, 70, 80]):
                    result.seek(index)
                    self.assertEqual(result.convert("RGBA").getpixel((8, 8))[3], 0)
                    self.assertEqual(result.info["duration"], duration)
                result.seek(0)
                r, g, b, _ = result.convert("RGBA").getpixel((40, 22))
                self.assertGreater(g, max(r, b))

    def test_static_crop_alignment_and_palette_transparency(self):
        im = Image.new("P", (64, 32), 1)
        im.putpalette([0, 0, 0, 255, 0, 0] + [0] * 762)
        im.paste(0, (0, 0, 32, 32))
        im.save(self.root / "alpha.png", transparency=0)
        for align, alpha in ((0, 0), (100, 255)):
            self.run_cli("alpha.png", "out.webp", "--align", align, "--size", "24",
                         "--quality", "71", "--method", "0")
            with Image.open(self.root / "out.webp") as result:
                self.assertEqual((result.n_frames, result.size), (1, (24, 24)))
                self.assertEqual(result.convert("RGBA").getpixel((12, 12))[3], alpha)
        self.run_cli("alpha.png", "copy.webp", "--no-square", "--size", "0")
        self.run_cli("copy.webp", "copy-dir", "--no-square", "--size", "0")
        self.assertTrue((self.root / "copy-dir" / "copy.webp").is_file())

    def test_failure_preserves_destination_and_batch_continues(self):
        batch = self.root / "batch"
        batch.mkdir()
        (batch / "bad.gif").write_bytes(b"GIF")
        self.frames[0].convert("RGB").save(batch / "opaque.png")
        self.frames[0].save(batch / "valid.png")
        self.run_cli(batch, "out", "--size", "24", expected=2)
        self.assertEqual([p.name for p in (self.root / "out").iterdir()], ["valid.webp"])
        previous = self.root / "existing.webp"
        previous.write_bytes(b"previous")
        noise = Image.effect_noise((256, 256), 100).convert("RGBA")
        noise.save(self.root / "noise.png")
        self.run_cli("noise.png", previous, "--size", "0", "--max-kb", "1", expected=3)
        self.assertEqual(previous.read_bytes(), b"previous")
        self.frames[0].save(batch / "valid.webp")
        self.run_cli(batch, "collisions", expected=2)
        self.assertFalse((self.root / "collisions").exists())
        self.run_cli(batch / "valid.webp", batch / "valid.webp", expected=2)

    def test_circle_mask_and_cover_frame_insertion(self):
        colors = [(220, 30, 30, 255), (30, 200, 30, 255), (30, 60, 230, 255)]
        src_frames = [Image.new("RGBA", (64, 64), c) for c in colors]
        src = self.root / "three.gif"
        src_frames[0].save(src, save_all=True, append_images=src_frames[1:], duration=[100, 120, 140], loop=0)

        out = self.root / "circle_cover.webp"
        self.run_cli("three.gif", "circle_cover.webp", "--size", "64", "--circle", "--cover-frame", "3")
        with Image.open(out) as im:
            self.assertEqual(im.n_frames, 4)
            im.seek(0)
            im.load()
            f0 = im.convert("RGBA")
            self.assertEqual(im.info.get("duration"), 16)
            # Corner pixel must be fully transparent, center pixel must match frame 3 (blue).
            self.assertEqual(f0.getpixel((0, 0))[3], 0)
            self.assertEqual(f0.getpixel((63, 63))[3], 0)
            center = f0.getpixel((32, 32))
            self.assertEqual(center[3], 255)
            self.assertGreater(center[2], 180)
            self.assertLess(center[0], 80)

    def test_cover_included_in_total_frame_limit(self):
        self.frames[0].save(self.root / "in.gif", save_all=True, append_images=self.frames[1:], duration=80)
        for limit in (1, 2, 3, 6):
            with self.subTest(limit=limit):
                result = self.run_cli("in.gif", "out.webp", "--size", "0",
                                      "--max-frames", limit, "--cover-frame", "3")
                self.assertIn("总时长=400ms", result.stdout)
                with Image.open(self.root / "out.webp") as output:
                    self.assertEqual(output.n_frames, limit)
                    self.assertGreater(output.convert("RGB").getpixel((16, 16))[2], 180)
                    if limit > 1:
                        self.assertEqual(output.info["duration"], 16)
                        source_ms = 0
                        for index in range(1, output.n_frames):
                            output.seek(index)
                            output.load()
                            source_ms += output.info["duration"]
                        self.assertEqual(source_ms, 400)

    def test_invalid_arguments_and_missing_inputs(self):
        for args in (("--size", "16384"), ("--max-frames", "-1"), ("--max-kb", "0"),
                     ("--align", "101"), ("--quality", "0"), ("--method", "7"),
                     ("--aspect", "0:1"), ("--aspect", "1:2", "--no-square")):
            with self.subTest(args=args):
                self.run_cli("missing.png", "out.webp", *args, expected=2)
        self.run_cli("missing.png", "out.webp", expected=1)
        self.run_cli(".", "out", expected=1)


if __name__ == "__main__":
    unittest.main()
