# 校园标识与海面素材来源

- 校徽：杭州师范大学官网“校名校歌校徽校旗”页面，下载日期 2026-11-13。
  - 页面：https://www.hznu.edu.cn/xxgk/xmxhxg/
  - 原图：https://www.hznu.edu.cn/upload/resources/image/2020/06/11/LFWKKRBXLE3DOPPFEQ5XOSBZKA5XO_500x500.jpg
  - 本地：`hznu-crest.jpg`，保留原图，不重绘校徽。
- 官方标识色参考：同页的标准色示意图标注 RGB (5,133,208)，即 `#0585d0`；界面按钮使用更深的蓝色保证文字可读。
  - 示意图：https://www.hznu.edu.cn/upload/resources/image/2020/06/11/KQ5KM231KY5DUPN1EQ5XOSBZKA5XQ_500x500.jpg
- 校徽和校名标识属于杭州师范大学；不将学校标识纳入本项目原创代码的 MIT 授权范围，也不据此表示校方出品。
- 浅海光纹参考 [Subframe Tidal caustics](https://www.subframe.com/motion/tidal-caustics) 的屏幕空间焦散做法，改为更浅、更慢、无池底格线的版本，并加入有限帧率、像素预算与减少动态支持。没有嵌入外站网页或视频。许可见 `/licenses/subframe-tidal-caustics.txt`。

浅海光纹是登录后学习页面的可切换背景，不表示杭师大真实校园地貌；开场继续使用用户提供的行政楼模型。

暮山流雾使用 [Vanta FOG](https://github.com/tengbao/vanta/blob/f8b351906688b56f0fc744e53bde81fc3c56f150/src/vanta.fog.js) 的流雾着色器。保留上游噪声与流动算法，新增暮色、月盘和三层山脊。许可见 `/licenses/vanta-fog.txt`。
