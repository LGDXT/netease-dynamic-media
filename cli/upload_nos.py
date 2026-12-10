#!/usr/bin/env python3
"""模式 B 备用：本地直传动画 WebP / GIF 到网易云 NOS（跳过 /upload/img/op 裁切）。

仅当极端网络/扩展环境拦截浏览器对 nosup-hz1.127.net 的跨域 POST 时使用。
上传完成后脚本会同时输出「绑定动态头像」与「绑定歌单动态封面」两套 Console 单行命令。

用法:
    python cli/upload_nos.py <token> <objectKey> <file.webp> [docId]
"""

import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_HOST = "https://nosup-hz1.127.net"
BUCKET = "yyimgs"
RISK_KEY = "bd5d2f973ef74cd2a61325a412ae54d9"


def discover_host(bucket: str = BUCKET) -> str:
    try:
        with urllib.request.urlopen(
            f"https://wanproxy.127.net/lbs?version=1.0&bucketname={bucket}", timeout=15
        ) as r:
            j = json.loads(r.read().decode("utf-8", "replace"))
        for cand in j.get("upload") or []:
            clean = re.sub(r"^https?://", "", str(cand), flags=re.IGNORECASE).rstrip("/")
            if clean and not re.match(r"^\d+\.\d+\.\d+\.\d+(:\d+)?$", clean):
                host = f"https://{clean}"
                print("LBS 选择上传节点:", host)
                return host
    except Exception as e:  # noqa: BLE001
        print(f"LBS 查询失败 ({e})，回退默认节点 {DEFAULT_HOST}")
    return DEFAULT_HOST


def main() -> int:
    if len(sys.argv) < 4:
        sys.stderr.write(__doc__ or "")
        return 1

    token, object_key, file_path = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    doc_id = sys.argv[4] if len(sys.argv) > 4 else object_key.split("/")[-1]

    data = file_path.read_bytes()
    head = data[:12]
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        ctype = "image/webp"
    elif head[:3] == b"GIF":
        ctype = "image/gif"
    else:
        ctype = "application/octet-stream"

    print(f"本地文件: {file_path}  大小={len(data)} bytes ({len(data)/1024:.1f} KB)  Content-Type={ctype}")
    if len(data) > 5 * 1024 * 1024:
        sys.stderr.write("错误: 文件超过 5MB 硬限制，请先压缩\n")
        return 1

    host = discover_host()
    url = f"{host}/{BUCKET}/{object_key}?offset=0&complete=true&version=1.0"
    req = urllib.request.Request(url, data=data, method="POST")
    req.add_header("x-nos-token", token)
    req.add_header("Content-Type", ctype)
    req.add_header("Content-Length", str(len(data)))

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = resp.read().decode("utf-8", "replace")
            print("HTTP", resp.status, body[:400])
            print(f"\n✅ NOS 直传完成 (docId={doc_id})！回浏览器 Console 按用途任选其一执行：\n")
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
                f"body:new URLSearchParams({{id:'<歌单ID>', coverImgId:'{doc_id}'}}).toString()}})).json();"
            )
            return 0
    except urllib.error.HTTPError as e:
        print("HTTPError", e.code, e.read().decode("utf-8", "replace")[:500])
        return 2


if __name__ == "__main__":
    sys.exit(main())
