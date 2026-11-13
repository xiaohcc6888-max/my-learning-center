# 校园标识与海面素材来源

- 校徽：杭州师范大学官网“校名校歌校徽校旗”页面，下载日期 2026-11-13。
  - 页面：https://www.hznu.edu.cn/xxgk/xmxhxg/
  - 原图：https://www.hznu.edu.cn/upload/resources/image/2020/06/11/LFWKKRBXLE3DOPPFEQ5XOSBZKA5XO_500x500.jpg
  - 本地：`hznu-crest.jpg`，保留原图，不重绘校徽。
- 官方标识色参考：同页的标准色示意图标注 RGB (5,133,208)，即 `#0585d0`；界面按钮使用更深的蓝色保证文字可读。
  - 示意图：https://www.hznu.edu.cn/upload/resources/image/2020/06/11/KQ5KM231KY5DUPN1EQ5XOSBZKA5XQ_500x500.jpg
- 校徽和校名标识属于杭州师范大学；不将学校标识纳入本项目原创代码的 MIT 授权范围，也不据此表示校方出品。
- 海面实现参考 Three.js 官方 Ocean 示例，使用 npm 依赖中 `Water` 材质，调整为较慢波纹、低分辨率反射和有限帧率。没有嵌入外站网页或视频。
  - 示例：https://threejs.org/examples/webgl_shaders_ocean.html
  - 材质源码：https://github.com/mrdoob/three.js/blob/master/examples/jsm/objects/Water.js
  - 法线贴图：https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/waternormals.jpg
  - 本地：`waternormals.jpg`。Three.js 源码及素材按其仓库 MIT 许可保留来源：https://github.com/mrdoob/three.js/blob/master/LICENSE

海面是登录后学习页面的可切换背景，不表示杭师大真实校园地貌；开场继续使用用户提供的行政楼模型。
