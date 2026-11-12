const { request } = require('../../../utils/api');

Page({
  data: { id: '', plan: {}, tasks: [], error: '' },
  onLoad(options) { this.setData({ id: options.id }); this.load(); },
  async load() { try { const [plan, tasks] = await Promise.all([request(`/api/plans/${this.data.id}`), request(`/api/plans/${this.data.id}/tasks`)]); this.setData({ plan, tasks: tasks.tasks || [] }); } catch (error) { this.setData({ error: error.message || '计划读取失败' }); } },
  async toggleTask(event) { const id = event.currentTarget.dataset.id; const task = this.data.tasks.find((item) => item.id === id); if (!task) return; try { await request(`/api/plans/${this.data.id}/tasks`, { method: 'PATCH', data: { taskId: id, status: task.status === 'done' ? 'pending' : 'done' } }); this.load(); } catch (error) { this.setData({ error: error.message || '任务更新失败' }); } }
});
