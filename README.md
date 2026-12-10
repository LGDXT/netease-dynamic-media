# netease-dynamic-media

[![Release](https://img.shields.io/github/v/release/LGDXT/netease-dynamic-media?color=e60026)](https://github.com/LGDXT/netease-dynamic-media/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **网易云音乐 · 动态头像 & 歌单动态封面一键替换助手**（支持电脑端与手机浏览器，提供 Chrome / Edge 扩展 + 油猴脚本）。  
> 无需安装 Python / Pillow，无需敲命令行——直接在网易云音乐网页版可视化面板中选择任意 `.gif` 或动画 `.webp`，自动在浏览器内完成 `1:1` 裁切转码、跳过服务端重压直传 NOS，并进行字节级帧数校验。

---

## 致谢与改写说明（相比原项目改了什么）

本项目的底层绕过思路源自 **[`yuan-dev39/netease-dynamic-avatar`](https://github.com/yuan-dev39/netease-dynamic-avatar)**（作者：**[`yuan-dev39`](https://github.com/yuan-dev39)** / bilibili **羽瀕川二八卜**，MIT License）。感谢原作者逆向定位出网易云网页版动图变静态的根因：NOS 存储桶 `yyimgs` 本身支持动画 WebP/GIF，罪魁祸首是上传后必调的 `/upload/img/op` 服务端裁切重编码接口。

在此核心原理之上，本项目面向**普通用户开箱分发**与**多业务场景**进行了完整重写与功能扩展：

### 1. 原项目 vs 本项目对照表

| 维度 | 原项目 (`yuan-dev39/netease-dynamic-avatar`) | 本项目 (`netease-dynamic-media`) |
|---|---|---|
| **分发与使用形态** | Agent Skill (`SKILL.md`) + Python 转码脚本 + F12 控制台单次粘贴代码（仅限电脑端） | **Chrome / Edge Manifest V3 浏览器扩展** + **Tampermonkey 油猴单文件脚本**（支持**电脑浏览器 + Android / iOS 手机浏览器桌面模式**），网页右下角常驻悬浮入口 |
| **移动端适配 (`v1.1.0`)** | 明确标注「只能在电脑端操作」 | 识别桌面网页在手机上的 `980px` 无 `viewport` 虚拟视口并**自动等比放大触控面板**；拦截 `y.music.163.com/m` 移动 H5 跳转页弹出桌面模式引导；实测探测 **iOS Safari / WebKit** 内核能力并自动降级为 `1:1` GIF 原字节直传 |
| **支持业务范围** | 仅个人**动态头像** (`/api/user/avatar/upload/v1`) | **个人动态头像** + **自建歌单动态封面批量替换** (`/api/playlist/cover/update`) 双标签页整合 |
| **GIF 转码依赖** | 需本地安装 Python 3.8+ 与 Pillow，先在终端跑 `make_animated_webp.py` | **纯浏览器端零依赖转码**：内置 `WebCodecs ImageDecoder` + `<canvas>` + **纯 JS `RIFF/WEBP` (`VP8X`/`ANIM`/`ANMF`) 多帧容器封装器**，直接选 `.gif` 或非正方形动图自动裁切压制；已是合规 `1:1` WebP 则零损秒传 |
| **裁切与体积控制** | 命令行固定居中正方形裁切，超 5MB 需手动调参重跑 | 面板内置 **「偏上防人物切头 (25%) / 居中 (50%)」** 等裁切偏移选项，超 `5 MB` 自动阶梯降质/抽帧保倍速 |
| **歌单批量与回退** | 无 | 自动列出账号下全部自建歌单、支持输入歌单 ID/链接、连续批量换封面、会话内**一键回退修改前原封面** |
| **线上工程兼容性** | LBS 返回 `http://` 时触发 HTTPS Mixed Content 拦截；18 位 `docId` 经 `JSON.parse` 有精度风险；仅走 `/api` 明文通道 | 修复 **HTTPS Mixed Content** 协议升级并过滤无证书裸 IP；正则直提 **64 位 `docId` 十进制字符串**防精度丢失；新增 `/api` → `/weapi` (`window.asrsea`) 加密双通道与 `WM.getToken` 风控 Key 轮换自动扫描兜底 |
| **CDN 回读验帧** | 仅解析 `RIFF/WEBP` 的 `ANMF` 块，选 GIF 时误报 0 帧 | 同时精确解析 `WEBP` (`ANMF`) 与 `GIF87a/89a`（跳过调色板与 LZW 子块），头像验 `原图/180y180/60y60` 三尺寸、歌单验 `原图/200y200` 双尺寸 |

---

## 底层工作原理

网易云音乐网页端的「更换头像」与「编辑歌单封面」共用同一套 `yyimgs` 对象存储与图片裁切网关：

```text
网页常规路径（动图失效）：
  本地动图 ─► /api/nos/token/alloc ─► 直传 NOS (docId) ─► GET /upload/img/op (裁切并重压成单帧静态 JPEG!) ─► 绑定新 ID

本工具路径（完整保留多帧动画）：
  本地 GIF/WebP ─► [可选：浏览器内 WebCodecs + RIFF 封装为 ≤5MB 1:1 动画 WebP]
                ─► POST /api/nos/token/alloc (bucket=yyimgs，无损提取 18 位 docId)
                ─► POST https://nosup-hz1.127.net/yyimgs/{objectKey} (原始字节直传，跳过 /upload/img/op)
                ├─► 动态头像：POST /api/user/avatar/upload/v1   (imgid=<docId>&checkToken=<WM.getToken>)
                └─► 歌单封面：POST /api/playlist/cover/update   (id=<歌单ID>&coverImgId=<docId>)
                ─► 回读 CDN 原图与缩略图 (?param=180y180 / 200y200) 二进制魔数，核验真实动画帧数
```

---

## 安装与使用（三种方式任选其一）

### 方式一：Chrome / Edge 浏览器扩展（推荐，零前置依赖）

1. 前往 [**Releases 页面**](https://github.com/LGDXT/netease-dynamic-media/releases) 下载最新的 `netease-dynamic-media-extension-v1.1.0.zip`，解压到本地任意固定目录。
2. 打开浏览器扩展管理页：
   - **Edge**：地址栏输入 `edge://extensions`
   - **Chrome**：地址栏输入 `chrome://extensions`
3. 打开右上角/左下角的 **「开发者模式」**，点击 **「加载解压缩的扩展」**，选中刚才解压出来的 `netease-dynamic-media-extension` 文件夹（内含 `manifest.json` 的那一层）。
4. 打开并登录 [`https://music.163.com`](https://music.163.com)，点击页面右下角红色 **「动态头像 / 歌单封面」** 胶囊按钮（或点击浏览器工具栏上的扩展图标）即可呼出面板。

### 方式二：Tampermonkey / 暴力猴 / 脚本猫（油猴脚本一键安装）

若浏览器已安装油猴管理器，直接打开下方 Raw 链接即可自动触发安装：

- **[点击安装 `netease-dynamic-media.user.js`](https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js)**

### 方式三：免安装 F12 控制台即用

不想装任何扩展时，打开并登录 [`https://music.163.com`](https://music.163.com) → 按 `F12` 切到 **Console** → 复制 [`dist/netease-dynamic-media.user.js`](dist/netease-dynamic-media.user.js) 全文粘贴回车，面板即刻弹出。

### 方式四：手机浏览器使用（Android & iOS，`v1.1.0` 新增）

1. **安装脚本或扩展**：
   - **Android（完整支持现场 `.gif` 裁切转 WebP + `.webp` 直传）**：
     - **Via 浏览器 / X 浏览器**：内置油猴支持，直接在手机浏览器打开上方 [`.user.js` Raw 链接](https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js) 点击安装；
     - **Edge 手机版**：开启 Tampermonkey 扩展后安装 `.user.js`；
     - **狐猴浏览器 (Lemur) / Kiwi / Quetta**：可直接加载 Release 中的 `extension.zip` 或通过油猴安装 `.user.js`。
   - **iOS / iPadOS（Safari WebKit 兼容模式）**：
     - 在 App Store 安装免费的 **Stay** 或 **Userscripts**（或付费 Tampermonkey）并在系统设置中启用 Safari 扩展，导入上方 `.user.js` 链接；
     - 因苹果限制 iOS 所有浏览器均为 WebKit 内核（不支持在网页内用 Canvas 编码输出 WebP），插件会自动开启 **iOS/WebKit 兼容模式**：① 若传 `.webp` 动图，请先存入系统 **「文件」App** 并从「选取文件」上传（**切勿存入系统相册**，否则会被 iOS 转成静态图）；② 也支持直接选择 `≤ 5 MB` 的 `1:1` `.gif` 自动走原字节直传。
2. **开启「桌面版网站」并单机登录**：
   - 打开浏览器菜单勾选 **「桌面版网站 / 请求桌面网站 / 电脑模式」** 后访问 `https://music.163.com`（若忘记勾选被跳到 `y.music.163.com/m`，插件会自动弹出引导卡提示切回桌面版）；
   - 点击网页右上角「登录」→ 在扫码框底部点 **「选择其他登录模式 → 手机号登录」**，单台手机用验证码或密码即可登录，无需另一台设备扫码；
   - 面板会自动识别手机触屏比例放大铺满屏幕宽度，无需双指缩放即可点选更换。

---

## 功能说明

1. **👤 动态头像替换**
   - 实时展示当前头像的**圆形裁切预览**与**1:1 方形原图**，支持一键备份当前原图或检测当前头像真实帧数；
   - 点击「选择 GIF / 动画 WebP 并设为动态头像」，自动完成转码、NOS 直传、风控签名绑定，并抓取 `原图 / 180y180 / 60y60` 三个尺寸校验动画帧。
2. **💿 歌单动态封面（批量）**
   - 自动拉取当前登录账号创建的全部歌单，也支持顶部直接输入歌单数字 ID 或粘贴歌单链接；
   - 点击任意歌单右侧「换动态封面」即可替换，面板常驻可连续给多个歌单更换；
   - 本次会话内更换过的歌单会自动出现 **「回退原封面」** 按钮，点一下即可恢复修改前的旧 `coverImgId`。
3. **长方形动图裁切防切头**
   - 上传竖版/横版长方形 GIF 时，可在面板上方选择 `偏上防切头 (25%)` 或 `居中 (50%)`，避免二次元/人物立绘头部被居中裁掉。

---

## 常见问题与注意事项

- **更换成功但手机 App / PC 客户端里还是旧图或不动？**  
  网易云客户端对头像与歌单封面有强本地缓存。面板提示 `✅ 动态生效` 说明云端 CDN 原图与缩略图均已确认是多帧动图，**彻底退出并重新打开手机/PC 客户端**即可刷新。
- **「我喜欢的音乐」红心歌单换了封面没变化？**  
  红心歌单（`specialType=5`）虽然底层接口允许修改 `coverImgId`，但部分版本客户端默认强制用红心第一首歌的专辑封面覆盖展示，建议优先更换普通自建歌单。
- **隐私与权限安全**：  
  扩展仅声明 `https://music.163.com/*` 与 `https://y.music.163.com/*` 域权限及 `activeTab`，无独立后端、不申请 `cookies` API、不向除网易云官方接口（`*.163.com` / `*.127.net` / `*.126.net`）以外的任何地址发送请求。

---

## 目录结构与本地构建

```text
netease-dynamic-media/
├── extension/                      # Chrome / Edge Manifest V3 扩展源码
│   ├── manifest.json
│   ├── background.js               # 工具栏图标点击唤起/跳转逻辑
│   ├── bridge.js                   # Isolated <-> MAIN world 轻量事件桥
│   ├── core.js                     # 核心 UI 面板 + 浏览器端 GIF->WebP 转码 + NOS 直传引擎
│   └── icons/                      # 16 / 48 / 128 扩展图标
├── dist/
│   └── netease-dynamic-media.user.js  # 单文件油猴脚本 / Console 脚本
├── cli/                            # 可选命令行离线工具（兼容原项目模式 B）
│   ├── make_animated_webp.py       # 批量离线 GIF -> 1:1 动画 WebP (Pillow)
│   └── upload_nos.py               # 本地 Python NOS 直传备用脚本
├── scripts/
│   └── build.py                    # 一键从 extension/ 生成 .user.js 与扩展 .zip
└── LICENSE                         # MIT License (保留原作者与本仓库双版权声明)
```

重新构建分发包：

```bash
python scripts/build.py
```

---

## License

[MIT License](LICENSE) — Copyright (c) 2026 `yuan-dev39` & `LGDXT`.  
请仅在自己拥有或获明确授权的账号上使用本工具，勿上传违规图像。
