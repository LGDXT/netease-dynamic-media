#!/usr/bin/env python3
"""从同一份 extension/ 源码构建两种可分发产物：
1. dist/netease-dynamic-media.user.js                —— Tampermonkey / Violentmonkey / ScriptCat 油猴单文件脚本（亦支持 F12 Console 直接粘贴）
2. dist/netease-dynamic-media-extension-v<ver>.zip   —— Chrome / Edge Manifest V3 开发者模式开箱即用扩展包
"""

import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"

USERSCRIPT_HEADER_TPL = """// ==UserScript==
// @name         网易云动态头像 & 歌单封面助手
// @namespace    https://github.com/LGDXT/netease-dynamic-media
// @version      {version}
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

    # 2. 构建 Chrome/Edge MV3 扩展压缩包（解压即加载目录）
    zip_path = DIST_DIR / f"netease-dynamic-media-extension-v{version}.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file in sorted(EXT_DIR.rglob("*")):
            if file.is_file():
                arcname = f"netease-dynamic-media-extension/{file.relative_to(EXT_DIR).as_posix()}"
                zf.write(file, arcname)
    print(f"[OK] Extension ZIP: {zip_path} ({zip_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
