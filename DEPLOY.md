# 学习空间 Docker 部署说明

## 目录内有什么

- `compose.yaml`：从源码构建并启动完整服务。
- `compose.images.yaml`：使用已打包的 `learning-space-split-frontend`、`learning-space-split-backend` 镜像启动。
- `.env.example`：配置模板，不含真实密码和 API 密钥。
- `gateway.conf`：Nginx 同站转发配置。
- `backend/`、`frontend/`：完整源码。

本包不包含 `.env`、本机 PostgreSQL 数据卷、Redis 数据、个人学习记录或任何真实 API 密钥。

镜像包专用步骤另见 `DEPLOY-IMAGES.md`。如果手头只有 `learning-space-images.tar`，请按该文件操作。

## 方式一：源码构建

需要 Docker Desktop，以及能访问 Docker Hub 的网络。

```powershell
Copy-Item .env.example .env
notepad .env
docker compose up -d --build
```

`.env` 至少修改：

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

不填 `AI_API_KEY` 时，课程、计划、文档、课表、专注和统计仍可使用；AI 对话与 AI 计划会明确提示未配置，不会伪造成功。

启动后访问 `http://localhost:3830`。首次启动是空数据库，需要自行注册账号。

## 方式二：加载镜像

先确保镜像包文件 `learning-space-images.tar` 与部署目录在同一层。

```powershell
docker load -i learning-space-images.tar
Copy-Item .env.example .env
notepad .env
docker compose -f compose.images.yaml up -d
```

镜像包只包含本项目的 frontend 和 backend。`postgres:16-alpine`、`redis:7-alpine`、`nginx:alpine` 仍需从 Docker Hub 拉取。如果目标电脑完全离线，需要另外保存这三个基础镜像。

## 检查

```powershell
docker compose ps
Invoke-RestMethod http://localhost:3830/api/health
```

正常结果包含：

```json
{"status":"ok","backend":"fastapi","cache":"redis"}
```

隔离测试：

```powershell
docker compose exec -T backend python test_migration.py
```

测试使用临时 SQLite 和随机 Redis 命名空间，不删除真实数据库。当前预期为 13 项通过。

## 数据与更新

数据库保存在 Docker 命名卷 `learning-space-split_database` 中。

更新源码后可以执行：

```powershell
docker compose up -d --build
```

停止服务但保留数据：

```powershell
docker compose down
```

不要在没有备份时执行：

```powershell
docker compose down -v
```

后者会删除数据库卷。迁移或换电脑前，应单独备份 PostgreSQL，而不是把运行中的数据卷目录直接复制进部署包。

## 网络边界

默认只监听本机 `127.0.0.1:3830`，不会直接暴露到局域网。若要给其他设备访问，请在前面加 HTTPS 反向代理，并同步修改 `APP_ORIGIN`；不要把数据库端口或后端 8000 端口直接开放到公网。
