# 协同后台本机部署手册（Windows）

本文档用于在本机开发、联调、重置测试库和本地构建打包。**云服务器生产部署请单独查看 [deploy.md](./deploy.md)。**

---

## 1. 环境要求与目录布局

- **Node.js**：`v24.x`
- **MariaDB**：`11.4+`（仓库已内置便携版 MariaDB 11.4.9 于 `src/collab/mariadb/`，该目录已被 `.gitignore` 忽略，不会提交到 Git，打包上传云服务器时也会自动排除）
- **仓库根目录**：`ProductCenter/`

| 本机路径 | 说明 |
| --- | --- |
| `src/collab/mariadb/bin/` | 本机便携版 MariaDB 11.4.9 可执行程序（`mariadbd.exe`、`mariadb.exe`、`mariadb-dump.exe`） |
| `src/collab/mariadb/data/` | 本机数据库数据目录（持久化存放，不在临时 `.cache/` 中） |
| `.cache/collab-backups/` | 执行 `reset-from-content` 等管理命令时的本地 SQL 自动备份目录 |
| `.env` | 本机运行环境变量（不提交 Git；模板见 `.env.example`） |
| `dist-collab/` | 协同后台前端构建产物（`npm run build:collab` 生成） |

---

## 2. 本机数据库（MariaDB 11.4）启停与初始化

### 2.1 启动本机 MariaDB（默认监听 `127.0.0.1:3307`）

在 `ProductCenter/` 目录下执行（PowerShell）：

```powershell
Start-Process -FilePath ".\src\collab\mariadb\bin\mariadbd.exe" -ArgumentList @(
  "--datadir=$PWD\src\collab\mariadb\data",
  "--bind-address=127.0.0.1",
  "--port=3307",
  "--log-error=$PWD\src\collab\mariadb\mariadbd.err",
  "--character-set-server=utf8mb4",
  "--collation-server=utf8mb4_unicode_ci"
) -WindowStyle Hidden
```

检查端口是否已监听：

```powershell
netstat -ano | Select-String ':3307'
```

### 2.2 停止本机 MariaDB

```powershell
.\src\collab\mariadb\bin\mariadb-admin.exe --host=127.0.0.1 --port=3307 --user=root shutdown
```

### 2.3 首次初始化空库与账号（仅首次需要）

如果重装或清空了 `src/collab/mariadb/data/`，重新初始化数据目录并建库：

```powershell
# 1. 初始化系统表
.\src\collab\mariadb\bin\mariadb-install-db.exe --datadir="$PWD\src\collab\mariadb\data"

# 2. 按 2.1 启动 mariadbd 后，建库并授权（将 CHANGE_ME 替换为 .env 中的密码）
@"
CREATE DATABASE IF NOT EXISTS ry_collab CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'ry_collab'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES, LOCK TABLES
  ON ry_collab.* TO 'ry_collab'@'127.0.0.1';
FLUSH PRIVILEGES;
"@ | .\src\collab\mariadb\bin\mariadb.exe --host=127.0.0.1 --port=3307 --user=root
```

---

## 3. 本机 `.env` 关键配置

复制 `.env.example` 为 `.env` 后，确认本机数据库与备份工具指向 `src/collab/mariadb/` 下的 MariaDB 11.4：

```env
COLLAB_MARIADB_URL=mariadb://ry_collab:<URL编码后的密码>@127.0.0.1:3307/ry_collab
COLLAB_BIND=127.0.0.1
COLLAB_PORT=18300
COLLAB_ORIGIN=http://127.0.0.1:18300
COLLAB_DUMP_BIN=src/collab/mariadb/bin/mariadb-dump.exe
COLLAB_BACKUP_DIR=.cache/collab-backups
```

> 飞书登录（`FEISHU_*`）与七牛存储（`COLLAB_QINIU_*`）凭据按实际环境填写，勿提交到 Git。

---

## 4. 启动本机协同后台

```powershell
# 1. 安装/同步依赖（package.json 有变更时执行）
npm install

# 2. 构建前端工作台
npm run build:collab

# 3. 启动协同后台（监听 http://127.0.0.1:18300）
npm start
```

开发模式（带前端热更新调试）：

```powershell
npm run dev
```

---

## 5. 从 `content/` 清空重导本机数据库

当修改了仓库 `content/` 下的 Markdown 源码（例如合并拆分表格）且确认无未保存的协同编辑时，可执行全量清空重导（会自动先备份到 `.cache/collab-backups/`）：

```powershell
npm run admin -- reset-from-content
```

---

## 6. 本机联调发布正式资料站（可选）

如需在本机演练从 MariaDB 构建静态资料站，请先在 `.env` 中指定独立的本机空目录，避免误写生产路径：

```env
COLLAB_WORK_DIR=.cache/local-publish-work
COLLAB_PUBLISH_TARGET=.cache/local-publish-docs
COLLAB_PUBLIC_ORIGIN=http://127.0.0.1:4321
```

然后执行：

```powershell
npm run publish
```

---

## 7. 上线前本机自检与打包

推送或上传到云服务器前，建议在本机跑完静态检查、构建与测试：

```powershell
npm run check:static
npm run build:collab
```

确认无误后，按 [deploy.md](./deploy.md) 中的步骤打包上传至云服务器。
