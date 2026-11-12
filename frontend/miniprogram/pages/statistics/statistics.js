const { request } = require('../../utils/api');

Page({
  data: { stats: { courses: 0, plans: 0, doneTasks: 0, documents: 0 }, error: '' },
  onShow() { this.load(); },
  async load() {
    try { const data = await request('/api/stats'); this.setData({ stats: data.stats || {}, error: '' }); }
    catch (error) { this.setData({ error: error.message || '统计读取失败' }); }
  }
});
