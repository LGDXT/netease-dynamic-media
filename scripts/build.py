#!/usr/bin/env python3
"""从同一份 extension/ 源码构建两种可分发产物：
1. dist/netease-dynamic-media.user.js                —— Tampermonkey / Violentmonkey / ScriptCat / Stay / Via 油猴单文件脚本
2. dist/netease-dynamic-media-extension-v<ver>.zip   —— Chrome / Edge / 狐猴 / Kiwi Manifest V3 扩展包
"""

import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"

USERSCRIPT_HEADER_TPL = """// ==UserScript==
// @name         网易云动态图助手（头像 / 歌单封面 / 主页背景 / 播客封面）
// @namespace    https://github.com/LGDXT/netease-dynamic-media
// @version      {version}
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

"""


def main() -> None:
    manifest = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    core_js = (EXT_DIR / "core.js").read_text(encoding="utf-8")

    DIST_DIR.mkdir(parents=True, exist_ok=True)

    # 1. 构建油猴单文件脚本
    userscript_path = DIST_DIR / "netease-dynamic-media.user.js"
    header = USERSCRIPT_HEADER_TPL.format(version=version)
    userscript_path.write_text(header + core_js, encoding="utf-8")
    print(f"[OK] Userscript: {userscript_path} ({userscript_path.stat().st_size} bytes)")

    # 2. 构建 Chrome/Edge MV3 扩展压缩包（清理旧版本 zip，仅保留当前版本）
    for old_zip in DIST_DIR.glob("netease-dynamic-media-extension-v*.zip"):
        old_zip.unlink()

    zip_path = DIST_DIR / f"netease-dynamic-media-extension-v{version}.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file in sorted(EXT_DIR.rglob("*")):
            if file.is_file():
                arcname = f"netease-dynamic-media-extension/{file.relative_to(EXT_DIR).as_posix()}"
                zf.write(file, arcname)
    print(f"[OK] Extension ZIP: {zip_path} ({zip_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
