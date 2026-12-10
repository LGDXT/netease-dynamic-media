# netease-dynamic-media

[![Release](https://img.shields.io/github/v/release/LGDXT/netease-dynamic-media?color=e60026)](https://github.com/LGDXT/netease-dynamic-media/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**网易云音乐 · 动态图助手**在网易云音乐网页版提供四个入口，分别管理当前账号的头像、自建歌单封面、个人主页背景和播客封面。播客同时支持合集与单集。选择本机图片后，面板可以裁切、转码、提交，并在部分场景读取 CDN 图片，检查帧数或透明通道。日常使用浏览器面板无需 Python。

## 安装与打开

| 入口 | 操作 |
|---|---|
| Chrome / Edge 扩展 | 在 `chrome://extensions` 或 `edge://extensions` 开启开发者模式，选择「加载解压缩的扩展」。本地源码选 `extension/`，发布 ZIP 解压后选含 `manifest.json` 的目录。进入音乐网页，点击右下角「动态图助手」或浏览器工具栏图标。[发布下载](https://github.com/LGDXT/netease-dynamic-media/releases) |
| 油猴脚本 | 用脚本管理器导入本地 `dist/netease-dynamic-media.user.js`，或从仓库主分支安装。打开网页后点击右下角入口。[主分支安装链接](https://raw.githubusercontent.com/LGDXT/netease-dynamic-media/main/dist/netease-dynamic-media.user.js) |
| 桌面控制台临时使用 | 在网易云音乐桌面网页的顶层 Console 执行当前版本的单文件脚本。若面板没有自动展开，点击右下角「动态图助手」。刷新网页后需重新执行。[本地脚本](dist/netease-dynamic-media.user.js) |
| 手机浏览器 | Android 推荐 Via / X 浏览器、Edge（配 Tampermonkey）或狐猴 / Kiwi 安装；iOS / iPadOS 可通过 Stay、Userscripts 或 Tampermonkey（Safari 扩展）导入油猴脚本。安装后在菜单开启「请求桌面网站 / 电脑模式」，访问桌面网页并点「登录 → 选择其他登录模式 → 手机号登录」即可单机操作。若误入移动 H5 页，可按弹窗引导返回桌面网站。 |

本地修改可直接通过源码目录加载，或先构建再安装本地分发包。发布页与主分支链接提供各自已发布的内容。[网易云音乐网页版](https://music.163.com)

## 四个标签页

| 标签页 | 操作 | 提交后尝试回读的图片 |
|---|---|---|
| 头像 | 查看圆形和方形预览，打开原图另存，检测当前头像帧数，更换头像；支持**圆形透明裁切**（去四角白边）与**上传前自选首帧**（16ms 插帧优化评论区静态展示） | 原图、180×180、60×60 |
| 歌单封面 | 分页读取自建歌单，支持输入数字 ID 或含 `?id=` 的歌单链接，可连续选择多个歌单逐个更换 | 原图、200×200 |
| 主页背景 | 预览、更换和查看原图。保留原图宽高比，转码时默认长边上限 1280 像素 | 原图、400×400 |
| 播客封面 | 更换合集封面，展开单集后可加载下一页、跨页勾选或选择该播客全部单集 | 合集读取原图、200×200。单集显示服务端提交结果，公开展示和审核状态到创作者中心查看 |

**歌单回退**依赖当前页面会话记录的精确原封面 ID。成功修改后可点击「回退原封面」。遇到只返回近似数值的长 ID 或手工输入且没有原封面 ID 时，面板会提示本次无法回退。重新加载网页或切换账号会清除回退记录。

## 素材与裁切

本工具的上传上限为 **5 MiB（5,242,880 字节）**。头像、歌单与播客封面默认按短边裁成正方形。裁切位置可选顶部／最左 0%、偏上／偏左 25%、居中 50% 或偏下／偏右 75%。主页背景保留完整画面。转码长边对重新编码的素材生效，可通过「强制重压」要求重新处理。

| 素材 | 浏览器内处理 |
|---|---|
| 动画 WebP | 比例合规、体积合规且未强制重压时保留原文件字节。 |
| GIF / APNG 或需重新编码的动画 WebP | 先按所选长边裁切或缩放，保留所有原帧。若超过 5 MiB，保持编码质量，依次尝试起始输出宽高的 85%、72%、52%，达标即停。之后才降低编码质量。全帧转码仍超限时，比例和体积合规且未勾选强制重压的素材可保留原文件；其余素材只尝试合并相邻两帧，加起来最长 84 毫秒，并保留首尾帧和播放总时长。仍超限会提示缩短素材。 |
| 静态透明 PNG / WebP | 比例和体积合规且未强制重压时保留原文件字节。需要裁切时先导出 PNG，超限后会尝试有损 WebP 编码或缩小尺寸。 |
| 不透明静态图片 | 识别为单帧且无透明标记的图片（包括 JPEG）会在提交前要求确认。选择静态素材所得图片仍为单帧。 |

手机上可从「文件」选择原始动图，避免相册或系统选择器在交给浏览器前转换格式。面板按浏览器实际编解码能力选择处理方式。缺少动画转码能力时，可使用合规大小的原始 GIF、APNG 或 WebP。需要正方形的场景优先选择 1:1 素材，非正方形动图会提示客户端可能裁边或拉伸。

## 如何理解面板结果

- **已提交**表示本次请求已取得服务端相应结果。网络中断或 CDN 读取失败时，先刷新页面查看当前状态，再决定是否需要重试。
- **帧数**来自本次实际读到的图片。原图与各缩略图可能有不同帧数。当前展示是否更新还取决于缓存、客户端和平台处理，播客还可能需要审核。
- **透明通道**依据回读 PNG / WebP 的容器标记判断。该标记说明格式具备透明通道，整张图的像素仍可能全部不透明。回读不可用时，面板会提示哪些尺寸缺少验证。
- 部分客户端可能为「我喜欢的音乐」使用歌曲封面。主页背景也可能受主题和页面裁切影响，可打开原图核对。
- **评论区静态展示与四角白边**：网易云客户端在评论区列表会固定只展示头像第 0 帧，部分客户端在渲染动态头像时还会令圆形遮罩失效、露出正方形四个角。在「头像」标签页开启 **圆形透明裁切**（默认开启）可将四角裁为全透明；开启 **上传前自选首帧** 可拖动预览挑选封面帧，以 16 ms 插帧置顶为第 0 帧。
- **客户端缓存**：面板提示 `✅` 表示云端 CDN 原图与缩略图已通过字节回读校验；若手机 App 或 PC 客户端仍显示旧图或不动，彻底退出并重新打开客户端即可刷新本地缓存。

## 离线制作素材

在项目根目录运行以下命令。Python 需要安装包含 WebP 编码支持的 Pillow。

```bash
python -m pip install Pillow
python cli/make_animated_webp.py avatar.gif avatar.webp --size 240 --circle --cover-frame 15
python cli/make_animated_webp.py background.apng background.webp --no-square --size 960
python cli/make_animated_webp.py cover.png cover.webp --size 480 --align 25
python cli/make_animated_webp.py banner.gif banner.webp --aspect 16:9 --size 960
```

`--size 0` 保留裁切后的尺寸，`--max-kb` 限制输出大小。默认保留全部原帧，只有显式指定 `--max-frames` 才限制帧数。例如，`--max-frames 6` 限制的是整段最多 6 帧。转换器保留播放总时长和循环次数，跳过 APNG 的独立预览图。批量转换时，输入和输出可以分别指定为目录。输出重名会在处理前报错，单个文件编码失败会保留其原有输出，并继续处理同批其他素材。

## 本地构建与检验

```bash
python scripts/build.py
python -B -m unittest discover -s tests
```

构建脚本读取 `extension/manifest.json` 的版本，生成 `dist/netease-dynamic-media.user.js` 和 `dist/netease-dynamic-media-extension-v<version>.zip`（当前为 `v1.2.2`）。扩展包收录清单声明的资源，两个产物均附 MIT 许可。成功生成后逐个替换同版文件，其他版本的 ZIP 会保留。

浏览器回归需要 Node.js、Playwright 和可用的 Chromium 浏览器。以下命令在项目根目录运行。

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser_media.cjs
node tests/browser_panel.cjs
```

已有 Microsoft Edge 的 Windows 机器可跳过安装 Chromium 的命令，在 PowerShell 设置 `$env:BROWSER_CHANNEL = 'msedge'` 后运行两个 Node 测试。

| 检验 | 覆盖范围 |
|---|---|
| Python 回归 | 离线素材的尺寸、透明像素、帧时长与循环，批量转换失败保护，分发包内容和故障时的产物保留，上传节点与令牌保护。 |
| 浏览器媒体回归 | 用真实格式样本走浏览器解码、裁切、编码，再解码检查帧数、时长与透明像素，也覆盖兼容模式。 |
| 面板回归 | 使用本地测试数据检查界面入口、标签页、列表和结果提示。 |

这些检验在本地运行。本次没有实测真实账号修改、生产 CDN 回读、播客审核结果或 Android / iOS 真机。线上结果受账号权限、浏览器能力和平台变化影响。

## 权限与来源

扩展在 `music.163.com` 和 `y.music.163.com` 的 HTTPS 页面运行，清单声明 `activeTab` 用于工具栏操作。面板使用页面现有登录状态。浏览器端和备用上传 CLI 仅向匹配官方 NOS 节点名称的 HTTPS 地址发送上传令牌，并拒绝跟随上传重定向。CLI 的 `-` 令牌输入方式可避免将凭证写入命令历史。仅在自己拥有或获授权管理的账号、歌单和播客上提交修改。

项目基于 yuan-dev39（bilibili 羽瀕川二八卜）的动态头像项目扩展。v1.0 提供头像与歌单封面，v1.1 增加移动端视口和引导，v1.2 加入主页背景、播客封面与透明图片处理，v1.2.1 强化媒体编解码稳健性、安全校验与回归测试，v1.2.2 新增头像圆形透明裁切（去四角白边）与评论区 16ms 自选首帧插帧。[上游项目](https://github.com/yuan-dev39/netease-dynamic-avatar) · [MIT License](LICENSE)
