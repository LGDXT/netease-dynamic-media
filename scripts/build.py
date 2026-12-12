#!/usr/bin/env python3
"""从同一份 extension/ 源码构建两种可分发产物：
1. dist/netease-dynamic-media.user.js                —— Tampermonkey / Violentmonkey / ScriptCat / Stay / Via 油猴单文件脚本
2. dist/netease-dynamic-media-extension-v<ver>.zip   —— Chrome / Edge / 狐猴 / Kiwi Manifest V3 扩展包
"""

import json
import shutil
from uuid import uuid4
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"

USERSCRIPT_HEADER_TPL = """// ==UserScript==
// @name         网易云动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面）
// @namespace    https://github.com/LGDXT/netease-dynamic-media
// @version      {version}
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

"""


def main() -> None:
    manifest = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    core_js = (EXT_DIR / "core.js").read_text(encoding="utf-8")
    gif_js = (EXT_DIR / "gifenc.js").read_text(encoding="utf-8")
    license_text = (ROOT / "LICENSE").read_text(encoding="utf-8")

    DIST_DIR.mkdir(parents=True, exist_ok=True)

    userscript_path = DIST_DIR / "netease-dynamic-media.user.js"
    zip_path = DIST_DIR / f"netease-dynamic-media-extension-v{version}.zip"
    assets = {"manifest.json", manifest["background"]["service_worker"]}
    assets.update(manifest["icons"].values())
    assets.update(manifest["action"]["default_icon"].values())
    for script in manifest["content_scripts"]:
        assets.update(script.get("js", []))
        assets.update(script.get("css", []))

    # 先完整生成两个文件，再逐个原子替换同版产物，保留其他版本。
    # Windows 下让产物继承 dist 的访问权限，供浏览器及其他本地进程读取。
    directory = DIST_DIR / (".build-" + uuid4().hex)
    directory.mkdir()
    script = directory / userscript_path.name
    archive = directory / zip_path.name
    backup = directory / "previous.zip"
    retain_backup = False
    try:
        header = USERSCRIPT_HEADER_TPL.format(version=version)
        notice = "\n".join("// " + line if line else "//" for line in license_text.splitlines())
        script.write_bytes((header + notice + "\n\n" + gif_js + "\n" + core_js).encode("utf-8"))
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("netease-dynamic-media-extension/LICENSE", license_text)
            for name in sorted(assets):
                zf.write(EXT_DIR / name, f"netease-dynamic-media-extension/{name}")
        had_archive = zip_path.exists()
        if had_archive:
            shutil.copy2(zip_path, backup)
        archive.replace(zip_path)
        try:
            script.replace(userscript_path)
        except OSError:
            # 油猴脚本可能正被占用。回退这一轮已替换的 ZIP，避免两个产物版本错配。
            if had_archive:
                retain_backup = True
                backup.replace(zip_path)
                retain_backup = False
            else:
                zip_path.unlink(missing_ok=True)
            raise
    finally:
        archive.unlink(missing_ok=True)
        script.unlink(missing_ok=True)
        if not retain_backup:
            backup.unlink(missing_ok=True)
            directory.rmdir()

    print(f"[OK] Userscript: {userscript_path} ({userscript_path.stat().st_size} bytes)")
    print(f"[OK] Extension ZIP: {zip_path} ({zip_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
