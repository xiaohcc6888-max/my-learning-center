# 我的学习空间：原界面的前后端分离版

此版本以用户已修改的完整 Next.js/React 项目为基础，保留其界面、课表、计划工作室、文档、专注和统计；后端业务迁移至 FastAPI。它不是此前 Vue 精简版的继续开发。

## 启动

复制 `.env.example` 为 `.env`，设置随机数据库密码，然后执行：

```powershell
docker compose up -d --build
```

本地入口：http://localhost:3830 。接口文档：http://localhost:3830/api/docs 。

源码构建、数据保留和安全边界见 [DEPLOY.md](DEPLOY.md)；只有现成镜像包时使用 [DEPLOY-IMAGES.md](DEPLOY-IMAGES.md)。

## 服务

| 服务 | 职责 |
|---|---|
| frontend | 原 Next.js/React 页面及客户端交互；服务器渲染通过 HTTP 读取 FastAPI |
| backend | FastAPI，身份验证、权限、业务数据、文件上传、课表识别 |
| db | 独立 PostgreSQL 数据卷 |
| redis | 用户隔离缓存、失效版本和共享请求限流；故障时数据查询回数据库 |
| gateway | 同一个站点下将 `/api/*` 送到 FastAPI，其他页面送到 Next.js |

前端容器没有数据库连接串和 AI 密钥。Next 的 Server Actions 仅保留为原交互的 HTTP 适配层，不直接查询数据库。SSR 仍会在 Node 上运行，这与业务后端独立部署并不冲突。

## 已迁移并验证的范围

账号注册／登录／退出、Bearer 会话、跨用户数据隔离、课程读写、待办、计划及 Markdown 勾选任务同步、文档读写、专注完成记录去重、统计、会话历史、通知与用量读取。头像使用 5 个预设，上传／OSS 入口已移除；OCR 接口已移至 Python，但真实图片／课表样本的兼容性需要逐项验证。

登录后的学习空间提供一个可拖动的常驻学习伙伴：右下角头像可打开独立对话、读取当天/昨天摘要并复用它自己的会话记忆；记忆不在主页面展开展示。

AI 对话和 AI 计划生成已通过后端环境变量接入 Agnes AI（当前模型 `agnes-2.5-flash`）；模型密钥只存在于后端容器环境，不进入前端。自动 Agent 执行、向量知识库和互联网搜索尚未启用，返回明确提示，不返回模拟成功。头像上传和 OSS 依赖已移除。

此版本不宣称已完成全部高级功能迁移，也没有大规模负载测试或“高并发性能”结论。已做的是职责分离、连接池、两个 API 工作进程及 Redis 缓存／限流。

## 数据与验证

新建 PostgreSQL 和上传文件卷，与旧项目隔离。当前电脑已先备份再复制旧数据，旧数据库没有修改；真实备份和 `.env` 不上传 GitHub。初次在其他电脑部署是空库，可自行注册，不会包含本机私人学习记录。

```powershell
docker compose exec -T backend python test_migration.py
```

测试将 DATABASE_URL 强制替换为临时 SQLite，只使用 Redis 的随机测试命名空间，不删除真实数据库。容器中 13 项测试包含真实 Redis 跨客户端读取、隔离、失效和共享限流，以及伙伴会话的本人删除和消息清理。

## 后续

AI 对话和计划生成已经接通真实模型；知识库检索、互联网搜索和自动 Agent 仍待后续实现。微信前端已保留在 `frontend/miniprogram`，后续统一接口地址和真机配置；不将当前代码状态描述为已通过微信真机或发布审核。

设计参考采用用户指定的 frontend-design 和本机 taste-skill；以保留原界面为准。原项目许可保留于 LICENSE，来源说明放在仓库文档中，不额外占用应用页面。
