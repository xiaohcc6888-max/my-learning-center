const { request } = require('../../../utils/api');

Page({ data: { document: {}, error: '' }, onLoad(options) { request(`/api/documents/${options.id}`).then((data) => this.setData({ document: data.document || {} })).catch((error) => this.setData({ error: error.message || '文档读取失败' })); } });
