<h1 align="center">
  <span style="color:#ffffff;">我的</span>
  <span style="color:#d7ef83;">学习空间</span>
</h1>

<p align="center">
  🌱 让每一次专注，都留下生长的痕迹
</p>

<p align="center">
  <strong>个人学习与专注工作台</strong> · 课程表 · 计划 · 专注 · AI 学习助手 · 微信小程序
</p>

> 本项目基于 [xiaohcc6888-max/xiaohcc-zixi](https://github.com/xiaohcc6888-max/xiaohcc-zixi) 二次开发，原项目采用 MIT License。本版本定位为个人学习空间，同时保留完整的账号、计划、课程表、文档和 AI 学习功能，并提供微信小程序端。

<p align="center">

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

</p>

<p align="center">
  <a href="#-功能亮点">功能亮点</a> ·
  <a href="#-截图">截图</a> ·
  <a href="#-快速开始">快速开始</a> ·
  <a href="#-部署docker">部署</a> ·
  <a href="#-常见问题">FAQ</a> ·
  <a href="#-路线图">路线图</a>
</p>

---

## ✨ 功能亮点

| 亮点 | 说明 |
|---|---|
| 📅 **个人课程表** | 按周一至周日和 12 个固定时间段查看课程，支持手动添加和 PDF / JPG / PNG 课表识别导入 |
| 🎯 **闭环学习流** | 计划 → 任务 → 专注 → 复盘，数据全程联动 |
| 📝 **AI 与豆包工作流** | 可使用原项目在线 AI，也可复制模板给豆包生成计划，再粘贴回本站离线整理 |
| 📚 **知识库 RAG** | 上传 md / pdf / docx / txt，向量检索后基于你的文档回答 |
| 🧑 **个人账号** | 用户名 + 密码登录/注册，不使用邮箱验证码；首个新账号可接管旧个人版数据 |
| 📊 **数据可视化** | 专注趋势、学科分布和学习活跃情况，进步一目了然 |

## 📸 截图

<p align="center">
  <img src="public/start.png" width="85%" alt="产品进入页" />
  <br/>
  <em>产品进入页 · 多场景主题，切换场景整页换色</em>
</p>

## 🧩 功能总览

### 个人课表
- 以周一至周日展示课程安排
- 记录课程名称、节次、开始和结束时间、教室与教师
- 一次拖入多张 PDF、JPG、JPEG 或 PNG 课表，系统逐张识别并合并，识别后先预览核对，再保存到课表
- 课表截图会使用 OCR 识别“星期—节次—课程详情”列表格式；重复课程会保留，不会自动合并

### 学习计划
- 任务制进度：`已完成任务 / 总任务`
- **文档工作室**：Markdown 撰写计划文档，复制豆包模板并粘贴结果，本站本地整理任务
- 计划、任务和专注数据三方联动

### 专注与统计
- 番茄钟：25 / 45 / 60 分钟专注，完成自动记录
- 统计页：近 7 天专注趋势、学科分布和学习活跃情况

### AI 与豆包离线整理
- 在计划或文档工作室点击“整理”，复制内置模板
- 把课程目标、考试时间、每天可用时间等资料交给豆包
- 将豆包按模板输出的 Markdown 粘贴回来，点击“整理并放入文档”
- 可以使用网页端和小程序端的在线 AI；不想联网时仍可以走豆包输出 + 本站本地整理流程


### 其他
- 保留原项目主题配置，个人版不展示旧的多人和登录入口
- 网站和小程序都需要用户名 + 密码登录；不使用邮箱验证码

## 🛠 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Next.js 16（App Router）、React 19、TypeScript、Tailwind CSS v4 |
| 后端 | Next.js API Routes、AI SDK、Prisma ORM |
| 数据库 | PostgreSQL 16 + pgvector（向量检索）、Prisma |
| AI | OpenAI 兼容 API（默认 Agnes，可切换任意服务商）|
| 实时 | 个人页面内的流式 AI 回复 |
| 可视化 | Recharts、Motion |

## 🏗 架构概览

```
浏览器
  │
  └─ HTTP/HTTPS ──► Nginx（反向代理）
                       └─ Next.js 应用（:3000）
                            │
                            └─ Prisma ──► PostgreSQL 16 + pgvector
```

- **Next.js 应用**：页面、API、AI 智能体、知识库
- **PostgreSQL**：主数据 + pgvector 向量检索（文档分块 / 用户记忆）

## 🚀 快速开始

### 环境要求

| 依赖 | 版本 |
|---|---|
| Node.js | 18+ |
| PostgreSQL | 16（建议 `pgvector/pgvector` 镜像，向量检索需要 pgvector 扩展）|

### 本地开发

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env   # 填入真实 API Key 与数据库地址

# 3. 生成 Prisma Client
npx prisma generate

# 4. 初始化数据库（建表 + 写入引导模板等种子数据）
npx prisma db push
npx prisma db seed

# 5. 启动（两个进程）
npm run dev        # Next.js 前端（:3000）
```

> **数据库升级**：本项目使用手写 SQL 迁移，见 `prisma/*.sql`，已有数据库按需执行对应文件。计划的豆包整理流程不需要配置 AI API Key。

## 🔑 环境变量

| 变量 | 说明 |
|---|---|
| `DATABASE_URL` | PostgreSQL 连接串 |
| `DASHSCOPE_API_KEY` | 在线 AI 接口密钥；使用在线 AI 时需要 |
| `DASHSCOPE_MODEL` | 旧版在线 AI 接口配置，可选 |
| `DASHSCOPE_BASE_URL` | 旧版在线 AI 接口地址，可选 |
| `EMBEDDING_API_KEY` | 旧版知识库向量接口，可选 |
| `EMBEDDING_MODEL` | 旧版向量模型配置，可选 |
| `EMBEDDING_BASE_URL` | 旧版向量接口地址，可选 |
| `BETTER_AUTH_SECRET` | 用户名登录会话密钥 |
| `BETTER_AUTH_URL` | 登录回调和可信来源地址 |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | Server Actions 加密密钥（`openssl rand -hex 32`）|
| `PERSONAL_OWNER_NAME` | 个人空间显示名称（可选，默认“晓红”）|
| `PERSONAL_OWNER_EMAIL` | 个人空间内部邮箱标识（可选）|

## 📁 项目结构

```
├── src/
│   ├── app/                 # App Router 页面与 API 路由
│   │   ├── (auth)/          # 兼容旧地址，个人版不展示登录流程
│   │   ├── (dashboard)/     # 课表 / 计划 / 统计 / 设置等
│   │   ├── agent/           # AI 智能体页
│   │   └── api/             # 后端接口（chat / ai / knowledge / plans…）
│   ├── components/          # UI 组件（专注室 / 智能体 / 统计…）
│   ├── lib/                 # 业务逻辑、AI 工具、RAG 检索、记忆
│   ├── config/ context/     # 场景配置、全局状态
│   └── styles/ types/       # 全局样式、共享类型
├── prisma/                  # Schema、种子数据、SQL 迁移
├── scripts/                 # 部署、文档提取、重置密码等工具
└── nginx/                   # 反向代理配置
```

## 🧰 内置脚本工具

| 脚本 | 用途 |
|---|---|
| `scripts/reset-password.ts` | 管理员重置用户密码（scrypt 与 Better Auth 兼容）|
| `scripts/extract_pdf.py` / `extract_docx.py` / `ocr_schedule.py` | 知识库与课表 PDF / Word 文本提取、课表截图 OCR |
| `scripts/deploy.sh` / `deploy.ps1` | Docker 镜像构建与上传部署 |
| `scripts/server-setup.sh` | 新服务器初始化（装 Docker / 开端口）|

## 🗄 数据模型

26 张表，按模块分组：

| 模块 | 表 |
|---|---|
| 用户与认证 | `user` · `session` · `account` |
| 学习核心 | `courseschedule` · `plan` · `plantask` · `todo` · `studyrecord` |
| AI 智能体 | `agentrun` · `agentstep` · `agentapproval` · `agentdecision` · `agenttoolcall` · `usermemory` · `aihistory` · `conversation` · `conversationmessage` |
| 知识库 / 文档 | `document` · `documentchunk` · `knowledgedoc` · `plantemplate` · `documenttemplate` |
| 其他 | `notification` · `agentschedule` · `tokenusage` |

> 完整字段见 `prisma/schema.prisma`。

## 🐳 部署（Docker）

```bash
# 一键部署（前端 + PostgreSQL + Nginx）
docker compose up -d --build
```

- 需提供 `DASHSCOPE_API_KEY`、`EMBEDDING_API_KEY`、`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` 等环境变量
- `BETTER_AUTH_URL` 设置为服务器的公网地址（不含端口，走 Nginx 80）
- 首次部署后需初始化数据库：`prisma db push` + `prisma db seed`
- 生产环境注意：修改 `docker-compose.yml` 中 PostgreSQL 默认密码；容器内置 Python 用于 PDF / Word 文本提取和课表截图 OCR

## ❓ 常见问题

**需要登录吗？**
需要。使用用户名 + 密码登录；新用户可以直接创建账号，不需要邮箱验证码。

**知识库上传 PDF / Word 报"文本提取失败"？**
容器内置了 Python + PyPDF2 + python-docx，确认部署的镜像包含这些依赖。

**课表文件没有识别出课程怎么办？**
课表导入要求文件中包含星期、节次和课程名称。PDF 建议使用带文字层的版本；JPG、JPEG、PNG 截图会自动 OCR。导入后可以在识别结果中核对课程，再确认保存。

## 🗺 路线图

- [ ] HTTPS 上线（需配置域名 + Let's Encrypt 证书）
- [ ] 忘记密码自助流程（邮件链接重置，需接入 SMTP）
- [ ] 数据库定期自动备份
- [ ] 更多场景主题

## 🙏 致谢

- [Next.js](https://nextjs.org) · [React](https://react.dev) · [Tailwind CSS](https://tailwindcss.com)
- [Prisma](https://www.prisma.io) · [PostgreSQL](https://www.postgresql.org) · [pgvector](https://github.com/pgvector/pgvector)
- [Better Auth](https://better-auth.com) · [AI SDK](https://ai-sdk.dev) · [Motion](https://motion.dev)

## 📄 License

[MIT](./LICENSE)

原项目的版权声明和 MIT License 已保留。新增及修改部分由当前维护者负责。
