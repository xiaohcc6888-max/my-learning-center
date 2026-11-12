const { request } = require('../../utils/api');
const { formatDate } = require('../../utils/format');

Page({
  data: { date: formatDate(new Date()), todayCourses: 0, activePlans: 0, pendingTasks: 0, docCount: 0, error: '' },
  onShow() { this.load(); },
  async load() {
    this.setData({ error: '' });
    try {
      const [schedule, plans, docs] = await Promise.all([request('/api/schedule'), request('/api/plans'), request('/api/documents')]);
      const weekday = new Date().getDay() || 7;
      const todayCourses = (schedule.courses || []).filter((item) => item.weekday === weekday).length;
      const activePlans = (plans.plans || []).filter((item) => item.status === 'active').length;
      const pendingTasks = (plans.plans || []).reduce((sum, item) => sum + Number(item.pendingTasks || 0), 0);
      this.setData({ todayCourses, activePlans, pendingTasks, docCount: (docs.documents || []).length });
    } catch (error) { this.setData({ error: error.message || '暂时无法读取数据，请检查 3800 服务' }); }
  },
  openSchedule() { wx.switchTab({ url: '/pages/schedule/schedule' }); },
  openPlans() { wx.switchTab({ url: '/pages/plans/plans' }); },
  openAi() { wx.navigateTo({ url: '/pages/ai/ai' }); }
});
