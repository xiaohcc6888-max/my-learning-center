const { setBaseUrl } = require('./utils/api');

// 真机使用时请替换为已经备案并配置到微信 request 合法域名的 HTTPS 地址。
// 微信开发者工具本地调试可暂时填写 http://localhost:3800。
setBaseUrl('http://localhost:3800');

App({
  globalData: {
    appName: '晓红的个人学习空间'
  }
});
