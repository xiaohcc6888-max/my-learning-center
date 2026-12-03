let baseUrl = '';

function setBaseUrl(url) {
  baseUrl = String(url || '').replace(/\/$/, '');
}

function setAuthToken(token) {
  if (token) wx.setStorageSync('authToken', token);
  else wx.removeStorageSync('authToken');
}

function authHeader() {
  const token = wx.getStorageSync('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function request(path, options = {}) {
  const rawMethod = String(options.method || 'GET').toUpperCase();
  const needsOverride = rawMethod === 'PATCH';
  const method = needsOverride ? 'POST' : rawMethod;
  const overrideHeader = needsOverride ? { 'X-HTTP-Method-Override': rawMethod } : {};
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${baseUrl}${path}`,
      method,
      data: options.data,
      header: { 'content-type': 'application/json', ...authHeader(), ...overrideHeader, ...(options.header || {}) },
      timeout: options.timeout || 30000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data);
        else reject(new Error(res.data && res.data.error ? res.data.error : `请求失败（${res.statusCode}）`));
      },
      fail: reject
    });
  });
}

function upload(path, filePath) {
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${baseUrl}${path}`,
      filePath,
      name: 'file',
      header: authHeader(),
      timeout: 90000,
      success(res) {
        let data;
        try { data = JSON.parse(res.data); } catch (_) { data = {}; }
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(data);
        else reject(new Error(data.error || `识别失败（${res.statusCode}）`));
      },
      fail: reject
    });
  });
}

module.exports = { setBaseUrl, setAuthToken, request, upload };
