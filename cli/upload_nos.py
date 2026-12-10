#!/usr/bin/env python3
"""模式 B 备用：本地直传动画 WebP / GIF 到网易云 NOS（跳过 /upload/img/op 裁切）。

仅当极端网络/扩展环境拦截浏览器对 nosup-hz1.127.net 的跨域 POST 时使用。
上传完成后脚本会同时输出「绑定动态头像」与「绑定歌单动态封面」两套 Console 单行命令。

用法:
    python cli/upload_nos.py - <objectKey> <file.webp> [docId]
    使用 - 后单独输入上传令牌，可避免令牌进入命令历史。兼容旧版位置参数。
"""

import getpass
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DEFAULT_HOST = "https://nosup-hz1.127.net"
BUCKET = "yyimgs"
RISK_KEY = "bd5d2f973ef74cd2a61325a412ae54d9"
MAX_BYTES = 5 * 1024 * 1024
NODE_NAME = re.compile(r"(?:https?://)?(nosup(?:-[a-z0-9]+)*\.127\.net)/?", re.I | re.ASCII)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def discover_host(opener, bucket: str = BUCKET) -> str:
    try:
        with opener.open(
            f"https://wanproxy.127.net/lbs?version=1.0&bucketname={bucket}", timeout=15
        ) as r:
            j = json.loads(r.read().decode("utf-8", "replace"))
        nodes = j.get("upload") if isinstance(j, dict) else None
        for cand in nodes if isinstance(nodes, list) else []:
            match = NODE_NAME.fullmatch(str(cand).strip())
            if match:
                host = f"https://{match[1].lower()}"
                print("LBS 选择上传节点:", host)
                return host
    except (OSError, ValueError):
        print(f"LBS 查询失败，回退默认节点 {DEFAULT_HOST}")
    return DEFAULT_HOST


def main() -> int:
    if len(sys.argv) not in (4, 5):
        sys.stderr.write(__doc__ or "")
        return 1

    token, object_key, file_path = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    doc_id = sys.argv[4] if len(sys.argv) > 4 else object_key.split("/")[-1]

    if not re.fullmatch(r"[0-9]+", doc_id):
        sys.stderr.write("错误: 请提供十进制数字 docId\n")
        return 1
    if any(part in ("", ".", "..") for part in object_key.split("/")):
        sys.stderr.write("错误: 对象路径无效\n")
        return 1
    try:
        with file_path.open("rb") as image:
            data = image.read(MAX_BYTES + 1)
    except OSError:
        sys.stderr.write("错误: 无法读取指定文件\n")
        return 1
    head = data[:12]
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        ctype = "image/webp"
    elif head[:3] == b"GIF":
        ctype = "image/gif"
    elif head[:8] == b"\x89PNG\r\n\x1a\n":
        ctype = "image/png"
    elif head[:2] == b"\xff\xd8":
        ctype = "image/jpeg"
    else:
        ctype = "application/octet-stream"

    print(f"本地文件: {file_path}  大小={len(data)} bytes ({len(data)/1024:.1f} KB)  Content-Type={ctype}")
    if len(data) > MAX_BYTES:
        sys.stderr.write("错误: 文件超过 5MB 硬限制，请先压缩\n")
        return 1

    if token == "-":
        try:
            token = getpass.getpass("请输入上传令牌: ") if sys.stdin.isatty() else sys.stdin.readline().strip()
        except EOFError:
            token = ""
    if not token or not token.isascii() or not token.isprintable():
        sys.stderr.write("错误: 需要有效的上传令牌\n")
        return 1
    opener = urllib.request.build_opener(NoRedirect())
    host = discover_host(opener)
    url = f"{host}/{BUCKET}/{urllib.parse.quote(object_key)}?offset=0&complete=true&version=1.0"
    req = urllib.request.Request(url, data=data, method="POST")
    req.add_unredirected_header("x-nos-token", token)
    req.add_header("Content-Type", ctype)
    req.add_header("Content-Length", str(len(data)))

    try:
        with opener.open(req, timeout=120) as resp:
            print("HTTP", resp.status)
            print(f"\n[OK] NOS 直传完成 (docId={doc_id})！回浏览器 Console 按用途任选其一执行：\n")
            print("【A. 设为动态头像】:")
            print(
                f"const t = await new Promise(r => WM.getToken('{RISK_KEY}', r)); "
                f"await (await fetch('/api/user/avatar/upload/v1', {{method:'POST', credentials:'include', "
                f"headers:{{'Content-Type':'application/x-www-form-urlencoded'}}, "
                f"body:new URLSearchParams({{imgid:'{doc_id}', checkToken:t}}).toString()}})).json();\n"
            )
            print("【B. 设为指定歌单动态封面】（把 <歌单ID> 替换为纯数字 ID）:")
            print(
                f"await (await fetch('/api/playlist/cover/update', {{method:'POST', credentials:'include', "
                f"headers:{{'Content-Type':'application/x-www-form-urlencoded'}}, "
                f"body:new URLSearchParams({{id:'<歌单ID>', coverImgId:'{doc_id}'}}).toString()}})).json();\n"
            )
            print("【C. 设为个人主页动态背景图】:")
            print(
                f"const t = await new Promise(r => WM.getToken('{RISK_KEY}', r)); "
                f"await (await fetch('/api/user/background/upload/v1', {{method:'POST', credentials:'include', "
                f"headers:{{'Content-Type':'application/x-www-form-urlencoded'}}, "
                f"body:new URLSearchParams({{imgid:'{doc_id}', checkToken:t}}).toString()}})).json();\n"
            )
            print("【D. 设为指定播客合集动态封面】（把 <播客ID> 替换为纯数字 voiceListId）:")
            print(
                f"await (await fetch('/api/content/voicelist/cover/upload', {{method:'POST', credentials:'include', "
                f"headers:{{'Content-Type':'application/x-www-form-urlencoded'}}, "
                f"body:new URLSearchParams({{id:'<播客ID>', coverImgId:'{doc_id}', coverSource:''}}).toString()}})).json();"
            )
            return 0
    except urllib.error.HTTPError as e:
        e.close()
        print("HTTPError", e.code)
        return 2
    except OSError:
        sys.stderr.write("网络连接失败，上传状态未知\n")
        return 2


if __name__ == "__main__":
    sys.exit(main())
