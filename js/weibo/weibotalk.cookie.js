/**
 * 微博超话 · Cookie 抓取
 *
 * 抓取①:打开微博 APP → 我的 → 超话社区 → 我的 → 关注,抓关注列表请求(container_timeline_topicsub)
 * 抓取②:在超话页手动签到一次,抓签到请求(page/button · X-Validator 与路径绑定,必须分开抓)
 *
 * @Author: @Evilbutcher / @toulanboy
 * @Modifier: MaYIHEI <https://github.com/MaYIHEI/paperclip>
 * @Channel: Telegram 频道 https://t.me/mayihei
 * @Updated: 2026-05-09
 */

const $ = new Env("微博超话 [Cookie]");

const KEY_LIST_URL = 'evil_tokenurl';
const KEY_LIST_HEADERS = 'evil_tokenheaders';
const KEY_LIST_BODY = 'evil_tokenbody';
const KEY_CHECKIN_URL = 'evil_tokencheckinurl';
const KEY_CHECKIN_HEADERS = 'evil_tokencheckinheaders';

(function main() {
    if (!$request) {
        $.log('[ERROR] 该脚本仅作为 http-request 重写脚本运行');
        $.done();
        return;
    }
    if ($request.method === 'OPTIONS') {
        $.done();
        return;
    }

    const url = String($request.url || '');
    const method = String($request.method || 'UNKNOWN').toUpperCase();
    const headers = ($request.headers && typeof $request.headers === 'object')
        ? $request.headers
        : {};
    const headerCount = Object.keys(headers).length;

    // 只记录接口路径，不输出完整 URL，避免日志泄露参数
    const schemeEnd = url.indexOf('://');
    const pathStart = schemeEnd >= 0 ? url.indexOf('/', schemeEnd + 3) : -1;
    const requestPath = (pathStart >= 0 ? url.slice(pathStart) : '/').split('?')[0] || '/';
    if (url.indexOf('weibo.cn') >= 0 || url.indexOf('weibo.com') >= 0) {
        $.log(`[DEBUG] 收到微博请求: ${method} ${requestPath}, headers=${headerCount}`);
    }

    // 抓取 1: 关注超话列表
    if (/\/2\/statuses\/container_timeline_topicsub/.test(url)) {
        try {
            let body = $request.body || '';
            if (!body || body.length < 10) {
                body = 'filterGroupStyle=1&flowId=232478_-_mine_topic&flowVersion=0.0.1&lfid=profile_me&luicode=10000011&mix_media_enable=1&moduleID=pagecard&orifid=profile_me&oriuicode=10000011&pageDataType=flow&sg_tab_config=2&source_code=10000011_profile_me&taskType=refresh&uicode=10001387';
                $.log('[INFO] 未抓到 body,使用兜底默认值');
            }
            $.setdata(url, KEY_LIST_URL);
            $.setdata(JSON.stringify(headers), KEY_LIST_HEADERS);
            $.setdata(body, KEY_LIST_BODY);
            $.setdata('', 'weibotalk_status'); // 新 Cookie 待签到验证,先撤掉旧的体检结果
            $.log(`[INFO] 列表 cookie: url=${url.length}字符 headers=${Object.keys(headers).length}个 body=${body.length}字符`);

            const checkinExists = !!$.getdata(KEY_CHECKIN_URL);
            const subtitle = '✅ 已获取关注列表 Cookie';
            const body_msg = checkinExists
                ? '✨ 列表 + 签到 cookie 都已就绪,可关闭本脚本'
                : '🔍 接下来请进一个超话手动签到一次,以获取签到 cookie';
            $.msg('微博超话', subtitle, body_msg);
        } catch (e) {
            $.log('[ERROR] 列表 cookie 抓取失败: ' + e);
        }
        $.done();
        return;
    }

    // 抓取 2: 签到接口。该接口通常是 GET，不读取也不要求 request body。
    if (/\\/2\\/page\\/button(?:[/?]|$)/i.test(url)) {
        try {
            const savedUrl = $.setdata(url, KEY_CHECKIN_URL);
            const savedHeaders = $.setdata(JSON.stringify(headers), KEY_CHECKIN_HEADERS);
            $.setdata('', 'weibotalk_status');

            const urlSaved = !!savedUrl;
            const headersSaved = !!savedHeaders;
            $.log(`[INFO] page/button 命中: method=${method}, url长度=${url.length}, headers=${headerCount}`);
            $.log(`[INFO] 签到 Cookie 保存结果: url=${urlSaved}, headers=${headersSaved}, active_checkin=${/active_checkin/i.test(url)}`);

            if (!urlSaved || !headersSaved || headerCount === 0) {
                $.msg('微博超话', '⚠️ page/button 已命中，但 Cookie 保存不完整',
                    `URL保存：${urlSaved ? '成功' : '失败'}；请求头保存：${headersSaved ? '成功' : '失败'}；请求头数量：${headerCount}`);
            } else {
                const listExists = !!$.getdata(KEY_LIST_URL);
                const body_msg = listExists
                    ? '✨ 列表 + 签到 Cookie 都已就绪，请关闭本脚本'
                    : '⚠️ 还需要进关注列表页抓取列表 Cookie';
                $.msg('微博超话', '🎉 已获取签到 Cookie', body_msg);
            }
        } catch (e) {
            $.log('[ERROR] 签到 Cookie 抓取失败: ' + e);
        }
        $.done();
        return;
    }
    $.done();
})();


// @Chavy minimal Env
function Env(s) {
    this.name = s;
    this.isSurge = () => typeof $httpClient !== 'undefined';
    this.isQuanX = () => typeof $task !== 'undefined';
    this.isLoon = () => typeof $loon !== 'undefined';
    this.log = (...a) => console.log(a.join('\n'));
    this.msg = (t = this.name, s = '', b = '') => {
        if (this.isSurge() || this.isLoon()) $notification.post(t, s, b);
        else if (this.isQuanX()) $notify(t, s, b);
        console.log(['', '====📣' + t + '====', s, b].filter(Boolean).join('\n'));
    };
    this.getdata = (k) => {
        if (this.isSurge() || this.isLoon()) return $persistentStore.read(k);
        if (this.isQuanX()) return $prefs.valueForKey(k);
        return null;
    };
    this.setdata = (v, k) => {
        if (this.isSurge() || this.isLoon()) return $persistentStore.write(v, k);
        if (this.isQuanX()) return $prefs.setValueForKey(v, k);
        return false;
    };
    this.done = (v = {}) => { if (typeof $done !== 'undefined') $done(v); };
}
