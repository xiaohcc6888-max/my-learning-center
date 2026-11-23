# 我的学习空间 · Personal Study Space

前后端分离的个人校园学习空间，采用 **Next.js 16 (React 19) + FastAPI + PostgreSQL + Redis + Nginx** 架构，集成杭州师范大学仓前校区行政楼 3D 校园封面、6 套实景动态主题、番茄专注自习台、课表表格识图导入、Markdown 学习计划工作室与 AI 学习伙伴。

---

## 界面预览

### 校园封面 · 3D 仓前行政楼与四时天光主题

| 海洋蓝（Ocean） | 极光湖岸（Aurora） |
| :---: | :---: |
| ![海洋蓝封面](docs/screenshots/cover-ocean.png) | ![极光湖岸封面](docs/screenshots/cover-aurora.png) |

| 暮山流雾（Mist） | 自习工作台与番茄专注 |
| :---: | :---: |
| ![暮山流雾封面](docs/screenshots/cover-mist.png) | ![自习工作台](docs/screenshots/dashboard-focus.png) |

### 课表周视图与学习计划工作室

| 课程表周视图 | 学习计划工作室 |
| :---: | :---: |
| ![课程表周视图](docs/screenshots/schedule-week.png) | ![学习计划工作室](docs/screenshots/plans-studio.png) |

---

## 核心功能

- **6 套实景主题与 3D 校园封面**：支持海洋蓝、暖木书房、星夜、极光湖岸、暮山流雾、卡其素笺 6 套场景主题与 WebGL/渐变氛围光影；内置杭州师范大学仓前校区行政楼交互式 3D 模型、三模式校园实时时钟、可收起顶栏胶囊导航及平滑路由过渡。
- **番茄专注与今日工作台**：提供 25 / 45 / 60 分钟预设、沉浸专注模式（长按退出）、专注完成记录幂等去重、今日待办以及近 7 天学习统计图表。
- **课表管理与 RapidOCR 流式识图导入**：支持周视图 / 日视图切换与节次状态提醒；支持 JPG / PNG 课表截图与 PDF 导入，后端通过星期列内自适应行高流式分段与解析路由，兼容跨行折行教师姓名、长班级花名册过滤及同节次多场次课程拆分识别。
- **学习计划工作室与文档编辑**：支持目标与周计划管理、Markdown 文档编辑与勾选任务双向同步、并发保存乐观锁校验（`baseUpdatedAt`）。
- **常驻 AI 学习伙伴**：登录后右下角提供可拖动悬浮伙伴头像，可打开独立对话读取近期学习摘要，并通过后端环境变量接入 Agnes AI（默认配置模板 `agnes-2.5-flash`）；模型密钥仅保存在后端容器环境，不透传给前端。自动 Agent 执行、向量知识库与联网搜索尚未启用，调用时返回明确状态提示。
- **多端后端兼容**：FastAPI 后端支持 Cookie 与 Bearer Token 鉴权，并支持 `X-HTTP-Method-Override: PATCH` 中间件及多图上传解析，同时服务网页端与配套微信小程序客户端。

---

## 服务架构与目录结构

| 服务 | 技术栈 | 职责 |
|---|---|---|
| `frontend` | Next.js 16 / React 19 / Three.js | 校园 3D 封面、学习工作台页面交互；SSR 通过内部 HTTP 调用 FastAPI，不直连数据库 |
| `backend` | Python / FastAPI / SQLAlchemy / RapidOCR | 身份鉴权、跨用户数据隔离、课程/计划/文档/专注业务接口、课表图片 OCR 与 PDF 提取、AI 对话代理 |
| `db` | PostgreSQL 16 | 持久化业务数据，保存在独立 Docker 命名卷中 |
| `redis` | Redis 7 | 用户隔离缓存、版本失效与共享请求限流（异常时自动回退数据库查询） |
| `gateway` | Nginx Alpine | 同站统一入口，将 `/api/*` 转发至 FastAPI，其余页面路由转发至 Next.js |

```text
.
├── backend/              # FastAPI 应用、数据库模型、缓存限流、OCR 脚本与契约回归测试
├── frontend/             # Next.js 网页前端、实景主题资源、Three.js 场景与前端单元测试
├── docs/screenshots/     # 项目界面预览截图
├── compose.yaml          # 从源码构建并启动完整五容器栈
├── compose.images.yaml   # 基于已构建镜像启动的 Compose 配置
├── gateway.conf          # Nginx 反向代理配置
├── DEPLOY.md             # 源码构建、运维升级与安全边界指南
├── DEPLOY-IMAGES.md      # 离线/镜像包部署说明
└── ARCHITECTURE.md       # 前后端分离与接口迁移说明
```

---

## 快速启动（Docker Compose）

### 1. 配置环境变量

```powershell
Copy-Item .env.example .env
```

编辑 `.env`（至少修改数据库密码）：

```ini
POSTGRES_PASSWORD=replace_with_random_letters_and_digits
APP_PORT=3830
APP_ORIGIN=http://localhost:3830

# 可选：启用 AI 对话与 AI 计划生成
AI_BASE_URL=https://api.agnes-ai.cn/v1
AI_MODEL=agnes-2.5-flash
AI_API_KEY=你的密钥
```

> 不填写 `AI_API_KEY` 时，课表、待办、计划、文档、番茄专注和统计功能均可正常使用。

### 2. 构建并启动

```powershell
docker compose up -d --build
```

- 网页入口：<http://localhost:3830>
- FastAPI 接口文档：<http://localhost:3830/api/docs>
- 健康检查接口：<http://localhost:3830/api/health>（正常返回 `{"status":"ok","backend":"fastapi","cache":"redis"}`）

更多源码升级、预打包镜像部署、数据卷备份与防火墙边界说明见 [DEPLOY.md](DEPLOY.md) 与 [DEPLOY-IMAGES.md](DEPLOY-IMAGES.md)。

---

## 测试与验证

### 后端隔离契约与课表 OCR 回归测试

测试会自动切换到临时 SQLite 数据库与随机 Redis 测试命名空间，不修改生产 PostgreSQL 数据：

```powershell
docker compose exec -T backend python test_migration.py
```

当前包含 **18** 项后端测试（覆盖鉴权隔离、乐观并发控制、任务同步、伙伴会话清理、`X-HTTP-Method-Override`、真实 Redis 缓存/限流及 15 门课表 OCR 表格/多行回归校验）。在本地无 Redis 环境变量运行时会跳过 1 项真实 Redis 用例，容器内 18 项全部执行。

### 前端类型检查与单元测试

```powershell
cd frontend
npx tsc --noEmit
npx tsx --test tests/auth-redirect.test.ts tests/campus-day.test.ts
```

当前包含 TypeScript 静态类型检查及 **11** 项前端单元测试（覆盖登录安全重定向与课表时段状态判定）。

---

## 安全边界与开源说明

- 仓库仅提供 `.env.example` 模板，不包含任何真实 `.env`、私钥、API 密钥或个人生产数据库备份；`backend` 默认通过宿主机/Nginx 反向代理对外暴露，不应直接把 PostgreSQL 5432 或后端 8000 端口暴露在公网。
- 项目原始许可保留于 [LICENSE](LICENSE)，校园建筑与视觉素材来源说明见 [frontend/public/campus/ASSET-SOURCES.md](frontend/public/campus/ASSET-SOURCES.md)。
