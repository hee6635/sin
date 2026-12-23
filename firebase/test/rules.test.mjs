// Firestore 보안 규칙 시험 (에뮬레이터에서 실행: npm test)
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, collection, getDocs, writeBatch,
  increment, query, where, Timestamp, deleteField,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// 시험에서는 관리자 계정을 가짜 주소(admin@example.com)로 바꿔 끼움 (진짜 값은 규칙 파일의 adminHash)
const ADM = 'admin@example.com';
const rulesTxt = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')
  .replace(/function adminHash\(\) \{ return '[^']*'; \}/, `function adminHash() { return '${createHash('sha256').update(ADM).digest('hex')}'; }`);
const env = await initializeTestEnvironment({
  projectId: 'demo-eonjeswieo',
  firestore: { rules: rulesTxt },
});
let pass = 0, fail = 0, group = '';
const t = async (name, fn) => {
  try { await fn(); pass++; console.log('  ✓', name); }
  catch (e) { fail++; console.log('  ✕', name, '\n     ', String(e.message || e).split('\n')[0]); }
};
const G = async (name) => { group = name; console.log('\n' + name); await env.clearFirestore(); };

const dbs = {};
const db = (uid) => (dbs[uid || ''] ||= (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore());
const H = 'host1';                    // 호스트 uid = 가족방 번호
const CODE = 'ABCD2345', CODE2 = 'WXYZ6789';
const day = 86400000;
const inv = (o = {}) => ({
  hid: H, ownerUid: H, perm: 'write', name: '아내', hostName: '아빠', patternName: '4조2교대',
  createdAt: serverTimestamp(), expireAt: Timestamp.fromMillis(Date.now() + 7 * day), usedBy: null, ...o,
});
const seedFamily = async (guestCount = 0, extra = async () => {}) =>
  env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    await setDoc(doc(d, 'households', H), { ownerUid: H, createdAt: Timestamp.now(), guestCount });
    await setDoc(doc(d, 'households', H, 'members', H), { role: 'host', name: '아빠', perm: 'write', joinedAt: Timestamp.now() });
    await extra(d);
  });
const seedInvite = (code = CODE, o = {}) =>
  env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'invites', code), { ...inv(), createdAt: Timestamp.now(), ...o }));
const seedGuest = (uid, n = '아내', role = 'guest') =>
  env.withSecurityRulesDisabled(async (c) =>
    setDoc(doc(c.firestore(), 'households', H, 'members', uid), { role, name: n, perm: 'write', joinedAt: Timestamp.now(), inviteCode: CODE }));

// 가족방 만들기 묶음 / 참여 묶음 / 나가기 묶음
const createHouse = (d, over = {}) => {
  const b = writeBatch(d);
  b.set(doc(d, 'households', H), { ownerUid: H, createdAt: serverTimestamp(), guestCount: 0, ...over.h });
  b.set(doc(d, 'households', H, 'members', H), { role: 'host', name: '아빠', perm: 'write', joinedAt: serverTimestamp(), ...over.m });
  return b.commit();
};
const join = (d, uid, o = {}) => {
  const code = o.code || CODE;
  const b = writeBatch(d);
  b.set(doc(d, 'households', H, 'members', uid), { role: 'guest', name: '아내', perm: 'write', joinedAt: serverTimestamp(), inviteCode: code, ...o.m });
  if (!o.noMark) b.update(doc(d, 'invites', code), { usedBy: uid, usedAt: serverTimestamp(), ...o.i });
  if (!o.noCount) b.update(doc(d, 'households', H), { guestCount: increment(o.inc ?? 1) });
  return b.commit();
};

// ───────── 연결 시험 (ping) ─────────
await G('연결 시험 (ping)');
const good = () => ({ t: serverTimestamp(), v: '0.15', ua: 'test' });
await t('내 ping 문서 쓰기 · 읽기 · 고치기 · 지우기', async () => {
  const a = db('alice');
  await assertSucceeds(setDoc(doc(a, 'ping/alice'), good()));
  await assertSucceeds(getDoc(doc(a, 'ping/alice')));
  await assertSucceeds(setDoc(doc(a, 'ping/alice'), good()));
  await assertSucceeds(deleteDoc(doc(a, 'ping/alice')));
});
await t('남의 ping 문서 쓰기 · 읽기 막힘', async () => {
  await assertFails(setDoc(doc(db('bob'), 'ping/alice'), good()));
  await assertFails(getDoc(doc(db('bob'), 'ping/alice')));
});
await t('로그인 안 하면 막힘', () => assertFails(setDoc(doc(db(), 'ping/alice'), good())));
await t('엉뚱한 필드 · 가짜 시간 · 너무 긴 글 막힘', async () => {
  const a = db('alice');
  await assertFails(setDoc(doc(a, 'ping/alice'), { ...good(), admin: true }));
  await assertFails(setDoc(doc(a, 'ping/alice'), { ...good(), t: new Date('2020-01-01') }));
  await assertFails(setDoc(doc(a, 'ping/alice'), { ...good(), ua: 'x'.repeat(300) }));
});
await t('ping 목록 훑어보기 · 다른 컬렉션 막힘', async () => {
  await assertFails(getDocs(collection(db('alice'), 'ping')));
  await assertFails(setDoc(doc(db('alice'), 'whatever/x'), { a: 1 }));
  await assertFails(getDoc(doc(db('alice'), 'whatever/x')));
});

// ───────── 가족방 만들기 ─────────
await G('가족방 만들기');
await t('호스트가 가족방 + 호스트 문서를 한 묶음으로 만들기', () => assertSucceeds(createHouse(db(H))));
await t('남의 번호(uid)로 가족방 만들기 막힘', async () => {
  const b = writeBatch(db('mallory'));
  b.set(doc(db('mallory'), 'households', H), { ownerUid: H, createdAt: serverTimestamp(), guestCount: 0 });
  b.set(doc(db('mallory'), 'households', H, 'members', H), { role: 'host', name: 'x', perm: 'write', joinedAt: serverTimestamp() });
  await assertFails(b.commit());
});
await t('호스트 문서 없이 가족방만 만들기 막힘', () =>
  assertFails(setDoc(doc(db(H), 'households', H), { ownerUid: H, createdAt: serverTimestamp(), guestCount: 0 })));
await t('처음부터 guestCount 가 0 이 아니면 막힘', () => assertFails(createHouse(db(H), { h: { guestCount: 2 } })));
await t('호스트 문서가 guest 역할이면 막힘', () => assertFails(createHouse(db(H), { m: { role: 'guest' } })));
await t('이미 있는 가족방을 다시 만들면(덮어쓰기) 막힘', async () => {
  await seedFamily();
  await assertFails(createHouse(db(H)));
});
await t('구성원은 가족방 읽기 가능, 남 · 로그인 안 한 사람은 막힘', async () => {
  await assertSucceeds(getDoc(doc(db(H), 'households', H)));
  await assertFails(getDoc(doc(db('stranger'), 'households', H)));
  await assertFails(getDoc(doc(db(), 'households', H)));
});
await t('가족방 전체 목록 훑어보기 막힘', () => assertFails(getDocs(collection(db(H), 'households'))));

// ───────── 초대 코드 ─────────
await G('초대 코드 만들기 · 읽기');
await seedFamily();
await t('호스트가 초대 코드 만들기', () => assertSucceeds(setDoc(doc(db(H), 'invites', CODE), inv())));
await t('남이 호스트 이름으로 코드 만들기 막힘', () => assertFails(setDoc(doc(db('mallory'), 'invites', CODE2), inv())));
await t('남의 가족방 번호로 코드 만들기 막힘', () => assertFails(setDoc(doc(db('mallory'), 'invites', CODE2), inv({ ownerUid: 'mallory' }))));
await t('만든 가족방이 없는 사람은 코드 못 만듦', () => assertFails(setDoc(doc(db('lonely'), 'invites', CODE2), inv({ hid: 'lonely', ownerUid: 'lonely' }))));
await t('유효기간이 8일보다 길면 · 이미 지났으면 막힘', async () => {
  await assertFails(setDoc(doc(db(H), 'invites', 'AAAABBBB'), inv({ expireAt: Timestamp.fromMillis(Date.now() + 30 * day) })));
  await assertFails(setDoc(doc(db(H), 'invites', 'AAAACCCC'), inv({ expireAt: Timestamp.fromMillis(Date.now() - day) })));
});
await t('코드 모양이 틀리면(0 O 1 I L · 길이) 막힘', async () => {
  await assertFails(setDoc(doc(db(H), 'invites', 'ABCD0OIL'), inv()));
  await assertFails(setDoc(doc(db(H), 'invites', 'ABC'), inv()));
});
await t('이미 사용됨 상태로 만들기 · 엉뚱한 필드 막힘', async () => {
  await assertFails(setDoc(doc(db(H), 'invites', 'AAAADDDD'), inv({ usedBy: 'someone' })));
  await assertFails(setDoc(doc(db(H), 'invites', 'AAAAEEEE'), { ...inv(), admin: true }));
});
await t('이미 있는 코드를 덮어쓰기 막힘 (코드 충돌)', () => assertFails(setDoc(doc(db(H), 'invites', CODE), inv())));
await t('로그인한 누구나 코드를 알면 하나 읽기 가능, 로그인 안 하면 막힘', async () => {
  await assertSucceeds(getDoc(doc(db('anyone'), 'invites', CODE)));
  await assertFails(getDoc(doc(db(), 'invites', CODE)));
});
await t('남이 코드 목록 훑어보기 막힘 · 호스트는 자기 코드만 목록 가능', async () => {
  await assertFails(getDocs(collection(db('anyone'), 'invites')));
  await assertFails(getDocs(query(collection(db('anyone'), 'invites'), where('ownerUid', '==', H))));
  await assertSucceeds(getDocs(query(collection(db(H), 'invites'), where('ownerUid', '==', H))));
  await assertFails(getDocs(collection(db(H), 'invites')));
});
await t('호스트만 코드 지우기', async () => {
  await assertFails(deleteDoc(doc(db('anyone'), 'invites', CODE)));
  await assertSucceeds(deleteDoc(doc(db(H), 'invites', CODE)));
});

// ───────── 가족 참여 ─────────
await G('가족 참여');
await t('코드로 참여 (구성원 문서 + 코드 사용됨 + 가족 수 +1)', async () => {
  await seedFamily(); await seedInvite();
  await assertSucceeds(join(db('g1'), 'g1'));
});
await t('참여한 가족은 가족방 · 구성원 목록 읽기 가능', async () => {
  await assertSucceeds(getDoc(doc(db('g1'), 'households', H)));
  await assertSucceeds(getDocs(collection(db('g1'), 'households', H, 'members')));
});
await t('같은 코드 다시 쓰기(1회용) 막힘', () => assertFails(join(db('g2'), 'g2')));
await t('코드를 \'사용됨\'으로 안 바꾸고 참여 막힘', async () => {
  await env.clearFirestore(); await seedFamily(); await seedInvite();
  await assertFails(join(db('g1'), 'g1', { noMark: true }));
});
await t('가족 수를 안 올리고 · 2 올리고 참여 막힘', async () => {
  await assertFails(join(db('g1'), 'g1', { noCount: true }));
  await assertFails(join(db('g1'), 'g1', { inc: 2 }));
});
await t('남의 코드(다른 가족방)로 참여 막힘', async () => {
  await seedInvite(CODE2, { hid: 'otherHost', ownerUid: 'otherHost' });
  await assertFails(join(db('g1'), 'g1', { code: CODE2 }));
});
await t('만료된 코드 막힘', async () => {
  await seedInvite('EXPD2345', { expireAt: Timestamp.fromMillis(Date.now() - 1000) });
  await assertFails(join(db('g1'), 'g1', { code: 'EXPD2345' }));
});
await t('권한(perm)을 코드와 다르게 바꿔서 참여 막힘', async () => {
  await seedInvite('READ2345', { perm: 'read' });
  await assertFails(join(db('g1'), 'g1', { code: 'READ2345', m: { perm: 'write' } }));
  await assertSucceeds(join(db('g1'), 'g1', { code: 'READ2345', m: { perm: 'read' } }));
});
await t('guest 가 아니라 host 역할로 참여 막힘', async () => {
  await seedInvite('HAST2345');
  await assertFails(join(db('g2'), 'g2', { code: 'HAST2345', m: { role: 'host' } }));
});
await t('이름이 비었거나 13자 이상이면 막힘', async () => {
  await assertFails(join(db('g2'), 'g2', { code: 'HAST2345', m: { name: '' } }));
  await assertFails(join(db('g2'), 'g2', { code: 'HAST2345', m: { name: 'ㅁ'.repeat(13) } }));
});
await t('이미 구성원인 사람이 다시 참여 막힘', async () => {
  await seedInvite('AGAN2345');
  await assertFails(join(db('g1'), 'g1', { code: 'AGAN2345' }));
});
await t('가족은 호스트 제외 4명까지 = 방 전체 5명 (5번째 막힘)', async () => {
  await env.clearFirestore(); await seedFamily();
  for (const [i, u] of ['a1', 'a2', 'a3', 'a4', 'a5'].entries()) await seedInvite('KNVT234' + (i + 2));
  await assertSucceeds(join(db('a1'), 'a1', { code: 'KNVT2342' }));
  await assertSucceeds(join(db('a2'), 'a2', { code: 'KNVT2343' }));
  await assertSucceeds(join(db('a3'), 'a3', { code: 'KNVT2344' }));
  await assertSucceeds(join(db('a4'), 'a4', { code: 'KNVT2345' }));
  await assertFails(join(db('a5'), 'a5', { code: 'KNVT2346' }));
});
await t('구성원이 아닌 사람은 구성원 목록 · 가족방 읽기 막힘', async () => {
  await assertFails(getDocs(collection(db('outsider'), 'households', H, 'members')));
  await assertFails(getDoc(doc(db('outsider'), 'households', H)));
});
await t('내 구성원 문서는 가족방 구성원이 아니어도 읽기 가능(있는지 확인용)', async () => {
  await assertSucceeds(getDoc(doc(db('outsider'), 'households', H, 'members', 'outsider')));
  await assertFails(getDoc(doc(db('outsider'), 'households', H, 'members', H)));
});

// ───────── 가족 관리 ─────────
await G('가족 관리 (호칭 · 권한 · 나가기 · 내보내기 · 없애기)');
const fresh = async () => { await env.clearFirestore(); await seedFamily(2); await seedGuest('g1', '아내'); await seedGuest('g2', '아이'); };
await t('가족이 내 호칭 고치기 · 권한은 못 고침 · 남의 호칭 못 고침', async () => {
  await fresh();
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'members', 'g1'), { name: '여보' }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'members', 'g1'), { perm: 'read' }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'members', 'g2'), { name: '해킹' }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'members', 'g1'), { role: 'host' }));
});
await t('호스트가 가족의 호칭 · 권한 고치기, 역할은 못 고침', async () => {
  await assertSucceeds(updateDoc(doc(db(H), 'households', H, 'members', 'g2'), { name: '막내', perm: 'read' }));
  await assertFails(updateDoc(doc(db(H), 'households', H, 'members', 'g2'), { role: 'host' }));
});
await t('가족이 가족 수(guestCount)를 마음대로 바꾸기 막힘', async () => {
  await assertFails(updateDoc(doc(db('g1'), 'households', H), { guestCount: 0 }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H), { guestCount: 3 }));
});
await t('가족 나가기 (내 문서 삭제 + 가족 수 -1)', async () => {
  const b = writeBatch(db('g1'));
  b.delete(doc(db('g1'), 'households', H, 'members', 'g1'));
  b.update(doc(db('g1'), 'households', H), { guestCount: increment(-1) });
  await assertSucceeds(b.commit());
});
await t('가족 수를 안 줄이고 나가기 막힘', async () => {
  await fresh();
  await assertFails(deleteDoc(doc(db('g1'), 'households', H, 'members', 'g1')));
});
await t('가족이 다른 가족을 내보내기 막힘', async () => {
  const b = writeBatch(db('g1'));
  b.delete(doc(db('g1'), 'households', H, 'members', 'g2'));
  b.update(doc(db('g1'), 'households', H), { guestCount: increment(-1) });
  await assertFails(b.commit());
});
await t('호스트가 가족 내보내기', async () => {
  const b = writeBatch(db(H));
  b.delete(doc(db(H), 'households', H, 'members', 'g2'));
  b.update(doc(db(H), 'households', H), { guestCount: increment(-1) });
  await assertSucceeds(b.commit());
});
await t('가족은 호스트 문서를 지우거나 가족방을 지우기 막힘', async () => {
  await fresh();
  await assertFails(deleteDoc(doc(db('g1'), 'households', H, 'members', H)));
  await assertFails(deleteDoc(doc(db('g1'), 'households', H)));
});
await t('호스트가 가족방 없애기 (구성원 · 코드 · 가족방을 한 묶음으로)', async () => {
  await seedInvite('LAST2345');
  const b = writeBatch(db(H));
  b.delete(doc(db(H), 'invites', 'LAST2345'));
  b.delete(doc(db(H), 'households', H, 'members', 'g1'));
  b.delete(doc(db(H), 'households', H, 'members', 'g2'));
  b.delete(doc(db(H), 'households', H, 'members', H));
  b.delete(doc(db(H), 'households', H));
  await assertSucceeds(b.commit());
});
await t('가족방이 남아 있는데 호스트 문서만 지우기 막힘', async () => {
  await fresh();
  await assertFails(deleteDoc(doc(db(H), 'households', H, 'members', H)));
});


// ───────── 근무표 (2단계) ─────────
await G('근무표 올리기 · 보기');
const sch = (o = {}) => ({
  v: 1, patternName: '4조2교대', teamName: 'C조', pattern: ['주', '주', '휴', '휴', '야', '야', '휴', '휴'], anchor: '2026-10-06',
  types: [{ k: '주', name: '주간', color: 'v:day', rest: false }, { k: '휴', name: '휴무', color: '', rest: true }],
  overrides: { '2026-10-16': '주' }, holRest: false, updatedAt: serverTimestamp(), ...o,
});
const SD = (uid) => doc(db(uid), 'households', H, 'schedules', uid);
const freshS = async () => { await env.clearFirestore(); await seedFamily(2); await seedGuest('g1'); await seedGuest('g2', '딸');
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'households', H, 'members', 'g2'), { role: 'guest', name: '할머니', perm: 'write', joinedAt: Timestamp.now(), inviteCode: CODE2, mode: 'view' })); };
await t('구성원은 자기 근무표를 올리고 고칠 수 있음 (호스트 · 가족)', async () => {
  await freshS();
  await assertSucceeds(setDoc(SD(H), sch()));
  await assertSucceeds(setDoc(SD('g1'), sch()));
  await assertSucceeds(setDoc(SD('g1'), sch({ overrides: {} })));
});
await t('출퇴근 날씨(wx): 직장 지역 5자리 + 근무별 시각만 · 모양이 틀리면 막힘 · wxCache 는 앱에서 못 읽음', async () => {
  await freshS();
  await assertSucceeds(setDoc(SD(H), sch({ wx: { w: '41597', tm: { '주': ['07:00', '19:00'] } } })));
  await assertSucceeds(setDoc(SD(H), sch({ wx: { w: '11110' } })));
  await assertSucceeds(setDoc(SD(H), sch({ wx: { w: '4111160000' } })));   // 동까지
  await assertSucceeds(setDoc(SD(H), sch({ wx: { w: '41597', h: '4111160000', tm: {} } })));   // v0.134 집 지역
  await assertFails(setDoc(SD(H), sch({ wx: { w: '41597', h: '서울 종로구' } })));
  await assertFails(setDoc(SD(H), sch({ wx: { w: '41597', h: 41111 } })));
  await assertFails(setDoc(SD(H), sch({ wx: { w: '411116000' } })));
  await assertFails(setDoc(SD(H), sch({ wx: { w: '4159' } })));
  await assertFails(setDoc(SD(H), sch({ wx: { w: '41597', gps: [37.5, 127] } })));
  await assertFails(setDoc(SD(H), sch({ wx: 'x' })));
  await assertSucceeds(setDoc(SD(H), sch({ tm: { '주': ['07:00', '19:00'] }, ot: { '2026-10-30': ['07:00', '23:00'] } })));   // 근무 시간 · 연장
  await assertFails(setDoc(SD(H), sch({ tm: 'x' })));
  await assertFails(setDoc(SD(H), sch({ ot: Object.fromEntries([...Array(71)].map((_, i) => ['k' + i, ['07:00', '19:00']])) })));
  await assertFails(getDoc(doc(db(H), 'wxCache', 's_60_127')));
  await assertFails(setDoc(doc(db(H), 'wxCache', 's_60_127'), { b: '1' }));
});
await t('구성원은 서로의 근무표를 읽을 수 있음', async () => {
  await freshS(); await setDoc(SD(H), sch());
  await assertSucceeds(getDoc(SD(H)));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'schedules', H)));
  await assertSucceeds(getDocs(collection(db('g1'), 'households', H, 'schedules')));
});
await t('남의 근무표 쓰기 · 지우기 막힘', async () => {
  await freshS(); await setDoc(SD('g1'), sch());
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'schedules', H), sch()));
  await assertFails(deleteDoc(doc(db('g2'), 'households', H, 'schedules', 'g1')));
});
await t('가족 것만 볼래요(view)는 근무표를 올릴 수 없음', async () => {
  await freshS();
  await assertFails(setDoc(SD('g2'), sch()));
});
await t('가족방 밖 사람은 읽기 · 쓰기 막힘, 로그인 안 하면 막힘', async () => {
  await freshS(); await setDoc(SD(H), sch());
  await assertFails(getDoc(doc(db('stranger'), 'households', H, 'schedules', H)));
  await assertFails(setDoc(doc(db('stranger'), 'households', H, 'schedules', 'stranger'), sch()));
  await assertFails(getDoc(doc(db(), 'households', H, 'schedules', H)));
});
await t('엉뚱한 필드 · 가짜 시간 · 너무 큰 내용 막힘', async () => {
  await freshS();
  await assertFails(setDoc(SD('g1'), sch({ admin: true })));
  await assertFails(setDoc(SD('g1'), sch({ updatedAt: Timestamp.fromMillis(1000) })));
  await assertFails(setDoc(SD('g1'), sch({ pattern: [] })));
  await assertFails(setDoc(SD('g1'), sch({ pattern: Array(61).fill('주') })));
  await assertFails(setDoc(SD('g1'), sch({ anchor: '2026-10-6' })));
  await assertFails(setDoc(SD('g1'), sch({ types: Array(25).fill({ k: '주', name: '주간', color: '', rest: false }) })));
  const big = {}; for (let i = 0; i < 501; i++) big['k' + i] = '주';
  await assertFails(setDoc(SD('g1'), sch({ overrides: big })));
  await assertFails(setDoc(SD('g1'), sch({ v: 2 })));
});
await t('본인 · 호스트는 근무표를 지울 수 있음 (나가기 · 내보내기)', async () => {
  await freshS(); await setDoc(SD('g1'), sch());
  await assertSucceeds(deleteDoc(SD('g1')));
  await setDoc(SD('g1'), sch());
  await assertSucceeds(deleteDoc(doc(db(H), 'households', H, 'schedules', 'g1')));
});
await t('가족이 올 때 mode 를 own · view 로 고를 수 있고, 다른 값은 막힘', async () => {
  await env.clearFirestore(); await seedFamily(0); await seedInvite(CODE); await seedInvite(CODE2);
  await assertSucceeds(join(db('g1'), 'g1', { m: { mode: 'view' } }));
  await assertFails(join(db('g2'), 'g2', { code: CODE2, m: { mode: 'admin' } }));
});
await t('내 mode 는 내가 바꿀 수 있고, 호스트가 가족의 mode 를 바꾸는 건 막힘', async () => {
  await freshS();
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'members', 'g1'), { mode: 'view' }));
  await assertFails(updateDoc(doc(db(H), 'households', H, 'members', 'g1'), { mode: 'own' }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'members', 'g1'), { mode: 'x' }));
});


// ───────── 근무 요청 · 가족 메모 · 무료 횟수 (3단계) ─────────
await G('근무 요청 · 가족 메모 · 무료 10건');
const MEM = (uid) => doc(db(uid), 'households', H, 'members', uid);
const rq = (o = {}) => ({ from: 'g1', to: H, fromName: '엄마', toName: '아빠', date: '2026-10-31', want: '휴', msg: '할로윈 파티', st: 'pending', reply: '', held: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o });
const memo = (o = {}) => ({ by: 'g1', byName: '엄마', date: '2026-10-17', text: '장모님 생신', to: ['g1', 'g2', 'g3', H], createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o });
const sendReq = async (uid, id, data, sent = 0) => { const d = db(uid); const b = writeBatch(d);
  b.set(doc(d, 'households', H, 'requests', id), data); b.update(doc(d, 'households', H, 'members', uid), { sent: sent + 1 }); return b.commit(); };
const sendMemo = async (uid, id, data, sent = 0) => { const d = db(uid); const b = writeBatch(d);
  b.set(doc(d, 'households', H, 'memos', id), data); b.update(doc(d, 'households', H, 'members', uid), { sent: sent + 1 }); return b.commit(); };
const fresh3 = async () => { await env.clearFirestore(); await seedFamily(3); await seedGuest('g1'); await seedGuest('g2', '딸'); await seedGuest('g3', '할머니'); };
await t('내 횟수는 +1씩만 올릴 수 있고, 한꺼번에 올리기 · bonus 쓰기 · 남의 횟수는 막힘', async () => {
  await fresh3();
  await assertSucceeds(updateDoc(MEM('g1'), { sent: 1 }));
  await assertFails(updateDoc(MEM('g1'), { sent: 3 }));
  await assertFails(updateDoc(MEM('g1'), { bonus: 10 }));
  await assertFails(updateDoc(doc(db('g2'), 'households', H, 'members', 'g1'), { sent: 2 }));
  await assertFails(updateDoc(MEM('g1'), { sent: 0 }));
});
await t('근무 요청 보내기: 횟수 +1 과 같은 묶음일 때만', async () => {
  await fresh3();
  await assertSucceeds(sendReq('g1', 'r1', rq()));
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'requests', 'r2'), rq()));                 // 횟수 안 올림
  await assertFails(sendReq('g1', 'r3', rq(), 5));                                                    // 횟수 엉뚱하게
});
await t('v0.96 보기만 권한은 없어짐: perm 이 read 여도 메모 · 요청을 보낼 수 있음', async () => {
  await fresh3();
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'households', H, 'members', 'g3'), { role: 'guest', name: '할머니', perm: 'read', joinedAt: Timestamp.now(), inviteCode: CODE }));
  await assertSucceeds(sendReq('g3', 'rx', rq({ from: 'g3', fromName: '할머니' })));
  await assertSucceeds(sendMemo('g3', 'mx', memo({ by: 'g3', byName: '할머니', to: ['g3', H] }), 1));
  await assertSucceeds(sendMemo(H, 'mh', memo({ by: H, byName: '아빠', to: [H, 'g1'] })));
});
await t('근무 요청: 남 이름으로 · 나에게 · 가족 아닌 사람에게 · 이상한 값은 막힘', async () => {
  await fresh3();
  await assertFails(sendReq('g1', 'a', rq({ from: 'g2' })));
  await assertFails(sendReq('g1', 'b', rq({ to: 'g1' })));
  await assertFails(sendReq('g1', 'c', rq({ to: 'stranger' })));
  await assertFails(sendReq('g1', 'd', rq({ st: 'accepted' })));
  await assertFails(sendReq('g1', 'e', rq({ want: '휴휴휴휴휴' })));
  await assertFails(sendReq('g1', 'f', rq({ msg: 'x'.repeat(61) })));
  await assertFails(sendReq('g1', 'g', rq({ admin: 1 })));
  await assertFails(sendReq('g1', 'h', rq({ date: '2026-10-3' })));
});
await t('근무 요청은 보낸 사람 · 받는 사람 · 호스트만 읽음 (다른 가족은 못 봄)', async () => {
  await fresh3(); await sendReq('g1', 'r1', rq({ to: 'g2', toName: '딸' }));
  await assertSucceeds(getDoc(doc(db('g1'), 'households', H, 'requests', 'r1')));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'requests', 'r1')));
  await assertSucceeds(getDoc(doc(db(H), 'households', H, 'requests', 'r1')));
  await assertFails(getDoc(doc(db('g3'), 'households', H, 'requests', 'r1')));
  await assertSucceeds(getDocs(query(collection(db('g2'), 'households', H, 'requests'), where('to', '==', 'g2'))));
  await assertFails(getDocs(collection(db('g3'), 'households', H, 'requests')));
  await assertFails(getDoc(doc(db('stranger'), 'households', H, 'requests', 'r1')));
});
await t('받는 사람만 수락 · 보류 · 거절 · 적용, 보낸 사람은 대기 중일 때 취소만', async () => {
  await fresh3(); await sendReq('g1', 'r1', rq({ to: 'g2', toName: '딸' }));
  const R = (u) => doc(db(u), 'households', H, 'requests', 'r1');
  await assertSucceeds(updateDoc(R('g2'), { st: 'pending', held: true, reply: '일단 물어볼게', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(R('g2'), { st: 'accepted', held: false, reply: '좋아', mode: 'change', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(R('g2'), { st: 'applied', prev: '주', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(R('g1'), { st: 'accepted', updatedAt: serverTimestamp() }));            // 보낸 사람이 수락 못 함
  await assertFails(updateDoc(R('g3'), { st: 'rejected', updatedAt: serverTimestamp() }));            // 제3자
  await assertFails(updateDoc(R('g2'), { msg: '바꿔치기', updatedAt: serverTimestamp() }));           // 내용 바꾸기
  await assertFails(updateDoc(R('g2'), { st: 'cancelled', updatedAt: serverTimestamp() }));
  await sendReq('g1', 'r2', rq({ to: 'g2', toName: '딸' }), 1);
  const R2 = (u) => doc(db(u), 'households', H, 'requests', 'r2');
  await assertSucceeds(updateDoc(R2('g1'), { st: 'cancelled', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(R2('g2'), { st: 'accepted', updatedAt: serverTimestamp() }));          // 취소된 것
});
await t('근무 요청 지우기: 보낸 사람 · 받는 사람 · 호스트', async () => {
  await fresh3(); await sendReq('g1', 'r1', rq({ to: 'g2', toName: '딸' }));
  await assertFails(deleteDoc(doc(db('g3'), 'households', H, 'requests', 'r1')));
  await assertSucceeds(deleteDoc(doc(db('g2'), 'households', H, 'requests', 'r1')));
});
await t('가족 메모 시간 알림: time · al (정시 · 10분 전)만 허용, time 없이 al 만은 막음', async () => {
  await fresh3();
  await assertSucceeds(sendMemo('g1', 'mt1', memo({ time: '19:00', al: '10' })));
  await assertFails(sendMemo('g1', 'mt2', memo({ time: '7pm' }), 1));
  await assertFails(sendMemo('g1', 'mt3', memo({ time: '19:00', al: '5' }), 1));
  await assertFails(sendMemo('g1', 'mt4', memo({ al: '0' }), 1));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'mt1'), { time: '20:30', al: '0', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'memos', 'mt1'), { al: '99', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'memos', 'mt1'), { color: '#fff', updatedAt: serverTimestamp() }));   // 색은 안 올림
});
await t('가족 메모: 쓰기(횟수 +1과 같이) · 가족 모두 읽기 · 쓴 사람만 고치기 · 쓴 사람/호스트가 지우기', async () => {
  await fresh3();
  await assertSucceeds(sendMemo('g1', 'm1', memo()));
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'memos', 'm2'), memo()));                    // 횟수 안 올림
  await assertFails(sendMemo('g1', 'm3', memo({ by: 'g2' }), 1));
  await assertFails(sendMemo('g1', 'm4', memo({ text: '' }), 1));
  await assertFails(sendMemo('g1', 'm5', memo({ text: 'x'.repeat(201) }), 1));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'memos', 'm1')));
  await assertFails(getDoc(doc(db('stranger'), 'households', H, 'memos', 'm1')));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'm1'), { text: '고침', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('g2'), 'households', H, 'memos', 'm1'), { text: '남이 고침', updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(db('g2'), 'households', H, 'memos', 'm1')));
  await assertSucceeds(deleteDoc(doc(db(H), 'households', H, 'memos', 'm1')));
});
await t('가족 메모 받는 사람(to): 고른 가족과 쓴 사람만 읽기 · 목록은 to / by 로 거른 것만 · 안 고른 가족은 막힘', async () => {
  await fresh3();
  await assertSucceeds(sendMemo('g1', 'm1', memo({ to: ['g1', 'g2'] })));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'memos', 'm1')));                      // 고른 사람
  await assertSucceeds(getDoc(doc(db('g1'), 'households', H, 'memos', 'm1')));                      // 쓴 사람
  await assertFails(getDoc(doc(db('g3'), 'households', H, 'memos', 'm1')));                         // 안 고른 가족
  await assertFails(getDoc(doc(db(H), 'households', H, 'memos', 'm1')));                            // 호스트도 안 고르면 못 봄
  const col = (u) => collection(db(u), 'households', H, 'memos');
  await assertSucceeds(getDocs(query(col('g2'), where('to', 'array-contains', 'g2'))));
  await assertSucceeds(getDocs(query(col('g1'), where('by', '==', 'g1'))));
  await assertFails(getDocs(col('g3')));                                                              // 거르지 않은 목록
  const got = await getDocs(query(col('g3'), where('to', 'array-contains', 'g3')));
  if (got.size !== 0) throw new Error('안 고른 가족에게 목록으로 보임');
});
await t('가족 메모 받는 사람(to): 만들 때 필수 · 쓴 사람 포함 · 12명까지 · 고칠 때 바꾸기는 쓴 사람만(쓴 사람 빼기는 막힘)', async () => {
  await fresh3();
  await assertFails(sendMemo('g1', 'n1', (() => { const m = memo(); delete m.to; return m; })()));                                  // to 없음(옛 앱)
  await assertFails(sendMemo('g1', 'n2', memo({ to: ['g2'] })));                                      // 쓴 사람이 없음
  await assertFails(sendMemo('g1', 'n3', memo({ to: [] })));
  await assertFails(sendMemo('g1', 'n4', memo({ to: 'g1' })));
  await assertFails(sendMemo('g1', 'n5', memo({ to: Array.from({ length: 13 }, (_, i) => i ? 'x' + i : 'g1') })));
  await assertSucceeds(sendMemo('g1', 'n6', memo({ to: ['g1', 'g2'] })));
  const M = (u) => doc(db(u), 'households', H, 'memos', 'n6');
  await assertSucceeds(updateDoc(M('g1'), { to: ['g1', 'g2', 'g3'], updatedAt: serverTimestamp() }));  // 받는 사람 늘리기
  await assertSucceeds(updateDoc(M('g1'), { to: ['g1'], updatedAt: serverTimestamp() }));             // 줄이기
  await assertFails(updateDoc(M('g1'), { to: ['g2'], updatedAt: serverTimestamp() }));                // 쓴 사람 빼기
  await assertFails(updateDoc(M('g2'), { to: ['g2'], updatedAt: serverTimestamp() }));                // 남이 바꾸기
});
await t('가족 메모 옛 메모(to 없음): 쓴 사람만 읽고, 쓴 사람이 to 를 채워 넣을 수 있음', async () => {
  await fresh3();
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'households', H, 'memos', 'old1'), { by: 'g1', byName: '엄마', date: '2026-10-17', text: '옛 메모', createdAt: new Date(), updatedAt: new Date() }); });
  await assertSucceeds(getDoc(doc(db('g1'), 'households', H, 'memos', 'old1')));
  await assertFails(getDoc(doc(db('g2'), 'households', H, 'memos', 'old1')));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'old1'), { to: ['g1', 'g2', 'g3', H], updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'memos', 'old1')));
});
await t('무료 10건: 11번째 요청 · 메모는 막힘 (요청 + 메모 합쳐서)', async () => {
  await fresh3();
  for (let i = 0; i < 5; i++) await assertSucceeds(sendReq('g1', 'r' + i, rq({ to: 'g2', toName: '딸', date: '2026-11-0' + (i + 1) }), i));
  for (let i = 5; i < 10; i++) await assertSucceeds(sendMemo('g1', 'm' + i, memo(), i));
  await assertFails(sendReq('g1', 'r99', rq({ to: 'g2', toName: '딸' }), 10));
  await assertFails(sendMemo('g1', 'm99', memo(), 10));
});

// ───────── v0.22: 모두에게 알리기 · 메모 고쳤다고 알리기 · 스티커 보여주기 ─────────
await G('모두에게 알리기(cc) · 메모 알림(rev) · 스티커 보여주기');
await t('요청에 cc(알림 받을 가족)를 넣을 수 있음: 3명까지, 목록이어야 함', async () => {
  await fresh3();
  await assertSucceeds(sendReq('g1', 'c1', rq({ to: 'g2', toName: '딸', cc: ['g3', H] })));
  await assertFails(sendReq('g1', 'c2', rq({ to: 'g2', toName: '딸', cc: ['a', 'b', 'c', 'd'] }), 1));
  await assertFails(sendReq('g1', 'c3', rq({ to: 'g2', toName: '딸', cc: 'g3' }), 1));
});
await t('cc 로 알림 받는 가족은 읽을 수 있고(문서 · 내 이름으로 찾기), 답 · 고치기 · 지우기는 못 함', async () => {
  await fresh3(); await sendReq('g1', 'c1', rq({ to: 'g2', toName: '딸', cc: ['g3'] }));
  const R = (u) => doc(db(u), 'households', H, 'requests', 'c1');
  await assertSucceeds(getDoc(R('g3')));
  await assertSucceeds(getDocs(query(collection(db('g3'), 'households', H, 'requests'), where('cc', 'array-contains', 'g3'))));
  await assertFails(updateDoc(R('g3'), { st: 'accepted', updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(R('g3')));
  await assertSucceeds(updateDoc(R('g2'), { st: 'accepted', held: false, reply: '', updatedAt: serverTimestamp() }));
});
await t('cc 에 없는 가족은 읽을 수 없고, 남의 이름으로 알림 목록도 못 찾음', async () => {
  await fresh3(); await sendReq('g1', 'c1', rq({ to: H, toName: '아빠', cc: ['g2'] }));
  await assertFails(getDoc(doc(db('g3'), 'households', H, 'requests', 'c1')));
  await assertFails(getDocs(query(collection(db('g3'), 'households', H, 'requests'), where('cc', 'array-contains', 'g2'))));
  await assertFails(getDoc(doc(db('stranger'), 'households', H, 'requests', 'c1')));
});
await t('cc 없는 예전 요청도 그대로 읽고 답할 수 있음', async () => {
  await fresh3(); await sendReq('g1', 'r1', rq({ to: 'g2', toName: '딸' }));
  await assertSucceeds(getDocs(query(collection(db('g2'), 'households', H, 'requests'), where('to', '==', 'g2'))));
  await assertSucceeds(updateDoc(doc(db('g2'), 'households', H, 'requests', 'r1'), { st: 'rejected', held: false, reply: '', updatedAt: serverTimestamp() }));
});
await t('가족 메모 고치기: rev 는 한 번에 +1 까지, 내리기 · 건너뛰기 · 남이 고치기는 막힘', async () => {
  await fresh3(); await sendMemo('g1', 'm1', memo());
  const M = (u) => doc(db(u), 'households', H, 'memos', 'm1');
  await assertSucceeds(updateDoc(M('g1'), { text: '고침', updatedAt: serverTimestamp() }));                    // 조용히 고치기
  await assertSucceeds(updateDoc(M('g1'), { text: '또 고침', rev: 1, updatedAt: serverTimestamp() }));          // 알리기
  await assertSucceeds(updateDoc(M('g1'), { text: '또또', rev: 2, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(M('g1'), { text: '건너뜀', rev: 5, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(M('g1'), { text: '내림', rev: 0, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(M('g1'), { text: '글자', rev: 'x', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(M('g2'), { text: '남이', rev: 3, updatedAt: serverTimestamp() }));
});
await t('스티커 보여주기: stk · sdefs 를 올릴 수 있고, 너무 크거나 이상한 모양은 막힘', async () => {
  await freshS();
  const stk = { '2026-10-12': '0110' }, sdefs = [{ i: 's_pill', k: 'p', t: 3, c: '#ef4d5a' }, { i: 's_yoga', k: 'm', e: '🧘' }];
  await assertSucceeds(setDoc(SD('g1'), sch({ stk, sdefs })));
  await assertSucceeds(setDoc(SD('g1'), sch()));                                                                  // 끄면 없어짐
  const big = {}; for (let i = 0; i < 401; i++) big['d' + i] = '01';
  await assertFails(setDoc(SD('g1'), sch({ stk: big, sdefs })));
  await assertFails(setDoc(SD('g1'), sch({ stk, sdefs: Array(61).fill({ i: 'x', k: 'm', e: '🧘' }) })));
  await assertSucceeds(setDoc(SD('g1'), sch({ stk, sdefs: Array(60).fill({ i: 'x', k: 'm', e: '🧘' }), sv: 2 })));
  await assertFails(setDoc(SD('g1'), sch({ stk, sdefs, sv: 1 })));
  await assertFails(setDoc(SD('g1'), sch({ stk: 'x', sdefs })));
  await assertFails(setDoc(SD('g1'), sch({ stk, sdefs: 'x' })));
});

// ───────── v0.22: 여러 날 한꺼번에 요청 (묶음) ─────────
await G('여러 날 요청 묶음(grp)');
const sendGroup = async (uid, n, over = {}, sent = 0, g = 'grpA') => { const d = db(uid); const b = writeBatch(d);
  for (let i = 0; i < n; i++) b.set(doc(d, 'households', H, 'requests', `${g}_${i}`), rq({ to: H, toName: '아빠', date: `2026-11-${String(i + 1).padStart(2, '0')}`, grp: g, gn: n, ...(i === 0 ? { lead: true } : {}), ...over }));
  b.update(doc(d, 'households', H, 'members', uid), { sent: sent + 1 }); return b.commit(); };
await t('여러 날 요청: 날짜마다 문서 + 횟수는 묶음 1건 (2일 · 7일 · 14일)', async () => {
  for (const n of [2, 7, 14]) { await fresh3(); await assertSucceeds(sendGroup('g1', n)); }
});
await t('여러 날 요청: 15일 이상 · 이상한 묶음 값은 막힘', async () => {
  await fresh3();
  await assertFails(sendGroup('g1', 15, {}, 0, 'big'));
  await assertFails(sendGroup('g1', 3, { gn: 99 }, 0, 'x'));
  await assertFails(sendGroup('g1', 3, { grp: 'x'.repeat(41) }, 0, 'y'));
  await assertFails(sendGroup('g1', 3, { lead: 'yes' }, 0, 'z'));
});
await t('여러 날 요청도 횟수(sent)가 안 오르면 막힘, 10건 넘으면 막힘', async () => {
  await fresh3();
  const d = db('g1'); const b = writeBatch(d);
  for (let i = 0; i < 3; i++) b.set(doc(d, 'households', H, 'requests', `n${i}`), rq({ to: H, toName: '아빠', grp: 'n', gn: 3 }));
  await assertFails(b.commit());
  await assertSucceeds(sendReq('g1', 'a1', rq(), 0));
  await assertFails(sendGroup('g1', 3, {}, 10, 'late'));
});
await t('묶음 요청: 받는 사람은 날짜마다 답할 수 있고, cc 알림 가족은 읽기만', async () => {
  await fresh3(); await assertSucceeds(sendGroup('g1', 3, { to: 'g2', toName: '딸', cc: ['g3'] }));
  for (let i = 0; i < 3; i++) await assertSucceeds(updateDoc(doc(db('g2'), 'households', H, 'requests', `grpA_${i}`), { st: 'applied', held: false, reply: '', prev: '주', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDocs(query(collection(db('g3'), 'households', H, 'requests'), where('cc', 'array-contains', 'g3'))));
  await assertFails(updateDoc(doc(db('g3'), 'households', H, 'requests', 'grpA_0'), { st: 'rejected', updatedAt: serverTimestamp() }));
});

// ───────── 푸시 알림 기기 등록 (devices) ─────────
await G('푸시 알림 기기 등록 (devices)');
const dev = (o = {}) => ({ token: 'x'.repeat(60), on: true, hid: H, updatedAt: serverTimestamp(), ...o });
await t('내 기기 문서 쓰기 · 읽기 · 끄기 · 지우기', async () => {
  const a = db('alice');
  await assertSucceeds(setDoc(doc(a, 'devices/alice'), dev()));
  await assertSucceeds(getDoc(doc(a, 'devices/alice')));
  await assertSucceeds(setDoc(doc(a, 'devices/alice'), dev({ on: false })));
  await assertSucceeds(deleteDoc(doc(a, 'devices/alice')));
});
await t('남의 기기 문서는 읽기 · 쓰기 · 지우기 모두 안 됨', async () => {
  await assertSucceeds(setDoc(doc(db('alice'), 'devices/alice'), dev()));
  await assertFails(getDoc(doc(db('bob'), 'devices/alice')));
  await assertFails(setDoc(doc(db('bob'), 'devices/alice'), dev()));
  await assertFails(deleteDoc(doc(db('bob'), 'devices/alice')));
  await assertFails(getDoc(doc(db(null), 'devices/alice')));
});
await t('이상한 값은 거절 (짧은 token · 모르는 칸 · 가짜 시간)', async () => {
  const a = db('alice');
  await assertFails(setDoc(doc(a, 'devices/alice'), dev({ token: 'short' })));
  await assertFails(setDoc(doc(a, 'devices/alice'), dev({ extra: 1 })));
  await assertFails(setDoc(doc(a, 'devices/alice'), dev({ updatedAt: Timestamp.fromMillis(0) })));
  await assertFails(setDoc(doc(a, 'devices/alice'), dev({ on: 'yes' })));
});

await t('자는 시간(quiet) 숫자 목록은 허용, 너무 길거나 목록이 아니면 거절', async () => {
  const a = db('alice');
  await assertSucceeds(setDoc(doc(a, 'devices/alice'), dev({ quiet: [1760000000000, 1760018000000] })));
  await assertSucceeds(setDoc(doc(a, 'devices/alice'), dev({ quiet: [] })));
  await assertFails(setDoc(doc(a, 'devices/alice'), dev({ quiet: Array.from({ length: 61 }, (_, i) => 1760000000000 + i) })));
  await assertFails(setDoc(doc(a, 'devices/alice'), dev({ quiet: 'night' })));
});

// ───────── 내 가족방 번호 쪽지 (users) ─────────
await G('내 가족방 번호 쪽지 (users)');
await t('내 쪽지 쓰기 · 읽기 · 고치기 · 지우기', async () => {
  const a = db('alice');
  await assertSucceeds(setDoc(doc(a, 'users/alice'), { hid: H, updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(a, 'users/alice')));
  await assertSucceeds(setDoc(doc(a, 'users/alice'), { hid: 'other', updatedAt: serverTimestamp() }));
  await assertSucceeds(deleteDoc(doc(a, 'users/alice')));
});
await t('남의 쪽지는 읽기 · 쓰기 · 지우기 안 됨, 이상한 값도 거절', async () => {
  await assertSucceeds(setDoc(doc(db('alice'), 'users/alice'), { hid: H, updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(db('bob'), 'users/alice')));
  await assertFails(setDoc(doc(db('bob'), 'users/alice'), { hid: H, updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(db('bob'), 'users/alice')));
  await assertFails(setDoc(doc(db('alice'), 'users/alice'), { hid: H, updatedAt: serverTimestamp(), extra: 1 }));
  await assertFails(setDoc(doc(db('alice'), 'users/alice'), { hid: '', updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(db(null), 'users/alice')));
});

// ───────── 서로 다른 가족방 ─────────
await G('다른 가족방 사이');
await t('A 가족방 구성원은 B 가족방을 읽을 수 없음', async () => {
  await env.clearFirestore(); await seedFamily(1); await seedGuest('g1');
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    await setDoc(doc(d, 'households', 'hostB'), { ownerUid: 'hostB', createdAt: Timestamp.now(), guestCount: 0 });
    await setDoc(doc(d, 'households', 'hostB', 'members', 'hostB'), { role: 'host', name: 'B', perm: 'write', joinedAt: Timestamp.now() });
  });
  await assertSucceeds(getDoc(doc(db('g1'), 'households', H)));
  await assertFails(getDoc(doc(db('g1'), 'households', 'hostB')));
  await assertFails(getDocs(collection(db('g1'), 'households', 'hostB', 'members')));
});

// ───────── 방장 접속 표시(hostSeen) ─────────
await G('방장 접속 표시 (hostSeen)');
await t('방장은 hostSeen 을 서버 시각으로 남길 수 있음', async () => {
  await seedFamily(1); await seedGuest('g1');
  await assertSucceeds(updateDoc(doc(db(H), 'households', H), { hostSeen: serverTimestamp() }));
});
await t('방장도 서버 시각이 아닌 값으로는 못 남김', async () => {
  await seedFamily(1); await seedGuest('g1');
  await assertFails(updateDoc(doc(db(H), 'households', H), { hostSeen: Timestamp.fromMillis(1) }));
});
await t('가족(게스트)은 hostSeen 을 못 바꿈', async () => {
  await seedFamily(1); await seedGuest('g1');
  await assertFails(updateDoc(doc(db('g1'), 'households', H), { hostSeen: serverTimestamp() }));
});
await t('가족은 방장 접속 표시를 읽을 수 있음', async () => {
  await seedFamily(1, async (d) => { await updateDoc(doc(d, 'households', H), { hostSeen: Timestamp.now() }); }); await seedGuest('g1');
  const s = await getDoc(doc(db('g1'), 'households', H));
  if (!s.data().hostSeen) throw new Error('hostSeen 없음');
});

// ───────── 가족 포스트잇 (board) ─────────
await G('가족 포스트잇');
const pi = (by, o = {}) => ({ by, byName: '아빠', mk: '2026-10', type: 'list', title: '장보기', text: '', date: '', dateAuto: true, repeat: false, rootId: '',
  torn: false, tornAt: 0, t: 1, reacts: {}, lines: { a1: { x: '우유', d: false, b: '', o: 0 } }, ua: serverTimestamp(), ub: by, ...o });
const PID = H + '_p1';
const seedPi = (o = {}) => env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'households', H, 'board', PID), { ...pi(H), ua: Timestamp.now(), ...o }));
await t('구성원은 자기 포스트잇을 만들 수 있음 (문서 id = 내 uid_…)', async () => {
  await seedFamily(1); await seedGuest('g1');
  await assertSucceeds(setDoc(doc(db(H), 'households', H, 'board', PID), pi(H)));
});
await t('남의 uid 로 · 다른 id 모양으로 만들기 막힘', async () => {
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'board', H + '_p2'), pi(H, { ub: 'g1' })));
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'board', 'g1_p2'), pi(H, { ub: 'g1' })));
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'board', 'xx_p2'), pi('g1')));
});
await t('구성원이 아니면 읽기 · 만들기 막힘', async () => {
  await assertFails(getDoc(doc(db('outsider'), 'households', H, 'board', PID)));
  await assertFails(setDoc(doc(db('outsider'), 'households', H, 'board', 'outsider_p1'), pi('outsider')));
});
await t('가족은 남의 포스트잇을 읽고 줄 체크 · 줄 추가 · 반응 · 떼기 가능', async () => {
  await seedFamily(1); await seedGuest('g1'); await seedPi();
  await assertSucceeds(getDoc(doc(db('g1'), 'households', H, 'board', PID)));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { 'lines.a1.d': true, 'lines.a1.b': 'g1', ua: serverTimestamp(), ub: 'g1' }));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { 'lines.b2': { x: '계란', d: false, b: '', o: 1 }, ua: serverTimestamp(), ub: 'g1' }));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { 'reacts.g1': '👍', ua: serverTimestamp(), ub: 'g1' }));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { torn: true, tornAt: 5, ua: serverTimestamp(), ub: 'g1' }));
});
await t('가족은 남의 포스트잇 제목 · 내용 · 날짜 고치기 · 지우기 막힘', async () => {
  await seedFamily(1); await seedGuest('g1'); await seedPi();
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { title: '바꿈', ua: serverTimestamp(), ub: 'g1' }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { date: '2026-10-20', ua: serverTimestamp(), ub: 'g1' }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { by: 'g1', ua: serverTimestamp(), ub: 'g1' }));
  await assertFails(deleteDoc(doc(db('g1'), 'households', H, 'board', PID)));
});
await t('고칠 때 ub(누가) · ua(서버 시각)가 맞아야 함', async () => {
  await seedFamily(1); await seedGuest('g1'); await seedPi();
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { 'lines.a1.d': true, ua: serverTimestamp(), ub: H }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'board', PID), { 'lines.a1.d': true, ua: Timestamp.now(), ub: 'g1' }));
});
await t('쓴 사람은 다 고치고 지울 수 있음 · 줄 지우기', async () => {
  await seedFamily(1); await seedGuest('g1'); await seedPi();
  await assertSucceeds(updateDoc(doc(db(H), 'households', H, 'board', PID), { title: '장보기2', 'lines.a1': deleteField(), ua: serverTimestamp(), ub: H }));
  await assertSucceeds(deleteDoc(doc(db(H), 'households', H, 'board', PID)));
});
await t('방장은 나간 가족의 포스트잇을 지울 수 있음', async () => {
  await seedFamily(1); await seedGuest('g1');
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'households', H, 'board', 'g1_p9'), { ...pi('g1'), ua: Timestamp.now() }));
  await assertSucceeds(deleteDoc(doc(db(H), 'households', H, 'board', 'g1_p9')));
});
await t('줄 60개 · 제목 30자 넘으면 막힘 · 모르는 칸 막힘', async () => {
  await seedFamily(1);
  const many = {}; for (let i = 0; i < 61; i++) many['l' + i] = { x: 'a', d: false, b: '', o: i };
  await assertFails(setDoc(doc(db(H), 'households', H, 'board', H + '_q1'), pi(H, { lines: many })));
  await assertFails(setDoc(doc(db(H), 'households', H, 'board', H + '_q2'), pi(H, { title: 'x'.repeat(31) })));
  await assertFails(setDoc(doc(db(H), 'households', H, 'board', H + '_q3'), pi(H, { evil: 1 })));
});
await t('v0.96 perm 이 read 인 가족도 포스트잇 줄 체크 됨 (보기만 권한 없어짐)', async () => {
  await seedFamily(1); await seedPi();
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'households', H, 'members', 'g2'), { role: 'guest', name: '딸', perm: 'read', joinedAt: Timestamp.now(), inviteCode: CODE }));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'board', PID)));
  await assertSucceeds(updateDoc(doc(db('g2'), 'households', H, 'board', PID), { 'lines.a1.d': true, ua: serverTimestamp(), ub: 'g2' }));
});

// ───────── v0.96 방장 없음 · 다수결 내보내기 · 옛 메모 옮기기 ─────────
await G('v0.96 방장 없음');
const ago = ms => Timestamp.fromMillis(Date.now() - ms);
const seedM = (uid, o = {}) => env.withSecurityRulesDisabled(async (c) =>
  setDoc(doc(c.firestore(), 'households', H, 'members', uid), { role: 'guest', name: uid, perm: 'write', joinedAt: Timestamp.now(), inviteCode: CODE, ...o }));
const fam4 = async (o = {}) => { await env.clearFirestore(); await seedFamily(3); await seedM('g1', o.g1); await seedM('g2', o.g2); await seedM('g3', o.g3); };
const HH = d => doc(d, 'households', H);
const MEMx = (d, u) => doc(d, 'households', H, 'members', u);
const KICK = (d, u) => doc(d, 'households', H, 'kicks', u);
const removeB = (me, target, extra) => { const d = db(me), b = writeBatch(d);
  b.delete(MEMx(d, target)); b.update(HH(d), { guestCount: increment(-1), lastOut: target, outBy: me }); if (extra) extra(b, d); return b.commit(); };
await t('가족 누구나 초대 코드 만들기 (그 방 사람만)', async () => {
  await fam4();
  await assertSucceeds(setDoc(doc(db('g1'), 'invites', 'GGGG2222'), inv({ ownerUid: 'g1', hostName: '엄마' })));
  await assertFails(setDoc(doc(db('zz'), 'invites', 'GGGG3333'), inv({ ownerUid: 'zz' })));
  await assertFails(setDoc(doc(db('g1'), 'invites', 'GGGG4444'), inv({ ownerUid: H })));
});
await t('참여할 때 invitedBy 는 코드 만든 사람만', async () => {
  await env.clearFirestore(); await seedFamily(0); await seedInvite(CODE, { ownerUid: 'g9' });
  await assertFails(join(db('n1'), 'n1', { m: { invitedBy: H } }));
  await assertSucceeds(join(db('n1'), 'n1', { m: { invitedBy: 'g9' } }));
});
await t('처음 만든 사람(옛 방장)도 나갈 수 있음 · 남은 사람은 그대로', async () => {
  await fam4();
  await assertSucceeds(removeB(H, H));
  let h; await env.withSecurityRulesDisabled(async (c) => { h = (await getDoc(doc(c.firestore(), 'households', H))).data(); });
  if (h.guestCount !== 2) throw new Error('guestCount ' + h.guestCount);
  await assertSucceeds(setDoc(doc(db('g1'), 'invites', 'GGGG5555'), inv({ ownerUid: 'g1' })));   // 남은 사람이 계속 초대
});
await t('마지막 한 명이 나가면 가족방도 같이 없앰 · 남은 사람이 있으면 못 없앰', async () => {
  await env.clearFirestore(); await seedFamily(1); await seedM('g1');
  { const d = db('g1'), b = writeBatch(d); b.delete(MEMx(d, 'g1')); b.delete(HH(d)); await assertFails(b.commit()); }
  await assertSucceeds(removeB(H, H));
  { const d = db('g1'), b = writeBatch(d); b.delete(MEMx(d, 'g1')); b.delete(HH(d)); await assertSucceeds(b.commit()); }
});
await t('다른 사람 빼기: 이유 없으면 막힘 · lastOut 이 다르면 막힘', async () => {
  await fam4();
  await assertFails(removeB('g1', 'g2'));
  await assertFails((() => { const d = db('g1'), b = writeBatch(d); b.delete(MEMx(d, 'g2')); b.update(HH(d), { guestCount: increment(-1), lastOut: 'g3', outBy: 'g1' }); return b.commit(); })());
});
await t('30일 넘게 안 온 사람은 누구나 뺄 수 있음 (seenAt 없으면 들어온 날 기준)', async () => {
  await fam4({ g2: { seenAt: ago(31 * day) }, g3: { joinedAt: ago(40 * day) } });
  await assertSucceeds(removeB('g1', 'g2'));
  await assertSucceeds(removeB('g1', 'g3'));
  await fam4({ g2: { seenAt: ago(5 * day), joinedAt: ago(90 * day) } });
  await assertFails(removeB('g1', 'g2'));
});
await t('잘못 초대: 초대한 사람이 24시간 안에만 혼자 되돌림', async () => {
  await fam4({ g2: { invitedBy: 'g1' }, g3: { invitedBy: 'g1', joinedAt: ago(25 * 3600000) } });
  await assertFails(removeB('g3', 'g2'));                                                  // (옛 방장 H 는 옛 앱 호환으로 지금도 뺄 수 있음)
  await assertSucceeds(removeB('g1', 'g2'));
  await assertFails(removeB('g1', 'g3'));
});
await t('seenAt: 내 것만 · 서버 시각으로만', async () => {
  await fam4();
  await assertSucceeds(updateDoc(MEMx(db('g1'), 'g1'), { seenAt: serverTimestamp() }));
  await assertFails(updateDoc(MEMx(db('g1'), 'g2'), { seenAt: serverTimestamp() }));
  await assertFails(updateDoc(MEMx(db('g1'), 'g1'), { seenAt: ago(1) }));
});
await G('v0.96 다수결 내보내기');
const kick = (o = {}) => ({ by: 'g1', votes: ['g1'], inact: [], at: serverTimestamp(), ...o });
await t('4명: 내보낼 사람 빼고 3명 중 2명이 찬성해야 뺄 수 있음', async () => {
  await fam4();
  await assertSucceeds(setDoc(KICK(db('g1'), 'g3'), kick()));
  await assertFails(removeB('g1', 'g3', (b, d) => b.delete(KICK(d, 'g3'))));          // 1표
  await assertFails(updateDoc(KICK(db('g1'), 'g3'), { votes: ['g1', 'g1'] }));          // 두 번 찬성
  await assertFails(updateDoc(KICK(db('g3'), 'g3'), { votes: ['g1', 'g3'] }));          // 본인은 못 함
  await assertSucceeds(updateDoc(KICK(db('g2'), 'g3'), { votes: ['g1', 'g2'] }));
  await assertSucceeds(removeB('g2', 'g3', (b, d) => b.delete(KICK(d, 'g3'))));
});
await t('내보낼 사람은 표를 못 봄 · 다른 가족은 봄', async () => {
  await fam4();
  await assertSucceeds(setDoc(KICK(db('g1'), 'g3'), kick()));
  await assertFails(getDoc(KICK(db('g3'), 'g3')));
  await assertSucceeds(getDoc(KICK(db(H), 'g3')));
});
await t('2명: 한 명이 제안하면 바로 뺄 수 있음 (표 만들고 → 빼기)', async () => {
  await env.clearFirestore(); await seedFamily(1); await seedM('g1');
  await assertSucceeds(setDoc(KICK(db(H), 'g1'), kick({ by: H, votes: [H] })));
  await assertSucceeds(removeB(H, 'g1', (b, d) => b.delete(KICK(d, 'g1'))));
});
await t('30일 넘게 안 온 사람은 과반 계산에서 빠짐 · 안 온 게 아니면 표에 못 적음', async () => {
  await fam4({ g2: { seenAt: ago(40 * day) } });
  await assertFails(setDoc(KICK(db('g1'), 'g3'), kick({ inact: [H] })));
  await assertSucceeds(setDoc(KICK(db('g1'), 'g3'), kick({ inact: ['g2'] })));
  await assertFails(removeB('g1', 'g3', (b, d) => b.delete(KICK(d, 'g3'))));            // 남은 2명(아빠 · g1) 중 1표 → 과반 아님
  await assertSucceeds(updateDoc(KICK(db(H), 'g3'), { votes: ['g1', H] }));
  await assertSucceeds(removeB(H, 'g3', (b, d) => b.delete(KICK(d, 'g3'))));
});
await t('7일 지난 표는 못 씀 · 남의 이름으로 제안 막힘', async () => {
  await fam4();
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'households', H, 'kicks', 'g3'), { by: 'g1', votes: ['g1', 'g2'], inact: [], at: ago(8 * day) }));
  await assertFails(removeB('g2', 'g3'));
  await assertFails(updateDoc(KICK(db(H), 'g3'), { votes: ['g1', 'g2', H] }));
  await assertSucceeds(deleteDoc(KICK(db(H), 'g3')));
  await assertFails(setDoc(KICK(db('g1'), 'g2'), kick({ by: H, votes: [H] })));
});
await G('v0.96 옛 메모 옮기기');
const mmo = (o = {}) => ({ by: 'g1', byName: '엄마', date: '2026-12-01', text: '옛 메모', to: ['g1', H], createdAt: serverTimestamp(), updatedAt: serverTimestamp(), moved: true, ...o });
const moveMemo = (uid, id, data, n) => { const d = db(uid), b = writeBatch(d);
  b.set(doc(d, 'households', H, 'memos', id), data); b.update(MEMx(d, uid), { moved: n }); return b.commit(); };
await t('들어오고 10분 안: 옛 메모는 무료 횟수 대신 moved +1 로', async () => {
  await fam4();
  await assertSucceeds(moveMemo('g1', 'v1', mmo(), 1));
  await assertSucceeds(moveMemo('g1', 'v2', mmo(), 2));
  await assertFails(moveMemo('g1', 'v3', mmo(), 4));                                     // 건너뛰기
  await assertFails(moveMemo('g1', 'v4', mmo({ moved: false }), 3));                     // moved 표시 없이
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'memos', 'v5'), mmo()));       // 횟수 안 올림
});
await t('10분 지나면 moved 로는 못 올림 · 200건까지', async () => {
  await fam4({ g1: { joinedAt: ago(11 * 60000) }, g2: { moved: 200 } });
  await assertFails(moveMemo('g1', 'v1', mmo(), 1));
  await assertFails(moveMemo('g2', 'v2', mmo({ by: 'g2', to: ['g2', H] }), 201));
});
const arc = (o = {}) => ({ by: 'g1', byName: '엄마', items: [{ d: '2026-01-02', t: '옛날 메모' }], part: 1, at: serverTimestamp(), ...o });
await t('옛 메모 묶음(archive): 10분 안 · 내 번호 문서만 · 가족은 읽기만', async () => {
  await fam4({ g2: { joinedAt: ago(20 * 60000) } });
  await assertSucceeds(setDoc(doc(db('g1'), 'households', H, 'archive', 'g1'), arc()));
  await assertSucceeds(setDoc(doc(db('g1'), 'households', H, 'archive', 'g1_2'), arc({ part: 2 })));
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'archive', 'g2'), arc()));
  await assertFails(setDoc(doc(db('g1'), 'households', H, 'archive', 'g1_4'), arc({ part: 3 })));
  await assertFails(setDoc(doc(db('g2'), 'households', H, 'archive', 'g2'), arc({ by: 'g2' })));   // 10분 지남
  await assertSucceeds(getDocs(collection(db(H), 'households', H, 'archive')));
  await assertFails(getDocs(collection(db('zz'), 'households', H, 'archive')));
  await assertFails(updateDoc(doc(db('g2'), 'households', H, 'archive', 'g1'), { byName: 'x' }));
});
await t('기기 등록: 알림 종류 끄기(mute) 목록', async () => {
  const dv = (o = {}) => ({ token: 't'.repeat(30), on: true, hid: H, updatedAt: serverTimestamp(), ...o });
  await assertSucceeds(setDoc(doc(db('g1'), 'devices', 'g1'), dv({ mute: ['board'] })));
  await assertFails(setDoc(doc(db('g1'), 'devices', 'g1'), dv({ mute: 'board' })));
});

await G('v0.99.1 가족 메모 할 일 · 완료');
await t('쓴 사람: 할 일 · 완료를 올리고 바꿈 · 가족은 못 바꿈 · 이상한 값 막힘', async () => {
  await fresh3();
  await assertSucceeds(sendMemo('g1', 'td1', memo({ todo: true, done: false })));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'td1'), { done: true, updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db('g2'), 'households', H, 'memos', 'td1')));
  await assertFails(updateDoc(doc(db('g2'), 'households', H, 'memos', 'td1'), { done: false, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'memos', 'td1'), { done: 'yes', updatedAt: serverTimestamp() }));
  await assertFails(sendMemo('g1', 'td2', memo({ todo: 1 }), 1));
});

await G('v0.233 가족 메모 기간 띠');
await t('끝 날 · 띠 색을 올리고 바꿈 · 이상한 값 막힘', async () => {
  await fresh3();
  const m0 = memo();
  await assertSucceeds(sendMemo('g1', 'pd1', memo({ till: '2099-12-31', pc: '#d9ecff' })));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'pd1'), { till: '2099-12-31', pc: '#ffe0c7', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'pd1'), { till: deleteField(), pc: deleteField(), updatedAt: serverTimestamp() }));
  await assertFails(sendMemo('g1', 'pd2', memo({ till: m0.date }), 1));
  await assertFails(sendMemo('g1', 'pd3', memo({ till: '2099-12-31', pc: 'red' }), 1));
  await assertSucceeds(sendMemo('g1', 'pd4', memo({ pc: '#d9ecff' }), 1));   // v0.246 기간 없는 가족 메모도 색
  await assertFails(sendMemo('g1', 'pd5', memo({ till: 20991231 }), 1));
});

await G('v0.241 가족 메모 날짜 옮기기 = 1건');
await t('글만 고치기는 무료 · 날짜를 옮기려면 같은 묶음에서 sent +1', async () => {
  await fresh3();
  await assertSucceeds(sendMemo('g1', 'mv1', memo()));
  await assertSucceeds(updateDoc(doc(db('g1'), 'households', H, 'memos', 'mv1'), { text: '고친 글', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('g1'), 'households', H, 'memos', 'mv1'), { date: '2026-10-20', updatedAt: serverTimestamp() }));
  const d = db('g1'); const b = writeBatch(d);
  b.update(doc(d, 'households', H, 'memos', 'mv1'), { date: '2026-10-20', updatedAt: serverTimestamp() });
  b.update(doc(d, 'households', H, 'members', 'g1'), { sent: 2 });
  await assertSucceeds(b.commit());
});

await G('v0.150 관리자: 내 번호 · 무료 건수');
const adb = () => (dbs['__adm'] ||= env.authenticatedContext('adm1', { email: ADM, email_verified: true }).firestore());
const fakeAdb = () => (dbs['__fake'] ||= env.authenticatedContext('fk1', { email: ADM, email_verified: false }).firestore());
const otherAdb = () => (dbs['__oth'] ||= env.authenticatedContext('ot1', { email: 'other@example.com', email_verified: true }).firestore());
const cd = (uid, o = {}) => ({ uid, name: '아내', hid: H, at: serverTimestamp(), ...o });
await t('내 번호: 본인 uid 로만 쓰기 · 남의 번호 못 덮음 · 관리자만 읽기', async () => {
  await assertSucceeds(setDoc(doc(db('g1'), 'codes', 'ABC-DEF'), cd('g1')));
  await assertSucceeds(setDoc(doc(db('g1'), 'codes', 'ABC-DEF'), cd('g1', { name: '엄마' })));
  await assertFails(setDoc(doc(db('g2'), 'codes', 'ABC-DEF'), cd('g2')));
  await assertFails(setDoc(doc(db('g2'), 'codes', 'XYZ-234'), cd('g1')));
  await assertFails(setDoc(doc(db('g2'), 'codes', 'XYZ-234'), cd('g2', { x: 1 })));
  await assertFails(getDoc(doc(db('g1'), 'codes', 'ABC-DEF')));
  await assertFails(getDocs(collection(fakeAdb(), 'codes')));
  await assertFails(getDocs(collection(otherAdb(), 'codes')));
  await assertSucceeds(getDocs(collection((dbs['__uid'] ||= env.authenticatedContext('9vkojbnlGperMklw7aYbqcPhr1E2').firestore()), 'codes')));   // 정해 둔 계정 번호(메일 없는 익명)도 관리자
  await assertSucceeds(getDocs(collection(adb(), 'codes')));
});
await t('무료 건수: 관리자만 주기 · 본인 · 모두 문서만 읽기', async () => {
  await assertFails(setDoc(doc(db('g1'), 'bonus', 'g1'), { n: 5, at: serverTimestamp() }));
  await assertFails(setDoc(doc(fakeAdb(), 'bonus', 'g1'), { n: 5, at: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(adb(), 'bonus', 'g1'), { n: increment(5), at: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(doc(adb(), 'bonus', '_all'), { n: increment(2), at: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(doc(adb(), 'bonusLog', 'l1'), { to: 'g1', name: '아내', code: 'ABC-DEF', n: 5, at: serverTimestamp() }));
  await assertFails(setDoc(doc(db('g1'), 'bonusLog', 'l2'), { to: 'g1', name: '아내', code: 'ABC-DEF', n: 5, at: serverTimestamp() }));
  await assertFails(getDocs(collection(db('g1'), 'bonusLog')));
  await assertSucceeds(getDoc(doc(db('g1'), 'bonus', 'g1')));
  await assertSucceeds(getDoc(doc(db('g1'), 'bonus', '_all')));
  await assertFails(getDoc(doc(db('g2'), 'bonus', 'g1')));
});
await t('v0.229 관리자: 무제한 · 광고 없음 · 이름/번호 · 빼기(음수 기록) · 지우기', async () => {
  await assertSucceeds(setDoc(doc(adb(), 'bonus', 'g1'), { n: 5, vip: true, noAds: true, name: '아내', code: 'ABCDEF', at: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(doc(adb(), 'bonus', 'g1'), { n: 5, vip: 'yes', at: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(doc(adb(), 'bonus', 'g1'), { n: -1, at: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(doc(adb(), 'bonus', 'g1'), { n: 1, what: 'x', at: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(doc(adb(), 'bonusLog', 'l9'), { to: 'g1', name: '아내', code: 'ABC-DEF', n: -3, what: '빼기', at: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(adb(), 'bonusLog', 'l10'), { to: 'g1', name: '아내', code: 'ABC-DEF', n: 0, what: '무제한 켬', at: serverTimestamp() }));
  await assertFails(setDoc(doc(db('g1'), 'bonus', 'g1'), { n: 5, vip: true, at: serverTimestamp() }));
  await assertFails(deleteDoc(doc(db('g1'), 'bonus', 'g1')));
  await assertSucceeds(deleteDoc(doc(adb(), 'bonus', 'g1')));
});
await t('v0.229 무제한(vip)이면 보낸 횟수 한도 없음 · 끄면 다시 한도', async () => {
  await env.clearFirestore(); await seedFamily(1); await seedGuest('g1');
  const M = doc(db('g1'), 'households', H, 'members', 'g1');
  await env.withSecurityRulesDisabled(async (c) => { await updateDoc(doc(c.firestore(), 'households', H, 'members', 'g1'), { sent: 10 }); await setDoc(doc(c.firestore(), 'bonus', 'g1'), { n: 0, vip: true }); });
  await assertSucceeds(updateDoc(M, { sent: 11 }));
  await assertSucceeds(updateDoc(M, { sent: 12 }));
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'bonus', 'g1'), { n: 0, vip: false }));
  await assertFails(updateDoc(M, { sent: 13 }));
});
await t('보낸 횟수 한도 = 10 + 개인 건수 + 모두 건수', async () => {
  await env.clearFirestore(); await seedFamily(1); await seedGuest('g1');
  const M = doc(db('g1'), 'households', H, 'members', 'g1');
  await env.withSecurityRulesDisabled(async (c) => updateDoc(doc(c.firestore(), 'households', H, 'members', 'g1'), { sent: 10 }));
  await assertFails(updateDoc(M, { sent: 11 }));
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'bonus', 'g1'), { n: 1 }));
  await assertSucceeds(updateDoc(M, { sent: 11 }));
  await assertFails(updateDoc(M, { sent: 12 }));
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'bonus', '_all'), { n: 1 }));
  await assertSucceeds(updateDoc(M, { sent: 12 }));
  await assertFails(updateDoc(M, { sent: 13 }));
  await fresh3();
  await env.withSecurityRulesDisabled(async (c) => { const d = c.firestore(); await updateDoc(doc(d, 'households', H, 'members', 'g1'), { sent: 12 }); await setDoc(doc(d, 'bonus', 'g1'), { n: 1 }); await setDoc(doc(d, 'bonus', '_all'), { n: 2 }); });
  await assertSucceeds(sendMemo('g1', 'mx', memo(), 12));   // 가족 메모 묶음에서도 (규칙 읽기 수 한도 안)
  await assertFails(sendMemo('g1', 'my', memo(), 13));
});

await env.cleanup();
console.log(`\n${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
