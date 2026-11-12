const { request } = require('../../utils/api');

Page({
  data: { plans: [], error: '' },
  onShow() { this.load(); },
  async load() {
    try { const data = await request('/api/plans'); this.setData({ plans: data.plans || [], error: '' }); }
    catch (error) { this.setData({ error: error.message || '计划读取失败' }); }
  },
  async createPlan() {
    try { await request('/api/plans', { method: 'POST', data: { name: '未命名计划' } }); wx.showToast({ title: '已创建' }); this.load(); }
    catch (error) { this.setData({ error: error.message || '创建失败' }); }
  },
  openPlan(event) { wx.navigateTo({ url: `/pages/plans/detail/detail?id=${event.currentTarget.dataset.id}` }); }
});
