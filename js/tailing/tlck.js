// tlck 抓取版 v9（自动抓高德 key）
// 写入：tailing.ck / tailing.authorization / tailing.amap.key / tailing.amap.location
// 通知：仅当 HWWAFSESID 变化，且 10 分钟窗口内只弹一次
// 建议：requires-body=true

const KEY_CK = 'tailing.ck';
const KEY_AU = 'tailing.authorization';
const KEY_WIN = 'tailing_notify_win';
const KEY_AMAP = 'tailing.amap.key';
const KEY_LOC = 'tailing.amap.location';
const WIN_MS = 10 * 60 * 1000;

function lc(o) { const r = {}; if (!o) return r; Object.keys(o).forEach(k => r[k.toLowerCase()] = o[k]); return r; }
function pick(obj, names) { const m = lc(obj); for (const n of names) { if (m[n] != null && m[n] !== '') return String(m[n]); } return ''; }
function wafPair(c) {
  if (!c) return '';
  const a = c.match(/HWWAFSESID=[^;,\s]+/i), b = c.match(/HWWAFSESTIME=[^;,\s]+/i);
  if (a && b) return a[0] + ';' + b[0];
  return a ? a[0] : '';
}
function sidOf(ck) {
  const m = String(ck || '').match(/HWWAFSESID=([^;,\s]+)/i);
  return m ? m[1] : String(ck || '');
}
function queryOf(url) {
  const i = String(url).indexOf('?'); const o = {};
  if (i < 0) return o;
  String(url).slice(i + 1).split('&').forEach(kv => {
    const p = kv.indexOf('=');
    if (p > 0) { try { o[decodeURIComponent(kv.slice(0, p))] = decodeURIComponent(kv.slice(p + 1)); } catch (e) {} }
  });
  return o;
}
function bodyOf(raw) {
  if (!raw) return {};
  let s = (typeof raw === 'string') ? raw : '';
  if (!s && raw && raw.byteLength != null) {
    try { s = String.fromCharCode.apply(null, new Uint8Array(raw)); } catch (e) { s = ''; }
  }
  if (!s) return {};
  const t = s.trim();
  if (t.charAt(0) === '{') { try { return JSON.parse(t); } catch (e) { return {}; } }
  const o = {};
  t.split('&').forEach(kv => {
    const p = kv.indexOf('=');
    if (p > 0) { try { o[decodeURIComponent(kv.slice(0, p))] = decodeURIComponent(kv.slice(p + 1)); } catch (e) {} }
  });
  return o;
}
function oldOf(k) { try { const v = $persistentStore.read(k); return v == null ? '' : String(v); } catch (e) { return ''; } }
function save(key, val) {
  try {
    const ok = $persistentStore.write(String(val), key);
    console.log('[tlck] 写 ' + key + ' 长度' + String(val).length + ' → ' + (ok === false ? '失败' : '成功'));
    return ok !== false;
  } catch (e) {
    console.log('[tlck] 写 ' + key + ' 异常：' + e);
    return false;
  }
}

const REQ = (typeof $request !== 'undefined' && $request) ? $request : null;

// 高德逆地理编码请求：只把 key 和坐标存下来，供签到脚本拼地址用
const IS_AMAP = REQ ? /restapi\.amap\.com/i.test(REQ.url) && /\/geocode\/regeo/i.test(REQ.url) : false;

if (!REQ) {
  console.log('[tlck] 无请求上下文（手动运行），不执行捕获');
  $done({});
} else if (IS_AMAP) {
  const qa = queryOf(REQ.url);
  const ak = qa.key || '';
  const loc = qa.location || '';
  if (ak && ak !== oldOf(KEY_AMAP)) save(KEY_AMAP, ak);
  if (loc && loc !== oldOf(KEY_LOC)) save(KEY_LOC, loc);
  console.log('[tlck] 高德 key=' + (ak ? ak.slice(0, 8) + '…' : '无') + ' location=' + loc);
  $done({});
} else {
  const h = REQ.headers || {};
  const q = queryOf(REQ.url);
  const b = bodyOf(REQ.body);

  console.log('[tlck] ' + REQ.method + ' ' + REQ.url);
  console.log('[tlck] header字段: ' + Object.keys(h).join(', '));
  console.log('[tlck] body字段: ' + Object.keys(b).join(', '));

  let ck = pick(h, ['ck']) || pick(b, ['ck']) || pick(q, ['ck']) || wafPair(pick(h, ['cookie']));
  let au = pick(h, ['au', 'authorization', 'token']) || pick(b, ['au', 'authorization']) || pick(q, ['au']);

  const oldCk = oldOf(KEY_CK);
  const oldAu = oldOf(KEY_AU);
  const sidChanged = !!ck && sidOf(ck) !== sidOf(oldCk);

  // 写入：ck 每请求都会带新的 TIME，所以照写，保证最新
  if (ck && ck !== oldCk) save(KEY_CK, ck);
  if (au && au !== oldAu) save(KEY_AU, au);

  console.log('[tlck] ck长度=' + ck.length + ' au长度=' + au.length + ' SID变化=' + sidChanged);

  if (!ck && !au) {
    // 通配规则下很多请求本来就不带 ck / au，这里只记日志，不弹通知
    console.log('[tlck] 该请求无 ck / au，跳过');
    $done({});
  } else if (sidChanged) {
    // 时间窗去重：10 分钟一个窗口，窗口内只弹一次
    const win = Math.floor(Date.now() / WIN_MS);
    if (oldOf(KEY_WIN) !== String(win)) {
      $persistentStore.write(String(win), KEY_WIN);
      $notification.post('台铃 CK 已捕获 ✅', '', '请返回 BoxJS 保存');
    } else {
      console.log('[tlck] 本时间窗已通知过，静默');
    }
  } else {
    console.log('[tlck] SID 未变化，不通知');
  }

  $done({});
}