# netease-dynamic-media

[![Release](https://img.shields.io/github/v/release/LGDXT/netease-dynamic-media?color=e60026)](https://github.com/LGDXT/netease-dynamic-media/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **网易云音乐 · 动态图助手**：动态头像 / 歌单动态封面 / 个人主页动态背景图 / 播客（合集 & 单集）动态封面，四类场景一键替换（支持电脑端与手机浏览器，提供 Chrome / Edge 扩展 + 油猴脚本）。  
> 无需安装 Python / Pillow，无需敲命令行——直接在网易云音乐网页版可视化面板中选择任意 `.gif`、`.apng`、动画 `.webp` 或**透明底 `.png`**，自动在浏览器内完成裁切转码（头像/封面按 `1:1`，背景保留原宽高比）、跳过服务端重压直传 NOS，并进行字节级校验。

---

## 致谢与改写说明（相比原项目改了什么）

本项目的底层绕过思路源自 **[`yuan-dev39/netease-dynamic-avatar`](https://github.com/yuan-dev39/netease-dynamic-avatar)**（作者：**[`yuan-dev39`](https://github.com/yuan-dev39)** / bilibili **羽瀕川二八卜**，MIT License）。感谢原作者逆向定位出网易云网页版动图变静态的根因：NOS 存储桶 `yyimgs` 本身支持动画 WebP/GIF，罪魁祸首是上传后必调的 `/upload/img/op` 服务端裁切重编码接口。

在此核心原理之上，本项目面向**普通用户开箱分发**与**多业务场景**进行了完整重写与功能扩展：

### 1. 原项目 vs 本项目对照表

| 维度 | 原项目 (`yuan-dev39/netease-dynamic-avatar`) | 本项目 (`netease-dynamic-media`) |
|---|---|---|
| **分发与使用形态** | Agent Skill (`SKILL.md`) + Python 转码脚本 + F12 控制台单次粘贴代码（仅限电脑端） | **Chrome / Edge Manifest V3 浏览器扩展** + **Tampermonkey 油猴单文件脚本**（支持**电脑浏览器 + Android / iOS 手机浏览器桌面模式**），网页右下角常驻悬浮入口 |
| **移动端适配 (`v1.1.0`)** | 明确标注「只能在电脑端操作」 | 识别桌面网页在手机上的 `980px` 无 `viewport` 虚拟视口并**自动等比放大触控面板**；拦截 `y.music.163.com/m` 移动 H5 跳转页弹出桌面模式引导；实测探测 **iOS Safari / WebKit** 内核能力并自动降级为 `1:1` GIF 原字节直传 |
| **支持业务范围** | 仅个人**动态头像** (`/api/user/avatar/upload/v1`) | **四个标签页**：个人动态头像 + 自建歌单动态封面批量替换 (`/api/playlist/cover/update`) + **个人主页动态背景图** (`/api/user/background/upload/v1`) + **播客合集 / 单集动态封面** (`/api/content/voicelist/cover/upload`、`/api/voice/workbench/voice/update/cover`) |
| **透明底与 APNG（`v1.2.0`）** | 不支持，透明底经 `/upload/img/op` 压成黑底/白底 JPEG | 完整解析 PNG 的 `IHDR`/`tRNS`/`acTL` 块判定 Alpha 与帧数：**静态透明 PNG / 透明 WebP 不再被误拦**，比例合规且 ≤5MB 时原字节零损直传，否则在透明底 canvas 上裁切后以 PNG/WebP 导出；**APNG** 交给 `ImageDecoder` 逐帧解码转透明动画 WebP；回读 CDN 时额外校验「未退化成 JPEG」并提示 `✅ 透明底生效` |
| **宽高比处理** | 固定正方形 | 头像 / 歌单 / 播客封面按短边 `1:1` 裁切（可选对齐位置）；**主页背景图保留原图宽高比**，只限制长边像素（默认 1280），不再被裁成正方形 |
| **GIF 转码依赖** | 需本地安装 Python 3.8+ 与 Pillow，先在终端跑 `make_animated_webp.py` | **纯浏览器端零依赖转码**：内置 `WebCodecs ImageDecoder` + `<canvas>` + **纯 JS `RIFF/WEBP` (`VP8X`/`ANIM`/`ANMF`) 多帧容器封装器**，直接选 `.gif` 或非正方形动图自动裁切压制；已是合规 `1:1` WebP 则零损秒传 |
| **裁切与体积控制** | 命令行固定居中正方形裁切，超 5MB 需手动调参重跑 | 面板内置 **「偏上防人物切头 (25%) / 居中 (50%)」** 等裁切偏移选项，超 `5 MB` 自动阶梯降质/抽帧保倍速 |
| **歌单批量与回退** | 无 | 自动列出账号下全部自建歌单、支持输入歌单 ID/链接、连续批量换封面、会话内**一键回退修改前原封面** |
| **线上工程兼容性** | LBS 返回 `http://` 时触发 HTTPS Mixed Content 拦截；18 位 `docId` 经 `JSON.parse` 有精度风险；仅走 `/api` 明文通道 | 修复 **HTTPS Mixed Content** 协议升级并过滤无证书裸 IP；正则直提 **64 位 `docId` 十进制字符串**防精度丢失；新增 `/api` → `/weapi` (`window.asrsea`) 加密双通道与 `WM.getToken` 风控 Key 轮换自动扫描兜底 |
| **CDN 回读验帧** | 仅解析 `RIFF/WEBP` 的 `ANMF` 块，选 GIF 时误报 0 帧 | 同时精确解析 `WEBP` (`ANMF`)、`GIF87a/89a`（跳过调色板与 LZW 子块）、`PNG`/`APNG`（`acTL` 帧数 + `IHDR`/`tRNS` 透明位）；头像验 `原图/180y180/60y60` 三尺寸、歌单与播客合集验 `原图/200y200`、背景验 `原图/400y400` |

---

## 底层工作原理

网易云音乐网页端的「更换头像」「编辑歌单封面」「设置主页背景」「播客封面」共用同一套 `yyimgs` 对象存储与图片裁切网关：

```text
网页常规路径（动图失效 / 透明底丢失）：
  本地图片 ─► /api/nos/token/alloc ─► 直传 NOS (docId) ─► GET /upload/img/op (裁切并重压成单帧静态 JPEG!) ─► 绑定新 ID

本工具路径（完整保留多帧动画与 Alpha 通道）：
  本地 GIF / APNG / 透明 PNG / WebP
                ─► [可选：浏览器内 WebCodecs ImageDecoder + Canvas + RIFF 封装为 ≤5MB 动画 WebP]
                ─► POST /api/nos/token/alloc (bucket=yyimgs，无损提取 18 位 docId)
                ─► POST https://nosup-hz1.127.net/yyimgs/{objectKey} (原始字节直传，跳过 /upload/img/op)
                ├─► 动态头像：  POST /api/user/avatar/upload/v1              (imgid=<docId>&checkToken=<WM.getToken>)
                ├─► 歌单封面：  POST /api/playlist/cover/update              (id=<歌单ID>&coverImgId=<docId>)
                ├─► 主页背景：  POST /api/user/background/upload/v1          (imgid=<docId>[&checkToken=<WM.getToken>])
                ├─► 播客合集：  POST /api/content/voicelist/cover/upload     (id=<播客ID>&coverImgId=<docId>&coverSource=)
                └─► 播客单集：  POST /api/voice/workbench/voice/update/cover (total=<bool>&coverImgId=<docId>&radioId=<播客ID>&voiceList=<逗号分隔 voiceId>&filterVoiceList=)
                ─► 回读 CDN 原图与缩略图 (?param=180y180 / 200y200 / 400y400) 二进制魔数，
                   核验真实动画帧数；若传入透明底素材，额外确认未退化为 JPEG
```

---

## 安装与使用（三种方式任选其一）

### 方式一：Chrome / Edge 浏览器扩展（推荐，零前置依赖）

1. 前往 [**Releases 页面**](https://github.com/LGDXT/netease-dynamic-media/releases) 下载最新的 `netease-dynamic-media-extension-v1.2.0.zip`，解压到本地任意固定目录。
2. 打开浏览器扩展管理页：
   - **Edge**：地址栏输入 `edge://extensions`
   - **Chrome**：地址栏输入 `chrome://extensions`
3. 打开右上角/左下角的 **「开发者模式」**，点击 **「加载解压缩的扩展」**，选中刚才解压出来的 `netease-dynamic-media-extension` 文件夹（内含 `manifest.json` 的那一层）。
4. 打开并登录 [`https://music.163.com`](https://music.163.com)，点击页面右下角红色 **「动态图助手」** 胶囊按钮（或点击浏览器工具栏上的扩展图标）即可呼出面板。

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

面板顶部为四个标签页：**👤 头像**、**💿 歌单封面**、**🖼️ 主页背景**、**🎙️ 播客封面**，共用上方一条「裁切位置 / 转码长边 / 强制重压」参数栏。

1. **👤 动态头像替换**
   - 实时展示当前头像的**圆形裁切预览**与**1:1 方形原图**，支持一键备份当前原图或检测当前头像真实帧数；
   - 点击「选择 GIF / 动画 WebP / 透明 PNG 并设为动态头像」，自动完成转码、NOS 直传、风控签名绑定，并抓取 `原图 / 180y180 / 60y60` 三个尺寸校验动画帧。
2. **💿 歌单动态封面（批量）**
   - 自动拉取当前登录账号创建的全部歌单，也支持顶部直接输入歌单数字 ID 或粘贴歌单链接；
   - 点击任意歌单右侧「换动态封面」即可替换，面板常驻可连续给多个歌单更换；
   - 本次会话内更换过的歌单会自动出现 **「回退原封面」** 按钮，点一下即可恢复修改前的旧 `coverImgId`。
3. **🖼️ 个人主页动态背景图（`v1.2.0` 新增）**
   - 面板顶部实时预览当前主页背景（宽幅裁切显示），并提供「查看原图」入口；
   - **保留原图宽高比**：背景图不会被裁成正方形，转码时只限制长边像素（默认 1280，可在参数栏改为 240 / 480 / 1280 / 保持原像素）；
   - 该场景下「裁切位置」选项自动置灰（对保留原比例无意义）；
   - 提交后回读 `/api/v1/user/detail/<uid>` 的 `backgroundUrl` 与 `?param=400y400` 缩略图做字节校验。
4. **🎙️ 播客合集 & 单集动态封面（`v1.2.0` 新增）**
   - 自动拉取自建播客合集（`/api/content/my/created/voicelist`），每行可「改合集封面」或「改单集封面」；
   - 展开单集后可按集勾选，或勾选 **「应用到该播客全部单集」** 一次性替换（`total=true`）；
   - ⚠️ 播客与单集属于创作者公开发布内容，封面提交后**可能需经平台常规审核**才对外刷新。
5. **长方形动图裁切防切头**
   - 上传竖版/横版长方形 GIF 时，可在面板上方选择 `偏上防切头 (25%)` 或 `居中 (50%)`，避免二次元/人物立绘头部被居中裁掉。

---

## 透明底 PNG / 透明 WebP / APNG 用法（`v1.2.0` 新增）

网易云官方 UI 上传透明底 `.png` 会被 `/upload/img/op` 压成**无透明通道的 JPEG**（透明区变黑底或白底）。本工具跳过该接口直传 NOS，并由浏览器解析容器头判断透明通道：

| 素材类型 | 处理方式 |
|---|---|
| 静态透明 PNG / 透明 WebP，比例合规且 ≤5MB | **原字节零损直传**（`image/png` / `image/webp`），Alpha 通道 100% 保留 |
| 静态透明 PNG / 透明 WebP，非正方形（做头像）或 >5MB | 在 `clearRect` 透明底 canvas 上按所选偏移裁切缩放，导出 **PNG**（体积超限时优先无损转 WebP 或等比缩小）后直传 |
| APNG（动态 PNG） | Chromium 下由 `ImageDecoder({ type:'image/png' })` 逐帧解码，转成**透明底动画 WebP**；iOS WebKit 且 ≤5MB 时以 `image/png` 原字节直传（Safari 原生支持 APNG） |
| 普通不透明静态 JPG / PNG | 上传前弹出二次确认，避免误选静态图导致「换了但不动」 |

上传完成后面板会回读 CDN 原图与缩略图，只有在魔数仍为 `PNG` 或带 Alpha 的 `WEBP`（未退化成 JPEG）时才显示：

```text
✅ 透明底生效！原图、180y180 均保留透明格式 (PNG/PNG)
```

若某个尺寸被服务端压成了 JPEG，则提示 `⚠️ 已提交，但 … 已退化为 JPEG（透明通道可能丢失）`。

> 💡 抠图立绘做头像时建议直接导出成 **1:1 透明 PNG**，可走零损直传通道，边缘最干净。

---

## 离线制作背景图与封面素材（可选）

`cli/make_animated_webp.py` 支持 GIF、APNG、动画 WebP，以及带透明通道的静态 PNG 和 WebP。准备背景素材时可以保留整幅画面，准备头像或封面时默认裁成正方形。以下命令在项目根目录运行，需要 Python 和 Pillow。

```bash
python -m pip install Pillow
python cli/make_animated_webp.py background.apng background.webp --no-square --size 960
python cli/make_animated_webp.py cover.png cover.webp --size 480 --align 25
python cli/make_animated_webp.py banner.gif banner.webp --aspect 16:9 --size 960
```

`--size` 指输出长边的像素数，设为 `0` 可保留裁切后的尺寸；`--no-square` 保留原宽高比，`--aspect 16:9` 按指定比例裁切。透明素材导出为带 Alpha 的 WebP，APNG 的独立预览图会从动画中排除。输入和输出也可以分别指定为目录进行批量转换。

这些命令只生成本地文件，适合批量预处理；日常替换直接用浏览器面板即可，无需命令行。

## 常见问题与注意事项

- **更换成功但手机 App / PC 客户端里还是旧图或不动？**  
  网易云客户端对头像与歌单封面有强本地缓存。面板提示 `✅ 动态生效` 说明云端 CDN 原图与缩略图均已确认是多帧动图，**彻底退出并重新打开手机/PC 客户端**即可刷新。
- **「我喜欢的音乐」红心歌单换了封面没变化？**  
  红心歌单（`specialType=5`）虽然底层接口允许修改 `coverImgId`，但部分版本客户端默认强制用红心第一首歌的专辑封面覆盖展示，建议优先更换普通自建歌单。
- **透明底 PNG 上传后变成黑底 / 白底了？**  
  说明该次上传走了官方裁切链路。请确认使用的是本工具（面板会显示 `✅ 透明底生效`）；若面板提示 `⚠️ … 已退化为 JPEG`，说明服务端对某个尺寸做了重压，可改用**动画 WebP**（透明动画兼容性更好）或换用 1:1 的透明 PNG 走零损直传。
- **主页背景换了但个人主页没变？**  
  背景图与头像一样存在客户端缓存，且网页端个人主页需**刷新**后才重新拉取 `profile.backgroundUrl`；若背景图带透明区域，部分主题会把透明区显示为页面底色，属正常表现。
- **播客封面提交成功但没刷新？**  
  播客合集与单集属于创作者公开发布内容，封面提交后可能进入平台常规审核，审核通过后才对外可见；可在创作者中心「播客管理」中查看审核状态。
- **背景图有固定尺寸要求吗？**  
  实测线上用户的 `backgroundUrl` 宽高比并不统一（常见 `640×640`、`937×832` 等），因此本工具**不做强制裁切**，只按原比例限制长边像素，避免横版图被切成正方形。
- **隐私与权限安全**：  
  扩展仅声明 `https://music.163.com/*` 与 `https://y.music.163.com/*` 域权限及 `activeTab`，无独立后端、不申请 `cookies` API、不向除网易云官方接口（`*.163.com` / `*.127.net` / `*.126.net`）以外的任何地址发送请求。

---

## 版本更新

| 版本 | 主要内容 |
|---|---|
| `v1.0.0` | 动态头像替换、歌单动态封面批量替换、纯浏览器端 GIF → 1:1 动画 WebP 转码 |
| `v1.1.0` | 手机浏览器适配：`980px` 桌面视口自动缩放、移动 H5 桌面模式引导、iOS/WebKit 原图直传降级 |
| `v1.2.0` | 新增**个人主页动态背景图**（保留原宽高比）、**播客合集 / 单集动态封面**、**透明底 PNG / 透明 WebP / APNG** 支持；PNG 容器解析（`IHDR` / `tRNS` / `acTL`）与透明底 CDN 验收文案；离线脚本新增 `--no-square` / `--aspect` |

---

## 目录结构与本地构建

```text
netease-dynamic-media/
├── extension/                      # Chrome / Edge Manifest V3 扩展源码
│   ├── manifest.json
│   ├── background.js               # 工具栏图标点击唤起/跳转逻辑
│   ├── bridge.js                   # Isolated <-> MAIN world 轻量事件桥
│   ├── core.js                     # 四标签页 UI + 浏览器端 GIF/APNG/透明 PNG 转码 + NOS 直传引擎
│   └── icons/                      # 16 / 48 / 128 扩展图标
├── dist/
│   └── netease-dynamic-media.user.js  # 单文件油猴脚本 / Console 脚本
├── cli/                            # 可选命令行离线工具（兼容原项目模式 B）
│   ├── make_animated_webp.py       # 离线转换动图与透明素材，支持保留原比例或指定裁切比例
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
