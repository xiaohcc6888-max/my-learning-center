const { request } = require('../../utils/api');
const { formatDate } = require('../../utils/format');

Page({
  data: { documents: [], error: '' },
  onShow() { this.load(); },
  async load() {
    try {
      const data = await request('/api/documents');
      this.setData({ documents: (data.documents || []).map((doc) => ({ ...doc, updatedAt: formatDate(doc.updatedAt) })), error: '' });
    } catch (error) { this.setData({ error: error.message || '文档读取失败' }); }
  },
  openDoc(event) { wx.navigateTo({ url: `/pages/docs/detail/detail?id=${event.currentTarget.dataset.id}` }); }
});
