/*!
 * @name 多音源合集（第一批测试版）
 * @description 星海 + HelloWorld + 宇宙，合并为单文件；同平台自动按顺序尝试多个音源
 * @version 1.0.0-test1
 * @author ways0210
 *
 * 本文件由原始音源模块组合而成：
 * 1. 星海音乐源 v3.2.23
 * 2. HelloWorld 音源 260925
 * 3. 宇宙音源 v1.0.3
 *
 * 各模块原有解析逻辑独立保留；统一注册一个音源入口。
 * 当某模块取链失败时，自动尝试下一模块。
 */

(function () {
  'use strict';

  const __mergeModules = Object.create(null);
  const __moduleOrder = ['xinghai', 'helloworld', 'universe'];
  let __mergeInitialized = false;

  function __mergeRegisterHandler(id, handler) {
    if (!__mergeModules[id]) __mergeModules[id] = {};
    __mergeModules[id].handler = handler;
    __mergeTryInitialize();
  }

  function __mergeRegisterSources(id, sources) {
    if (!__mergeModules[id]) __mergeModules[id] = {};
    __mergeModules[id].sources = sources || {};
    __mergeTryInitialize();
  }

  function __mergeTryInitialize() {
    if (__mergeInitialized) return;
    if (!__moduleOrder.every(id => __mergeModules[id]?.handler && __mergeModules[id]?.sources)) return;

    const mergedSources = Object.create(null);
    const platformNames = { wy: '网易云音乐', tx: 'QQ音乐', kw: '酷我音乐', kg: '酷狗音乐', mg: '咪咕音乐', qs: '汽水音乐' };
    for (const id of __moduleOrder) {
      const defs = __mergeModules[id].sources;
      for (const [source, def] of Object.entries(defs)) {
        if (source === 'local') continue;
        if (!mergedSources[source]) mergedSources[source] = { name: (platformNames[source] || def.name || source) + '（多音源）', type: def.type || 'music', actions: [], qualitys: [] };
        const target = mergedSources[source];
        for (const action of (def.actions || [])) if (!target.actions.includes(action)) target.actions.push(action);
        for (const quality of (def.qualitys || [])) if (!target.qualitys.includes(quality)) target.qualitys.push(quality);
      }
    }

    const { EVENT_NAMES, on, send } = globalThis.lx;
    on(EVENT_NAMES.request, async ({ source, action, info } = {}) => {
      const errors = [];
      let hadHandler = false;
      for (const id of __moduleOrder) {
        const module = __mergeModules[id];
        const def = module.sources?.[source];
        if (!def || !def.actions?.includes(action)) continue;
        if (action === 'musicUrl' && !(def.qualitys || []).includes(info?.type)) continue;
        hadHandler = true;
        try {
          const result = await module.handler({ source, action, info });
          if (result !== undefined && result !== null && result !== '') return result;
        } catch (error) {
          errors.push(id + ': ' + (error?.message || String(error)));
        }
      }
      if (action !== 'musicUrl' && hadHandler) return null;
      if (!hadHandler) throw new Error('没有可处理的音源：' + source + ' / ' + action + ' / ' + (info?.type || ''));
      throw new Error((platformNames[source] || source) + ' 所有音源均失败：' + (errors.join('；') || '未返回有效结果'));
    });

    __mergeInitialized = true;
    send(EVENT_NAMES.inited, { status: true, openDevMode: false, openDevTools: false, sources: mergedSources });
    console.log('[多音源合集] 初始化完成：星海 + HelloWorld + 宇宙');
  }

  function __makeModuleBridge(id) {
    const lx = globalThis.lx;
    return {
      on(event, handler) {
        if (event === lx.EVENT_NAMES.request) { __mergeRegisterHandler(id, handler); return; }
        return lx.on(event, handler);
      },
      send(event, payload) {
        if (event === lx.EVENT_NAMES.inited) { __mergeRegisterSources(id, payload?.sources || {}); return; }
        return lx.send(event, payload);
      }
    };
  }
  // ============================================================
  // 星海音乐源 v3.2.23
  // ============================================================
(function () {
  'use strict';
/*!
 * @name         星海音乐源
 * @description  GDAPI | 聚合 | ChKSz API | 全平台支持 24bit FLAC；QQ 音源部分时段不可用（会尽量维持）｜建议与反馈：https://yy.kxwa.top/survey.php?k=192ee708d4721bc9077f8f1738296c1b
 * @version      v3.2.23
 * @author       万去了了 / 科学大魔王
 * @homepage     https://zddyr.top/
 * @see          http://gc.kxwa.top/
 * @lastUpdate   2026-12-07
 * @update       旧域名已被注册局封禁（原因不详，暂未收到邮件通知），必须更新到本版才能继续使用；如仍失败请加 QQ 群 1137764231
 * @qqgroup      1137764231（星海音乐 & 科网技术交流群）
 * @license      仅供学习交流，请支持正版
 */

const { EVENT_NAMES, request, env } = globalThis.lx;
const __bridge = __makeModuleBridge('xinghai');
const on = __bridge.on.bind(__bridge);
const send = __bridge.send.bind(__bridge);

// ==================== 用户配置区域 ====================
const KW_DECRYPT_PROXY = {
    url: '',
    allowEncryptedLossless: false,
    urlParamName: 'url',
    ekeyParamName: 'ekey',
};

const CHKSZ_CONFIG = {
    apikey: '',
    enableNetease: true,
    enableQQ: true,
};

// 卡密：预留（暂不启用）
const LICENSE_CONFIG = {
    code: '',
};
// ====================================================

const URL_CONFIG = {
    domains: {
        primary: 'yy.kxwa.top',         // 主 API（旧域名被注册局封禁，统一走这个）
        middle:  'yy.kxwa.top',         // 兼容字段：与主域名一致（不再使用旧域名）
        backup:  'yy.kxwa.top',         // 备用：与主一致
        gdStudio: 'music-api.gdstudio.xyz',
        chkszNew: 'api.chksz.com'
    },
    paths: {
        backend: '/lx/api/',
        version: '/lx/versionh2.php',
        update: '/lx/vers.php',
        ip: '/ip.php',
        gdApi: '/api.php',
        chkszNetease: '/api/163_music',
        chkszQQ: '/api/qq_music'
    },
    gdParams: 'use_xbridge3=true&loader_name=forest&need_sec_link=1&sec_link_scene=im&theme=light'
};

const buildUrl = (domainKey, pathKey, extraQuery = '') => {
    const domain = URL_CONFIG.domains[domainKey];
    const path = URL_CONFIG.paths[pathKey];
    if (!domain || !path) throw new Error(`URL配置错误: ${domainKey} / ${pathKey}`);
    let url = `https://${domain}${path}`;
    if (extraQuery) {
        if (extraQuery.startsWith('&') && !path.includes('?')) {
            url += '?' + extraQuery.substring(1);
        } else {
            url += extraQuery;
        }
    }
    return url;
};

// 主域名在部分地区会被 DNS 污染/拦截：网络失败或 5xx 时自动切到备用域名重试一次。
// 只作用于主 API 域名的请求，第三方接口（GD / ChkSz）不受影响。
// 自有 API 域名：统一走 yy.kxwa.top（旧域名已被注册局封禁，回退列表自动去重）
// 触发条件：网络错误 / 无响应 / 5xx；第三方接口（GD / ChkSz）不参与。
const API_HOSTS = Array.from(new Set([
    URL_CONFIG.domains.primary,
    URL_CONFIG.domains.middle,
    URL_CONFIG.domains.backup,
]));

/** 按 URL 当前所在级别，生成「本级 + 后面所有兜底级别」的尝试序列 */
const fallbackChain = (url) => {
    const idx = API_HOSTS.findIndex((h) => h && url.includes(h));
    if (idx < 0) return [url];
    const host = API_HOSTS[idx];
    return API_HOSTS.slice(idx).map((h) => url.replace(host, h));
};

const requestWithFallback = (url, options, callback) => {
    const chain = [...new Set(fallbackChain(url))].filter(Boolean);
    if (chain.length <= 1) return request(url, options, callback);
    const tryAt = (i) => {
        request(chain[i], options, (err, resp) => {
            const failed = !!err || !resp ||
                (typeof resp.statusCode === 'number' && resp.statusCode >= 500);
            if (!failed || i + 1 >= chain.length) return callback(err, resp);
            tryAt(i + 1);
        });
    };
    tryAt(0);
};

const SCRIPT_VERSION = 'v3.2.23';
const SCRIPT_NAME = 'XingHaiMusicSource';
const SOURCE_MAP = { tx: 'qq', mg: 'migu', kw: 'kw', kg: 'kg', qs: 'qs' };
const PLATFORM_NAMES = { wy: '网易云音乐', tx: 'QQ音乐', kw: '酷我音乐', kg: '酷狗音乐', mg: '咪咕音乐', qs: '汽水音乐' };
const MUSIC_QUALITIES = {
    wy: ['128k','320k','flac','hires','atmos','master'],
    tx: ['128k','192k','320k','flac','hires','atmos','atmos_plus','master'],
    // 上游没有真母带：master / hires 与 flac 拿到的是同一个文件（16bit/44.1kHz），
    // 有全景声资源的曲子还会给 4 声道有损 Ogg，兼容性反而更差。最高只留无损。
    kw: ['128k','320k','flac'],
    kg: ['128k','320k','flac','hires','atmos','master'],
    mg: ['128k','320k','flac'],
    qs: ['128k','320k','flac','spatial','hires']
};

const CHKSZ_NETEASE_LEVEL_MAP = {
    '128k': 'standard', '320k': 'exhigh', 'flac': 'lossless',
    'hires': 'hires', 'atmos': 'jymaster', 'master': 'jymaster'
};

const CHKSZ_QQ_SIZE_MAP = {
    '128k': '128k', '192k': '320k', '320k': '320k',
    'flac': 'flac', 'hires': 'hires',
    'atmos': 'master', 'atmos_plus': 'master', 'master': 'master'
};

const GD_BR_MAP = { '128k':'128', '320k':'320', 'flac':'740', 'hires':'999' };
const GD_SUPPORTED_QUALITIES = new Set(['128k','320k','flac','hires']);

const TOKEN_TTL = 4 * 60 * 1000;   // 服务端有效期 5 分钟，本地提前 1 分钟换新，避开边界过期

let userIp = null;
let userToken = '';
let tokenTimestamp = 0;
let clientHeader = '';
let deviceId = '';
let availablePlatforms = [];
const extraCache = new Map();

// -------------------- 工具函数 --------------------
function isBuffer(obj) {
    return obj && typeof obj === 'object' &&
        ((typeof Buffer !== 'undefined' && Buffer.isBuffer(obj)) ||
        (typeof obj.constructor === 'function' && obj.constructor.name === 'Buffer'));
}

function safeParseBody(body) {
    if (typeof body === 'string') {
        const trimmed = body.trim();
        if (/^[{["]/.test(trimmed)) { try { return JSON.parse(trimmed); } catch (e) {} }
        return body;
    }
    if (typeof body === 'object' && body !== null) {
        try { if (typeof body.toString === 'function' && body.toString() !== '[object Object]') body = body.toString('utf-8'); } catch (e) {}
        if (typeof body === 'object' && !isBuffer(body)) return body;
    }
    try {
        if (isBuffer(body)) {
            if (globalThis.lx?.utils?.buffer?.bufToString) body = globalThis.lx.utils.buffer.bufToString(body, 'utf-8');
            else if (typeof Buffer !== 'undefined') body = Buffer.from(body).toString('utf-8');
            else body = String(body);
        }
    } catch (e) {}
    if (typeof body === 'string') {
        const trimmed = body.trim();
        if (/^[{["]/.test(trimmed)) { try { return JSON.parse(trimmed); } catch (e) {} }
    }
    return body;
}

function safeBase64Encode(str) {
    try {
        if (globalThis.lx?.utils?.buffer?.from) {
            const buf = globalThis.lx.utils.buffer.from(str, 'utf-8');
            return globalThis.lx.utils.buffer.bufToString(buf, 'base64');
        }
        if (typeof Buffer !== 'undefined') return Buffer.from(str, 'utf-8').toString('base64');
        return btoa(unescape(encodeURIComponent(str)));
    } catch (e) {
        return str;
    }
}

function simpleGetQueryParam(url, key) {
    if (typeof url !== 'string' || !url) return null;
    const qIdx = url.indexOf('?');
    if (qIdx < 0) return null;
    let query = url.substring(qIdx + 1);
    const hashIdx = query.indexOf('#');
    if (hashIdx >= 0) query = query.substring(0, hashIdx);
    const pairs = query.split('&');
    for (const p of pairs) {
        const eq = p.indexOf('=');
        if (eq < 0) continue;
        if (p.substring(0, eq) === key) {
            try { return decodeURIComponent(p.substring(eq + 1)); } catch (e) { return p.substring(eq + 1); }
        }
    }
    return null;
}

function generateDeviceId() {
    return 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
}

function buildClientHeader() {
    let deviceType = 'unknown';
    try {
        const p = (env?.platform || '').toLowerCase();
        if (p.includes('android')) deviceType = 'Android';
        else if (p.includes('ios')) deviceType = 'iOS';
        else if (p.includes('win')) deviceType = 'Windows';
        else if (p.includes('mac')) deviceType = 'macOS';
        else if (p.includes('linux')) deviceType = 'Linux';
    } catch (e) {}
    return `${SCRIPT_NAME}/${SCRIPT_VERSION} (${deviceType})`;
}

// 令牌只能由服务器签发（/lx/api/token.php）。
// 以前是本地拼一段 base64 就当令牌，服务端从 2026-11 起不再承认这种自签令牌，
// 必须拿服务器用私有密钥签出的 xh3. 令牌，否则一律 403。
let tokenPromise = null;

function fetchServerToken() {
    if (!deviceId) deviceId = generateDeviceId();
    const url = `${buildUrl('primary', 'backend')}token.php?device_id=${encodeURIComponent(deviceId)}`;
    return new Promise((resolve) => {
        requestWithFallback(url, {
            method: 'GET',
            timeout: 6000,
            headers: { 'User-Agent': 'lx-music', 'X-Client': clientHeader || 'LX-Music-Mobile' }
        }, (err, resp) => {
            if (err) return resolve('');
            try {
                const b = safeParseBody(resp.body);
                const tk = b && b.data && b.data.token;
                resolve(typeof tk === 'string' ? tk : '');
            } catch (e) { resolve(''); }
        });
    });
}

async function ensureTokenFresh(force = false) {
    if (!force && userToken && (Date.now() - tokenTimestamp) <= TOKEN_TTL) return;
    if (!tokenPromise) tokenPromise = fetchServerToken();
    let tk = '';
    try { tk = await tokenPromise; } catch (e) { tk = ''; }
    tokenPromise = null;
    if (tk) {
        userToken = tk;
        tokenTimestamp = Date.now();
    }
}

// 服务端判定令牌不可用（过期 / 换网导致 IP 不符 / 非服务器签发）时刷新一次重试
function needRefreshToken(resp) {
    const a = resp && resp.body && resp.body.auth;
    if (!a) return false;
    if (a.tk_mismatch === true) return true;
    if (a.device_id === 'untrusted-token' || a.tk_error) return true;
    return false;
}

// 所有请求都必须带服务器签发的令牌。
// 拿不到令牌就不发请求 —— 没有令牌的请求服务端一律按未授权处理，
// 与其发出去被拒，不如把原因直接抛给上层。
const httpFetch = async (url, options = {}, retried = false) => {
    await ensureTokenFresh();
    if (!userToken) throw new Error('获取服务器令牌失败，请检查网络后重试');
    const headers = { ...(options.headers || {}) };
    headers['X-Token'] = userToken;
    if (clientHeader) headers['X-Client'] = clientHeader;
    const code = (LICENSE_CONFIG.code || '').trim();
    if (code) headers['X-License'] = code;
    if (!headers['User-Agent']) headers['User-Agent'] = 'lx-music';
    const out = await new Promise((resolve, reject) => {
        requestWithFallback(url, { ...options, headers }, (err, resp) => {
            if (err) return reject(err);
            resolve({ body: safeParseBody(resp.body), statusCode: resp.statusCode, headers: resp.headers || {} });
        });
    });
    if (!retried && needRefreshToken(out)) {
        userToken = '';
        tokenTimestamp = 0;
        tokenPromise = null;
        await ensureTokenFresh(true);
        return httpFetch(url, options, true);
    }
    return out;
};

function mapQuality(target, avail) {
    const pm = {
        '臻品母带': 'jymaster', '臻品音质2.0': 'sky', '臻品音质AI': 'jyeffect',
        '臻品音质': 'jyeffect', 'Hires 无损24-Bit': 'hires', 'Hi-Res': 'hires',
        'FLAC': 'flac', '320k': '320k', '192k': '192k', '128k': '128k',
        '空间音频': 'spatial', 'Spatial': 'spatial'
    };
    if (avail.includes(target)) return target;
    const m = pm[target]; if (m && avail.includes(m)) return m;
    const order = ['jymaster', 'sky', 'jyeffect', 'hires', 'flac24bit', 'spatial', 'master', 'flac', '320k', '192k', '128k'];
    for (const q of order) if (avail.includes(q)) return q;
    return avail[0] || '128k';
}

// -------------------- 酷我加密链接处理 --------------------
function processKwEncryptedUrl(data, source) {
    if (source !== 'kw' || !KW_DECRYPT_PROXY.allowEncryptedLossless) {
        return data?.url || '';
    }
    let ekey = null;
    if (data?.ekey) {
        ekey = typeof data.ekey === 'string' ? data.ekey.trim() : String(data.ekey).trim();
    }
    if (!ekey && data?.url && typeof data.url === 'string') {
        ekey = simpleGetQueryParam(data.url, 'ekey');
    }
    if (!ekey || !KW_DECRYPT_PROXY.url) {
        return data?.url || '';
    }
    const rawUrl = typeof data.url === 'string' ? data.url : String(data.url);
    try {
        return `${KW_DECRYPT_PROXY.url}?${KW_DECRYPT_PROXY.urlParamName}=${encodeURIComponent(rawUrl)}&${KW_DECRYPT_PROXY.ekeyParamName}=${encodeURIComponent(ekey)}`;
    } catch (e) {
        return rawUrl;
    }
}

// -------------------- 网络接口 --------------------
async function fetchIp() {
    try {
        const r = await httpFetch(buildUrl('primary', 'ip'), { timeout: 3000 });
        if (r.body?.ip) {
            userIp = r.body.ip;
        }
    } catch (e) {}
}

async function getWyChkszUrl(id, quality) {
    const level = CHKSZ_NETEASE_LEVEL_MAP[quality];
    if (!level) throw new Error('chksz不支持该品质');
    const url = `https://${URL_CONFIG.domains.chkszNew}${URL_CONFIG.paths.chkszNetease}?id=${id}&level=${level}&apikey=${encodeURIComponent(CHKSZ_CONFIG.apikey)}`;
    const resp = await httpFetch(url, { headers: { 'User-Agent': 'LX-Music-Mobile' }, timeout: 8000 });
    if (resp.statusCode !== 200 || resp.body.code !== 200 || !resp.body.data?.url) {
        throw new Error(`chksz网易失败(${resp.statusCode}): ${resp.body?.msg || '未返回url'}`);
    }
    return { url: resp.body.data.url, lyric: null, cover: resp.body.data.picUrl || null };
}

async function getTxChkszUrl(musicInfo, quality) {
    const size = CHKSZ_QQ_SIZE_MAP[quality];
    if (!size) throw new Error('chksz不支持该品质');
    const mid = musicInfo.songmid || musicInfo.id;
    if (!mid) throw new Error('缺少QQ mid');
    const url = `https://${URL_CONFIG.domains.chkszNew}${URL_CONFIG.paths.chkszQQ}?mid=${mid}&size=${size}&type=json&apikey=${encodeURIComponent(CHKSZ_CONFIG.apikey)}`;
    const resp = await httpFetch(url, { headers: { 'User-Agent': 'LX-Music-Mobile' }, timeout: 8000 });
    if (resp.statusCode !== 200 || resp.body.code !== 200 || !resp.body.url) {
        throw new Error(`chksz QQ失败(${resp.statusCode}): ${resp.body?.msg || '未返回url'}`);
    }
    return { url: resp.body.url, lyric: resp.body.lrc || null, cover: resp.body.cover || null };
}

async function getWyGDUrl(id, q) {
    const br = GD_BR_MAP[q] || '320';
    const url = buildUrl('gdStudio', 'gdApi', `&${URL_CONFIG.gdParams}&types=url&source=netease&id=${id}&br=${br}`);
    let resp = await httpFetch(url, { headers: { 'User-Agent': 'LX-Music-Mobile' }, timeout: 8000 });
    if (q === 'hires' && (resp.statusCode !== 200 || !resp.body.url)) {
        const fallbackUrl = buildUrl('gdStudio', 'gdApi', `&${URL_CONFIG.gdParams}&types=url&source=netease&id=${id}&br=740`);
        resp = await httpFetch(fallbackUrl, { headers: { 'User-Agent': 'LX-Music-Mobile' }, timeout: 8000 });
    }
    if (resp.statusCode !== 200 || !resp.body.url) {
        throw new Error(`GD接口状态${resp.statusCode}，未返回音频`);
    }
    return { url: resp.body.url, lyric: null, cover: null };
}

// 自建后端接口（通用）
async function getUrlFromBackend(source, musicInfo, quality) {
    const backendSource = SOURCE_MAP[source] || source;
    const baseUrl = buildUrl('primary', 'backend');
    const params = {};
    if (backendSource === 'kg') {
        const types = musicInfo._types || {};
        params.source = 'kg';
        params.quality = quality || '';
        params.songmid = musicInfo.songmid || musicInfo.id || '';
        params.albumId = musicInfo.albumId || '';
        params.mainHash = musicInfo.hash || '';
        if (types[quality]?.hash) params.hash = types[quality].hash;
    } else {
        params.source = backendSource;
        params.name = musicInfo.name || '';
        params.singer = musicInfo.singer || '';
        params.songmid = musicInfo.songmid || musicInfo.id || '';
        params.interval = musicInfo.interval || '';
        params.albumName = musicInfo.albumName || musicInfo.album || '';
        params.quality = quality || '';
    }
    const query = Object.keys(params).map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('&');
    const url = `${baseUrl}?${query}`;
    const resp = await httpFetch(url, { method: 'GET', timeout: 8000 });

    if (resp.statusCode !== 200) throw new Error(`后端接口状态${resp.statusCode}`);

    const data = resp.body;
    if (data.code !== 200) throw new Error(data.msg || '后端无可用链接');

    // 汽水音乐专用分支 —— 抖音加密流
    if (backendSource === 'qs') {
        const d = data.data || {};
        let streamUrl = d.url || '';

        if (streamUrl && d.key && !/[?&]key=/.test(streamUrl)) {
            streamUrl += (streamUrl.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(d.key);
        }

        if (!streamUrl) streamUrl = d.source_url || '';
        if (!streamUrl) throw new Error('汽水后端未返回流媒体链接');

        return {
            url: streamUrl,
            lyric: d.lyric || d.lrc || null,
            cover: d.cover || d.picture || d.album_pic || null,
        };
    }

    if (!data.url) throw new Error(data.msg || '后端无可用链接');
    const finalUrl = processKwEncryptedUrl(data, backendSource);
    return { url: finalUrl, lyric: data.lrc || null, cover: data.picture || null };
}

// -------------------- 核心：获取音乐URL --------------------
async function fetchMusicUrl(source, musicInfo, quality) {
    const id = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id;
    if (!id) throw new Error('缺少 songId');
    let actualQuality = mapQuality(quality, MUSIC_QUALITIES[source] || ['128k','320k','flac']);

    if (source === 'kw' && !KW_DECRYPT_PROXY.allowEncryptedLossless) {
        actualQuality = mapQuality(quality, ['128k','320k','flac']);
    }

    let result = { url: '', lyric: null, cover: null };
    let lastError = '';
    const chkszEnabled = !!(CHKSZ_CONFIG.apikey && CHKSZ_CONFIG.apikey.trim());

    // --- 酷我音乐 ---
    if (source === 'kw') {
        // 统一走本站取链：音质兜底、短链签名、加密解密都在服务端完成，
        // 插件里不再直连酷我，避免本地链路失效时整首放不出来。
        try {
            result = await getUrlFromBackend('kw', musicInfo, actualQuality);
        } catch (e) {
            lastError = `酷我取链失败: ${e.message}`;
        }
    }
    // --- 网易云音乐 ---
    else if (source === 'wy') {
        if (chkszEnabled && CHKSZ_CONFIG.enableNetease) {
            try {
                result = await getWyChkszUrl(id, actualQuality);
            } catch (e) {
                lastError = `chksz网易失败: ${e.message}`;
            }
        }

        if (!result.url) {
            try {
                result = await getUrlFromBackend('wy', musicInfo, actualQuality);
            } catch (e) {
                lastError = `后端聚合失败: ${e.message}`;
            }
        }

        if (!result.url && GD_SUPPORTED_QUALITIES.has(actualQuality)) {
            try {
                result = await getWyGDUrl(id, actualQuality);
            } catch (e) {
                lastError = `GD接口失败: ${e.message}`;
            }
        }
    }
    // --- QQ 音乐 ---
    else if (source === 'tx') {
        if (chkszEnabled && CHKSZ_CONFIG.enableQQ) {
            try {
                result = await getTxChkszUrl(musicInfo, actualQuality);
            } catch (e) { lastError = `chksz QQ失败: ${e.message}`; }
        }

        if (!result.url) {
            try {
                result = await getUrlFromBackend(source, musicInfo, actualQuality);
            } catch (e) { lastError = `后端失败: ${e.message}`; }
        }

        if (!result.url) {
            lastError = 'QQ 音乐音源部分时段不可用（上游接口收紧），会尽量维持；'
                + '建议优先使用网易云 / 酷狗 / 酷我 / 咪咕'
                + (lastError ? `｜${lastError}` : '');
        }
    }
    // --- 汽水音乐 ---
    else if (source === 'qs') {
        try {
            result = await getUrlFromBackend('qs', musicInfo, actualQuality);
        } catch (e) {
            lastError = `汽水后端失败: ${e.message}`;
        }
    }
    // --- 其他平台 ---
    else {
        try {
            result = await getUrlFromBackend(source, musicInfo, actualQuality);
        } catch (e) { lastError = `后端失败: ${e.message}`; }
    }

    extraCache.set(id, { lyric: result.lyric, cover: result.cover });

    const trimmedUrl = typeof result.url === 'string' ? result.url.trim() : '';
    if (typeof result.url !== 'string' || trimmedUrl.length < 1 || !trimmedUrl.match(/^https?:\/\//i)) {
        throw new Error(lastError || '获取播放链接失败');
    }

    return trimmedUrl;
}

// -------------------- 更新检查 --------------------
async function checkUpdate() {
    // 连不上更新服务时给用户一个明确提示，避免静默失败让人误以为已是最新。
    const manualUpdateUrl = 'https://' + URL_CONFIG.domains.primary + URL_CONFIG.paths.update;
    const alertManual = () => {
        try {
            send(EVENT_NAMES.updateAlert, {
                log: '无法连接到服务器，请手动查看更新',
                updateUrl: manualUpdateUrl
            });
        } catch (_) {}
    };
    try {
        const resp = await httpFetch(
            buildUrl('primary', 'version') + '?ver=' + encodeURIComponent(SCRIPT_VERSION),
            { timeout: 5000 }
        );
        if (resp.statusCode === 200 && resp.body && resp.body.update_url) {
            send(EVENT_NAMES.updateAlert, {
                log: resp.body.changelog || resp.body.message || `发现新版本 ${resp.body.version || ''}`,
                updateUrl: resp.body.update_url
            });
        } else if (resp.statusCode !== 200) {
            // 服务返回异常状态（5xx 等），同样视为更新服务不可用
            alertManual();
        }
    } catch (e) {
        // 网络层连不上（DNS / 超时 / 拿不到令牌）时提示手动查看更新
        alertManual();
    }
}

// -------------------- 启动连通性自检 --------------------
// 启动时并行探测配置里的所有域名，把状态/耗时直接打到日志，方便排查 DNS 与网络问题。
// 用裸 request（不带令牌），只测连通性；成功失败都不影响插件初始化。
async function probeDomains() {
    const entries = Object.keys(URL_CONFIG.domains).map((key) => [key, URL_CONFIG.domains[key]]);
    const tasks = entries.map(([key, host]) => new Promise((resolve) => {
        const url = `https://${host}/`;
        const t0 = Date.now();
        let done = false;
        let timer = null;
        const finish = (line) => {
            if (done) return;
            done = true;
            if (timer) { try { clearTimeout(timer); } catch (e) {} }
            try { console.log(line); } catch (e) {}
            resolve(line);
        };
        try { timer = setTimeout(() => finish(`[星海连通性] ${key}(${host}): 超时(>3.5s)`), 3500); } catch (e) {}
        request(url, { method: 'GET', timeout: 3000, headers: { 'User-Agent': 'lx-music' } }, (err, resp) => {
            const ms = Date.now() - t0;
            if (err) return finish(`[星海连通性] ${key}(${host}): 失败 - ${err.message || err} (${ms}ms)`);
            finish(`[星海连通性] ${key}(${host}): HTTP ${resp && resp.statusCode} (${ms}ms)`);
        });
    }));
    try { await Promise.all(tasks); } catch (e) {}
}

// -------------------- 事件处理 --------------------
on(EVENT_NAMES.request, async ({ action, source, info }) => {
    if (!source || !MUSIC_QUALITIES[source]) throw new Error(`不支持的音乐源: ${source}`);

    if (action === 'musicUrl') {
        if (!info?.musicInfo || !info.type) throw new Error('参数不完整');
        return fetchMusicUrl(source, info.musicInfo, info.type);
    }

    const id = info?.musicInfo?.hash ?? info?.musicInfo?.songmid ?? info?.musicInfo?.id;
    const cached = extraCache.get(id);
    if (action === 'lyric') return cached?.lyric ? { lyric: cached.lyric, tlyric: '' } : null;
    if (action === 'pic') return cached?.cover || null;
    throw new Error(`不支持的操作: ${action}`);
});

// -------------------- 启动 --------------------
(async () => {
    deviceId = generateDeviceId();
    clientHeader = buildClientHeader();
    ensureTokenFresh();
    availablePlatforms = ['wy', 'tx', 'kg', 'kw', 'mg', 'qs'];
    const sources = {};
    availablePlatforms.forEach(p => { sources[p] = { name: PLATFORM_NAMES[p], type: 'music', actions: ['musicUrl', 'lyric', 'pic'], qualitys: MUSIC_QUALITIES[p] }; });
    send(EVENT_NAMES.inited, { openDevMode: false, status: true, sources });
    probeDomains();
    fetchIp();
    checkUpdate();
})();
})();

  // ============================================================
  // HelloWorld 音源 260925
  // ============================================================
(function () {
  'use strict';
/*!
 * @name 𝖧౿ᥣᥣ𝗈 Ԝ𝗈𝗋ᥣᑯ
 * @author hello world
 * @version 260925
 * @description 每天都要开心哦,无论如何...
 * 1004342496←有bug就说(应该没有🤓)或者催更
 */

const ENABLE_CACHE = true;
const CACHE_TTL = 20 * 60 * 1000;
const TIMEOUT = 10000;
const RACE_APIS = false;
const CONFIG = {
  kw: {
    name: '酷我音乐',
    apis: [
      {
        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
        idField: ['hash', 'songmid', 'rid', 'id'],
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0'
        },
        body: { source: 'kw', rid: '{id}', level: '{quality}' },
        urlField: ['data.url'],
        quality: {
          atmos: 'atmos',
          atmos_plus: 'atmos_plus',
          master: 'master'
        }
      },
{
  api: 'http://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_6.6.6.6_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid={id}&br={quality}',
  idField: ['rid', 'hash', 'songId', 'id', 'songmid'],
  urlField: ['data.url'],
  quality: {
    '128k': '128kmp3',
    '320k': '320kmp3',
    flac: '2000kflac',
    flac24bit: '4000kflac',
    hires: '4000kflac',
    atmos: '20201kmflac',
    atmos_plus: '20501kmflac',
    master: '20900kmflac'
  },
  headers: {
    'User-Agent': 'Mozilla/5.0 (Linux; Android) AppleWebKit/537.36'
        }
      }
    ]
  },
  kg: {
    name: '酷狗音乐',
    apis: [
      {
        api: 'http://103.79.184.97/api/music/url?source=kg&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',
        idField: ['hash', 'songmid', 'id', 'rid'],
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'X-Card-Key': '6C1F-53W0-GRKI-EVFG'
        },
        urlField: ['url', 'data.url'],
        quality: {
          '128k': '128k',
          '320k': '320k',
          flac: 'flac'
        }
      },
      {
        api: 'https://yy.zddyr.top/lx/api/?source=kg&quality={quality}&mainHash={id}',
        idField: ['hash', 'songmid', 'id', 'rid'],
        urlField: ['url'],
        quality: {
          '128k': '128k',
          '320k': '320k',
          flac: 'flac',
          hires: 'hires'
        },
        before: (() => {
          let deviceId = '', token = '', tokenTs = 0;
          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
          return (params) => {
            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
              try {
                if (globalThis.lx?.utils?.buffer?.from) {
                  const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                  token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');
                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
              } catch (e) { token = ''; }
              tokenTs = Date.now();
            }
            params.headers = params.headers || {};
            params.headers['X-Token'] = token;
            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
            return params;
          };
        })()
      },
      {
        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
        idField: ['hash', 'songmid', 'id', 'rid'],
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: { source: 'kg', rid: '{id}', level: '{quality}' },
        urlField: ['data.url'],
        quality: {
          '128k': 'standard',
          '320k': 'exhigh',
          flac: 'lossless',
          hires: 'hires',
          atmos: 'atmos',
          master: 'clear'
        }
      }
    ]
  },
  tx: {
    name: 'QQ音乐',
    apis: [
      {
        api: 'http://103.79.184.97/api/music/url?source=tx&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',
        idField: ['songmid', 'id', 'hash'],
        headers: { 'User-Agent': 'Mozilla/5.0', 'X-Card-Key': '6C1F-53W0-GRKI-EVFG' },
        urlField: ['url', 'data.url'],
        quality: { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'flac24bit' }
      },
      {
        api: 'https://yy.zddyr.top/lx/api/?source=tx&songmid={id}&quality={quality}',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['url'],
        quality: { '128k': '128k', '320k': '320k', flac: 'flac', hires: 'hires' },
        before: (() => {
          let deviceId = '', token = '', tokenTs = 0;
          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
          return (params) => {
            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
              try {
                if (globalThis.lx?.utils?.buffer?.from) {
                  const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                  token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');
                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
              } catch (e) { token = ''; }
              tokenTs = Date.now();
            }
            params.headers = params.headers || {};
            params.headers['X-Token'] = token;
            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
            return params;
          };
        })()
      },
{
  api: 'https://tang.api.s01s.cn/music_open_api.php?mid={id}',
  idField: ['songmid', 'id', 'hash'],
  urlField: ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url', 'song_play_url_fq'],
  quality: {
    '128k': 'song_play_url_standard',
    '320k': 'song_play_url_hq',
    flac: 'song_play_url_sq',
    flac24bit: 'song_play_url_pq',
    atmos: 'song_play_url_pq'
  },
  after: (data) => {
    if (!data) throw new Error('tang 无响应');
    const fields = ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url', 'song_play_url_fq'];
    for (const f of fields) {
      if (typeof data[f] === 'string' && data[f].trim()) return data[f].trim();
    }
    throw new Error('tang 无链接');
  }
},
      {
        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
        idField: ['songmid', 'id', 'hash'],
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: { source: 'tx', rid: '{id}', level: '{quality}' },
        urlField: ['data.url'],
        quality: {
          '128k': 'standard',
          '320k': 'exhigh',
          flac: 'lossless',
          flac24bit: 'hires',
          hires: 'hires',
          atmos: '1999',
          atmos_plus: '2999',
          master: 'jymaster'
          }
        },
      {
        api: 'https://a.aa.cab/qq.music?msg={keyword}&n=1&type={quality}',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['data.music', 'playUrl', 'url', 'data.url'],
        quality: { '128k': '0', '320k': '1', flac: '4', master: '5' }
      }
    ]
  },
wy: {
  name: '网易云音乐',
  apis: [
    {
      api: 'https://c.wwwweb.top/music/url',
      idField: ['hash', 'songmid'],
      urlField: ['url'],
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'lx-music-desktop/2.10.1'
      },
      body: { source: 'wy', musicId: '{id}', quality: '{quality}' },
      quality: {
        '128k': '128k',
        '320k': '320k',
        flac: 'flac',
        flac24bit: 'flac24bit',
        hires: 'hires',
        atmos: 'atmos',
        master: 'master'
      },
      after: (data) => {
        if (data.code === 200 && data.url) return data.url;
        throw new Error(data.message || '无数据');
        }
      },
    {
  api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
  idField: ['songmid', 'id', 'hash'],
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
  body: { source: 'wy', rid: '{id}', level: '{quality}' },
  urlField: ['data.url'],
  quality: {
    '128k': 'standard',
    '320k': 'exhigh',
    flac: 'lossless',
    flac24bit: 'hires',
    hires: 'hires',
    atmos: 'jyeffect',
    master: 'jymaster'
        }
      },
    {
      api: 'https://yy.zddyr.top/lx/api/?source=wy&songmid={id}&quality={quality}',
      idField: ['hash', 'songmid', 'id'],
      urlField: ['url', 'data.url'],
      quality: {
        '128k': '128k',
        '320k': '320k',
        flac: 'flac',
        hires: 'hires'
      },
      before: (() => {
        let deviceId = '', token = '', tokenTs = 0;
        const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
        return (params) => {
          if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
          if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
            const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
            try {
              if (globalThis.lx?.utils?.buffer?.from) {
                const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');
              } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
            } catch (e) { token = ''; }
            tokenTs = Date.now();
          }
          params.headers = params.headers || {};
          params.headers['X-Token'] = token;
          params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
          return params;
        };
      })()
    },
    {
      api: 'https://mcp.nianxinxz.com/share/ceshi/wy.php?id={id}&level={quality}',
      idField: ['hash', 'songmid', 'id'],
      urlField: ['url'],
      quality: {
        '128k': 'standard',
        '320k': 'exhigh',
        flac: 'lossless',
        flac24bit: 'hires',
        hires: 'hires',
        master: 'jymaster',
        atmos: 'jyeffect'
      },
      after: (data) => {
        if (data.code === 200 && data.url) return data.url;
        throw new Error(data.message || 'mcp 无数据');
      }
    },
   {
  api: 'http://103.79.184.97/api/music/url?platform=wy&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',
  idField: ['songmid', 'songId', 'id', 'hash'],
  urlField: ['url', 'data.url', 'data'],
  quality: {
    '128k': '128k',
    '320k': '320k',
    flac: 'flac',
    flac24bit: 'flac24bit',
    hires: 'hires'
  },
  headers: {
    'User-Agent': 'lx-music-mobile/2.0.0',
    'X-Card-Key': '6C1F-53W0-GRKI-EVFG'
  }
}
  ]
},
  mg: {
    name: '咪咕音乐',
    apis: [
      {
        api: 'https://yy.zddyr.top/lx/api/?source=migu&songmid={id}&quality={quality}',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['url', 'data.url'],
        quality: { '128k': '128k', '320k': '320k', flac: 'flac', hires: 'hires' },
        before: (() => {
          let deviceId = '', token = '', tokenTs = 0;
          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
          return (params) => {
            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
              try {
                if (globalThis.lx?.utils?.buffer?.from) {
                  const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                  token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');
                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
              } catch (e) { token = ''; }
              tokenTs = Date.now();
            }
            params.headers = params.headers || {};
            params.headers['X-Token'] = token;
            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
            return params;
          };
        })()
      },
      {
        api: 'https://oiapi.net/api/MiGu_Music?msg={keyword}&br={quality}&n=1',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['data.url', 'url'],
        quality: { '128k': 'LQ', '320k': 'HQ', flac: 'SQ', hires: 'SQ' }
      }
    ]
  }
}
const { EVENT_NAMES, request } = globalThis.lx;
const __bridge = __makeModuleBridge('helloworld');
const on = __bridge.on.bind(__bridge);
const send = __bridge.send.bind(__bridge);
const cache = Object.create(null);
const sourceKeys = Object.keys(CONFIG);

const getCache = k => ENABLE_CACHE && cache[k]?.expire > Date.now() ? cache[k].data : (delete cache[k], null);
const setCache = (k, d) => ENABLE_CACHE && (cache[k] = { data: d, expire: Date.now() + CACHE_TTL });

const httpRequest = (url, options = {}) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('请求超时')), options.timeout || TIMEOUT);
  request(url, {
    method: options.method || 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36', ...options.headers },
    ...(options.body !== undefined ? { body: options.body } : {})
  }, (err, resp) => {
    clearTimeout(timer);
    if (err) return reject(err instanceof Error ? err : new Error(String(err)));
    if (!resp) return reject(new Error('空响应'));
    resolve({ body: resp.body, statusCode: resp.statusCode || resp.status || 200, url: resp.url });
  });
});

const getField = (obj, path) => path.split('.').reduce((val, p) => val == null ? undefined
  : Array.isArray(val) ? (/^\d+$/.test(p) ? val[+p] : val.map(v => v?.[p]).find(v => v != null && v !== ''))
  : val[p], obj);

const asUrl = v => typeof v === 'string' && /^(https?:)?\/\//.test(v.trim())
  ? (v.trim().startsWith('//') ? 'https:' + v.trim() : v.trim())
  : null;

const findUrl = (data, fields) => data == null ? null : asUrl(data) || fields.map(f => asUrl(getField(data, f))).find(Boolean) || null;

const getSongId = (info, fields) => fields.map(f => getField(info, f)).find(v => v !== undefined && v !== null && v !== '')?.toString() ?? '';

const qualitys = Object.create(null);
const sources = Object.create(null);
const idFieldsBySource = Object.create(null);
sourceKeys.forEach(s => {
  const apiList = CONFIG[s].apis || [];
  const qs = [...new Set(apiList.flatMap(a => Object.keys(a.quality || {})))];
  qualitys[s] = qs.reduce((acc, q) => (acc[q] = q, acc), {});
  sources[s] = { name: CONFIG[s].name, type: 'music', actions: ['musicUrl'], qualitys: qs };
  idFieldsBySource[s] = [...new Set(apiList.flatMap(a => a.idField || []))];
});
qualitys.local = {};
sources.local = { name: '本地音乐', type: 'music', actions: ['musicUrl', 'lyric', 'pic'], qualitys: [] };

const FALLBACK = {
  master: ['master', 'atmos_plus', 'atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],
  atmos_plus: ['atmos_plus', 'atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],
  atmos: ['atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],
  hires: ['hires', 'flac24bit', 'flac', '320k', '128k'],
  flac24bit: ['flac24bit', 'flac', '320k', '128k'],
  flac: ['flac', '320k', '128k'],
  '320k': ['320k', '128k'],
  '128k': ['128k'],
};

const substitute = (val, map) => typeof val === 'string'
  ? val.replace(/\{(id|quality|keyword)\}/g, (_, k) => map[k] ?? '')
  : Array.isArray(val) ? val.map(v => substitute(v, map))
  : val && typeof val === 'object' ? Object.fromEntries(Object.entries(val).map(([k, v]) => [k, substitute(v, map)]))
  : val;

const hasPlaceholder = (api, name) => [api.api, api.body, api.headers].some(v => v && JSON.stringify(v).includes(`{${name}}`));

const resolveRedirectUrl = (resp, baseUrl) => resp.url
  ? asUrl(resp.url) || (() => { try { return new URL(resp.url, baseUrl).href; } catch { return null; } })()
  : null;

const buildParams = (api, info, quality, keyword) => {
  const needsId = hasPlaceholder(api, 'id');
  const needsKeyword = hasPlaceholder(api, 'keyword');
  const id = needsId ? getSongId(info, api.idField) : '';
  if (needsId && !id) throw new Error('缺少id字段');
  if (needsKeyword && !keyword) throw new Error('缺少歌曲名');

  const map = { id, keyword, quality: api.quality ? api.quality[quality] : quality };
  let params = {
    url: substitute(api.api, map),
    headers: api.headers ? substitute(api.headers, map) : undefined,
    body: api.body ? substitute(api.body, map) : undefined
  };
  if (typeof api.before === 'function') params = api.before(params) || params;
  if (!params.url || /\{[^}]*\}/.test(params.url)) throw new Error('URL模板未配置');
  return params;
};

const runRaw = async (api, params) => {
  if (api.followRedirect === false) return params.url;
  const tryMethod = async method => {
    const r = await httpRequest(params.url, { method, headers: params.headers, timeout: api.timeout });
    if (r.statusCode >= 400) { const err = new Error(`状态码${r.statusCode}`); err.statusCode = r.statusCode; throw err; }
    return r;
  };
  const firstMethod = api.method || 'HEAD';
  let resp;
  try { resp = await tryMethod(firstMethod); }
  catch (e) { if (firstMethod === 'GET' || e.statusCode !== 405) throw e; resp = await tryMethod('GET'); }
  if ([301, 302, 303, 307, 308].includes(resp.statusCode)) {
    const abs = resolveRedirectUrl(resp, params.url);
    if (abs) return abs;
  }
  return params.url;
};

const runStandard = async (api, params) => {
  const resp = await httpRequest(params.url, {
    method: api.method || 'GET',
    headers: params.headers,
    body: params.body,
    timeout: api.timeout
  });
  if (api.followRedirect !== false && [301, 302, 303, 307, 308].includes(resp.statusCode)) {
    const abs = resolveRedirectUrl(resp, params.url);
    if (abs) return abs;
  }
  const direct = asUrl(resp.body);
  if (direct) return direct;
  const data = typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body;
  const parsed = typeof api.after === 'function' ? api.after(data) : data;
  if (typeof parsed === 'string') { const u = asUrl(parsed); if (u) return u; }
  const result = findUrl(parsed, api.urlField || ['url', 'data.url', 'playUrl']);
  if (result) return result;
  throw new Error('响应中未找到有效链接');
};

const tryApi = async (s, info, quality) => {
  const apiList = CONFIG[s].apis;
  if (!apiList?.length) throw new Error('无API配置');
  const keyword = encodeURIComponent(info.name || info.songname || '');

  const run = async api => {
    const tag = api.api.split('?')[0].split('/').pop() || 'api';
    if (api.quality && !api.quality[quality]) throw new Error(`${tag}:不支持${quality}`);
    try {
      const params = buildParams(api, info, quality, keyword);
      return await (api.raw ? runRaw(api, params) : runStandard(api, params));
    } catch (e) {
      throw new Error(`${tag}:${e.message}`);
    }
  };

  if (RACE_APIS) {
    try { return await Promise.any(apiList.map(run)); }
    catch (agg) { throw new Error(`所有API均失败(${quality}) [${(agg.errors || [agg]).map(e => e.message || String(e)).join(' | ')}]`); }
  }

  const fails = [];
  for (const api of apiList) {
    try { return await run(api); } catch (e) { fails.push(e.message || String(e)); }
  }
  throw new Error(`所有API均失败(${quality}) [${fails.join(' | ')}]`);
};

const inflight = Object.create(null);

const apis = sourceKeys.reduce((acc, s) => {
  acc[s] = {
    async musicUrl(info, quality) {
      if (!info) throw new Error('缺少musicInfo');
      const identity = getSongId(info, idFieldsBySource[s]) || [info.name, info.singer || info.artist].filter(Boolean).join('-');
      const key = `${s}_${identity || `anon${Math.random().toString(36).slice(2)}`}_${quality}`;
      const cached = getCache(key);
      if (cached) return cached;
      if (inflight[key]) return inflight[key];

      const run = (async () => {
        const fails = [];
        for (const q of FALLBACK[quality] || [quality]) {
          if (!qualitys[s].hasOwnProperty(q)) continue;
          try {
            const result = await tryApi(s, info, q);
            if (result) { setCache(key, result); return result; }
          } catch (e) { fails.push(e.message || String(e)); }
        }
        throw new Error(fails.length ? fails.join(' || ') : '所有音质均失败');
      })();

      inflight[key] = run;
      try { return await run; } finally { delete inflight[key]; }
    }
  };
  return acc;
}, {});

on(EVENT_NAMES.request, ({ source, action, info } = {}) => {
  if (!apis[source] || action !== 'musicUrl') return Promise.reject('不支持');
  if (!qualitys[source]?.[info?.type]) return Promise.reject(`不支持的音质: ${info?.type}`);
  return apis[source].musicUrl(info.musicInfo, info.type).catch(e => Promise.reject(e.message));
});

send(EVENT_NAMES.inited, { openDevTools: false, sources });
})();

  // ============================================================
  // 宇宙音源 v1.0.3
  // ============================================================
/*!
 * @name 宇宙音源
 * @author Toskysun
 * @description 超级无敌究极至尊拼好源！交流群：1064805856。
 * @version 1.0.3
 */
;(function () {
  'use strict'
  const { EVENT_NAMES, request, utils } = globalThis.lx
  const __bridge = __makeModuleBridge('universe')
  const on = __bridge.on.bind(__bridge)
  const send = __bridge.send.bind(__bridge)
  const enc = encodeURIComponent
  const names = { tx: 'QQ音乐', wy: '网易云音乐', kw: '酷我音乐', kg: '酷狗音乐', mg: '咪咕音乐', qs: '汽水音乐' }
  const qqLevels = { '128k': 6, '320k': 8, flac: 10, flac24bit: 10, hires: 14, atmos: 13, atmos_plus: 16, master: 14 }
  const rates = { '128k': 128, '320k': 320, flac: 740 }
  const cache = new Map()
  const pending = new Map()
  const cooldown = new Map()

  function get(url, headers = {}) {
    const timeout = url.startsWith(xhBase) ? 8500 : /vkeys\.cn|haitangw\./.test(url) ? 6000 : 4000
    return new Promise((resolve, reject) => {
      let cancel
      const timer = setTimeout(() => {
        reject(Error('请求超时'))
        if (typeof cancel === 'function') cancel()
      }, timeout)
      try {
        cancel = request(url, { method: 'GET', headers, timeout }, (err, response, body) => {
          clearTimeout(timer)
          if (err || response?.statusCode >= 400) {
            if (url.startsWith(xhBase) && [401, 403].includes(response?.statusCode)) cache.delete('xh-session')
            return reject(Error('接口不可用'))
          }
          let data = response?.body ?? body
          if (typeof data === 'string') {
            try { data = JSON.parse(data) } catch {}
          }
          resolve(data)
        })
      } catch (err) {
        clearTimeout(timer)
        reject(err)
      }
    })
  }

  function audioResult(root, url) {
    const data = root?.data
    const parts = [data?.data, data, root, data?.extra, root?.extra].filter(Boolean)
    url = url || parts.find(x => typeof x.url === 'string')?.url
    const param = name => {
      const match = typeof url === 'string' && url.match(new RegExp('[?&]' + name + '=([^&#]+)', 'i'))
      if (!match) return ''
      try { return decodeURIComponent(match[1]) } catch { return '' }
    }
    const ekey = parts.map(x => x.ekey || x.eKey).find(x => typeof x === 'string' && x.trim()) || param('ekey')
    const format = parts.find(x => typeof x.format === 'string' && x.format)?.format || param('format')
    const protectedStream = parts.some(x => [1, '1', true, 'true'].includes(x.encrypted))
    return { url, ekey, format, protectedStream }
  }

  function validate(value, q) {
    const { url, ekey, format, protectedStream } = typeof value === 'string' ? audioResult(null, value) : value
    if (typeof url !== 'string' || url.length > 2048 || !/^https?:\/\/[^\s/?#]+\/[^\s]+$/i.test(url)) throw Error('无播放地址')
    const ext = url.split(/[?#]/)[0].match(/\.([\w]+)$/)?.[1]?.toLowerCase() || ''
    const declared = String(format || '').toLowerCase().replace(/^\./, '')
    const encrypted = [ext, declared].find(f => /^(mflac0?|mgg[01]?|mmp[34]|qmc(flac|ogg|[023]))$/.test(f))
    if (/^(jpg|jpeg|png|webp|gif|html?|json|lrc)$/.test(ext)) throw Error('非音频')
    if (!q.endsWith('k') && [ext, declared].some(f => /^(mp3|aac|m4a|ogg|mgg[01]?|mmp[34]|qmcogg|wma|opus|mp4)$/.test(f))) throw Error('音质不符')
    const key = typeof ekey === 'string' ? ekey.trim() : ''
    if ((encrypted || protectedStream) && key.length < 32) throw Error('加密音频缺少有效 ekey')
    if (key.length >= 32) return { url, ekey: key, format: encrypted || declared || ext, quality: q }
    return url
  }

  function cached(key, load) {
    const hit = cache.get(key)
    if (hit && hit.until > Date.now()) return hit.url
    if (!pending.has(key)) {
      const result = load().then(url => {
        if (cache.size >= 160) cache.delete(cache.keys().next().value)
        cache.set(key, { url, until: Date.now() + 120000 })
        return url
      }).finally(() => pending.delete(key))
      pending.set(key, result)
    }
    return pending.get(key)
  }

  function qq(id, q, level = qqLevels[q]) {
    return cached(JSON.stringify(['vkeys', id, level]), async () => {
      const item = await qqUrl(id, q, level)
      validate(item, q)
      return item
    })
  }

  async function qqUrl(id, q, level) {
    const result = await get('https://api.vkeys.cn/music/tencent/song/link?mid=' + id + '&quality=' + level)
    const data = result.data
    if (data?.songMID && enc(data.songMID) !== id) throw Error('歌曲不符')
    const kbps = parseInt(data?.kbps, 10)
    if (kbps && kbps < (q === '128k' ? 110 : q === '320k' ? 270 : 330)) throw Error('码率偏低')
    return audioResult(result, data?.url || data?.link)
  }

  function normalize(value) {
    return String(value || '').replace(/&amp;/g, '&').replace(/\s+/g, '').toLowerCase()
  }

  function matches(m, name, singer, seconds) {
    const duration = /^\d+:\d+$/.test(m.interval) ? m.interval.split(':').reduce((a,b) => a * 60 + Number(b), 0) : 0
    return normalize(name) === normalize(m.name) && normalize(singer) === normalize(m.singer) &&
      (!duration || !seconds || Math.abs(duration - seconds) <= 5)
  }

  async function matchNetease(m) {
    const query = '?type=1&limit=20&s=' + enc(m.name + ' ' + m.singer)
    for (const path of ['get', 'get/web']) {
      try {
        const data = await get('https://music.163.com/api/search/' + path + query)
        const hit = data.result.songs.find(x => matches(m, x.name, x.artists.map(a => a.name).join('、'), x.duration / 1000))
        if (hit?.id) return enc(hit.id)
      } catch {}
    }
    throw Error('网易云无匹配版本')
  }

  async function miguInfo(m) {
    const id = m.copyrightId
    if (!id || (m.name && m.singer)) return m
    const data = await get('https://c.musicapp.migu.cn/MIGUM2.0/v1.0/content/resourceinfo.do?resourceType=2&copyrightId=' + enc(id))
    const song = data.resource?.find(x => String(x.copyrightId) === String(id))
    if (!song?.songName || !song.singer) throw Error('咪咕歌曲信息不完整')
    if ((m.name && normalize(m.name) !== normalize(song.songName)) ||
        (m.singer && normalize(m.singer) !== normalize(song.singer))) throw Error('咪咕歌曲信息不符')
    return { ...m, name: song.songName, singer: song.singer }
  }

  async function matchKugou(m, q) {
    const data = await get('https://songsearch.kugou.com/song_search_v2?page=1&pagesize=20&keyword=' + enc(m.name + ' ' + m.singer))
    const hit = data.data.lists.find(x => matches(m, x.SongName, x.SingerName, x.Duration))
    const field = { '128k': 'FileHash', '320k': 'HQFileHash', flac: 'SQFileHash' }[q]
    if (!hit?.[field] || (m.hash && normalize(m.hash) !== normalize(hit.FileHash))) throw Error('酷狗无匹配版本')
    return kugou({ _types: { [q]: { hash: hit[field] } } }, q)
  }

  async function matchQQ(m) {
    if (!m.name || !m.singer) throw Error('缺少匹配信息')
    const data = await get('https://c.y.qq.com/soso/fcgi-bin/client_search_cp?format=json&p=1&n=10&w=' + enc(m.name + ' ' + m.singer))
    const hit = data.data.song.list.find(x => matches(m, x.songname, x.singer.map(a => a.name).join('、'), x.interval))
    if (!hit?.songmid) throw Error('未找到同一版本')
    return enc(hit.songmid)
  }

  async function luna(id, q, endpoint) {
    const data = await get('https://beta-luna.douyin.com/luna/h5/' + endpoint + '?track_id=' + id + '&device_platform=web')
    const player = (data.seo_track || data).track_player
    const raw = player.video_model || player.videoModel
    const model = typeof raw === 'string' ? JSON.parse(raw) : raw
    const quality = q === '320k' ? 'highest' : 'higher'
    const item = model.video_list.find(x => x.video_meta?.quality === quality)
    return item?.main_url || item?.backup_url
  }

  async function kugou(m, q) {
    const hash = m._types?.[q]?.hash || (q === '128k' ? m.hash : null)
    if (!hash) throw Error('缺少对应音质哈希')
    const key = utils.crypto.md5(hash + 'kgcloudv2')
    const data = await get('https://trackercdn.kugou.com/i/v2/?cdnBackup=1&behavior=download&pid=1&cmd=21&appid=1001&hash=' + enc(hash) + '&key=' + enc(key))
    const urls = data.mp3Url || data.url || data.data?.url
    return audioResult(data, Array.isArray(urls) ? urls[0] : urls)
  }

  const xhBase = 'https://yy.kxwa.top/lx/api/'
  const xhHeaders = { 'User-Agent': 'lx-music', 'X-Client': 'LX-Music-Mobile' }
  const device = 'lx-online-' + Math.random().toString(36).slice(2, 12)

  async function xinghai(source, m, q) {
    const songmid = m.songmid || m.id || m.hash
    const params = source === 'kg'
      ? { source, quality: q, songmid, albumId: m.albumId || '', mainHash: m.hash || '' }
      : { source, name: m.name || '', singer: m.singer || '', songmid, interval: m.interval || '', albumName: m.albumName || '', quality: q }
    const hash = m._types?.[q]?.hash
    if (source === 'kg' && hash) params.hash = hash
    const query = Object.keys(params).map(k => k + '=' + enc(params[k])).join('&')
    const token = await cached('xh-session', async () => {
      const ticket = await get(xhBase + 'token.php?device_id=' + device, xhHeaders)
      if (!ticket?.data?.token) throw Error('会话不可用')
      return ticket.data.token
    })
    return cached('xh:' + query, async () => {
      const result = await get(xhBase + '?' + query, { ...xhHeaders, 'X-Token': token })
      if (result.code === 401 || result.code === 403) cache.delete('xh-session')
      if (result.code !== 200 || (result.quality && result.quality !== q) || (source === 'kw' && q === 'hires' && result.quality !== q)) throw Error('未取得指定音质')
      const item = audioResult(result)
      if (source === 'kw' && !item.ekey && item.url?.startsWith(xhBase + 'kwplay.php?') &&
          (result.encrypted || item.format === 'mflac')) {
        const header = await get(item.url, { Range: 'bytes=0-3' })
        const magic = typeof header === 'string' ? header.slice(0, 4)
          : String.fromCharCode(...new Uint8Array(header).slice(0, 4))
        if (magic !== 'fLaC') throw Error('无法确认代理音频格式')
        item.format = 'flac'
        item.protectedStream = false
      }
      validate(item, q)
      return item
    })
  }

  async function originalTrack(id) {
    const page = await get('https://beta-luna.douyin.com/luna/h5/seo_track?track_id=' + id + '&device_platform=web')
    const vid = page.seo_track?.track?.vid
    if (!vid) throw Error('没有汽水资源编号')
    const ticket = await get('https://api-vehicle.volcengine.com/v1/video/url?video_id=' + enc(vid) + '&codec_type=6&format_type=0',
      { 'User-Agent': 'okhttp/3.12.13', Accept: 'application/json' })
    const data = ticket.data
    const model = typeof data.video_model === 'string' ? JSON.parse(data.video_model) : data.video_model
    const tracks = Object.values(model.video_list || {})
    const urls = Object.values(data.video_list || {})
    const index = tracks.findIndex(x => x.quality === 'original' && x.vtype === 'wav' && (!x.encryption_method || x.encryption_method === 'none'))
    if (index < 0 || tracks.length !== urls.length) throw Error('没有原始 WAV')
    return urls[index]?.main_url || urls[index]?.backup_url
  }

  async function miguNative(m, q) {
    const song = m.songmid || m.songId
    const tone = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ' }[q]
    const result = await get('https://app.c.nf.migu.cn/MIGUM2.0/strategy/listen-url/v2.4?netType=01&resourceType=2&songId=' + enc(song) + '&toneFlag=' + tone,
      { 'User-Agent': 'okhttp/3.12.12', channel: '014000D' })
    if (result.data?.audioFormatType !== tone) throw Error('咪咕未返回指定档位')
    return audioResult(result)
  }

  const netease = {
    official: async (id, q) => {
      const result = await get('https://music.163.com/api/song/enhance/player/url?ids=%5B' + id + '%5D&br=' + rates[q] * 1000)
      const row = result.data[0]
      if (row.freeTrialInfo || row.br < rates[q] * 1000) throw Error('试听或降档')
      return audioResult(result, row.url)
    },
    bai: async (id, q) => audioResult(await get('http://106.55.0.102/baimusic/musicurl.php?source=wy&musicId=' + id + '&quality=' + q)),
    gd: async (id, q) => audioResult(await get('https://music-api.gdstudio.xyz/api.php?types=url&source=netease&id=' + id + '&br=' + rates[q])),
    haitang: async id => audioResult(await get('https://musicapi.haitangw.net/music/wy_song_kw.php?id=' + id + '&level=lossless')),
    bugpk: async id => audioResult(await get('https://api.bugpk.com/api/163_music?ids=' + id + '&level=standard&type=json')),
    meting: (id, q) => 'https://api.qijieya.cn/meting/?server=netease&type=url&id=' + id + '&br=' + rates[q],
    outer: id => 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3'
  }

  const byQuality = {
    '128k': ['official', 'gd', 'bai', 'bugpk', 'outer', 'meting'],
    '320k': ['bai', 'official', 'gd', 'meting'],
    flac: ['gd', 'bai', 'haitang']
  }

  function routes(source, m, q) {
    const list = []
    const add = (name, run) => list.push({ name, run })
    const raw = m.songmid || m.trackId || m.songId || m.id
    const id = enc(source === 'kw' ? String(raw || '').replace(/^MUSIC_/, '') : raw || '')
    if (source === 'mg' && (m.songmid || m.songId)) add('miguNative', () => miguNative(m, q))
    if (id && source === 'wy' && !rates[q]) {
      const level = q === 'master' ? 'master' : 'atmos'
      add('baiHD', () => netease.bai(id, level))
      add('xinghai', () => xinghai(source, m, level))
      return list
    }
    if (source === 'kg' && !rates[q]) {
      const level = q === 'hires' || q === 'flac24bit' ? 'master' : q
      if (m.hash) add('xinghai', () => xinghai(source, m, level))
      return list
    }
    if (id && source === 'qs' && q === 'master') {
      add('original', () => originalTrack(id))
      return list
    }
    if (id && source === 'wy') {
      for (const name of byQuality[q] || []) add(name, () => netease[name](id, q))
    }
    if (id && source === 'kw' && !rates[q]) {
      add('xinghaiKw', () => xinghai('kw', { ...m, songmid: decodeURIComponent(id) }, q === 'flac24bit' ? 'hires' : q))
      return list
    }
    if (id && source === 'kw') {
      const br = { '128k': '128kmp3', '320k': '320kmp3', flac: '2000kflac' }[q]
      const mobile = async url => {
        const result = await get(url)
        const data = result.data
        if (data.rid && enc(String(data.rid).replace(/^MUSIC_/, '')) !== id) throw Error('歌曲不符')
        if (!(Number(data.bitrate) >= (q === '128k' ? 120 : q === '320k' ? 280 : 400))) throw Error('码率偏低')
        return audioResult(result)
      }
      add('jiakong', () => mobile('https://mobi.kuwo.cn/mobi.s?f=web&rid=' + id + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1'))
      add('kuwoMobile', () => mobile('https://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_6.6.6.6_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + id + '&br=' + br))
      add('kuwo', () => mobile('http://mobi.kuwo.cn/mobi.s?f=web&user=0&source=__8_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + id + '&br=' + br))
      if (q === 'flac') {
        const lossless = async host => {
          const result = await get('https://' + host + '/music/kw.php?type=json&id=' + id + '&level=lossless')
          const data = result.data || result
          if (data.rid && enc(String(data.rid).replace(/^MUSIC_/, '')) !== id) throw Error('歌曲不符')
          const item = audioResult(result)
          if (!item.ekey && !/\.flac(?:[?#]|$)/i.test(item.url) && item.format !== 'flac') throw Error('未确认无损格式')
          return item
        }
        add('haitangFlac', () => lossless('musicapi.haitangw.net'))
        add('haitangMirrorFlac', () => lossless('music.haitangw.cc'))
        add('xinghaiKw', () => xinghai('kw', { ...m, songmid: decodeURIComponent(id) }, q))
      }
      if (q === '128k') {
        add('haitangMirror', async () => (await get('https://music.haitangw.cc/music/kw.php?type=json&id=' + id)).data.url)
        add('nmobiBackup', () => mobile('http://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_6.6.6.6_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + id + '&br=' + br))
        add('kuwoAnti', async () => (await get('http://antiserver.kuwo.cn/anti.s?type=convert_url3&rid=MUSIC_' + id + '&format=mp3')).url)
        if (m.name && m.singer) add('oiKuwo', async () => {
          const query = enc(m.name + ' ' + m.singer)
          const { data } = await get('https://oiapi.net/api/Kuwo?msg=' + query + '&n=1&br=7')
          if (enc(String(data.rid).replace(/^MUSIC_/, '')) !== id || !matches(m, data.song, data.singer, Number(data.time))) throw Error('版本不符')
          if (Number(data.bitrate) < 120) throw Error('码率偏低')
          return data.url
        })
        add('haitangKw', async () => (await get('https://musicapi.haitangw.net/music/kw.php?type=json&id=' + id + '&level=standard')).data.url)
      }
    }
    if (source === 'kg' && (m._types?.[q]?.hash || (q === '128k' && m.hash))) add('kugou', () => kugou(m, q))
    if (source === 'qs' && id) {
      for (const endpoint of ['track_v2', 'seo_track']) add(endpoint, () => luna(id, q, endpoint))
      if (q === '128k') add('share', async () => {
        const html = await get('https://music.douyin.com/qishui/share/track?track_id=' + id)
        const raw = html.match(/_ROUTER_DATA\s*=\s*(\{[\s\S]*?\});/)
        return JSON.parse(raw[1]).loaderData.track_page.audioWithLyricsOption.url
      })
    }
    if (source === 'tx' && id) {
      add('qq', () => qq(id, q))
      if (q === '320k') add('qqOgg', () => qq(id, q, 9))
    }
    if (source !== 'tx' && source !== 'qs' && m.name && m.singer) {
      let matched
      const match = () => matched || (matched = matchQQ(m))
      add('sameSong', async () => qq(await match(), q))
      if (q === '320k') add('sameSongOgg', async () => qq(await match(), q, 9))
    }
    if (m.name && m.singer && rates[q] && source !== 'qs') {
      if (source !== 'wy') {
        let match
        const wyId = () => match || (match = matchNetease(m))
        for (const name of byQuality[q].slice(0, 2)) add('wy-' + name, async () => netease[name](await wyId(), q))
      }
      if (!m._types?.[q]?.hash && (source !== 'kg' || q !== '128k')) add('kgMatch', () => matchKugou(m, q))
    }
    return list
  }

  async function resolve(source, m, q) {
    const key = source + ':' + q + ':'
    const song = source === 'mg' ? await miguInfo(m) : m
    const chain = routes(source, song, q)
    const active = item => (cooldown.get(key + item.name) || 0) > Date.now()
    chain.sort((a,b) => Number(active(a)) - Number(active(b)))
    const deadline = Date.now() + 14000
    for (const item of chain) {
      if (Date.now() > deadline) break
      try {
        const url = validate(await item.run(), q)
        cooldown.delete(key + item.name)
        return url
      } catch {
        cooldown.set(key + item.name, Date.now() + 30000)
      }
    }
    throw Error(names[source] + ' ' + q + ' 无可用链接')
  }

  const sources = {}
  for (const source of Object.keys(names)) {
    const qualitys = source === 'qs' ? ['128k', '320k', 'master']
      : source === 'tx' ? Object.keys(qqLevels)
      : source === 'kw' ? [...Object.keys(rates), 'flac24bit', 'hires']
      : ['wy', 'kg'].includes(source) ? [...Object.keys(rates), 'flac24bit', 'hires', 'atmos', 'master']
      : Object.keys(rates)
    sources[source] = { name: names[source], type: 'music', actions: ['musicUrl'], qualitys }
  }
  on(EVENT_NAMES.request, async ({ source, action, info }) => {
    const q = info?.type || '320k'
    if (action !== 'musicUrl' || !sources[source]?.qualitys?.includes(q)) throw Error('不支持的请求')
    const m = info.musicInfo || {}
    const key = JSON.stringify([source,q,m.songmid,m.songId,m.id,m.hash,m.trackId,m.copyrightId,m.albumId,m.name,m.singer,m.interval,m._types?.[q]?.hash])
    return cached(key, () => resolve(source, m, q))
  })
  send(EVENT_NAMES.inited, { status: true, sources })
})()


})();
