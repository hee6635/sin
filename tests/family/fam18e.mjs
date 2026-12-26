// v0.270 근무 변경 알림: 창을 연 동안은 안 감 · 닫으면 마지막 결과로 한 번 · 되돌리고 닫으면 안 감 · 앱을 나가도 감 (에뮬레이터 + 서버 함수 · PUSH_TEST_LOG=1)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = '/home/user/sin/app/src/main/assets';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' });
  if (f.endsWith('.html')) return res.end(fs.readFileSync(f, 'utf8').replace(/(connect-src[^;]*)/, '$1 http://127.0.0.1:9099 http://127.0.0.1:8080'));   // 보안 잠금(CSP)을 켠 채로 시험
  fs.createReadStream(f).pipe(res);
}).listen(8214, '127.0.0.1');
const log = (...a) => console.log(...a);
const EMU = { apiKey: 'fake-key', authDomain: 'demo-eonjeswieo.firebaseapp.com', projectId: 'demo-eonjeswieo', appId: '1:1:web:1', emulator: { auth: 'http://127.0.0.1:9099', firestore: ['127.0.0.1', 8080] } };
const b = await chromium.launch(); const errs = [];
let okN = 0, ngN = 0;
const check = (name, cond, extra = '') => { if (cond) { okN++; log('  ✓', name); } else { ngN++; log('  ✕', name, extra, errs.length ? '| ERR: ' + errs.slice(-2).join(' // ').slice(0, 500) : ''); } };
const T = Date.now();   // 서버 시각과 맞춤(초대 코드 만료 규칙)
const FAKE_G = JSON.stringify({ sub: 'g-test-1', email: 'g1@example.com', email_verified: true });
async function phone(name, state, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.route('**/firebase/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.FIREBASE_CONFIG=' + JSON.stringify(EMU) }));
  const p = await ctx.newPage(); p.ctx = ctx; p.dlg = []; p.ans = [];
  p.on('pageerror', e => errs.push(name + ': ' + e.stack));
  p.on('dialog', d => { p.dlg.push(d.message()); const a = p.ans.length ? p.ans.shift() : true; return a ? d.accept() : d.dismiss(); });
  await p.exposeFunction('goOffline', async (v) => { await ctx.setOffline(!!v); });
  await p.addInitScript(([st, T, nm, g, fake]) => { const D = Date; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } };
    if (st && !localStorage.getItem('eonjeswieo:v1')) localStorage.setItem('eonjeswieo:v1', JSON.stringify(st));
    window.AndroidBridge = { status: () => '', setAlarms() {}, setReminders() {}, shareText: (t, m) => { window.__shared = m; }, fcmToken: () => 'tok-' + nm + '-' + 'x'.repeat(30), notifEnabled: () => true };
    if (g) { window.AndroidBridge.googleAvailable = () => true;
      window.AndroidBridge.googleSignIn = req => { window.__greq = (window.__greq || []).concat(req); setTimeout(() => window.__onGoogle(window.__gmode === 'cancel' && req === 'reauth' ? { req, error: 'cancel' } : { req, idToken: fake, email: 'g1@example.com' }), 60); }; } }, [state, T, name, !!opts.google, JSON.stringify({ sub: opts.gsub || 'g-test-1', email: (opts.gsub || 'g-test-1') + '@example.com', email_verified: true })]);
  await p.addInitScript(() => { setInterval(() => { const b = document.querySelector('#pop.open [data-act="stkshare-no"]'); if (b) b.click(); }, 300); });
  await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#tutx{display:none!important}'; document.head.appendChild(st); }); });   // 처음 안내 말풍선이 클릭을 막지 않게   // 가족 스티커 묻는 창이 시험을 가로막지 않게
  await p.goto('http://127.0.0.1:8214/index.html'); await p.waitForTimeout(700);
  return p;
}
const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('eonjeswieo:v1')));
const wait = async (p, fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true; } catch (e) {} await p.waitForTimeout(250); } return false; };
const base = (anchor, team, extra = {}) => ({ addonNote: 'done', addons: { comp: false, cheer: false, together: false, colleague: false, stats: false, status: false }, onboarded: true, anchor, myTeam: team, patternName: '4조2교대', overrides: {}, ...extra });
const DB = 'http://127.0.0.1:8080/v1/projects/demo-eonjeswieo/databases/(default)/documents/';
const restRead = async (path_) => (await fetch(DB + path_, { headers: { Authorization: 'Bearer owner' } })).json();
const openLink = async (P) => { await P.click('#nav [data-tab="set"]'); await P.click('[data-act="link-open"]'); await P.waitForTimeout(1500); };
const closePops = P => P.evaluate(() => { const p = document.getElementById('pop'); if (p.classList.contains('open')) { p.className = ''; p.innerHTML = ''; } });
const mkCode = async (H, who) => { await closePops(H); await H.click('#page [data-act="link-invite"]'); await H.waitForTimeout(300);
  if (await H.$('#invHost')) await H.fill('#invHost', '아빠'); await H.fill('#invName', who);
  await H.click('#pop [data-act="inv-make"]'); await H.waitForSelector('.codebig', { timeout: 15000 });
  const c = (await H.$eval('.codebig', e => e.textContent)).replace('-', ''); await closePops(H); await H.waitForTimeout(800); return c; };
const join = async (P, code, name) => { await openLink(P); await P.click('#page [data-act="link-join"]'); await P.fill('#joinCode', code); await P.click('#pop [data-act="join-check"]'); await P.waitForSelector('#joinName', { timeout: 15000 });
  await P.fill('#joinName', name); await P.click('#pop [data-act="join-go"]'); await wait(P, async () => (await S(P)).link, 20000); return P.evaluate(() => window.__fbx.uid); };
const H = await phone('host', base('2026-10-02', 1, { myset: true }));
await openLink(H);
const code = await mkCode(H, '딸');
const K = await phone('kid', base('2026-10-06', 2, { myset: true }));
const kUid = await join(K, code, '딸');
check('딸 참여', !!kUid);
await H.waitForTimeout(5000);
const hUid = await H.evaluate(() => window.__fbx.uid);
const logs = async () => ((await restRead('__pushlog?pageSize=100')).documents || []).map(d => d.fields).filter(f => f.title.stringValue === '근무 변경').map(f => f.body.stringValue);
const srv = async k => { const f = (await restRead(`households/${(await S(H)).link.hid}/schedules/${hUid}`)).fields; return ((f.overrides.mapValue.fields || {})[k] || {}).stringValue; };
await closePops(H); await H.evaluate(() => { const x = document.querySelector('#page.open [data-act="page-close"]'); if (x) x.click(); }); await H.waitForTimeout(900); await closePops(H); await H.evaluate(() => document.querySelector('#nav [data-tab="cal"]').click()); await H.waitForTimeout(1500);
const kOf = n => { const d = new Date(T + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const K1 = kOf(1);
const open = async k => { await H.evaluate(k => { const c = [...document.querySelectorAll(`.cell[data-k="${k}"]`)].find(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.width; }); c.click(); }, k); await H.waitForSelector('#sheet.open.fold'); await H.waitForTimeout(900); };
const btns = () => H.evaluate(() => [...document.querySelectorAll('#sheet [data-act="setshift"]')].map(e => [e.dataset.s, e.classList.contains('on')]));
const pick = async v => { await H.evaluate(v => document.querySelector(`#sheet [data-act="setshift"][data-s="${v}"]`).click(), v); await H.waitForTimeout(300); };
const n0 = (await logs()).length;
await open(K1); const bs = await btns(), orig = bs.find(x => x[1])[0], [a, c] = bs.filter(x => !x[1]).map(x => x[0]);
await pick(a); await H.waitForTimeout(4000); await pick(c); await H.waitForTimeout(4000);
check('창을 연 동안 두 번 바꿔도 알림 없음', (await logs()).length === n0, JSON.stringify(await logs()));
await H.evaluate(() => window.__onBack());
check('닫으면 알림 한 번', await wait(H, async () => (await logs()).length === n0 + 1), JSON.stringify(await logs()));
check('서버 근무 = 마지막에 고른 것', (await srv(K1)) === c, `${await srv(K1)} / ${c}`);
check('딸 폰에도 바뀐 근무', await wait(K, async () => ((await S(K)).fam2.scheds[hUid] || {}).overrides?.[K1] === c));
await open(K1); await pick(orig); await H.waitForTimeout(3500); await pick(c); await H.evaluate(() => window.__onBack()); await H.waitForTimeout(5000);
check('바꿨다 되돌리고 닫으면 알림 없음', (await logs()).length === n0 + 1, JSON.stringify(await logs()));
await open(K1); await pick(a);
await H.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
check('바꾸자마자 앱을 나가도 알림', await wait(H, async () => (await logs()).length === n0 + 2 && (await srv(K1)) === a), JSON.stringify(await logs()));
log('알림 글:', JSON.stringify(await logs()));
check('오류 없음', !errs.length, errs.join('\n').slice(0, 600));
log(`\n${okN} 통과 ${ngN} 실패`);
await b.close(); process.exit(ngN ? 1 : 0);
