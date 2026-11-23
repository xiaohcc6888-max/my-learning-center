const { request } = require('../../utils/api');
const { formatDate } = require('../../utils/format');

const BOOKMARK_KEY = 'study-atlas:dashboard-page';
const sheets = [
  { id: 'calculus', label: '微积分 · 曲面' },
  { id: 'tree', label: '数据结构 · 搜索树' },
  { id: 'waves', label: '傅里叶 · 谐波' }
];

Page({
  data: { date: formatDate(new Date()), todayCourses: 0, activePlans: 0, pendingTasks: 0, docCount: 0, error: '',
    sheet: sheets[0], previous: null
  },
  onLoad() {
    try {
      const saved = wx.getStorageSync(BOOKMARK_KEY);
      const sheet = sheets.find(item => item.id === saved);
      if (sheet) this.setData({ sheet });
    } catch (_) { /* The default sheet also works without storage. */ }
  },
  turnPage() {
    if (this.data.previous) return;
    const previous = this.data.sheet;
    const index = sheets.findIndex(item => item.id === previous.id);
    const sheet = sheets[(index + 1) % sheets.length];
    this.setData({ sheet, previous });
    try { wx.setStorageSync(BOOKMARK_KEY, sheet.id); } catch (_) { /* Optional persistence. */ }
    this.turnTimer = setTimeout(() => this.finishTurn(), 650);
  },
  finishTurn() {
    clearTimeout(this.turnTimer);
    if (this.data.previous) this.setData({ previous: null });
  },
  onHide() { this.finishTurn(); },
  onUnload() { clearTimeout(this.turnTimer); },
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
