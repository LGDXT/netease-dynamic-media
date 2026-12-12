"""Offline checks for release packaging and upload destination restrictions."""

import io
import json
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch
from urllib.error import HTTPError
from zipfile import ZipFile

from cli import upload_nos
from scripts import build


class DistributionTests(unittest.TestCase):
    def test_locked_userscript_rolls_back_archive(self):
        with tempfile.TemporaryDirectory() as temp:
            dist = Path(temp)
            version = json.loads((build.EXT_DIR / "manifest.json").read_text(encoding="utf8"))["version"]
            archive = dist / f"netease-dynamic-media-extension-v{version}.zip"
            script = dist / "netease-dynamic-media.user.js"
            script.write_bytes(b"previous script")
            replace = Path.replace

            def locked_script(source, target):
                if target == script:
                    raise PermissionError("userscript locked")
                return replace(source, target)

            for had_archive in (False, True):
                with self.subTest(had_archive=had_archive), patch.object(build, "DIST_DIR", dist), \
                        patch.object(Path, "replace", locked_script):
                    if had_archive:
                        archive.write_bytes(b"previous zip")
                    with self.assertRaisesRegex(PermissionError, "userscript locked"):
                        build.main()
                    self.assertEqual(script.read_bytes(), b"previous script")
                    self.assertEqual(archive.exists(), had_archive)
                    if had_archive:
                        self.assertEqual(archive.read_bytes(), b"previous zip")
                    self.assertFalse(list(dist.glob(".build-*")))

    def test_packaged_files_and_failed_rebuild(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            ext, dist = root / "extension", root / "dist"
            shutil.copytree(build.EXT_DIR, ext)
            (ext / "editor-backup.tmp").write_text("local only")
            dist.mkdir()
            old = dist / "netease-dynamic-media-extension-v1.1.0.zip"
            old.write_bytes(b"old version")
            with patch.multiple(build, EXT_DIR=ext, DIST_DIR=dist), redirect_stdout(io.StringIO()):
                build.main()
                version = json.loads((ext / "manifest.json").read_text(encoding="utf8"))["version"]
                archive = dist / f"netease-dynamic-media-extension-v{version}.zip"
                script = dist / "netease-dynamic-media.user.js"
                with ZipFile(archive) as zf:
                    self.assertIsNone(zf.testzip())
                    names = [name.split("/", 1)[1] for name in zf.namelist()]
                    self.assertIn("LICENSE", names)
                    self.assertIn("gifenc.js", names)
                    self.assertNotIn("editor-backup.tmp", names)
                    for name in names:
                        if name != "LICENSE":
                            self.assertEqual(zf.read(f"netease-dynamic-media-extension/{name}"), (ext / name).read_bytes())
                original_script, original_zip = script.read_bytes(), archive.read_bytes()
                self.assertIn(b"Copyright (c) 2026 yuan-dev39", original_script)
                self.assertIn((ext / "gifenc.js").read_text(encoding="utf8"), script.read_text(encoding="utf8"))
                self.assertTrue(script.read_text(encoding="utf8").endswith((ext / "core.js").read_text(encoding="utf8")))
                (ext / "icons" / "icon48.png").unlink()
                with self.assertRaises(FileNotFoundError):
                    build.main()
                self.assertEqual(script.read_bytes(), original_script)
                self.assertEqual(archive.read_bytes(), original_zip)
                self.assertEqual(old.read_bytes(), b"old version")


class UploadDestinationTests(unittest.TestCase):
    def test_only_nos_nodes_are_selected(self):
        for candidates, expected in [
            (["https://example.org", "http://nosup-hz2.127.net/"], "https://nosup-hz2.127.net"),
            (["https://example.org"], upload_nos.DEFAULT_HOST),
            ([], upload_nos.DEFAULT_HOST),
        ]:
            opener = Mock()
            opener.open.return_value = io.BytesIO(json.dumps({"upload": candidates}).encode())
            with self.subTest(candidates=candidates), redirect_stdout(io.StringIO()):
                self.assertEqual(upload_nos.discover_host(opener), expected)

    def test_upload_redirects_disabled(self):
        handler = upload_nos.NoRedirect()
        for code in (301, 302, 303, 307, 308):
            with self.subTest(code=code):
                self.assertIsNone(handler.redirect_request(None, None, code, "", {}, "https://example.org"))

    def test_error_output_keeps_token_private(self):
        marker = "unit-test-private-token"
        response = HTTPError(upload_nos.DEFAULT_HOST, 403, "", {}, io.BytesIO(marker.encode()))
        opener = Mock()
        opener.open.side_effect = [io.BytesIO(b"{}"), response]
        with tempfile.TemporaryDirectory() as temp:
            image = Path(temp) / "test.gif"
            image.write_bytes(b"GIF89a")
            arguments = ["upload_nos.py", "-", "image/123", str(image)]
            output = io.StringIO()
            with patch.object(sys, "argv", arguments), patch.object(sys, "stdin", io.StringIO(marker)), \
                    patch.object(upload_nos.urllib.request, "build_opener", return_value=opener), \
                    redirect_stdout(output), redirect_stderr(output):
                self.assertEqual(upload_nos.main(), 2)
            self.assertIn("403", output.getvalue())
            self.assertNotIn(marker, output.getvalue())
