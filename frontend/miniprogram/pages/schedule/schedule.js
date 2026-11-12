const { request, upload } = require('../../utils/api');

Page({
  data: { weekdays: ['一', '二', '三', '四', '五', '六', '日'], groups: [[], [], [], [], [], [], []], loading: false, uploadIndex: 0, uploadTotal: 0, error: '' },
  onShow() { this.load(); },
  async load() {
    try {
      const data = await request('/api/schedule');
      const groups = this.data.weekdays.map((_, index) => (data.courses || []).filter((course) => course.weekday === index + 1));
      this.setData({ groups, error: '' });
    } catch (error) { this.setData({ error: error.message || '课表读取失败' }); }
  },
  chooseImages() {
    wx.chooseMedia({ count: 9, mediaType: ['image'], sourceType: ['album', 'camera'], success: (res) => this.importFiles(res.tempFiles || []) });
  },
  async importFiles(files) {
    if (!files.length) return;
    this.setData({ loading: true, uploadIndex: 0, uploadTotal: files.length, error: '' });
    const errors = [];
    let saved = 0;
    for (let index = 0; index < files.length; index += 1) {
      this.setData({ uploadIndex: index + 1 });
      try {
        const result = await upload('/api/schedule/import', files[index].tempFilePath);
        for (const course of result.courses || []) { await request('/api/schedule', { method: 'POST', data: course }); saved += 1; }
        if (result.warnings && result.warnings.length) errors.push(...result.warnings);
      } catch (error) { errors.push(`第${index + 1}张：${error.message || '识别失败'}`); }
    }
    this.setData({ loading: false, error: errors.length ? `已导入 ${saved} 门课程；${errors.join('；')}` : `已导入 ${saved} 门课程` });
    this.load();
  }
});
