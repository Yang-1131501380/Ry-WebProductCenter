# 协同后台与资料站云服务器生产部署手册

适用：Ubuntu 24.04 ECS（约 1.6 GiB 内存）、宿主机 Node.js 24、1Panel OpenResty 和 MariaDB 11.4。MariaDB 是正文、产品和下载配置的唯一数据源；工作台保存即落库，公开资料站只在发布成功后更新。生产机不上传 `content/`。

> **本机开发与本地数据库部署**请查看 [local-deploy.md](./local-deploy.md)（本机与云服务器部署分开维护）。

## 0. 速查：上传什么、传到哪、怎么重启服务

### 应该上传哪些程序和代码

| 类型 | 应该上传的内容 | 云服务器目标目录 | 说明 |
| --- | --- | --- | --- |
| **协同后台程序与代码** | `package.json`、`package-lock.json`、`src/`（排除 `src/collab/mariadb`）、`dist-collab/`（打包为 `ry-collab-app.tar.gz`） | `/opt/ry-collab/app/` | **不要上传** `node_modules/`、`.env`、`.cache/`、`src/collab/mariadb/`、`content/`、`tests/`；依赖在服务器上执行 `npm ci --omit=dev` 安装 |
| **正式资料站静态页面** | **无需手工上传 HTML** | `/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index/products/docs/` | 由协同后台发布任务（`npm run publish` 或 1Panel 定时任务）从 MariaDB 自动构建并同步写入该目录 |
| **数据库内容（首次/重置导入）** | 本机导出的 `ry-collab.sql`（或增量 SQL） | 先传到 `~/`（不要传到网站目录），再导入 MariaDB `ry_collab` 库 | 生产机不放 `content/`；若修改了 `content/` 需要清空重导，在本机验收重导后导出 `ry-collab.sql` 上传导入即可 |
| **运行配置** | 不随代码覆盖 | `/opt/ry-collab/.env` | 仅首次配置或更换密钥时在服务器直接编辑（`ry_collab:ry_collab`，`0600`） |

### 云服务器日常更新代码 & 重启服务（速查）

**1) 本机打包并上传（PowerShell，在 `ProductCenter/` 目录执行）：**

```powershell
npm install --package-lock-only
npm run build:collab
tar.exe --exclude=src/collab/mariadb -czf ry-collab-app.tar.gz package.json package-lock.json src dist-collab
scp.exe -P 22 ry-collab-app.tar.gz <用户>@<ECS公网IP>:~/
```

**2) 云服务器解压更新、安装依赖并重启协同后台（SSH 登录后执行）：**

```bash
# 1. 停止协同后台（避免更新期间写入）
sudo systemctl stop ry-collab.service

# 2. 解压覆盖到协同后台目录（保留 /opt/ry-collab/.env 和 work/）
sudo rm -rf /opt/ry-collab/app/src /opt/ry-collab/app/dist-collab
sudo tar --no-same-owner -xzf "$HOME/ry-collab-app.tar.gz" -C /opt/ry-collab/app
cd /opt/ry-collab/app
sudo /usr/bin/npm ci --omit=dev
sudo chown -R root:root /opt/ry-collab/app
sudo chmod -R go-w /opt/ry-collab/app

# 3. 启动/重启协同后台服务
sudo systemctl restart ry-collab.service

# 4. 检查服务状态、只读诊断与最近日志
sudo systemctl status ry-collab.service --no-pager
sudo journalctl -u ry-collab.service -n 50 --no-pager
sudo runuser -u ry_collab -- /usr/bin/node --env-file=/opt/ry-collab/.env src/collab/admin/main.ts doctor
sudo runuser -u ry_collab -- /usr/bin/node --env-file=/opt/ry-collab/.env src/collab/admin/main.ts status
curl -sS -D - -o /dev/null -H 'Accept: text/html' http://127.0.0.1:18300/
```

**2.5) 首次部署或排障前的只读 ECS 环境预检（非交互，仅输出至 stdout）：**

```bash
printf 'node: %s\n' "$(command -v node || echo MISSING) ($(node -v 2>/dev/null || echo N/A))"
printf 'node24: %s\n' "$(/opt/node24/bin/node -v 2>/dev/null || echo MISSING)"
printf 'rsync: %s\n' "$(command -v rsync || echo MISSING)"
ss -tlnp | grep -E ':(3306|18300)\b' || true
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}' | grep -iE 'NAME|mariadb|mysql|openresty' || true
```

**3) 云服务器手动触发发布正式资料站（将数据库最新正文同步到 `/products/docs/`）：**

```bash
cd /opt/ry-collab/app
sudo runuser -u ry_collab -- /usr/bin/flock /opt/ry-collab/work/publish.lock \
  /usr/bin/env npm_config_cache=/opt/ry-collab/work/npm-cache \
  /usr/bin/node --env-file=/opt/ry-collab/.env /usr/bin/npm run publish
```

**4) 常用服务管理命令速查：**

```bash
# 重启协同后台
sudo systemctl restart ry-collab.service

# 停止 / 启动协同后台
sudo systemctl stop ry-collab.service
sudo systemctl start ry-collab.service

# 查看协同后台状态与实时日志
sudo systemctl status ry-collab.service --no-pager
sudo journalctl -u ry-collab.service -f

# 重载 OpenResty 反代配置（仅改 Nginx 配置后需要）
sudo docker exec $(sudo docker ps --filter "name=openresty" -q) openresty -t
sudo docker exec $(sudo docker ps --filter "name=openresty" -q) openresty -s reload
```

---

## 1. 文件放哪里，谁可以写

| 路径 | 内容及权限 |
| --- | --- |
| `/opt/ry-collab/app/` | 程序、`node_modules/` 和 `dist-collab/`；属主 root，`ry_collab` 只读 |
| `/opt/ry-collab/.env` | 运行配置及密钥；`ry_collab:ry_collab`、`0600` |
| `/opt/ry-collab/work/` | 构建暂存、发布锁及最近 3 份产物；`ry_collab:ry_collab`、`0750` |
| `/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index/products/docs/` | `ry_collab` 唯一可写的网站子目录；文件 `0644`、目录 `0755`，供 OpenResty 容器读取 |

`index/` 及其余子目录仍由官网运维账号管理，不能授予 `ry_collab` 写权限。常驻服务不写本地文件，发布任务才写 `work/` 和 `products/docs/`。

### 本地打包和导出（PowerShell）

```powershell
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
tar.exe --exclude=src/collab/mariadb -czf ry-collab-app.tar.gz package.json package-lock.json src dist-collab
if ($LASTEXITCODE -ne 0) { throw '打包失败' }
$LocalDb = Read-Host '已验收的本地 MariaDB 库名'
$LocalDbUser = Read-Host '本地数据库账号'
$LocalDbPort = Read-Host '本地 MariaDB 端口（回车用 3306）'
if (!$LocalDbPort) { $LocalDbPort = 3306 }
mysqldump --host=127.0.0.1 --port=$LocalDbPort --user=$LocalDbUser --password --single-transaction --no-tablespaces --result-file=ry-collab.sql $LocalDb
if ($LASTEXITCODE -ne 0) { throw '导出失败' }
$Ecs = Read-Host 'SSH 地址（用户@ECS 公网 IP）'
$Port = Read-Host 'SSH 端口（回车用 22）'
if (!$Port) { $Port = 22 }
scp.exe -P $Port ry-collab-app.tar.gz ry-collab.sql "${Ecs}:~/"
if ($LASTEXITCODE -ne 0) { throw '上传失败' }
ssh.exe -p $Port $Ecs
```

SQL 含业务数据和旧会话，传输前应确认本地库已清掉不应随生产上线的测试会话；上传账号的家目录及 SQL 文件应仅该账号可读。不要通过 1Panel 网站文件管理把它上传到网站目录。

### 宿主机 Node、目录及 2 GiB swap（SSH 后执行）

在宿主机安装 Node.js 24（不要创建 1Panel Node 运行环境）。以下在 `/usr/bin/node` 和 `/usr/bin/npm` 尚未安装时，从 Node.js 官方发行目录安装；已有宿主机 Node 24 时直接验证版本即可。

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl xz-utils rsync mariadb-client
if [ ! -x /usr/bin/node ]; then
  (
    set -eu
    case "$(uname -m)" in
      x86_64) arch=x64 ;;
      aarch64) arch=arm64 ;;
      *) echo '请安装对应架构的 Node.js 24' >&2; exit 1 ;;
    esac
    cd "$(mktemp -d)"
    base=https://nodejs.org/dist/latest-v24.x
    curl -fsSLO "$base/SHASUMS256.txt"
    grep -E "  node-v24\.[0-9]+\.[0-9]+-linux-${arch}\.tar\.xz$" SHASUMS256.txt > selected.sha256
    archive=$(awk '{print $2}' selected.sha256)
    curl -fsSLO "$base/$archive"
    sha256sum -c selected.sha256
    sudo tar -xJf "$archive" -C /opt
    sudo ln -s "/opt/${archive%.tar.xz}/bin/node" /usr/bin/node
    sudo ln -s "/opt/${archive%.tar.xz}/bin/npm" /usr/bin/npm
  )
fi
/usr/bin/node --version
/usr/bin/npm --version
```

确认版本是 `v24.x` 再继续。下列命令应在 1Panel 已创建官网站点、且 `index/` 已存在后执行。目标若原来是软链，先由官网运维把它改为真实目录，再执行这一段；不要沿链接给旧目录改权限。

```bash
sudo sh -eu <<'SH'
id ry_collab >/dev/null 2>&1 || useradd --system --user-group --no-create-home --shell /usr/sbin/nologin ry_collab
install -d -o root -g root -m 0755 /opt/ry-collab /opt/ry-collab/app
install -d -o ry_collab -g ry_collab -m 0750 /opt/ry-collab/work
index=/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index
target=$index/products/docs
test "$(realpath -e "$index")" = "$index"
test "$(realpath -m "$target")" = "$target"
[ -d "$index/products" ] || install -d -o root -g root -m 0755 "$index/products"
install -d -o ry_collab -g ry_collab -m 0755 "$target"
test -z "$(find -P "$target" -xdev -type f -links +1 -print -quit)" || {
  echo '目标内有硬链接，请先由官网运维移除链接，再设置归属。' >&2
  exit 1
}
find -P "$target" -xdev -type d -exec chown ry_collab:ry_collab {} + -exec chmod 0755 {} +
find -P "$target" -xdev -type f -exec chown ry_collab:ry_collab {} + -exec chmod 0644 {} +
if [ ! -e /swapfile-ry-collab ]; then
  umask 077
  fallocate -l 2G /swapfile-ry-collab
  mkswap /swapfile-ry-collab
fi
swapon --show=NAME --noheadings | grep -Fxq /swapfile-ry-collab || swapon /swapfile-ry-collab
grep -q '^/swapfile-ry-collab ' /etc/fstab || printf '/swapfile-ry-collab none swap sw 0 0\n' >> /etc/fstab
SH
swapon --show
chmod 600 "$HOME/ry-collab.sql"
sudo tar --no-same-owner -xzf "$HOME/ry-collab-app.tar.gz" -C /opt/ry-collab/app
cd /opt/ry-collab/app
sudo /usr/bin/npm ci --omit=dev
sudo chown -R root:root /opt/ry-collab/app
sudo chmod -R go-w /opt/ry-collab/app
```

核对官网权限：以下两条应成功，且 `find` 不应输出任何路径；有输出时在 1Panel 修正该路径的属主、权限或 ACL，再开发布任务。

```bash
INDEX=/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index
sudo -u ry_collab test -w "$INDEX/products/docs"
sudo -u ry_collab find "$INDEX" -path "$INDEX/products/docs" -prune -o -writable -print
```

## 2. 导入数据库并配置 `.env`

1Panel 中安装 MariaDB **11.4**，将容器的 `3306` 发布到宿主机 **`127.0.0.1:3306`**（Compose 端口映射为 `127.0.0.1:3306:3306`，不开放公网）。在 1Panel 的 MariaDB 管理中建空库 `ry_collab`（`utf8mb4`）和专用账号 `ry_collab`；只给 `ry_collab.*` 权限，包含建表和变更表权限。账号授权主机要允许容器接收到的宿主机连接（容器端可用 `%`，连接限制由上述回环端口和容器网络提供）。用新空库导入；旧测试库不接入服务。

```bash
# 宿主机已安装 mariadb 客户端时：
mariadb --host=127.0.0.1 --port=3306 --user=ry_collab --password ry_collab < "$HOME/ry-collab.sql"

# 宿主机未安装 mariadb 客户端时（通过 1Panel MariaDB 容器导入，支持全量或增量同步 SQL）：
CID=$(docker ps --format '{{.Names}}' | grep -iE 'mariadb|mysql' | head -n 1)
docker exec -i "$CID" mariadb --host=127.0.0.1 --port=3306 --user=ry_collab --password \
  --default-character-set=utf8mb4 --batch --binary-mode ry_collab < "$HOME/ry-collab.sql"
```

若对已有线上库执行**增量章节同步 SQL**（如 `ry-collab-content-sync.sql`），导入前先在宿主机停止协同服务并在 1Panel 备份 `ry_collab`，导入校验通过后再重启服务：

```bash
sudo systemctl stop ry-collab.service
CID=$(docker ps --format '{{.Names}}' | grep -iE 'mariadb|mysql' | head -n 1)
docker exec -i "$CID" mariadb --host=127.0.0.1 --port=3306 --user=ry_collab --password \
  --default-character-set=utf8mb4 --batch --binary-mode ry_collab < /root/ry-collab-content-sync.sql
sudo systemctl start ry-collab.service
```

安装 `.env`，四个应用凭据及数据库密码从终端读取，不写入命令历史。取七牛 `ruiyanrobot` 桶上传密钥；若桶的配置使用专用上传节点，填写实际 HTTPS 上传地址。

```bash
sudo install -o ry_collab -g ry_collab -m 0600 /dev/null /opt/ry-collab/.env
read -rsp 'MariaDB ry_collab 密码：' db_password; echo
read -rp '飞书 App ID：' feishu_id
read -rsp '飞书 App Secret：' feishu_secret; echo
read -rp '七牛 Access Key：' qiniu_ak
read -rsp '七牛 Secret Key：' qiniu_sk; echo
read -rp '七牛 HTTPS 上传地址（回车用 https://up.qiniu.com）：' upload
encoded_db=$(printf %s "$db_password" | /usr/bin/node --input-type=module -e 'import {readFileSync} from "node:fs"; console.log(encodeURIComponent(readFileSync(0,"utf8")))')
sudo tee /opt/ry-collab/.env >/dev/null <<ENV
COLLAB_MARIADB_URL=mariadb://ry_collab:${encoded_db}@127.0.0.1:3306/ry_collab
COLLAB_BIND=127.0.0.1
COLLAB_PORT=18300
COLLAB_ORIGIN=https://editor.ruirobot.cn
FEISHU_APP_ID=${feishu_id}
FEISHU_APP_SECRET=${feishu_secret}
FEISHU_REDIRECT_URI=https://editor.ruirobot.cn/api/auth/feishu/callback
COLLAB_QINIU_BUCKET=ruiyanrobot
COLLAB_QINIU_AK=${qiniu_ak}
COLLAB_QINIU_SK=${qiniu_sk}
COLLAB_QINIU_UPLOAD=${upload:-https://up.qiniu.com}
COLLAB_QINIU_PUBLIC_BASE=https://img.ruiyanrobot.com
COLLAB_PUBLIC_ORIGIN=https://www.ruirobot.cn
COLLAB_WORK_DIR=/opt/ry-collab/work
COLLAB_PUBLISH_TARGET=/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index/products/docs
COLLAB_BUILD_HEAP_MB=768
ENV
unset db_password encoded_db feishu_id feishu_secret qiniu_ak qiniu_sk upload
sudo stat -c '%U:%G %a %n' /opt/ry-collab/.env
```

## 3. 启动服务、反代和飞书

服务启动时自动执行幂等建表。直接交给 systemd 托管一个进程，监听 `127.0.0.1:18300`。

```bash
sudo tee /etc/systemd/system/ry-collab.service >/dev/null <<'UNIT'
[Unit]
Description=Ruiyan collaborative product documentation
Wants=network-online.target
After=network-online.target docker.service

[Service]
Type=simple
User=ry_collab
Group=ry_collab
WorkingDirectory=/opt/ry-collab/app
ExecStart=/usr/bin/node --env-file=/opt/ry-collab/.env src/collab/server/main.ts
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now ry-collab.service
sudo systemctl status ry-collab.service --no-pager
sudo journalctl -u ry-collab.service -n 50 --no-pager
curl -sS -D - -o /dev/null -H 'Accept: text/html' http://127.0.0.1:18300/
```

1. 将 `editor.ruirobot.cn` 的 DNS 指向 ECS。在 1Panel 为该域名建站，申请 Let's Encrypt 证书、开启自动续期和 HTTP 强制跳转 HTTPS。80/443 对公网开放；18300 和数据库留在宿主机回环。OpenResty 容器需使用 **host 网络**，这样单一上游 `127.0.0.1:18300` 才是宿主机服务；在 1Panel 容器详情核对网络模式。若在 bridge，先迁到 host 网络（涉及官网，安排维护窗口）。
2. 在 1Panel 生成的 **`editor.ruirobot.cn` HTTPS `server {}` 内**加入以下完整反代规则，替换已有的 `location /` 或重复的 `/sync` 规则。保留 1Panel 管理的证书、ACME 和 HTTP 跳转配置。保存前在面板检查配置，成功再重载。

```nginx
client_max_body_size 10m;

location / {
    proxy_pass http://127.0.0.1:18300;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location = /sync {
    proxy_pass http://127.0.0.1:18300;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
    proxy_buffering off;
}
```

3. 在飞书开放平台使用瑞研企业自建应用，发布版本并将应用可用范围设为瑞研企业内部的授权成员，不向外部组织开放。服务依赖飞书应用可用范围限制登录；回调地址精确登记为 `https://editor.ruirobot.cn/api/auth/feishu/callback`。浏览器拿凭证直传七牛，文件不经过 ECS，`10m` 只限制反代请求体。踢人时先从飞书应用可用范围移除（防止重新登录），再撤销该用户的现有会话：

```bash
read -rp '要撤销会话的飞书 open_id：' open_id
cd /opt/ry-collab/app
sudo -u ry_collab env npm_config_cache=/opt/ry-collab/work/npm-cache \
  /usr/bin/node --env-file=/opt/ry-collab/.env /usr/bin/npm run admin -- revoke-user "$open_id"
```

## 4. 定时发布、手动执行和回滚

在 1Panel 的计划任务中建立两条任务，按服务器时区每天执行：

| 时间 | 1Panel 任务 | 配置 |
| --- | --- | --- |
| 02:30 | 备份数据库 | 选择 `ry_collab`，保留 7 天（每天一份；若面板按份数配置则选 7 份） |
| 03:00 | Shell 脚本 | 在宿主机执行以下脚本；构建完且通过校验才同步，没改动会返回 `skipped` |

```bash
#!/bin/sh
set -eu
umask 022
cd /opt/ry-collab/app
exec runuser -u ry_collab -- /usr/bin/flock /opt/ry-collab/work/publish.lock \
  /usr/bin/env npm_config_cache=/opt/ry-collab/work/npm-cache \
  /usr/bin/node --env-file=/opt/ry-collab/.env /usr/bin/npm run publish -- --nightly
```

急发或上线首跑，在 1Panel 对这条 Shell 任务点「执行」。没有工作台发布按钮。要从宿主机手动跑，把上面的最后一行改为 `/usr/bin/node --env-file=/opt/ry-collab/.env /usr/bin/npm run publish`，并以 root 执行同一段脚本。Windows 本地联调时先新建独立空目标目录，设置 `COLLAB_WORK_DIR` 与 `COLLAB_PUBLISH_TARGET` 为本机路径，再运行 `npm run publish`；Windows 使用目录同步，公开路径仍是 `/products/docs`。

**回滚**：在 1Panel 暂停发布计划，选一份 `work/versions/` 中的产物。下列命令与计划任务共用 `flock`；恢复后保留产物的发布记录，使工作台和指纹判断反映实际回滚版本。同步不是整站原子切换，若同步途中失败，重新执行回滚或发布可恢复完整产物。下次发布会再次同步数据库中不同于已回滚版本的内容；要持续停留在回滚版本，先保持计划暂停。

```bash
sudo -u ry_collab find /opt/ry-collab/work/versions -mindepth 3 -maxdepth 3 \
  -name .collab-release.json -printf '%TY-%Tm-%Td %TH:%TM:%TS %h\n' | sort -r
read -rp '输入要恢复的完整运行 UUID：' release
sudo -u ry_collab /usr/bin/flock /opt/ry-collab/work/publish.lock /bin/bash -se -- "$release" <<'BASH'
set -eu
umask 022
id=$1
[[ $id =~ ^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$ ]]
src=/opt/ry-collab/work/versions/$id/public-output
dst=/opt/1panel/apps/openresty/openresty/www/sites/www.ruirobot.cn/index/products/docs
[[ $(realpath -e "$src") == "$src" && $(realpath -e "$dst") == "$dst" ]]
[[ -f "$src/index.html" && -f "$src/.collab-release.json" ]]
rm -f -- "$dst/.collab-release.json"
rsync -a --delete --checksum --one-file-system --no-owner --no-group --chmod=D755,F644 \
  --exclude=/.collab-release.json -- "$src/" "$dst/"
next=$(mktemp "$dst/.collab-release.json.XXXXXX")
install -m 0644 "$src/.collab-release.json" "$next"
mv -T -- "$next" "$dst/.collab-release.json"
BASH
curl -fsS -o /dev/null https://www.ruirobot.cn/products/docs/
```

## 5. 上线验收

1. 本地构建工作台、导出已验收的库并上传 → ECS 配置专用用户、目录、swap 和 Node 24 → 1Panel 空库导入 → 写 `.env` → 启动 `ry-collab.service` 自动建表 → 配置 OpenResty 和飞书回调 → 安排 02:30 备份及 03:00 发布，并从 1Panel 手动首跑。
2. 在 `https://editor.ruirobot.cn` 用企业飞书登录，编辑一章，等工作台显示已存数据库；刷新后改动还在，两浏览器打开同一章并看到协同更新。用应用范围外的账号验证不能登录。
3. 确认编辑保存时 `https://www.ruirobot.cn/products/docs/` 不变，手动发布后可看到新正文、型号导航和下载页；再运行一次应返回 `skipped`。发布前后对比官网首页及一个其他页面，确认原 URL 和内容都未被发布覆盖。
