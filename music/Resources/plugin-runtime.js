/* 插件运行时：支持两种音源
   1) MusicFree 插件（module.exports + search/getMediaSource...）
   2) 洛雪 LX 音源（globalThis.lx + on(request) + musicUrl）
*/
(function () {
  var g = globalThis;
  g.window = g;
  g.global = g;
  g.self = g;

  function safeStringify(o) {
    try { return JSON.stringify(o); } catch (e) { return String(o); }
  }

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
    this.timeout = 30000;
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
  XHR.prototype.open = function (method, url) {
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
    try { xhr.response = xhr.responseType === 'json' ? (bodyText ? JSON.parse(bodyText) : null) : xhr.responseText; }
    catch (e2) { xhr.response = xhr.responseText; }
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
      var xhr = new XHR();
      var id = 'f' + (++ridSeq);
      xhr._id = id;
      xhr._method = method;
      xhr._url = url;
      xhr._headers = headers;
      pendingXHR[id] = xhr;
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

  // ---------- 定时器（交给原生调度） ----------
  var timerSeq = 0;
  var timers = {};
  g.setTimeout = function (fn, ms) {
    var id = 't' + (++timerSeq);
    timers[id] = { fn: fn, repeat: false };
    try { if (g.__nativeTimer) g.__nativeTimer(id, Number(ms) || 0, false); } catch (e) {}
    return id;
  };
  g.setInterval = function (fn, ms) {
    var id = 'i' + (++timerSeq);
    timers[id] = { fn: fn, repeat: true };
    try { if (g.__nativeTimer) g.__nativeTimer(id, Number(ms) || 0, true); } catch (e) {}
    return id;
  };
  g.clearTimeout = function (id) { delete timers[id]; };
  g.clearInterval = function (id) { delete timers[id]; };
  g.__timerFire = function (id) {
    var t = timers[id];
    if (!t) return;
    if (!t.repeat) delete timers[id];
    try {
      if (typeof t.fn === 'function') t.fn();
    } catch (e) {
      if (g.console && g.console.error) g.console.error('定时器回调出错: ' + String((e && e.message) || e));
    }
  };
  g.queueMicrotask = function (fn) { Promise.resolve().then(fn); };

  // ---------- 模块加载 ----------
  var pluginDefs = {};
  var pluginKinds = {};
  var lxSlots = {};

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
    throw new Error('App 未内置模块: ' + name);
  }
  g.require = resolveModule;

  // ---------- 简易 buffer / 加密 ----------
  function cryptoLib() {
    return (g.__LIBS || {})['crypto-js'];
  }

  g.__hexOf = function (buf) {
    if (buf == null) return '';
    if (typeof buf === 'string') {
      var s = '';
      for (var i = 0; i < buf.length; i++) s += ('0' + buf.charCodeAt(i).toString(16)).slice(-2);
      return s;
    }
    if (buf.__hex !== undefined) return buf.__hex;
    if (buf.byteLength !== undefined) {
      var out = '';
      var view = new Uint8Array(buf);
      for (var j = 0; j < view.length; j++) out += ('0' + view[j].toString(16)).slice(-2);
      return out;
    }
    return '';
  };
  g.__fromHex = function (hex) {
    var s = '';
    for (var i = 0; i < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
    return s;
  };
  g.__toBuffer = function (data) {
    if (data && data.__hex !== undefined) return data;
    if (typeof data === 'string') return { __hex: g.__hexOf(data), length: data.length, toString: function () { return data; } };
    if (data && data.length !== undefined) return { __hex: g.__hexOf(data), length: data.length };
    return { __hex: '', length: 0 };
  };

  var lxUtils = {
    crypto: {
      md5: function (s) { var C = cryptoLib(); return C ? C.MD5('' + s).toString() : ''; },
      sha1: function (s) { var C = cryptoLib(); return C ? C.SHA1('' + s).toString() : ''; },
      sha256: function (s) { var C = cryptoLib(); return C ? C.SHA256('' + s).toString() : ''; },
      randomBytes: function (n) {
        var out = [];
        for (var i = 0; i < n; i++) out.push(Math.floor(Math.random() * 256));
        return out;
      },
      aesEncrypt: function (buf, mode, key, iv) {
        var C = cryptoLib();
        if (!C) throw new Error('缺少加密库');
        var hex = g.__hexOf(buf);
        var encrypted = C.AES.encrypt(C.enc.Hex.parse(hex), C.enc.Hex.parse(key), {
          iv: iv ? C.enc.Hex.parse(iv) : undefined,
          mode: C.mode[mode] || C.mode.CBC,
          padding: C.pad.Pkcs7
        });
        return C.enc.Base64.parse(encrypted.toString()).toString(C.enc.Hex);
      },
      rsaEncrypt: function () { throw new Error('App 暂不支持需要 RSA 加密的音源'); }
    },
    buffer: {
      from: function (data) { return g.__toBuffer(data); },
      bufToString: function (buf, format) {
        var hex = g.__hexOf(buf);
        if (format === 'hex') return hex;
        if (format === 'base64') return g.btoa(g.__fromHex(hex));
        return g.__fromHex(hex);
      },
      concatBuffers: function (a, b) { return g.__toBuffer(g.__hexOf(a) + g.__hexOf(b)); }
    }
  };

  function lxRequest(url, options, callback) {
    var opt = options || {};
    var cb = typeof callback === 'function' ? callback : function () {};
    var headers = {};
    var src = opt.headers || {};
    for (var k in src) headers[k] = src[k];
    var body = '';
    if (opt.form) {
      var pairs = [];
      for (var fk in opt.form) pairs.push(encodeURIComponent(fk) + '=' + encodeURIComponent(opt.form[fk]));
      body = pairs.join('&');
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (opt.body !== undefined && opt.body !== null) {
      body = typeof opt.body === 'string' ? opt.body : safeStringify(opt.body);
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    } else if (opt.formData) {
      body = safeStringify(opt.formData);
    }
    var xhr = new XHR();
    xhr._headers = headers;
    xhr.timeout = opt.timeout || 20000;
    xhr.onload = function () {
      cb(null, { statusCode: xhr.status, headers: xhr._respHeaders, body: xhr.responseText, raw: xhr.responseText });
    };
    xhr.onerror = function (e) { cb(new Error((e && e.message) || '网络请求失败'), null); };
    try { xhr.open(opt.method || 'GET', url); } catch (e) {}
    xhr.send(body);
  }

  function makeLx(id, meta) {
    var handlers = {};
    var info = { sources: {} };
    var slot = { handlers: handlers, info: info };
    slot.lx = {
      EVENT_NAMES: { request: 'request', inited: 'inited', updateAlert: 'updateAlert' },
      version: '2.0.0',
      env: 'mobile',
      currentScriptInfo: meta || {},
      on: function (ev, fn) { handlers[ev] = fn; },
      send: function (ev, data) {
        if (ev === 'inited' && data && data.sources) info.sources = data.sources;
      },
      request: lxRequest,
      utils: lxUtils
    };
    lxSlots[id] = slot;
    return slot;
  }

  g.__loadPlugin = function (id, source, kind, meta) {
    try {
      pluginKinds[id] = kind || 'mf';
      if (kind === 'lx') {
        var slot = makeLx(id, meta || {});
        var G = Object.create(g);
        G.globalThis = G;
        G.lx = slot.lx;
        var lxFn = new Function('module', 'exports', 'require', 'globalThis', 'window', 'console', source);
        lxFn({ exports: {} }, {}, resolveModule, G, G, g.console);
        if (typeof slot.handlers.request !== 'function') {
          return safeStringify({ ok: false, error: '这个音源没有注册播放接口（可能不是洛雪音源）' });
        }
        var sources = {};
        var qualitys = {};
        for (var key in slot.info.sources) {
          sources[key] = (slot.info.sources[key] && slot.info.sources[key].name) || key;
          qualitys[key] = (slot.info.sources[key] && slot.info.sources[key].qualitys) || [];
        }
        if (Object.keys(sources).length === 0) {
          return safeStringify({ ok: false, error: '音源初始化没有返回支持的平台' });
        }
        return safeStringify({
          ok: true,
          kind: 'lx',
          platform: (meta && meta.name) || '',
          version: (meta && meta.version) || '',
          author: (meta && meta.author) || '',
          sources: sources,
          qualitys: qualitys
        });
      }

      var module = { exports: {} };
      var fn = new Function('module', 'exports', 'require', 'globalThis', 'window', 'console', source);
      fn(module, module.exports, resolveModule, g, g, g.console);
      var def = module.exports || {};
      if (!def || typeof def !== 'object') throw new Error('插件未导出对象');
      var keys = [];
      for (var k2 in def) if (typeof def[k2] === 'function') keys.push(k2);
      pluginDefs[id] = def;
      return safeStringify({
        ok: true,
        kind: 'mf',
        platform: def.platform || def.name || '',
        version: def.version || '',
        author: def.author || '',
        methods: keys
      });
    } catch (e) {
      return safeStringify({ ok: false, error: String((e && e.message) || e) });
    }
  };

  function lxSource(id, musicItem, quality) {
    var slot = lxSlots[id];
    if (!slot || typeof slot.handlers.request !== 'function') {
      return Promise.reject(new Error('音源未就绪'));
    }
    var src = (musicItem && (musicItem.source || musicItem.platform)) || 'wy';
    var declared = slot.info.sources || {};
    var supported = [];
    for (var k in declared) supported.push(String(k).toLowerCase());
    if (supported.length > 0 && supported.indexOf(String(src).toLowerCase()) === -1) {
      return Promise.reject(new Error('这个音源不支持 ' + src));
    }
    return Promise.resolve()
      .then(function () {
        return slot.handlers.request({
          source: src,
          action: 'musicUrl',
          info: { type: quality, musicInfo: musicItem }
        });
      })
      .then(function (res) {
        if (typeof res === 'string' && res) return { url: res };
        if (res && res.url) return { url: res.url };
        throw new Error('没拿到播放链接');
      });
  }

  g.__hasMethod = function (id, method) {
    if (pluginKinds[id] === 'lx') return method === 'getMediaSource';
    var d = pluginDefs[id];
    return !!(d && typeof d[method] === 'function');
  };

  g.__callPlugin = function (callId, id, method, argsJSON) {
    var args = [];
    try { args = argsJSON ? JSON.parse(argsJSON) : []; } catch (e) { args = []; }
    var promise;
    if (pluginKinds[id] === 'lx') {
      if (method !== 'getMediaSource') {
        g.__nativeDone(callId, false, safeStringify({ error: '洛雪音源只能提供播放链接' }));
        return;
      }
      promise = lxSource(id, args[0], args[1]);
    } else {
      var def = pluginDefs[id];
      if (!def) { g.__nativeDone(callId, false, safeStringify({ error: '插件未加载' })); return; }
      var fn = def[method];
      if (typeof fn !== 'function') { g.__nativeDone(callId, false, safeStringify({ error: '插件不支持 ' + method })); return; }
      promise = Promise.resolve().then(function () { return fn.apply(def, args); });
    }
    promise
      .then(function (res) { g.__nativeDone(callId, true, res === undefined ? 'null' : safeStringify(res)); })
      .catch(function (e) { g.__nativeDone(callId, false, safeStringify({ error: String((e && e.message) || e) })); });
  };
})();