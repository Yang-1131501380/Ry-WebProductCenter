# 交接：MariaDB 资料站部署与切换

## 同一套内容

**协同后台和公开资料站使用同一套内容。** 工作台将产品资料、手册、章节树、正文和资源元数据保存到 MariaDB；公开 `/products/docs/` 和 `/docs/` 读取这套数据最近一次成功发布的冻结快照。冻结快照是只读发布版本，不是第二套内容来源。保存成功只表示已落库；发布成功才更新公开版本。失败发布保留现行快照，重试使用原冻结快照。附件和图片按已登记地址交付：七牛对象、飞书链接，以及快照内确需本地交付的少量文件。

## 1. 从 Windows 上传程序包

使用 `D:/Desktop/ry-collab-update-20261125-015413-deploy.tar.gz`（约 24 MiB），SHA-256：`7389610949300cc836f28a73d5650d297dd1103b3ff0f3c6af43fd477e4c45fb`。包内含源码、脚本、依赖清单和 schema 迁移入口仍会导入的 `content/publishing/downloads.mjs`；不含其他旧资料、运行凭据、依赖目录和构建产物。此前的 6.07 GiB 整包不是部署输入，不必重打或上传。

在 Windows PowerShell 执行；输入 ECS 实际公网 IP、SSH 用户和端口，不使用工作台的 HTTPS 域名代替 SSH 地址：

```powershell
$EcsIp = Read-Host 'ECS 公网 IP'
$SshUser = Read-Host 'SSH 用户（例如 ubuntu）'
$SshPort = 22  # 使用非默认端口时替换
$DeployHost = "${SshUser}@${EcsIp}"
$Package = 'D:/Desktop/ry-collab-update-20261125-015413-deploy.tar.gz'
scp.exe -P $SshPort $Package "${DeployHost}:~/"
if ($LASTEXITCODE -ne 0) { throw '上传失败' }
ssh.exe -p $SshPort $DeployHost
```

也可在 1Panel 文件管理上传同名包到 `/srv`，然后登录 ECS，跳过下文的 `sudo install` 行。

## 2. ECS 更新现有测试部署

先在 1Panel 备份 `collab_test`，确认 `/srv/ry-collab-test/.env` 仍指向该库，并给 `COLLAB_PUBLISH_ROOT` 设置独立测试路径（例如 `/srv/ry-collab-test-publication`，部署服务用户需可写）。在 ECS 的 Bash 终端执行：

```bash
set -e
PKG=ry-collab-update-20261125-015413-deploy.tar.gz
sudo install -m 0644 "$HOME/$PKG" "/srv/$PKG"
printf '%s  %s\n' '7389610949300cc836f28a73d5650d297dd1103b3ff0f3c6af43fd477e4c45fb' "/srv/$PKG" | sha256sum -c -
cd /srv/ry-collab-test
sudo tar -czf "/srv/ry-collab-program-before-$(date +%Y%m%d-%H%M%S).tar.gz" package.json package-lock.json src scripts
sudo systemctl stop collab-api.service collab-sync.service
tar -xzf "/srv/$PKG" --no-same-owner -C /srv/ry-collab-test
npm ci
npm run collab:migrate -- --schema-only
npm run collab:build
sudo systemctl start collab-api.service collab-sync.service
sudo systemctl status collab-api.service collab-sync.service --no-pager
```

解压、安装、构建使用部署目录的现有文件属主。保留 `.env`、数据库、服务器附件目录和快照发布目录。覆盖解压不会删除退役源码，按已审阅清单单独处理。测试工作台继续使用 `editor.tooma666.xyz`：默认反代到 `127.0.0.1:18300`，`/sync` 和 `/batches/` 到 `127.0.0.1:18301`，`/sync` 保留 WebSocket 升级头；保留原 HTTPS、飞书回调及上传限制。

## 3. 首次导入、发布与切换

仅空库首次导入时执行迁移。当前导入器会重算计划并读取本地原件核对摘要；七牛对象已经存在也不表示可以提前删除这份迁移输入。推荐在**能读取完整旧迁移输入并连接测试库**的环境运行预演和导入（数据库使用受控连接，例如 SSH 隧道，不开放公网 MariaDB）。不要把旧原件留在 ECS 的日常部署目录。将该环境的 `.env` 指向测试库，并令 `COLLAB_QINIU_PUBLIC_BASE` 与清单的资源域名一致。以下 `npm` 命令从程序根运行，PowerShell 和 Bash 均可使用：

```bash
npm run collab:import -- --all --probe --report .cache/collab-pilot/cutover-reviewed.json
```

审阅报告、处理阻塞，按清单补齐确认缺失的七牛对象；已有且摘要一致的对象直接复用。完成后再执行：

```bash
npm run collab:import -- --apply --report .cache/collab-pilot/cutover-reviewed.json
npm run collab:migrate -- --products --downloads
```

回到 ECS 测试部署目录发布，并在独立终端启动测试静态服务；两者从同一 `.env` 读取 `COLLAB_PUBLISH_ROOT`：

```bash
cd /srv/ry-collab-test
npm run collab:publish
DOCS_HTTP_HOST=127.0.0.1 node --env-file-if-exists=.env scripts/runtime/site/serve-docs.mjs
```

可在 Windows 另开 PowerShell 用相同的 `$DeployHost` 和 `$SshPort`（或重填前面的 SSH 变量）执行 `ssh.exe -p $SshPort -N -L 5173:127.0.0.1:5173 $DeployHost`，浏览器访问 `http://127.0.0.1:5173/products/docs/`。若 ECS 已配置其他 `DOCS_HTTP_PORT`，把 `-L` 中右侧端口改成实际端口。

验收：真实飞书登录，编辑测试章等到 Saved，再换浏览器配置复看；确认发布前公开页不变，发布后出现新内容，失败时仍能访问原版本。验证 `/products/docs/`、`/docs/`、稳定章节地址及 22 个兼容 `downloads.html`；从新版页面抽查附件、图片和视频链接，后台附件预览分别核对登录和未登录状态。旧 `/attachments/…` 和原文件名 `…/previews/…` 地址退役，不迁移或重定向。测试通过后再备份并迁移生产库、生成生产快照、切换 1Panel 公开反代。

## 4. 旧资料与派生产物清理

- **本地旧资料原件均可在迁移验收后清除，不仅是视频。** 范围包括旧 `content/` 中的 CAD/模型、压缩包、安装包、表格、PDF 等附件，各类正文配图、旧卡图原件，以及不再维护的旧正文和旧站目录。前提是首次导入完成、生产快照及新版链接已验证，且已保留一份可恢复的迁移归档或确认可从归档恢复。清除的是旧本地副本，不删除七牛对象、飞书资料、新版引用或程序自身的主题图片和图标。
- 当前程序的 schema 入口仍静态引入 `content/publishing/downloads.mjs`；清理旧 `content/` 时单独保留此小文件，直到代码解除该依赖。此前不要直接删除整个 `content/`。
- 旧文件站的顶层 `dist/` 和 `.cache/docs-site/`、`.astro/`、`src/site/.astro/` 等可重建产物可在没有构建任务时清理。`.cache/collab-ui/` 也可重建，但运行中的工作台依赖该产物，只在停服清理并重建后恢复服务。不要删除 `COLLAB_PUBLISH_ROOT` 的 `current` 和需要保留的发布版本，也不要笼统删除整个 `.cache/`。

当前状态：程序包已生成并核对清单；本次未上传 ECS、未执行导入或切流，也未实际删除本地旧原件或构建产物。
