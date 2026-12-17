/* 插件运行时：给 MusicFree 插件提供 require / XMLHttpRequest / fetch / 模块加载 */
(function () {
  var g = globalThis;
  g.window = g;
  g.global = g;
  g.self = g;

  // ---------- 日志 ----------
  g.console = g.console || {};
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (lv) {
    g.console[lv] = function () {
      try {
        var parts = [];
        for (var i = 0; i < arguments.length; i++) {
          var a = arguments[i];
          parts.push(typeof a === 'object' ? safeStringify(a) : String(a));
        }
        if (g.__nativeLog) g.__nativeLog(parts.join(' '));
      } catch (e) {}
    };
  });

  function safeStringify(o) {
    try { return JSON.stringify(o); } catch (e) { return String(o); }
  }

  // ---------- base64 ----------
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  g.btoa = function (input) {
    var str = String(input), out = '', i = 0;
    for (; i < str.length;) {
      var c1 = str.charCodeAt(i++) & 0xff;
      if (i === str.length) { out += B64.charAt(c1 >> 2) + B64.charAt((c1 & 3) << 4) + '=='; break; }
      var c2 = str.charCodeAt(i++);
      if (i === str.length) { out += B64.charAt(c1 >> 2) + B64.charAt(((c1 & 3) << 4) | ((c2 & 0xf0) >> 4)) + B64.charAt((c2 & 15) << 2) + '='; break; }
      var c3 = str.charCodeAt(i++);
      out += B64.charAt(c1 >> 2) + B64.charAt(((c1 & 3) << 4) | ((c2 & 0xf0) >> 4)) + B64.charAt(((c2 & 15) << 2) | ((c3 & 0xc0) >> 6)) + B64.charAt(c3 & 63);
    }
    return out;
  };
  g.atob = function (input) {
    var str = String(input).replace(/[=]+$/, ''), out = '', bc = 0, bs = 0, idx = 0;
    for (; idx < str.length; idx++) {
      var c = B64.indexOf(str.charAt(idx));
      if (c === -1) continue;
      bs = bc % 4 ? bs * 64 + c : c;
      if (bc++ % 4) out += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6)));
    }
    return out;
  };

  // ---------- XMLHttpRequest ----------
  var pendingXHR = {};
  var ridSeq = 0;

  function XHR() {
    this.readyState = 0;
    this.status = 0;
    this.statusText = '';
    this.responseText = '';
    this.response = '';
    this.responseType = '';
    this.responseURL = '';
    this.timeout = 0;
    this.withCredentials = false;
    this.onreadystatechange = null;
    this.onload = null;
    this.onerror = null;
    this.ontimeout = null;
    this.onloadend = null;
    this.onabort = null;
    this.upload = { addEventListener: function () {}, removeEventListener: function () {} };
    this._headers = {};
    this._respHeaders = {};
    this._id = null;
  }
  XHR.prototype.open = function (method, url, asyncFlag) {
    this._method = String(method || 'GET').toUpperCase();
    this._url = String(url);
    this.readyState = 1;
    if (this.onreadystatechange) this.onreadystatechange();
  };
  XHR.prototype.setRequestHeader = function (k, v) { this._headers[String(k)] = String(v); };
  XHR.prototype.getResponseHeader = function (k) {
    var lk = String(k).toLowerCase();
    for (var key in this._respHeaders) if (key.toLowerCase() === lk) return this._respHeaders[key];
    return null;
  };
  XHR.prototype.getAllResponseHeaders = function () {
    var lines = [];
    for (var k in this._respHeaders) lines.push(k + ': ' + this._respHeaders[k]);
    return lines.join('\r\n');
  };
  XHR.prototype.abort = function () {
    if (this._id && pendingXHR[this._id]) {
      delete pendingXHR[this._id];
      this.readyState = 4;
      this.status = 0;
      if (this.onreadystatechange) this.onreadystatechange();
      if (this.onabort) this.onabort();
    }
  };
  XHR.prototype.send = function (body) {
    var self = this;
    var id = 'x' + (++ridSeq);
    this._id = id;
    pendingXHR[id] = this;
    var payload = body === undefined || body === null ? '' : String(body);
    try {
      g.__nativeHttp(id, self._method || 'GET', self._url || '', safeStringify(self._headers), payload, self.timeout || 30000);
    } catch (e) {
      setTimeout(function () { g.__httpDone(id, false, 0, '{}', '', String(e)); }, 0);
    }
  };

  // 原生回调
  g.__httpDone = function (id, ok, status, headersJSON, bodyText, errMsg) {
    var xhr = pendingXHR[id];
    if (!xhr) return;
    delete pendingXHR[id];
    if (!ok) {
      xhr.readyState = 4;
      xhr.status = 0;
      if (xhr.onreadystatechange) xhr.onreadystatechange();
      if (xhr.onerror) xhr.onerror({ message: errMsg });
      if (xhr.onloadend) xhr.onloadend();
      return;
    }
    try { xhr._respHeaders = JSON.parse(headersJSON || '{}'); } catch (e) { xhr._respHeaders = {}; }
    xhr.status = status;
    xhr.statusText = status >= 200 && status < 300 ? 'OK' : '';
    xhr.responseText = bodyText || '';
    xhr.response = xhr.responseType === 'json' ? (bodyText ? JSON.parse(bodyText) : null) : xhr.responseText;
    xhr.readyState = 4;
    if (xhr.onreadystatechange) xhr.onreadystatechange();
    if (xhr.onload) xhr.onload();
    if (xhr.onloadend) xhr.onloadend();
  };

  g.XMLHttpRequest = XHR;

  // ---------- fetch ----------
  g.fetch = function (input, init) {
    init = init || {};
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var method = (init.method || 'GET').toUpperCase();
    var headers = init.headers || {};
    var body = init.body === undefined || init.body === null ? '' : String(init.body);
    return new Promise(function (resolve, reject) {
      var id = 'f' + (++ridSeq);
      var xhr = new XHR();
      pendingXHR[id] = xhr;
      xhr._method = method;
      xhr._url = url;
      try {
        g.__nativeHttp(id, method, url, safeStringify(headers), body, init.timeout || 30000);
      } catch (e) { reject(e); return; }
      var timer = setInterval(function () {
        if (!pendingXHR[id]) {
          clearInterval(timer);
          if (xhr.status === 0 && !xhr.responseText) { reject(new Error('网络请求失败')); return; }
          resolve({
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            url: url,
            headers: { get: function (k) { return xhr.getResponseHeader(k); } },
            text: function () { return Promise.resolve(xhr.responseText); },
            json: function () { return Promise.resolve(JSON.parse(xhr.responseText)); }
          });
        }
      }, 10);
    });
  };

  // ---------- 模块加载 ----------
  var pluginDefs = {};

  function resolveModule(name) {
    var libs = g.__LIBS || {};
    name = String(name);
    if (libs[name]) return libs[name];
    var stripped = name.replace(/^node:/, '');
    if (libs[stripped]) return libs[stripped];
    if (name.indexOf('crypto-js') === 0 && libs['crypto-js']) {
      var C = libs['crypto-js'];
      var sub = name.replace('crypto-js/', '');
      if (C[sub]) return C[sub];
      if (/^enc-/.test(sub)) {
        var e = C.enc[sub.replace('enc-', '').replace('utf8', 'Utf8').replace('base64url', 'Base64url').replace('base64', 'Base64').replace('hex', 'Hex')];
        if (e) return e;
      }
      return C;
    }
    if (name === 'buffer') return { Buffer: undefined };
    throw new Error('App 未内置模块: ' + name);
  }
  g.require = resolveModule;

  g.__loadPlugin = function (id, source) {
    try {
      var module = { exports: {} };
      var exportsObj = module.exports;
      var fn = new Function('module', 'exports', 'require', 'globalThis', 'window', 'console', source);
      fn(module, exportsObj, resolveModule, g, g, g.console);
      var def = module.exports || {};
      if (!def || typeof def !== 'object') throw new Error('插件未导出对象');
      var keys = [];
      for (var k in def) if (typeof def[k] === 'function') keys.push(k);
      pluginDefs[id] = def;
      return safeStringify({
        ok: true,
        platform: def.platform || def.name || '',
        version: def.version || '',
        author: def.author || '',
        methods: keys
      });
    } catch (e) {
      return safeStringify({ ok: false, error: String((e && e.message) || e) });
    }
  };

  g.__hasMethod = function (id, method) {
    var d = pluginDefs[id];
    return !!(d && typeof d[method] === 'function');
  };

  g.__callPlugin = function (callId, id, method, argsJSON) {
    var def = pluginDefs[id];
    if (!def) { g.__nativeDone(callId, false, safeStringify({ error: '插件未加载' })); return; }
    var fn = def[method];
    if (typeof fn !== 'function') { g.__nativeDone(callId, false, safeStringify({ error: '插件不支持 ' + method })); return; }
    var args = [];
    try { args = argsJSON ? JSON.parse(argsJSON) : []; } catch (e) { args = []; }
    Promise.resolve()
      .then(function () { return fn.apply(def, args); })
      .then(function (res) {
        g.__nativeDone(callId, true, res === undefined ? 'null' : safeStringify(res));
      })
      .catch(function (e) {
        g.__nativeDone(callId, false, safeStringify({ error: String((e && e.message) || e) }));
      });
  };
})();