# 第三方与素材说明

应用业务代码在本目录新写，旧个人学习空间仓库只用于了解需要保留的行为，没有将其业务源码复制进本项目。

## UI 设计参考

按用户指定，视觉规范参考 [Summer Checkin](https://github.com/gdut4140/summer-checkin) 与 [summer-checkin-ui-skill](https://github.com/gdut4140/summer-checkin-ui-skill)，使用其雪境、云端主题的配色与玻璃面板、按钮状态等设计约定。Vue 页面与业务逻辑由本项目独立实现，不复制原应用源码。此设计参考不应表述为作者独创的视觉规范。主题切换仅存储界面偏好，不涉及 AI 调用。

UI 指南的 MIT 许可保存在 `notices/summer-checkin-ui-skill.LICENSE.txt`。

`frontend/public/campus/building.jpg` 是从用户提供的封面 HTML 内嵌照片中原样提取的同一素材，仅作为本地界面背景，不依赖第三方图片链接。

## 框架

Vue、Vite、FastAPI、Uvicorn、SQLAlchemy、psycopg、httpx、PostgreSQL 及其传递依赖分别遵循自身许可证。依赖清单与前端锁文件保留，不宣称这些基础实现为原创。

## 校园封面

`frontend/public/campus/cover.html` 来自用户提供的“杭师大行政楼-动态封面.html”v9。该文件内含 Three.js、OrbitControls、建筑模型与实景照片；保留原始内嵌许可。用户提供的说明见同目录 `SOURCE-NOTES.md`，其中列明交互参考及模型照片来源。接入并不意味着获得照片、模型等素材的额外公开授权。

本项目添加进入学习中心的外层界面，原封面文件未改写。对封面中内嵌第三方代码的许可不得删除。用户确认素材公开范围后再决定 GitHub 可见性。
