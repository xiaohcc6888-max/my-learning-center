const { request } = require('../../utils/api');

Page({
  data: { input: '', messages: [], loading: false, error: '' },
  onInput(event) { this.setData({ input: event.detail.value }); },
  async send() {
    const content = this.data.input.trim();
    if (!content || this.data.loading) return;
    const messages = [...this.data.messages, { id: `user-${Date.now()}`, role: 'user', content }];
    this.setData({ input: '', messages, loading: true, error: '' });
    try {
      const data = await request('/api/ai', { method: 'POST', timeout: 120000, data: { messages: messages.map((item) => ({ role: item.role, content: item.content })) } });
      const reply = typeof data === 'string' ? data : (data.text || data.content || data.error || 'AI 暂时没有返回内容');
      this.setData({ messages: [...messages, { id: `assistant-${Date.now()}`, role: 'assistant', content: reply }] });
    } catch (error) { this.setData({ error: error.message || 'AI 请求失败，请检查 API 配置' }); }
    finally { this.setData({ loading: false }); }
  }
});
