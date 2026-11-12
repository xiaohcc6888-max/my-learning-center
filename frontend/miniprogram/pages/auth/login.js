const { request, setAuthToken } = require('../../utils/api');

Page({
  data: { username: '', password: '', registerMode: false, loading: false, error: '' },
  onShow() { if (wx.getStorageSync('authToken')) wx.switchTab({ url: '/pages/dashboard/dashboard' }); },
  onUsername(event) { this.setData({ username: event.detail.value }); },
  onPassword(event) { this.setData({ password: event.detail.value }); },
  toggleMode() { this.setData({ registerMode: !this.data.registerMode, error: '' }); },
  async submit() {
    const username = this.data.username.trim();
    const password = this.data.password;
    if (username.length < 2 || password.length < 8) { this.setData({ error: '用户名至少 2 个字符，密码至少 8 位' }); return; }
    this.setData({ loading: true, error: '' });
    try {
      const endpoint = this.data.registerMode ? '/api/auth/sign-up/email' : '/api/auth/sign-in/username';
      const body = this.data.registerMode ? { email: `mini-${encodeURIComponent(username)}@local.study`, name: username, username, displayUsername: username, password } : { username, password };
      const data = await request(endpoint, { method: 'POST', data: body });
      if (data.token) setAuthToken(data.token);
      wx.switchTab({ url: '/pages/dashboard/dashboard' });
    } catch (error) { this.setData({ error: error.message || '操作失败，请检查服务地址' }); }
    finally { this.setData({ loading: false }); }
  }
});
