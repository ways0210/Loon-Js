/**  
 * 中国移动 套餐余量 V1.0-probe（探测版：只测套餐余量接口，逐个参数组合打 retCode）

 * 构建日期：2026年12月13日
 * 作者：ways0210
 * 仓库地址：https://github.com/ways0210/Loon-Js/tree/master/js/10086
 * ————————————————————————--
Ck抓取地址：https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/10086/10086ck.lpx
 * ————————————————————————--
 * 打开 中国移动 App 提示获取成功
*/
function a0(s){if(s instanceof Uint8Array)return s;const o=[];for(let i=0;i<s.length;i++){let c=s.charCodeAt(i);if(c>=0xd800&&c<0xdc00&&i+1<s.length){const d=s.charCodeAt(i+1);if(d>=0xdc00&&d<0xe000){c=0x10000+((c-0xd800)<<10)+(d-0xdc00);i++;}}if(c<0x80)o.push(c);else if(c<0x800)o.push(0xc0|(c>>6),0x80|(c&63));else if(c<0x10000)o.push(0xe0|(c>>12),0x80|((c>>6)&63),0x80|(c&63));else o.push(0xf0|(c>>18),0x80|((c>>12)&63),0x80|((c>>6)&63),0x80|(c&63));}return new Uint8Array(o);}
function a1(b){let s='';for(let i=0;i<b.length;){const c=b[i++];let cp;if(c<0x80)cp=c;else if(c<0xe0)cp=((c&31)<<6)|(b[i++]&63);else if(c<0xf0)cp=((c&15)<<12)|((b[i++]&63)<<6)|(b[i++]&63);else cp=((c&7)<<18)|((b[i++]&63)<<12)|((b[i++]&63)<<6)|(b[i++]&63);if(cp>0xffff){cp-=0x10000;s+=String.fromCharCode(0xd800+(cp>>10),0xdc00+(cp&1023));}else s+=String.fromCharCode(cp);}return s;}
function a2(b){let s='';for(let i=0;i<b.length;i++)s+=b[i].toString(16).padStart(2,'0');return s;}
const Q='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function a3(b){let s='',i=0;for(;i+2<b.length;i+=3){const n=(b[i]<<16)|(b[i+1]<<8)|b[i+2];s+=Q[(n>>18)&63]+Q[(n>>12)&63]+Q[(n>>6)&63]+Q[n&63];}if(i<b.length){const n=(b[i]<<16)|((i+1<b.length?b[i+1]:0)<<8);s+=Q[(n>>18)&63]+Q[(n>>12)&63]+(i+1<b.length?Q[(n>>6)&63]:'=')+'=';}return s;}
function a4(s){s=String(s).replace(/[^A-Za-z0-9+/]/g,'');const out=[];let buf=0,bits=0;for(const ch of s){buf=(buf<<6)|Q.indexOf(ch);bits+=6;if(bits>=8){bits-=8;out.push((buf>>bits)&0xff);}}return new Uint8Array(out);}
// 运行时还原被遮蔽的常量字符串
function _s(bl){const r=a4(bl);let o='';for(let i=0;i<r.length;i++)o+=String.fromCharCode(r[i]^0xA5^((i*31+17)&0xff));return o;}
function m(input){const msg=a0(input);const S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];const K=[];for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296)>>>0;let a0_=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;const ml=msg.length,withOne=ml+1,total=withOne+((56-withOne%64+64)%64)+8,mm=new Uint8Array(total);mm.set(msg);mm[ml]=0x80;const bitLen=ml*8,dv=new DataView(mm.buffer);dv.setUint32(total-8,bitLen>>>0,true);dv.setUint32(total-4,Math.floor(bitLen/4294967296)>>>0,true);for(let off=0;off<total;off+=64){const M=[];for(let i=0;i<16;i++)M[i]=dv.getUint32(off+i*4,true);let A=a0_,B=b0,C=c0,D=d0;for(let i=0;i<64;i++){let F,g;if(i<16){F=(B&C)|(~B&D);g=i;}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16;}else if(i<48){F=B^C^D;g=(3*i+5)%16;}else{F=C^(B|~D);g=(7*i)%16;}F=(F+A+K[i]+M[g])>>>0;A=D;D=C;C=B;const rot=(F<<S[i])|(F>>>(32-S[i]));B=(B+rot)>>>0;}a0_=(a0_+A)>>>0;b0=(b0+B)>>>0;c0=(c0+C)>>>0;d0=(d0+D)>>>0;}const out=new Uint8Array(16),o=new DataView(out.buffer);o.setUint32(0,a0_,true);o.setUint32(4,b0,true);o.setUint32(8,c0,true);o.setUint32(12,d0,true);return out;}
const _h=x=>a2(m(x));
const S0=(()=>{const s=new Uint8Array(256);let p=1,q=1;do{p=p^(p<<1)^((p&0x80)?0x11b:0);p&=0xff;q^=q<<1;q^=q<<2;q^=q<<4;q&=0xff;if(q&0x80)q^=0x09;const x=q^((q<<1)|(q>>>7))^((q<<2)|(q>>>6))^((q<<3)|(q>>>5))^((q<<4)|(q>>>4));s[p]=(x^0x63)&0xff;}while(p!==1);s[0]=0x63;return s;})();
const S1=(()=>{const inv=new Uint8Array(256);for(let i=0;i<256;i++)inv[S0[i]]=i;return inv;})();
function xt(a){return ((a<<1)^((a&0x80)?0x11b:0))&0xff;}
function mul(a,b){let r=0;for(let i=0;i<8;i++){if(b&1)r^=a;const hi=a&0x80;a=(a<<1)&0xff;if(hi)a^=0x1b;b>>=1;}return r&0xff;}
function kx(key){const Nk=key.length/4,Nr=Nk+6,w=new Uint8Array(16*(Nr+1));w.set(key);const rcon=[0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];let i=Nk;const t=new Uint8Array(4);while(i<4*(Nr+1)){for(let k=0;k<4;k++)t[k]=w[(i-1)*4+k];if(i%Nk===0){const tmp=t[0];t[0]=S0[t[1]]^rcon[i/Nk-1];t[1]=S0[t[2]];t[2]=S0[t[3]];t[3]=S0[tmp];}else if(Nk===8&&i%Nk===4)for(let k=0;k<4;k++)t[k]=S0[t[k]];for(let k=0;k<4;k++)w[i*4+k]=w[(i-Nk)*4+k]^t[k];i++;}return {w,Nr};}
function eb(st,w,Nr){const s=st.slice();for(let k=0;k<16;k++)s[k]^=w[k];for(let r=1;r<Nr;r++){for(let k=0;k<16;k++)s[k]=S0[s[k]];sr(s);mc(s);for(let k=0;k<16;k++)s[k]^=w[r*16+k];}for(let k=0;k<16;k++)s[k]=S0[s[k]];sr(s);for(let k=0;k<16;k++)s[k]^=w[Nr*16+k];return s;}
function db(st,w,Nr){const s=st.slice();for(let k=0;k<16;k++)s[k]^=w[Nr*16+k];for(let r=Nr-1;r>=1;r--){isr(s);for(let k=0;k<16;k++)s[k]=S1[s[k]];for(let k=0;k<16;k++)s[k]^=w[r*16+k];imc(s);}isr(s);for(let k=0;k<16;k++)s[k]=S1[s[k]];for(let k=0;k<16;k++)s[k]^=w[k];return s;}
function sr(s){const t=[s[0],s[5],s[10],s[15],s[4],s[9],s[14],s[3],s[8],s[13],s[2],s[7],s[12],s[1],s[6],s[11]];for(let i=0;i<16;i++)s[i]=t[i];}
function isr(s){const t=[s[0],s[13],s[10],s[7],s[4],s[1],s[14],s[11],s[8],s[5],s[2],s[15],s[12],s[9],s[6],s[3]];for(let i=0;i<16;i++)s[i]=t[i];}
function mc(s){for(let c=0;c<4;c++){const o=c*4,a0_=s[o],a1_=s[o+1],a2_=s[o+2],a3_=s[o+3];s[o]=xt(a0_)^(xt(a1_)^a1_)^a2_^a3_;s[o+1]=a0_^xt(a1_)^(xt(a2_)^a2_)^a3_;s[o+2]=a0_^a1_^xt(a2_)^(xt(a3_)^a3_);s[o+3]=(xt(a0_)^a0_)^a1_^a2_^xt(a3_);}}
function imc(s){for(let c=0;c<4;c++){const o=c*4,a0_=s[o],a1_=s[o+1],a2_=s[o+2],a3_=s[o+3];s[o]=mul(a0_,14)^mul(a1_,11)^mul(a2_,13)^mul(a3_,9);s[o+1]=mul(a0_,9)^mul(a1_,14)^mul(a2_,11)^mul(a3_,13);s[o+2]=mul(a0_,13)^mul(a1_,9)^mul(a2_,14)^mul(a3_,11);s[o+3]=mul(a0_,11)^mul(a1_,13)^mul(a2_,9)^mul(a3_,14);}}
function ce(plainBytes,keyText,ivText){const {w,Nr}=kx(a0(keyText)),iv=a0(ivText),pad=16-(plainBytes.length%16),buf=new Uint8Array(plainBytes.length+pad);buf.set(plainBytes);for(let i=plainBytes.length;i<buf.length;i++)buf[i]=pad;const out=new Uint8Array(buf.length);let prev=iv;for(let i=0;i<buf.length;i+=16){const blk=buf.subarray(i,i+16).slice();for(let k=0;k<16;k++)blk[k]^=prev[k];const ct=eb(blk,w,Nr);out.set(ct,i);prev=ct;}return out;}
function cd(cipherBytes,keyText,ivText){const {w,Nr}=kx(a0(keyText)),iv=a0(ivText),out=new Uint8Array(cipherBytes.length);let prev=iv;for(let i=0;i<cipherBytes.length;i+=16){const blk=cipherBytes.subarray(i,i+16),pt=db(blk.slice(),w,Nr);for(let k=0;k<16;k++)pt[k]^=prev[k];out.set(pt,i);prev=blk;}const pad=out[out.length-1];return out.slice(0,out.length-(pad>0&&pad<=16?pad:0));}
const _e=(plainStr,keyText,ivText)=>a3(ce(a0(plainStr),keyText,ivText));
const _d=(b64str,keyText,ivText)=>a1(cd(a4(b64str),keyText,ivText));
const _b=(plainStr,keyB64)=>{const key=a4(keyB64);if(![16,24,32].includes(key.length))throw new Error('AES key '+key.length);const {w,Nr}=kx(key),p=a0(plainStr),pad=16-(p.length%16),buf=new Uint8Array(p.length+pad).fill(pad);buf.set(p);const out=new Uint8Array(buf.length);for(let i=0;i<buf.length;i+=16)out.set(eb(buf.subarray(i,i+16),w,Nr),i);return a3(out);};
function _n(){let s='';for(let i=0;i<8;i++)s+=Math.floor(Math.random()*10);return s;}

const _N=BigInt('0x'+_s('jaPSrhFoDSmV6Nf6QjUDdcG0+JnqDSxJatj3wOkBIkRjjbKK/BxoWHSV54CkQjMEfZKL/czgCCsfboClx7JQJUQ0zO/bqxlpXH+b4db5Rz4FfDiNrZ3pCHhNYYOmk+4EJUwuzbiK/xg4C3HH5Nn0QmJWQmKM+Mi8DyUXYYOnxeNSI1pynejW/hU9UyLEtoPxEjAqQmmI/c/lDCIVYYP1wLBQP1spn+iMqUgxAiWSs9H3RlkuQWGL/MjrUypGZNL1xrRMP1Esl7uK+xthVnPAsdOjvAh8TD2P+srrBChDY4Cmxv0ebVwol+7Z9kJhVXXEtIab7VwtRjqE/MvlCXMTNQ=='));
function mp(b,e,mo){let r=1n;b%=mo;while(e>0n){if(e&1n)r=(r*b)%mo;e>>=1n;b=(b*b)%mo;}return r;}
function _c(tel){const d=new Date(),p=x=>String(x).padStart(2,'0');const msg=a0(_s('2PCLr01mAA==')+tel+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds()));const eb_=[0,2];while(eb_.length<128-msg.length-1)eb_.push(1+Math.floor(Math.random()*255));eb_.push(0,...msg);const h=mp(BigInt('0x'+a2(eb_)),65537n,_N).toString(16).padStart(256,'0');const o=new Uint8Array(128);for(let i=0;i<128;i++)o[i]=parseInt(h.substr(i*2,2),16);return a3(o);}



/**
  分割区
 */
const TAG = "[中国移动]";
const LOGIN_KEY = "cmcc_login";
const SESSION_PREFIX = "cmcc_test_session_";

const HOST_LOGIN = "client.app.coc.10086.cn";
const HOST_BIZ = "clientaccess.10086.cn";
const P_LOGIN = "/biz-orange/LN/uamrandcodelogin/autoLogin";
const P_FEE = "/biz-orange/BN/payFeesQuery/getPayFeesQueryInfo";
const P_REMAIN = "/biz-orange/BH/newPlanRemainQry/getNewPlanRemainQry";
const P_ACCOUNT = "/biz-orange/BH/accoutQry/getAccoutInfo";
const P_POINTS = "/biz-orange/BN/scoreQueryService/getScoreQuery";
const P_USER = "/biz-orange/BN/userInformationService/getUserInformation";

const [UA, SG, L1, L2, L3, B1, B2, B3] =
  _s("9/2DpUlEAS3F4YfsETNIcoqwutOxaXYQMtip07l+RVdmg6Ta8wldDC3B58zzDzZXba/2/pm9W3AScuH2k6REfgAs5fmPqEBmFizW6o+vLHMyLj7ayq6MZiwnOeWhp6Q9Riwcm+CqmB5gO3CWy7iQbQ4zEB3ryM+FSEsZAsjDortlHwgK4e6YuG14I3fU46K1HWEQPAuOyJqwVlgfZfjCxqFCW2Fxnrfe/B81UHSQsdb1HQsi").split("\n");

function log(s) { console.log(String(s)); }
function readStore(key) {
  try {
    if (typeof $persistentStore !== "undefined" && $persistentStore.read) {
      const v = $persistentStore.read(key);
      if (v !== undefined && v !== null && v !== "") return v;
    }
  } catch (e) {}
  try {
    if (typeof $prefs !== "undefined" && $prefs.valueForKey) {
      const v = $prefs.valueForKey(key);
      if (v !== undefined && v !== null && v !== "") return v;
    }
  } catch (e) {}
  return null;
}
function writeStore(value, key) {
  try {
    if (typeof $persistentStore !== "undefined" && $persistentStore.write) {
      return $persistentStore.write(value, key);
    }
  } catch (e) {}
  try {
    if (typeof $prefs !== "undefined" && $prefs.setValueForKey) {
      return $prefs.setValueForKey(value, key);
    }
  } catch (e) {}
}
function request(options) {
  return new Promise((resolve, reject) => {
    const method = String(options.method || "GET").toLowerCase();
    const sender = $httpClient[method];
    if (typeof sender !== "function") return reject(new Error("Loon 不支持请求方法：" + method));
    sender.call($httpClient, options, (err, resp, body) => {
      if (err) return reject(new Error(String(err)));
      resolve({ status: resp ? resp.status : 0, headers: resp ? resp.headers || {} : {}, body: body || "" });
    });
  });
}
function getHeader(headers, name) {
  const key = Object.keys(headers || {}).find(k => k.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : "";
}
function parseCredential(raw) {
  if (typeof raw !== "string") raw = String(raw);
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) {
    throw new Error("凭证不是有效 JSON；请确认捕获插件已成功抓取");
  }
  const list = Array.isArray(parsed) ? parsed : [raw];
  const candidates = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    try {
      const obj = JSON.parse(item);
      if (obj && obj.xk && obj.tel) candidates.push({ raw: item, obj });
    } catch (e) {}
  }
  if (!candidates.length && parsed && !Array.isArray(parsed) && parsed.xk && parsed.tel) {
    candidates.push({ raw: JSON.stringify(parsed), obj: parsed });
  }
  if (!candidates.length) {
    throw new Error("凭证结构不匹配：需要数组内字符串，且每条包含 xk、tel");
  }
  return candidates[0];
}
function signedHeaders(host, path, json, sid, qen) {
  const t = String(Date.now()), n = _n();
  const xk = JSON.parse(json).xk || "";
  const xtoken = _e(xk + "_" + path + "_" + t + "_" + n, B1, B3);
  return {
    "Content-Type": "application/Json",
    "User-Agent": UA,
    "x-qen": qen,
    "x-time": t,
    "x-nonce": n,
    "xs": _h("https://" + host + path + "_" + json + "_" + SG),
    "x-token": xtoken,
    "x-sign": _h(xtoken + "_" + t + "_" + n + "_" + sid)
  };
}
function parseResponse(text, key, iv) {
  try { return JSON.parse(_d(text, key, iv)); }
  catch (e) { throw new Error("响应解密/JSON 解析失败：" + String(e)); }
}
function cookieFromHeaders(headers) {
  const raw = getHeader(headers, "set-cookie");
  const parts = ["JSESSIONID", "UID", "ticketID"].map(name => {
    const m = String(raw).match(new RegExp(name + "=([^;,\\s]+)"));
    return m ? name + "=" + m[1] : "";
  }).filter(Boolean);
  return parts.join("; ");
}
async function renewSession(login, tel) {
  const lo = JSON.parse(login);
  lo.reqBody = Object.assign({}, lo.reqBody || {}, {
    cellNum: _c(lo.tel),
    sysTime: String(Math.floor(Date.now() / 1000))
  });
  const json = JSON.stringify(lo);
  const sid = [8,4,4,4,12].map(n => Array.from({length:n}, () => ((Math.random()*16)|0).toString(16)).join("")).join("-");
  const headers = signedHeaders(HOST_LOGIN, P_LOGIN, json, sid, "14");
  headers.Cookie = "JSESSIONID=" + sid;
  const res = await request({
    url: "https://" + HOST_LOGIN + P_LOGIN,
    method: "POST",
    headers,
    body: _e(json, L1, L3)
  });
  if (res.status < 200 || res.status >= 300) throw new Error("续登 HTTP 状态异常：" + res.status);
  const out = parseResponse(res.body, L2, L3);
  if (out.retCode === "214100") throw new Error("触发移动端风控验证，请先在中国移动 App 完成验证 [214100]");
  if (out.retCode !== "000000") throw new Error("续登失败：" + (out.retDesc || out.retCode));
  const cookie = cookieFromHeaders(res.headers);
  if (!cookie.includes("JSESSIONID=")) throw new Error("续登成功响应中未找到 JSESSIONID Cookie");
  writeStore(cookie, SESSION_PREFIX + tel);
  return cookie;
}
async function bizCall(path, json, cookie, label) {
  const sid = (cookie.match(/JSESSIONID=([^;]+)/) || [,""])[1];
  const headers = signedHeaders(HOST_BIZ, path, json, sid, "2");
  headers.Cookie = cookie;
  const res = await request({
    url: "https://" + HOST_BIZ + path,
    method: "POST",
    headers,
    body: _e(json, B1, B3)
  });
  let out = null, perr = null;
  try { out = parseResponse(res.body, B2, B3); } catch (e) { perr = e; }
  log("· [" + label + "] HTTP " + res.status +
    (out ? "  retCode=" + out.retCode + "  retDesc=" + (out.retDesc || "-") :
      "  解密失败：" + String(perr && perr.message ? perr.message : perr)));
  if (res.status < 200 || res.status >= 300) throw new Error(label + " 查询接口 HTTP 状态异常：" + res.status);
  if (!out) throw new Error(label + " 响应解密/JSON 解析失败：" + String(perr && perr.message ? perr.message : perr));
  if (out.retCode === "410000") throw new Error("会话已失效 [410000]（" + label + "）");
  if (out.retCode !== "000000" || !out.rspBody) {
    throw new Error("[" + label + "] " + (out.retDesc || "接口返回异常") + "（retCode=" + out.retCode + "）");
  }
  return out.rspBody;
}
/** 同一接口先按明文号码查，失败再按加密号码查一次，并把两次结果都记进日志 */
async function bizCallWithFallback(path, login, cookie, label) {
  try {
    return await bizCall(path, queryFromLogin(login), cookie, label);
  } catch (e) {
    const msg = String(e && e.message ? e.message : e);
    if (msg.indexOf("410000") >= 0) throw e;
    log("↪️ [" + label + "] 明文号码没拿到，改用加密号码重试一次");
    return await bizCall(path, queryWithEncryptedCell(login), cookie, label + "·加密号码");
  }
}
function ledgerQuery(query) {
  const q = JSON.parse(query);
  const d = new Date();
  const month = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  return JSON.stringify(Object.assign({}, q, {
    reqBody: Object.assign({}, q.reqBody || {}, {
      beginMonth: month,
      endMonth: month
    })
  }));
}
async function safeLedgerQuery(query, cookie) {
  try {
    return await bizCall(P_ACCOUNT, ledgerQuery(query), cookie, "账本");
  } catch (e) {
    log("账本查询失败（不影响话费/套餐结果）：" + String(e && e.message ? e.message : e));
    return null;
  }
}
function queryFromLogin(login) {
  const lo = JSON.parse(login);
  return JSON.stringify(Object.assign({}, lo, { reqBody: { cellNum: lo.tel } }));
}
function queryWithEncryptedCell(login) {
  const lo = JSON.parse(login);
  return JSON.stringify(Object.assign({}, lo, { reqBody: { cellNum: _c(lo.tel) } }));
}
function num(v) {
  const n = parseFloat(String(v));
  return Number.isNaN(n) ? null : n;
}
function toMB(v, unit) {
  const n = parseFloat(v || "0") || 0;
  return unit === "04" ? n * 1024 : n;
}
function fmtFlow(mb) {
  if (mb >= 1024) return (mb / 1024).toFixed(2) + " GB";
  return Number(mb.toFixed(1)) + " MB";
}
function formatRemain(remain) {
  const root = remain && remain.newPlanRemainQryRes || {};
  const flows = root.planRemianFlowListRes && root.planRemianFlowListRes.planRemianFlowRes || [];
  const voice = root.planRemianVoiceListRes &&
    root.planRemianVoiceListRes.planRemianVoiceInfoRes &&
    root.planRemianVoiceListRes.planRemianVoiceInfoRes[0];
  const general = flows.find(x => x.flowtype === "0");
  const targeted = flows.find(x => x.flowtype === "1");
  function flowLine(title, f) {
    if (!f) return title + "：接口未返回";
    return title + "：总量 " + fmtFlow(toMB(f.flowSumNum, f.unit)) +
      "，已用 " + fmtFlow(toMB(f.flowUsdNum, f.unit)) +
      "，剩余 " + fmtFlow(toMB(f.flowRemainNum, f.unit));
  }
  const lines = [flowLine("通用流量", general), flowLine("定向流量", targeted)];
  if (voice) lines.push("语音：总量 " + (num(voice.voiceSumNum) ?? "--") +
    " 分钟，已用 " + (num(voice.voiceUsdNum) ?? "--") +
    " 分钟，剩余 " + (num(voice.voiceRemainNum) ?? "--") + " 分钟");
  else lines.push("语音：接口未返回");
  return lines;
}
async function safeOptionalQuery(path, query, cookie, label) {
  try {
    return await bizCall(path, query, cookie, label);
  } catch (e) {
    log(label + "接口暂不可用，先显示 --：" + String(e && e.message ? e.message : e));
    return null;
  }
}
async function sendRaw(path, json, cookie, qen, label) {
  const sid = (cookie.match(/JSESSIONID=([^;]+)/) || [,""])[1];
  const headers = signedHeaders(HOST_BIZ, path, json, sid, qen);
  headers.Cookie = cookie;
  const res = await request({
    url: "https://" + HOST_BIZ + path,
    method: "POST",
    headers,
    body: _e(json, B1, B3)
  });
  let out = null, perr = null;
  try { out = parseResponse(res.body, B2, B3); } catch (e) { perr = e; }
  const code = out ? out.retCode : "解密失败";
  const desc = out ? (out.retDesc || "-") : String(perr && perr.message ? perr.message : perr);
  log("# " + label + "  (x-qen=" + qen + ")  HTTP " + res.status + "  retCode=" + code + "  retDesc=" + desc);
  return { status: res.status, out, code, desc };
}

async function main() {
  if (typeof $httpClient === "undefined" || !$httpClient) throw new Error("未检测到 Loon $httpClient");
  const raw = readStore(LOGIN_KEY);
  if (!raw) throw new Error("未读取到持久化键 " + LOGIN_KEY + "，请先在中国移动 App 触发抓取");
  const cred = parseCredential(raw);
  const tel = String(cred.obj.tel);
  const lo = JSON.parse(cred.raw);

  let cookie = readStore(SESSION_PREFIX + tel);
  const warm = cookie ? await sendRaw(P_FEE, queryFromLogin(cred.raw), cookie, "2", "预热·话费") : null;
  if (!cookie || !warm || warm.code !== "000000") {
    cookie = await renewSession(cred.raw, tel);
    log("✅ 已重新续登");
  } else {
    log("✅ 复用现有会话");
  }

  const now = new Date();
  const ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  const bodies = [
    ["① 只有号码", { cellNum: lo.tel }],
    ["② 号码+queryType=0", { cellNum: lo.tel, queryType: "0" }],
    ["③ 号码+month=" + ym, { cellNum: lo.tel, month: ym }],
    ["④ 号码+起止月", { cellNum: lo.tel, beginMonth: ym, endMonth: ym }],
    ["⑤ 沿用登录 reqBody", Object.assign({}, lo.reqBody || {}, { cellNum: lo.tel })]
  ];

  let hit = null, hitBody = null;
  log("==== 开始试探套餐余量接口（请求体变体）====");
  for (const [label, body] of bodies) {
    const json = JSON.stringify(Object.assign({}, lo, { reqBody: body }));
    const r = await sendRaw(P_REMAIN, json, cookie, "2", "余量·" + label);
    if (r.code === "000000" && r.out && r.out.rspBody) { hit = label; hitBody = r.out.rspBody; break; }
  }

  if (!hit) {
    log("==== 请求体都没通，改试 x-qen 版本号 ====");
    for (const q of ["1", "3", "4", "5", "14"]) {
      const json = JSON.stringify(Object.assign({}, lo, { reqBody: { cellNum: lo.tel } }));
      const r = await sendRaw(P_REMAIN, json, cookie, q, "余量·仅号码");
      if (r.code === "000000" && r.out && r.out.rspBody) { hit = "x-qen=" + q + " + 只有号码"; hitBody = r.out.rspBody; break; }
    }
  }

  log("===============================");
  if (hit) {
    log("✅ 找到能通的组合：" + hit);
    const lines = formatRemain(hitBody);
    log("余量预览：\n" + lines.join("\n"));
  } else {
    log("❌ 所有组合都被拒。若全是 213178，基本可判定是该账号侧不开放这个接口，或短时限流。");
  }
}

function firstNum(obj, keys) {
  for (let i = 0; i < keys.length; i++) {
    const n = num(obj && obj[keys[i]]);
    if (n !== null) return n;
  }
  return null;
}
function money(v) { return v === null || v === undefined ? "--" : Number(v).toFixed(2); }
function formatFlowValue(mb) {
  if (mb === null || mb === undefined) return "--";
  return mb >= 1024 ? (mb / 1024).toFixed(2) + "GB" : Number(mb.toFixed(1)) + "MB";
}
function parseAge(v) {
  if (v === null || v === undefined || v === "") return "--";
  const s = String(v);
  const m = s.match(/^(?:(\d+)年)?(?:(\d+)个月)?$/);
  return m && (m[1] || m[2]) ? (Number(m[1] || 0) + Math.floor(Number(m[2] || 0) / 12)) + "年" : s;
}
function showResult(fee, remain, ledger, tel, points, user) {
  const book = ledger && Array.isArray(ledger.accoutQryInfoHis) ? ledger.accoutQryInfoHis[0] : null;
  const balance = (book && num(book.allThisMonthBill) !== null)
    ? num(book.allThisMonthBill) : firstNum(fee, ["balance", "realBalanceFee", "curFee"]);
  const monthFee = (book && num(book.allThisMonthOutBill) !== null)
    ? num(book.allThisMonthOutBill) : firstNum(fee, ["payAmount"]);
  const lastBill = book ? firstNum(book, ["allLastMonthBill", "lastMonthBill"]) : null;
  const arrear = firstNum(fee, ["arrear", "arrearFee", "oweFee", "arrearage"]);
  const root = remain && remain.newPlanRemainQryRes || {};
  const flowList = root.planRemianFlowListRes && root.planRemianFlowListRes.planRemianFlowRes || [];
  function findFlow(type) {
    const f = flowList.find(x => String(x.flowtype) === type);
    if (!f) return null;
    return { total: toMB(f.flowSumNum, f.unit), used: toMB(f.flowUsdNum, f.unit), left: toMB(f.flowRemainNum, f.unit) };
  }
  const general = findFlow("0"), targeted = findFlow("1");
  const voiceList = root.planRemianVoiceListRes && root.planRemianVoiceListRes.planRemianVoiceInfoRes;
  const voice = voiceList && voiceList[0] ? voiceList[0] : null;
  const voiceTotal = voice ? num(voice.voiceSumNum) : null;
  const voiceUsed = voice ? num(voice.voiceUsdNum) : null;
  const voiceLeft = voice ? num(voice.voiceRemainNum) : null;
  const age = parseAge(user && user.userInfo && user.userInfo.userAge);
  const pointValue = firstNum(points, ["pointValue"]);
  const tail = tel.slice(-4);
  const _now = new Date();
  const _p2 = x => String(x).padStart(2, "0");
  const time = _now.getFullYear() + "年" + (_now.getMonth() + 1) + "月" + _now.getDate() + "日 " +
    _p2(_now.getHours()) + ":" + _p2(_now.getMinutes()) + ":" + _p2(_now.getSeconds());

  const flowText = f => f ? formatFlowValue(f.used) + " / " + formatFlowValue(f.left) : "-- / --";
  const lines = [
    "========== 移动账户信息==========",
    "尾号：" + tail + "   网龄：" + age,
    "话费余额：" + money(balance) + "元  欠费金额：" + money(arrear) + "元",
    "上月账单：" + money(lastBill) + "元  本月消费：" + money(monthFee) + "元",
    "===========【流量信息】===========",
    "全国流量：" + (general ? formatFlowValue(general.total) : "--") + "   已用：" + (general ? formatFlowValue(general.used) : "--") + "  剩余：" + (general ? formatFlowValue(general.left) : "--"),
    "定向流量：" + (targeted ? formatFlowValue(targeted.total) : "--") + "   已用：" + (targeted ? formatFlowValue(targeted.used) : "--") + "  剩余：" + (targeted ? formatFlowValue(targeted.left) : "--"),
    "===========【语音信息】============",
    "全国通话：" + (voiceTotal === null ? "--" : voiceTotal) + "分钟  已用：" + (voiceUsed === null ? "--" : voiceUsed) + "分钟  剩余：" + (voiceLeft === null ? "--" : voiceLeft) + "分钟",
    "===========【积分信息】============",
    "当前积分：" + (pointValue === null ? "--" : pointValue),
    "查询时间：" + time,
    "===============================",
    "中国移动 V1.0 执行成功"
  ];
  log(lines.join("\n"));
  const usedFlow = [general && general.used, targeted && targeted.used].filter(x => x !== null && x !== undefined).reduce((a, b) => a + b, 0);
  const leftFlow = [general && general.left, targeted && targeted.left].filter(x => x !== null && x !== undefined).reduce((a, b) => a + b, 0);
  const hasFlow = !!(general || targeted);
  const notification = "话费余额：" + money(balance) + "元  本月消费：" + money(monthFee) + "元\n" +
    "已用流量：" + (hasFlow ? formatFlowValue(usedFlow) : "--") + "  剩余流量：" + (hasFlow ? formatFlowValue(leftFlow) : "--") + "\n" +
    "已用通话：" + (voiceUsed === null ? "--" : voiceUsed + "分钟") + "  剩余通话：" + (voiceLeft === null ? "--" : voiceLeft + "分钟") + "\n" +
    "查询时间：" + time;
  if (typeof $notification !== "undefined" && $notification.post) {
    $notification.post("中国移动 套餐余量  【 尾号" + tail + " 】", "", notification);
  }
}
main().catch(e => {
  log("执行失败：" + (e && e.message ? e.message : String(e)));
  if (typeof $notification !== "undefined" && $notification.post) {
    $notification.post("中国移动套餐查询失败", "请查看 Loon 日志", e && e.message ? e.message : String(e));
  }
}).finally(() => {
  if (typeof $done === "function") $done();
});
log("[probe] 探测开始：" + new Date().toISOString());
