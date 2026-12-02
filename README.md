# Private Homepage

一个纯静态的加密主页。公开仓库里只有「解锁界面」和一份密文：输入正确密码后，浏览器用 Web Crypto API 在本地解密并显示内容。没有后端、没有数据库、没有第三方依赖。

当前内容是本地 RCK 收藏夹的**静态快照**（9 个分类、93 个链接），图标全部内联为 data URI，解密后的页面不会请求任何外部资源；只能查看与点击，不支持编辑、拖拽、排序或在线保存。

## 仓库与发布

| 项目 | 值 |
| --- | --- |
| 仓库 | `RoseClaireKent/my.github.io`（public） |
| 部署分支 | `main`，仓库根目录 |
| 发布方式 | GitHub Pages → Deploy from a branch → main / root |
| 实际网址 | `https://roseclairekent.github.io/my.github.io/`（项目站点，带仓库名子路径；仓库未改名） |

`.nojekyll` 用于跳过 Jekyll 处理；所有资源均使用相对路径（`./assets/...`、`./encrypted/...`），因此子路径部署可用。

## 目录结构

本地维护目录（**不在公开仓库里**）：

```
EncryptedHomepageProject/
├── encrypt.bat                Windows 一键启动加密工具（自动定位 Node，不含密码）
├── private-source/
│   └── content.html          明文源文件，仅保存在本地
├── tools/
│   ├── build-content.mjs    从本地 RCK 书签数据重建明文源
│   ├── encrypt-site.mjs      本地加密工具（Node 内置 crypto）
│   ├── check-public.mjs      发布前明文/秘密检查
│   └── serve.mjs             本地测试用静态服务器
└── public-site/              只有这个目录会被发布
    ├── index.html
    ├── assets/app.js
    ├── assets/style.css
    ├── encrypted/site.enc.json
    ├── 404.html
    ├── .nojekyll
    ├── .gitignore
    └── README.md
```

`private-source/` 与 `tools/` 位于 `public-site/` 之外，物理上不可能被公开发布目录跟踪；`.gitignore` 另有一层防御性排除规则。`encrypt.bat` 只含启动命令，不含密码，也不在发布目录内。

## 加密参数

- 内容加密：AES-256-GCM，认证标签附在密文末尾（Web Crypto 标准格式）
- 密钥派生：PBKDF2-HMAC-SHA-256，600000 次迭代
- 每次加密重新生成随机 16 字节 salt 与 12 字节 IV
- 明文按 UTF-8 编码；salt、IV、密文可以随仓库公开保存
- 浏览器只信任 `version=1` 且参数在安全范围内的密文：迭代 100000–2000000、salt 16–64 字节、IV 12 字节、密文不超过 8 MB

密码只用于派生密钥。密码、派生密钥、解密后的内容都不会写入 localStorage、sessionStorage、Cookie 或 IndexedDB，也不会发送到任何服务器；页面唯一的网络请求是读取同站点的密文文件。不加载任何外部 JS、CSS、字体、统计代码或 CDN 资源。

## 日常使用

1. 打开网址，输入密码，点「解锁」或按 Enter。
2. 解密成功后显示收藏夹；分类标题可点击折叠/展开，点「锁定页面」会清除页面中的解密内容并回到密码页。
3. 刷新或关闭页面后默认重新输入密码。不提供「记住密码」功能。
4. 换一台电脑或手机，不需要安装软件、不需要复制证书或密钥，只要知道网址和密码即可访问。

解密失败时统一提示「密码错误或加密内容已损坏。」，不显示堆栈、密钥或内部异常。

## 修改内容并重新加密

两种方式，任选其一：

- **从 RCK 数据重建**：确认本地 `rck/data/seed.json` 存在，运行 `node tools/build-content.mjs`。它会把分类、链接、图标（含本地图标转 data URI）重新生成到 `private-source/content.html`。
- **直接编辑**：用编辑器修改 `private-source/content.html`（HTML 片段，只能使用 class、不能写 `<script>` 或 `<style>`，图片只能用 data URI；CSP 会阻止内联样式与脚本）。

然后在本机终端进入 `EncryptedHomepageProject/` 目录，运行加密工具：

- **Windows（推荐）**：双击或在终端运行 `.\encrypt.bat`。它会自动定位 Node.js（包括未加入 PATH 的便携版）、切换 UTF-8 代码页，不需要 `node` 命令可用。
- **其他环境 / 已安装 Node 18+**：`node tools/encrypt-site.mjs`

若手动调用时出现「无法将 node 项识别为…」，说明该终端的 PATH 里没有 Node；改用 `encrypt.bat`，或把 Node 安装目录加入 PATH，或用 `node.exe` 的绝对路径调用同一个 `.mjs` 文件。

脚本隐藏输入密码、要求输入两次确认，密码不回显、不写盘、不进日志、不通过命令行参数传递。每次运行都会生成新的随机 salt 与 IV，并在写出前做一次加解密自检。

运行发布前检查：

```
node tools/check-public.mjs
```

本地预览（可选）：`node tools/serve.mjs`，然后打开 `http://127.0.0.1:8787/`。

## 更换密码

密码不是单独存储的，而是参与派生密钥。换密码等同于重新加密：再次运行 `.\encrypt.bat`（或 `node tools/encrypt-site.mjs`）输入新密码，重新部署 `public-site/`。新密文上线后，旧密码不再能解密新内容；若旧密文曾被下载，旧密码仍能解开那份旧文件，因此不要长期保留旧密文副本。

**忘记密码后无法恢复内容**，不提供找回后门。

## 更新网站

把 `public-site/` 中改动过的文件上传到 `main` 分支根目录即可（GitHub Pages 会自动重新构建）。若只改了页面样式或脚本，不需要重新运行加密工具；只有内容或密码变化才需要重新加密。

**密文文件较大（约 110 KB，其中 base64 是超长单行），不要用 GitHub 网页编辑器粘贴**：编辑器会截断超长行。请用 GitHub 网页端进入 `encrypted/` 目录 → Add file → Upload files，上传本地 `public-site/encrypted/site.enc.json` 覆盖同名文件；CSS/JS/README 等短行文件仍可用网页编辑器更新。

## 本地备份与恢复

- 备份：把整个 `EncryptedHomepageProject/` 目录（含 `private-source/` 与 `tools/`）复制到加密的离线介质。公开仓库里没有明文，仅克隆仓库无法还原内容。
- 改造前的完整回滚点保存在工作区 `backups/2026-12-02_1017/`（含 RCK 站点归档与 v1 演示版归档，详见该目录 `MANIFEST.md`）。
- 恢复：在新电脑安装 Node.js 18+，还原该目录与本地 RCK 数据，按需重建明文源，运行加密工具与检查脚本，再部署 `public-site/`。
- 建议同时备份一份 `encrypted/site.enc.json` 与当时的密码（分开保管），以便验证历史版本。

## 安全边界（务必阅读）

- 公开仓库只保存解密界面和密文；明文源文件只保存在本地。
- 忘记密码后无法恢复内容。
- 更换密码必须重新加密并重新部署。
- Salt 和 IV 可以公开，但密码和密钥不能公开。
- 换电脑访问只需要网址和密码。
- 不要在公共电脑上使用浏览器自动保存密码。
- 关闭页面不等于能够保证操作系统、浏览器扩展、截图工具或恶意软件没有获取显示内容。
- 该方案不能替代企业级身份认证和服务器端访问控制。
- 不适合保存公司机密、客户资料、个人敏感信息、支付信息、访问令牌或受监管数据。
- 任何能下载公开密文的人都可以做离线口令猜测，因此请使用足够长且随机的密码（16 字符以上，含大小写字母、数字、符号；或 5–6 个真正随机单词组成的长密码短语）。
