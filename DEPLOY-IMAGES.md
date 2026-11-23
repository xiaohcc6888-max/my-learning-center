# 镜像版部署说明

本文件只适用于包含以下文件的 `portable` 目录：

- `learning-space-images.tar`
- `compose.images.yaml`
- `.env.example`
- `gateway.conf`

这个目录不含源码、`compose.yaml`、`backend/` 或 `frontend/`。需要从源码构建时，请使用源码包里的 `DEPLOY.md`。

## 前置条件

- 安装 Docker Desktop。
- 本机能够访问 Docker Hub，用于拉取 `postgres:16-alpine`、`redis:7-alpine` 和 `nginx:alpine`。
- 镜像包只包含 `learning-space-split-frontend` 和 `learning-space-split-backend` 两个自建镜像。

完全离线部署时，需要提前在有网络的电脑上保存三个基础镜像：

```powershell
docker pull postgres:16-alpine redis:7-alpine nginx:alpine
docker save -o learning-space-base-images.tar postgres:16-alpine redis:7-alpine nginx:alpine
```

目标电脑再执行：

```powershell
docker load -i learning-space-base-images.tar
```

## 配置

在 `portable` 目录执行：

```powershell
Copy-Item .env.example .env
notepad .env
```

至少修改：

```ini
POSTGRES_PASSWORD=换成一串随机字母和数字
APP_PORT=3830
APP_ORIGIN=http://localhost:3830
```

如需启用 Agnes AI，再填写：

```ini
AI_BASE_URL=https://api.agnes-ai.cn/v1
AI_MODEL=agnes-2.5-flash
AI_API_KEY=你的本机密钥
```

不填 `AI_API_KEY` 时，课程、计划、文档、课表、专注和统计仍可使用；AI 对话与 AI 计划会明确提示未配置。

## 启动

```powershell
docker load -i .\learning-space-images.tar
docker compose -f .\compose.images.yaml up -d
```

入口：http://localhost:3830

首次启动是空 PostgreSQL 数据库，需要自行注册账号。

## 检查

```powershell
docker compose -f .\compose.images.yaml ps
Invoke-RestMethod http://localhost:3830/api/health
```

健康接口无需登录，正常结果包含：

```json
{"status":"ok","backend":"fastapi","cache":"redis"}
```

`/dashboard` 需要登录。未登录直接请求会返回 307 并跳转到登录页，这是正常的鉴权行为；在浏览器注册或登录后进入学习空间，才算界面验收通过。

隔离后端测试：

```powershell
docker compose -f .\compose.images.yaml exec -T backend python test_migration.py
```

当前预期为 13 项通过。测试使用临时 SQLite 和随机 Redis 命名空间，不删除真实数据库。

## 数据与更新

PostgreSQL 数据保存在 Docker 命名卷中。单纯更新镜像不会删除数据：

```powershell
docker load -i .\learning-space-images.tar
docker compose -f .\compose.images.yaml up -d
```

停止服务但保留数据：

```powershell
docker compose -f .\compose.images.yaml down
```

不要在没有备份时执行：

```powershell
docker compose -f .\compose.images.yaml down -v
```

后者会删除数据库卷。

## 安全边界

- 默认只监听本机 `127.0.0.1:3830`。
- `.env` 含数据库密码和可选 AI 密钥，不应发给别人或上传仓库。
- 镜像包和 Compose 文件都不包含真实密钥、PostgreSQL 数据卷或学习记录。
- 对外开放时应增加 HTTPS 反向代理并同步修改 `APP_ORIGIN`，不要直接暴露数据库或后端 8000 端口。
