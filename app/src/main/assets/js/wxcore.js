/*WXCORE*/
/* 날씨 공통 계산 (서버 함수 · 앱 화면이 똑같은 파일을 씀 — 앱은 index.html 의 WXCORE 블록에 그대로 복사, 시험이 같은지 확인)
 * 자료 모양 (서버 /wx?r=지역번호 가 돌려주는 것):
 *   s: 단기예보 {b:발표, h:{'YYYYMMDDHH':[기온,강수확률,강수형태,하늘,강수량mm,풍속,습도]}, n:{'YYYYMMDD':[최저,최고]}}
 *   m: 중기예보 {b:발표, d:{'YYYYMMDD':[오전날씨,오전비%,오후날씨,오후비%,최저,최고]}}
 *   a: 미세먼지 예보 {b:발표, d:{'YYYYMMDD':[미세 등급,초미세 등급]}}  (1 좋음 · 2 보통 · 3 나쁨 · 4 매우나쁨)
 *   q: 미세먼지 지금 {t:'YYYY-MM-DD HH:mm', p10, p25, w:'경기'(평균 낸 시·도) 또는 st:'측정소', x:{k,o3,no2,co,so2:[값, 등급1~4]}}
 * 그림 이름(앱 assets/wx/ 아래 .png): 'sky/rain' · 'wear/coat' · 'faces/4' 처럼 — 앱 화면 · 알람 카드 · 위젯 창이 같은 그림을 씀
 * 시각은 모두 한국 시간 기준 열쇠('YYYYMMDDHH') — 폰 시간대와 상관없이 ms → 한국 시간으로 바꿔서 찾음 */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.WX = f(); })(this, function () {
  'use strict';
  const p2 = n => String(n).padStart(2, '0');
  const kst = ms => { const d = new Date(ms + 9 * 3600000); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
  const keyD = ms => { const k = kst(ms); return `${k.y}${p2(k.mo)}${p2(k.d)}`; };
  const keyH = ms => { const k = kst(ms); return `${k.y}${p2(k.mo)}${p2(k.d)}${p2(k.h)}`; };
  const hm = ms => { const k = kst(ms); return `${p2(k.h)}:${p2(k.mi)}`; };
  const hm12 = ms => { const k = kst(ms), h = k.h % 12 || 12; return `${k.h < 12 ? '오전' : '오후'} ${k.mi ? `${h}:${p2(k.mi)}` : `${h}시`}`; };   // 화면 글자: 12시간제 (정각은 "오후 7시")
  const H = 3600000;
  const G10 = v => v == null ? 0 : v <= 30 ? 1 : v <= 80 ? 2 : v <= 150 ? 3 : 4;
  const G25 = v => v == null ? 0 : v <= 15 ? 1 : v <= 35 ? 2 : v <= 75 ? 3 : 4;
  const GN = ['', '좋음', '보통', '나쁨', '매우 나쁨'];

  // 그 시각(정각으로 반올림)의 단기예보 한 칸 · 없으면 앞뒤 3시간 안에서 가장 가까운 칸 (글피는 3시간 간격)
  function at(raw, ms) {
    const h = raw && raw.s && raw.s.h; if (!h) return null;
    const base = Math.round(ms / H) * H;
    for (const o of [0, 1, -1, 2, -2, 3, -3]) { const v = h[keyH(base + o * H)]; if (v) return { tp: v[0], pop: v[1], pty: v[2], sky: v[3], pcp: v[4] || 0, ws: v[5], reh: v[6] }; }
    return null;
  }
  const wet = v => !!v && (v.pty > 0 || v.pop >= 60);
  const snowy = v => !!v && (v.pty === 2 || v.pty === 3);
  const icon = v => !v ? '' : v.pty === 3 || v.pty === 2 ? '❄️' : v.pty > 0 ? '☔' : v.pop >= 60 ? '☔' : v.sky >= 4 ? '☁️' : v.sky >= 3 ? '⛅' : '☀️';
  const desc = v => !v ? '' : v.pty > 0 ? ['', '비', '비/눈', '눈', '소나기'][v.pty] || '비' : v.sky >= 4 ? '흐림' : v.sky >= 3 ? '구름많음' : '맑음';
  // 날씨 그림: 해 · 달(밤 6시 ~ 아침 6시) · 구름조금 · 흐림 · 비 · 소나기 · 눈 · 비/눈
  const night = ms => { const h = kst(ms).h; return h < 6 || h >= 19; };
  const sky = (v, ms) => !v ? '' : v.pty === 2 ? 'sky/sleet' : v.pty === 3 ? 'sky/snow' : v.pty === 4 ? 'sky/shower' : v.pty > 0 || v.pop >= 60 ? 'sky/rain' : v.sky >= 4 ? 'sky/cloudy' : ms != null && night(ms) ? 'sky/moon' : v.sky >= 3 ? 'sky/partly' : 'sky/sun';
  const skyT = (t, pop) => { t = String(t || ''); return /비|소나기/.test(t) && /눈/.test(t) ? 'sky/sleet' : /눈/.test(t) ? 'sky/snow' : /소나기/.test(t) ? 'sky/shower' : /비/.test(t) || pop >= 60 ? 'sky/rain' : /흐/.test(t) ? 'sky/cloudy' : /구름/.test(t) ? 'sky/partly' : t ? 'sky/sun' : ''; };
  const wfIcon = t => { t = String(t || ''); return /눈/.test(t) ? '❄️' : /비|소나기/.test(t) ? '☔' : /흐/.test(t) ? '☁️' : /구름/.test(t) ? '⛅' : t ? '☀️' : ''; };

  // 하루 요약: 단기예보(3~4일) 칸이 있으면 그걸로, 없으면 중기예보(4~10일)
  function day(raw, dk) {
    const h = raw && raw.s && raw.s.h;
    if (h) {
      const half = (a, b) => {
        let o = null;
        for (let i = a; i < b; i++) {
          const v = h[dk + p2(i)]; if (!v) continue;
          const x = { tp: v[0], pop: v[1], pty: v[2], sky: v[3] };
          if (!o) o = { sky: 0, pop: 0, pty: 0, tps: [] };
          o.sky = Math.max(o.sky, x.sky); o.pop = Math.max(o.pop, x.pop); if (x.pty > 0 && !o.pty) o.pty = x.pty; o.tps.push(x.tp);
        }
        return o && { i: icon(o), sk: sky(o), d: desc(o), pop: o.pop, wet: wet(o), snow: snowy(o) };
      };
      const am = half(6, 12), pm = half(12, 18);
      if (am || pm) {
        const all = []; for (let i = 0; i < 24; i++) { const v = h[dk + p2(i)]; if (v) all.push(v[0]); }
        const n = raw.s.n && raw.s.n[dk];
        const lo = n && n[0] != null ? n[0] : Math.min(...all), hi = n && n[1] != null ? n[1] : Math.max(...all);
        return finDay({ am, pm, lo, hi, src: 's' });
      }
    }
    const m = raw && raw.m && raw.m.d && raw.m.d[dk];
    if (m) {
      const mk = (w, r) => w ? { i: r >= 60 && !/비|눈|소나기/.test(w) ? '☔' : wfIcon(w), sk: skyT(w, r), d: w, pop: r || 0, wet: /비|눈|소나기/.test(w) || r >= 60, snow: /눈/.test(w) } : null;
      return finDay({ am: mk(m[0], m[1]), pm: mk(m[2], m[3]), lo: m[4], hi: m[5], src: 'm' });
    }
    return null;
  }
  function finDay(o) {
    const w = [o.am, o.pm].filter(Boolean);
    o.wet = w.some(x => x.wet); o.snow = w.some(x => x.snow);
    o.i = o.snow ? '❄️' : o.wet ? '☔' : (o.pm || o.am).i;
    o.sk = o.snow ? 'sky/snow' : o.wet ? 'sky/rain' : (o.pm || o.am).sk;
    o.pop = Math.max(0, ...w.map(x => x.pop || 0));
    return o;
  }

  // 미세먼지 8단계 (미세먼지 앱처럼 · 지금 측정값 ㎍/㎥ 기준): 최고 · 좋음 · 양호 · 보통 · 나쁨 · 상당히 나쁨 · 매우 나쁨 · 최악
  const L8 = ['최고', '좋음', '양호', '보통', '나쁨', '상당히 나쁨', '매우 나쁨', '최악'];
  const E8 = ['😆', '🙂', '🙂', '😐', '😷', '😷', '😫', '☠️'];
  const M8 = ['마스크 필요 없어요 · 환기하기 좋아요', '마스크 필요 없어요', '마스크 없어도 괜찮아요', '민감하면 마스크 챙겨요', 'KF80 마스크 챙겨요', 'KF94 마스크 써요', 'KF94 마스크 꼭 · 밖에 오래 있지 마세요', 'KF94 마스크 꼭 · 바깥 활동은 줄여요'];
  const T10 = [15, 30, 40, 50, 75, 100, 150], T25 = [8, 15, 20, 25, 37, 50, 75];
  const lv8 = (v, T) => v == null ? -1 : (T.findIndex(t => v <= t) + 1 || T.length + 1) - 1;
  const g4of8 = l => l <= 2 ? 1 : l === 3 ? 2 : l <= 5 ? 3 : 4;
  // 예보는 4단계 (좋음 · 보통 · 나쁨 · 매우 나쁨)
  const E4 = ['', '🙂', '😐', '😷', '😫'], N4 = ['', '좋음', '보통', '나쁨', '매우 나쁨'], M4 = ['', '마스크 필요 없어요', '민감하면 마스크 챙겨요', 'KF80 마스크 챙겨요', 'KF94 마스크 꼭'];
  // 미세먼지: 그날 예보 등급(미세 · 초미세 중 나쁜 쪽) · 오늘이면 지금 측정값(8단계)
  function air(raw, dk, now) {
    if (!raw) return null;
    const f = raw.a && raw.a.d && raw.a.d[dk];
    const q = raw.q && now != null && dk === keyD(now) && (raw.q.p10 != null || raw.q.p25 != null) ? raw.q : null;
    const lv = q ? Math.max(lv8(q.p10, T10), lv8(q.p25, T25)) : -1;
    const gf = f ? Math.max(f[0] || 0, f[1] || 0) : 0;
    const g = lv >= 0 ? g4of8(lv) : gf;   // 지금 측정값이 있으면 그걸로 (예보는 따로 보여 줌)
    if (!g) return null;
    return { g, f: f || null, q, lv };
  }
  // 한 줄: "😷 미세먼지 나쁨 · KF80 마스크 챙겨요" (오늘은 지금 값 8단계, 다른 날은 예보 4단계)
  function airLine(a) {
    if (!a) return '';
    if (a.lv >= 0) return `${E8[a.lv]} 미세먼지 ${L8[a.lv]} · ${M8[a.lv]}`;
    return `${E4[a.g]} 미세먼지 ${N4[a.g]} · ${M4[a.g]}`;
  }
  // 큰 팝업용 수치 (줄 나눔): "미세먼지 62㎍/㎥ (나쁨)\n초미세먼지 31㎍/㎥ (나쁨)\n지금 · 경기 평균 · 오늘 예보 나쁨" / 다른 날은 예보 등급만
  function airNums(a) {
    if (!a) return '';
    if (a.q) return [
      a.q.p10 != null ? `미세먼지 ${a.q.p10}㎍/㎥ (${L8[lv8(a.q.p10, T10)]})` : '',
      a.q.p25 != null ? `초미세먼지 ${a.q.p25}㎍/㎥ (${L8[lv8(a.q.p25, T25)]})` : '',
      ['지금', a.q.st ? `${a.q.st} 측정소` : a.q.w ? `${a.q.w} 평균` : '', a.f ? `오늘 예보 ${N4[Math.max(a.f[0] || 0, a.f[1] || 0)]}` : ''].filter(Boolean).join(' · ')
    ].filter(Boolean).join('\n');
    return `미세먼지 ${N4[a.f[0]] || '-'} · 초미세먼지 ${N4[a.f[1]] || '-'}\n예보 · 수치(㎍/㎥)는 오늘만 나와요`;
  }
  const airHead = a => airLine(a).replace(/^\S+\s/, '');   // 이모지 뺀 문구
  // 얼굴 그림 8개 (faces/0 최고 ~ faces/7 최악) · 4단계 예보·기체 등급은 좋음 1 · 보통 3 · 나쁨 4 · 매우 나쁨 6 번 얼굴
  const F4 = [-1, 1, 3, 4, 6];
  const face = l => l >= 0 ? `faces/${l}` : '';
  // 미세먼지 한 칸 (팝업 · 알람 카드): {f 얼굴, lb 단계, m 할 일, g 4단계}
  function dustOf(a) {
    if (!a) return null;
    return a.lv >= 0 ? { f: face(a.lv), lb: L8[a.lv], m: M8[a.lv], g: a.g, lv: a.lv } : { f: face(F4[a.g]), lb: N4[a.g], m: M4[a.g], g: a.g, lv: F4[a.g] };
  }
  /* 미세먼지 큰 화면 (앱): 지금 값 · 항목별 표 · 오늘부터 3일 예보
   * {lv, f, lb, m, p10, p25, l10, l25(8단계 이름), st, w, t, x:[[이름, 값, 단위, 등급1~4]], fc:[[날짜, 등급]]} — 자료가 없으면 null */
  const GAS = [['k', '통합대기지수', ''], ['o3', '오존', 'ppm'], ['no2', '이산화질소', 'ppm'], ['co', '일산화탄소', 'ppm'], ['so2', '아황산가스', 'ppm']];
  function dustInfo(raw, now) {
    if (!raw) return null;
    const dk = keyD(now), a = air(raw, dk, now);
    const fcd = raw.a && raw.a.d ? Object.keys(raw.a.d).filter(k => k >= dk).sort().slice(0, 3) : [];
    if (!a && !fcd.length) return null;
    const q = (a && a.q) || {}, x = q.x || {}, d = dustOf(a) || { f: '', lb: '', m: '', g: 0, lv: -1 };
    const l10 = q.p10 != null ? lv8(q.p10, T10) : -1, l25 = q.p25 != null ? lv8(q.p25, T25) : -1;
    return Object.assign(d, {
      p10: q.p10 != null ? q.p10 : null, p25: q.p25 != null ? q.p25 : null, l10, l25, st: q.st || '', w: q.w || '', t: q.t || '',
      x: GAS.filter(([k]) => Array.isArray(x[k]) && x[k][0] != null).map(([k, n, u]) => [n, x[k][0], u, x[k][1] || 0]),
      fc: fcd.map(k => { const v = raw.a.d[k]; return [k, Math.max(v[0] || 0, v[1] || 0)]; })
    });
  }

  // 체감온도: 기온 10° 이하 · 바람 3m/s 이상이면 기상청 겨울 체감온도 식, 아니면 기온 그대로
  function feel(tp, ws) {
    if (tp == null) return null;
    const v = (ws || 0) * 3.6;
    if (tp > 10 || v < 10.8) return tp;   // 약한 바람(3m/s 아래)은 기온 그대로 (산들바람에 패딩 권하지 않게)
    return Math.round(13.12 + 0.6215 * tp - 11.37 * Math.pow(v, 0.16) + 0.3965 * Math.pow(v, 0.16) * tp);
  }
  // v0.252 칸 아래 글: 바람 때문에 체감이 다를 때만 "체감 3°" · 같으면 하늘 (기온과 같은 숫자를 두 번 쓰지 않게)
  const feelD = v => { const f = feel(v.tp, v.ws); return f !== v.tp ? `체감 ${f}°` : desc(v); };
  // 옷차림 (출퇴근길 · 더 추운 쪽 체감온도 기준) + 챙길 것 (비 · 눈 · 바람 · 기온차 · 더위)
  // [체감 이상, 문구, 그림, 짧은 말]
  // v0.128 실제로 같이 입는 조합 (예전엔 "트렌치코트 · 야상"처럼 둘 중 하나였는데 화면이 " + "로 보여 줘서 어색) · 목도리 · 장갑은 챙길 것으로
  const CLOTH = [[28, '반팔 · 반바지', 'tshirt', '반팔'], [23, '반팔 · 얇은 셔츠', 'tshirt', '반팔'], [20, '얇은 긴팔 · 가디건', 'longtee', '얇은 긴팔'], [17, '맨투맨', 'sweat', '맨투맨'], [12, '자켓 · 긴팔', 'jacket', '자켓'], [9, '경량패딩 · 니트', 'pad_light', '경량패딩'], [5, '코트 · 히트텍', 'coat', '코트'], [1, '패딩 · 니트', 'pad_green', '패딩'], [-4, '패딩 · 히트텍', 'pad_green', '패딩'], [-99, '두꺼운 패딩 · 히트텍 · 기모 바지', 'pad_navy', '두꺼운 패딩']];
  const clothOf = f => CLOTH.find(c => f >= c[0]);
  // v0.252 옷 이름마다 그림 (알람 화면 AlarmActivity.WEAR 도 같은 표) · 그림 없는 이름은 뺌
  const WEAR = { 반팔: 'tshirt', 반바지: 'shorts', '얇은 셔츠': 'shirt', '얇은 긴팔': 'longtee', 가디건: 'cardigan', 맨투맨: 'sweat', 자켓: 'jacket', 긴팔: 'longtee', 경량패딩: 'pad_light', 니트: 'knit', 코트: 'coat', 히트텍: 'heattech', 패딩: 'pad_green', '두꺼운 패딩': 'pad_navy', '기모 바지': 'fleece' };
  const wearList = wt => String(wt || '').replace(/ \([^)]*\)/g, '').split(' · ').filter(n => WEAR[n]).map(n => ({ i: 'wear/' + WEAR[n], n }));
  // 한 칸 옷 (출근 · 퇴근 따로): {w 그림, ws 짧은 말, wt 문구}
  // 하루 옷 한 벌: 안 지난 칸 중 가장 추운 칸 (v0.252 기온이 아니라 체감온도 wf 로 비교 — 바람 센 쪽을 놓치지 않게 · 앱 팝업 · 알람 화면도 같은 기준)
  const wfOf = x => x.wf != null ? x.wf : x.tp;
  const coldWear = c => { const all = (c || []).filter(x => x.w && x.tp != null), p = all.filter(x => !x.past); return (p.length ? p : all).slice().sort((a, b) => wfOf(a) - wfOf(b))[0] || null; };
  // 무엇 기준인지: "출근 6° 기준" · 바람 때문에 더 추우면 "퇴근 체감 3° 기준" · 쉬는 날은 "외출 7° 기준"(wb)
  const wearBase = x => x.wb || `${String(x.l || '').split(' ')[0]} ${wfOf(x) !== x.tp ? '체감 ' : ''}${wfOf(x)}° 기준`;
  const wearOf = v => { if (!v || v.tp == null) return null; const f = feel(v.tp, v.ws), c = clothOf(f); return { w: 'wear/' + c[2], ws: c[3], wt: c[1], wf: f }; };
  function outfit(vs) {
    vs = vs.filter(v => v && v.tp != null);
    if (!vs.length) return null;
    const fs = vs.map(v => feel(v.tp, v.ws)), f = Math.min(...fs), tps = vs.map(v => v.tp);
    const w = clothOf(f)[1];
    const x = [];
    const rain = vs.some(v => v.pty === 1 || v.pty === 4 || (v.pty === 0 && v.pop >= 60)), snow = vs.some(v => v.pty === 2 || v.pty === 3);
    const windy = vs.some(v => (v.ws || 0) >= 7), heavy = vs.some(v => (v.pcp || 0) >= 3);
    if (snow) x.push('❄️ 미끄럽지 않은 신발');
    if (rain) x.push(windy ? '☔ 우산이 뒤집힐 수 있어요 · 우비나 방수 겉옷' : heavy ? '☔ 큰 우산 · 젖어도 되는 신발' : '☂️ 우산');
    else if (windy && f > 5) x.push('💨 바람 막는 겉옷');
    else if (windy) x.push('💨 바람이 세요 · 목까지 잠그세요');
    if (Math.max(...tps) - Math.min(...tps) >= 8) x.push('🧥 겹쳐 입기 (벗기 쉬운 겉옷)');
    if (Math.max(...tps) >= 30) x.push('💧 물 · 통풍 잘되는 옷');
    if (f < 5) x.push(f <= 0 ? '🧣 목도리 · 🧤 장갑' : '🧣 목도리');
    return { w, f, x, o: `👕 ${w}`, ox: [`체감 ${f}°${fs.length > 1 && Math.max(...fs) !== f ? `~${Math.max(...fs)}°` : ''}`, ...x].join(' · ') };
  }

  // 챙길 것 (그림 + 이름, 3개까지): 비 · 눈 · 미세먼지 · 추위 · 더위 · 기온차 · 바람 차례
  function bring(vs, g, sunny, uv) {
    vs = vs.filter(v => v && v.tp != null);
    const out = [], add = (i, n) => { if (!out.some(x => x.i === 'wear/' + i)) out.push({ i: 'wear/' + i, n }); };
    if (vs.length) {
      const fs = vs.map(v => feel(v.tp, v.ws)), f = Math.min(...fs), tps = vs.map(v => v.tp), hi = Math.max(...tps);
      const rain = vs.some(v => v.pty === 1 || v.pty === 4 || (v.pty === 0 && v.pop >= 60)), snow = vs.some(v => v.pty === 2 || v.pty === 3);
      const windy = vs.some(v => (v.ws || 0) >= 7), heavy = vs.some(v => (v.pcp || 0) >= 3);
      if (rain) { if (windy) add('raincoat', '우비'); else if (heavy) { add('umbrella', '큰 우산'); add('boots', '장화'); } else add('umbrella', '우산'); }
      if (snow) add('boots', '미끄럼 방지화');
      if (g >= 3) add('mask', g >= 4 ? 'KF94 마스크' : '마스크');
      if (f < 5) add('scarf_red', '목도리');   // v0.128 패딩 날: 목도리 · 장갑은 "챙길 것" (아침에 두르고 낮엔 풂)
      if (f <= 0) add('mittens', '장갑');
      if (f <= -5) { add('hotpack', '핫팩'); add('beanie', '비니'); }
      if (hi >= 30) { add('bottle', '물'); add('fan', '손풍기'); }
      if (uv != null ? uv >= 6 : sunny && hi >= 25 && !rain) add('sunscreen', uv != null ? `선크림 (자외선 ${UVN(uv)})` : '선크림');
      // (기온차는 "오늘 옷" 아래 문구 하나로만 — 얇은 겉옷은 뺌 · v0.128)
      if (windy && !rain && f > 5) add('windbreaker', '바람막이');   // 추운 날(패딩)엔 바람막이 대신 "바람이 세요 · 목까지 잠그세요" 문구
    } else if (g >= 3) add('mask', g >= 4 ? 'KF94 마스크' : '마스크');
    return out.slice(0, 3);
  }
  // "저녁 6시부터" (그 시각 · 한국 시간)
  const fromH = ms => { const h = kst(ms).h; return `${h < 6 ? '새벽' : h < 12 ? '아침' : h < 18 ? '오후' : '저녁'} ${h % 12 || 12}시부터`; };
  // 출근~퇴근 사이 처음 비/눈 오는 시각 (퇴근길에만 씀)
  function wetFrom(raw, s, e) {
    for (let t = Math.ceil(s / H) * H; t <= e; t += H) { const v = raw && raw.s && raw.s.h && raw.s.h[keyH(t)]; if (v && (v[2] > 0 || v[1] >= 60)) return t; }
    return null;
  }

  // 기상특보: 지역 자료의 w.l = [[종류, '주의보'|'경보'|'중대경보'], …] (지금 걸린 것 · 오늘 날짜에만 씀)
  // v0.261 [그림, 주의보 [얼마나, 할 일], 경보 [얼마나, 할 일]] — 숫자는 기상청 발표 기준 (순간 바람 20 · 26m, 3시간 비 60 · 90mm, 하루 눈 5 · 20cm, 체감 33 · 35 · 38°, 물결 3 · 5m, 황사 800)
  const ALR = {
    호우: ['heavy', ['3시간에 60mm 안팎', '물 고인 길 피하세요'], ['3시간에 90mm 안팎', '하천 근처 가지 마세요']],
    태풍: ['typhoon', ['강한 비바람', '날아갈 물건 조심'], ['아주 강한 비바람', '밖에 나가지 마세요']],
    강풍: ['wind', ['순간 초속 20m 안팎', '걷기 힘들어요'], ['순간 초속 26m 안팎', '바깥 활동 줄이세요']],
    대설: ['snow', ['하루 5cm 넘게 쌓여요', '미끄럼 조심'], ['하루 20cm 넘게 쌓여요', '차는 두고 가세요']],
    한파: ['cold', ['많이 추워요', '수도관 얼지 않게'], ['아주 추워요', '수도관 얼지 않게']],
    폭염: ['heat', ['체감 33° 넘어요', '물 자주 드세요'], ['체감 35° 넘어요', '그늘에서 쉬세요'], ['체감 38° 넘어요', '바깥일은 멈추세요']],
    건조: ['dry', ['메말라요', '불조심'], ['아주 메말라요', '불조심']],
    황사: ['dust', ['황사가 짙어요', 'KF94 마스크 써요'], ['미세먼지 800 넘어요', 'KF94 마스크 꼭 써요']],
    풍랑: ['wave', ['물결 3m 넘어요', '바닷가 가지 마세요'], ['물결 5m 넘어요', '바닷가 가지 마세요']],
    폭풍해일: ['surge', ['바닷물이 넘칠 수 있어요', '해안가 피하세요'], ['바닷물이 넘칠 수 있어요', '해안가에서 나오세요']],
  };
  const ALV = { 주의보: 1, 경보: 2, 중대경보: 3 };
  // x: { p: [['출근', 그 시각 날씨], …], lo: 아침 최저 } — 강풍 · 태풍 = 평균 바람 · 호우 = 비 를 아랫줄(l)에
  function alertK(raws, dks, now, x) {
    if (now == null || !dks.includes(keyD(now))) return null;
    const l = [];
    for (const r of raws) for (const z of (r && r.w && Array.isArray(r.w.l) ? r.w.l : [])) {
      if (!ALR[z[0]] || !ALV[z[1]]) continue;
      const i = l.findIndex(y => y[0] === z[0]);
      if (i < 0) l.push(z); else if (ALV[z[1]] > ALV[l[i][1]]) l[i] = z;
    }
    if (!l.length) return null;
    l.sort((a, b) => ALV[b[1]] - ALV[a[1]]);
    const [kd, lv] = l[0], A = ALR[kd], [n0, act] = A[ALV[lv]] || A[2], more = l.slice(1).map(z => z[0] + z[1]);
    const lo = x && x.lo, n = kd === '한파' && lo != null && lo <= 3 ? `아침 최저 ${lo}°` : n0;
    const ps = ((x && x.p) || []).filter(z => z[1]), dn = [];
    if (kd === '강풍' || kd === '태풍') { const w = ps.filter(z => z[1].ws != null).map(z => `${z[0]} ${Math.round(z[1].ws)}m`); if (w.length) dn.push('평균 바람: ' + w.join(' · ')); }
    if (kd === '호우') { const w = ps.filter(z => z[1].pcp != null && z[1].pcp >= 1).map(z => `${z[0]} ${Math.round(z[1].pcp)}mm`); if (w.length) dn.push('한 시간 비: ' + w.join(' · ')); }
    const ls = (more.length ? [act] : []).concat(dn);   // 특보가 둘이면 윗줄 = 얼마나 + 또 무엇 · 할 일은 아랫줄
    return Object.assign({ t: `${kd}${lv}`, s: more.length ? `${n} · ${more.join(' · ')}도` : `${n} · ${act}`, i: 'alert/' + A[0], al: ALV[lv] > 1 ? 2 : 1 }, ls.length ? { l: ls } : {});
  }
  // 쉬는 날: 남은 시간 중 바람 · 비가 제일 센 때 하나 ("오후 3시")
  function peakOf(raw, dk, now) {
    const d0 = Date.UTC(+dk.slice(0, 4), +dk.slice(4, 6) - 1, +dk.slice(6, 8)) - 9 * H, kd = ((raw && raw.w && raw.w.l) || []).some(z => z[0] === '호우') ? 'pcp' : 'ws'; let m = null, mt = 0;
    for (let i = 0; i < 24; i++) { const t = d0 + i * H; if (now != null && t + H <= now) continue; const v = at(raw, t); if (v && v[kd] != null && (!m || v[kd] > m[kd])) { m = v; mt = t; } }
    return m ? [[hm12(mt).replace(/:00$/, '시'), m]] : [];
  }
  // 한파: 오늘 · 내일 아침 중 더 추운 쪽 (저녁에 걸리는 특보는 내일 아침 이야기)
  const loOf = (raw, now) => { if (now == null) return null; const v = [now, now + 24 * H].map(t => { const d = day(raw, keyD(t)); return d ? d.lo : null; }).filter(z => z != null); return v.length ? Math.min(...v) : null; };
  // 자외선: 지역 자료의 u.h (3시간 간격) — 그 시간대(낮 9~17시만)의 가장 높은 값 · 자료가 없으면 null
  function uvMax(raws, a, b) {
    let mx = null;
    for (const r of raws) { const h = r && r.u && r.u.h; if (!h) continue;
      for (const [k, v] of Object.entries(h)) { const hh = +k.slice(8, 10), t = Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), hh) - 9 * H;
        if (t + 3 * H > a && t <= b && hh >= 9 && hh <= 17 && (mx == null || v > mx)) mx = v; } }
    return mx;
  }
  const UVN = v => v >= 11 ? '위험' : v >= 8 ? '매우 높음' : v >= 6 ? '높음' : v >= 3 ? '보통' : '낮음';

  /* 시간별 줄 미세먼지 얼굴: 지난 시간 · 지금 = 측정소 실측(그 2시간 안 가장 늦은 값 · 8단계), 앞으로 = 그날 예보(4단계 · fc) · 없으면 f '' */
  function dustAt(raw, t, now) {
    const q = raw && raw.q;
    if (now != null && t <= now) {
      const hh = q && q.hh;
      for (let d = 1; d >= 0; d--) { const tt = t + d * H; if (tt > now) continue; const v = hh && hh[keyH(tt)]; if (v && (v[0] != null || v[1] != null)) return { f: face(Math.max(lv8(v[0], T10), lv8(v[1], T25))), fc: false }; }
      if (q && now < t + 2 * H && (q.p10 != null || q.p25 != null)) return { f: face(Math.max(lv8(q.p10, T10), lv8(q.p25, T25))), fc: false };   // 지금 칸: 지금 값
    }
    const f = raw && raw.a && raw.a.d && raw.a.d[keyD(t)], g = f ? Math.max(f[0] || 0, f[1] || 0) : 0;
    return g ? { f: face(F4[g]), fc: true } : { f: '', fc: false };
  }

  /* 시간별 줄 (그날 24시간 · 2시간 간격 · 야간이면 다음날 퇴근 뒤까지): 칸마다 내가 있는 곳 — 출근 전 · 퇴근 뒤 = 집, 근무 중 = 직장
   * o = {dk:'YYYYMMDD', s, e (근무 시간 · 없으면 쉬는 날), now, hn, wn (이름)} · work 없으면 전부 집 · 칸 시작 시각이 출근 1시간 전 ~ 퇴근 1시간 뒤면 직장
   * → {at:[{t, l, sk, tp, w(직장), now, past, on(출퇴근 칸), wet, nd(다음날 첫 칸)}], i0 (처음 왼쪽 두 번째에 올 칸), seg(집/직장 나눔), hn, wn} */
  function hours(home, work, o) {
    const dk = o.dk, ms0 = Date.UTC(+dk.slice(0, 4), +dk.slice(4, 6) - 1, +dk.slice(6, 8)) - 9 * H;
    let end = ms0 + 24 * H;
    if (o.e && o.e + 2 * H > end) end = o.e + 3 * H;
    const exact = (raw, t) => { const h = raw && raw.s && raw.s.h; if (!h) return null; for (const d of [0, 1, -1]) { const v = h[keyH(t + d * H)]; if (v) return { tp: v[0], pop: v[1], pty: v[2], sky: v[3], pcp: v[4] || 0, ws: v[5] }; } return null; };
    const at = [], acts = (o.acts || []).filter(a => a && a.e > a.s), hr0 = t => ms0 + Math.floor((t - ms0) / H) * H;
    // 칸 시각: 2시간 간격 + 활동 시작 시각 (2시간 칸 사이에 끼면 하나 더)
    const ts = []; for (let t = ms0; t < end; t += 2 * H) ts.push(t);
    acts.forEach(a => { const t0 = hr0(a.s); if (t0 >= ms0 && t0 < end && !ts.includes(t0)) ts.push(t0); });
    ts.sort((x, y) => x - y);
    ts.forEach((t, i) => {
      const nx = ts[i + 1] || t + 2 * H, ac0 = acts.find(a => t >= hr0(a.s) && t < a.e);
      let w = !ac0 && !!(work && o.s != null && t >= o.s - H && t < o.e + H), ac = ac0;
      // v0.135 빈 시간: 앞 일정(퇴근 · 활동)이 끝나고 다음 일정(출근 · 활동)까지 2시간 이내면 그 사이 칸은 다음 목적지 날씨 (집에 들를 시간 없음)
      if (!ac && !w) {
        const ends = acts.map(a => a.e).concat(o.e != null ? [o.e] : []).filter(e => e <= t), pe = ends.length ? Math.max(...ends) : null;
        const nexts = acts.filter(a => a.s > t).map(a => ({ s: a.s, a })).concat(o.s != null && o.s > t ? [{ s: o.s, w: 1 }] : []).sort((x, y) => x.s - y.s), nn = nexts[0];
        if (pe != null && nn && nn.s - pe <= 2 * H) { if (nn.w) w = !!work; else ac = nn.a; }
      }
      const R = ac ? (ac.raw || home) : w ? work : home, v = exact(R, t), hh = kst(t).h;   // 출근 1시간 전 ~ 퇴근 1시간 뒤 = 직장 · 활동 시간 = 활동 동네
      const df = dustAt(R, t, o.now);
      at.push(Object.assign({ t, l: `${p2(hh)}시`, sk: sky(v, t), tp: v ? v.tp : null, f: df.f, fc: df.fc, w, now: o.now != null && o.now >= t && o.now < nx, past: o.now != null && o.now >= nx,
        on: o.s != null && ((o.s >= t && o.s < nx) || (o.e >= t && o.e < nx)), wet: wet(v), nd: t > ms0 && hh < 2 }, ac ? { ac: `${ac.ic || ''}${ac.n}`, an: ac.p || '' } : {}));
    });
    let i = at.findIndex(x => x.now);
    if (i < 0) { const st = o.s != null ? o.s - 2 * H : ms0 + 6 * H; i = Math.max(0, at.findIndex(x => x.t + 2 * H > st)); }
    return { at, i0: Math.max(0, i - 1), seg: (!!work && o.s != null) || acts.length > 0, hn: o.hn || '', wn: o.wn || '' };
  }

  /* 출퇴근 날씨 (알람 카드 · 날씨만 알림 · 날짜 창 · 가족 팝업이 모두 이 모양을 씀)
   * home/work: 지역 자료(없으면 null) · o = {s:출근ms, e:퇴근ms, hn:'집 · 영통구', wn:'직장 · 동탄', now}
   * 돌려주는 것 {i 아이콘, h 한 줄 문구, hs 짧은 문구, t "출근 6° · 퇴근 12°", a 미세먼지 줄, an 미세먼지 수치, r:[줄 2개]} — 둘 다 예보가 없으면 null
   * 그림 화면용: k {t 결론, s 한마디, i 그림} · c:[출근 · 퇴근 칸 {l, p, sk, tp, d, w, ws, wt, hot, q}] · b:[챙길 것 {i, n}] · dz:[미세먼지 {p, n, f, lb, m, g}] */
  // 학원 · 운동 같은 활동 칸 (앱 스티커 활동): 끝나는 시각 날씨 · 갈 때(시작)나 올 때(끝) 비 · 눈이면 결론으로
  // acts: [{ n: 이름, s, e: ms, raw: 그 지역 예보(없으면 집), p: 지역 이름, q: 검색어 }]
  function actCards(home, acts, now) {
    return (acts || []).filter(a => a && a.e > a.s).map(a => {
      const R = a.raw || home, v = at(R, a.e), v0 = at(R, a.s), past = now != null && now >= a.e, gone = now != null && now >= a.s;
      const x = Object.assign({ l: `${a.ic || ''}${a.n} ${hm12(a.e)}`, p: a.p || '', sk: sky(v, a.e), tp: v ? v.tp : null, d: !v ? '예보 없음' : wet(v) ? `${snowy(v) ? '눈' : '비'} ${v.pop}%` : feelD(v), hot: wet(v) && !past, past, act: 1 }, wearOf(v) || {}, a.q ? { q: a.q } : {});
      const w1 = !past && wet(v), w0 = !gone && wet(v0);
      return { a, x, ms: a.e, v: past ? null : v, v0: gone ? null : v0, w: w1 || w0 ? { n: a.n, when: w0 ? '갈 때' : '끝날 때', sn: snowy(w0 ? v0 : v) } : null };
    });
  }
  // 그 시각 미세먼지 칸 (시간별 측정 · 없으면 그날 예보)
  function dzAt(raw, t, now, p, pl, n) {
    const x = dustAt(raw, t, now), lv = x.f ? +x.f.split('/')[1] : -1; if (lv < 0) return null;
    const g = x.fc ? F4.indexOf(lv) : g4of8(lv); if (g <= 0) return null;
    return { p, pl, n, f: x.f, lb: x.fc ? N4[g] : L8[lv], m: x.fc ? M4[g] : M8[lv], g, lv };
  }
  function actDz(home, a, base, now, hn) {
    if (!a) return null;
    let d = null;
    if (a.raw && a.raw !== home) d = dustOf(air(a.raw, keyD(a.s), now));
    else {
      const t = dustAt(home, a.s, now), lv = t.f ? +t.f.split('/')[1] : -1;
      if (lv >= 0) { const g = t.fc ? F4.indexOf(lv) : g4of8(lv); if (g > 0 && (!base || g > base.g)) d = { f: face(lv), lb: t.fc ? N4[g] : L8[lv], m: t.fc ? M4[g] : M8[lv], g, lv }; }
    }
    return d ? Object.assign({ p: `${a.ic || ''}${a.n}`, pl: `${a.n} 때`, n: a.p || hn || '', act: 1 }, d) : null;
  }
  function actK(ac) {
    const z = (ac || []).find(y => y.w); if (!z) return null;
    return z.w.sn ? { t: `${z.w.n} ${z.w.when} 눈 와요`, s: '미끄럼 조심해요', i: 'sky/snow' } : { t: `${z.w.n} ${z.w.when} 비 와요`, s: '우산 챙기세요', i: 'wear/umbrella' };
  }
  // 옷 줄 아래 작은 문구 (출퇴근 기온 · 눈 · 야간) — 비는 결론 · 챙길 것에 이미 있어서 안 씀
  function otipOf(vs, ve, LS, LE, LB, night) {
    if (!vs || !ve) return '';
    const a = vs.tp, b = ve.tp;
    if (a == null || b == null) return '';
    if (snowy(vs) || snowy(ve)) return '눈 소식 · 따뜻하게 입으세요';
    if (Math.min(feel(a, vs.ws), feel(b, ve.ws)) <= 5 && Math.max(vs.ws || 0, ve.ws || 0) >= 7) return '바람이 세요 · 목까지 잠그세요';   // v0.128 추운 날 바람
    if (a <= 5 && b <= 5) return night ? '밤새 추워요 · 따뜻한 겉옷 필수' : `${LB} 모두 추워요 · 든든하게 입으세요`;
    if (a >= 27 && b >= 27) return `${LB} 모두 더워요 · 가볍게 입으세요`;
    if (Math.abs(a - b) >= 8) return a < b ? `${LS} 땐 입고 ${LE} 땐 들어요` : `${LE} 땐 쌀쌀해요 · 겉옷 챙기세요`;
    return '';
  }
  function commute(home, work, o) {
    const LS = o.ls || '출근', LE = o.le || '퇴근', LB = o.lb || '출퇴근';
    const W = work || home;
    const vs = at(home, o.s), ve = at(W, o.e);
    if (!vs && !ve) return null;
    const over = o.now != null && o.now >= o.e + H;   // 퇴근 1시간 뒤 = 이제 집 → 미세먼지 · 결론은 집 동네만
    const ah = air(home, keyD(o.s), o.now), aw = work && work !== home && !over ? air(work, keyD(o.e), o.now) : null;
    const a = aw && (!ah || aw.g > ah.g || (aw.g === ah.g && aw.lv > ah.lv)) ? aw : ah;   // 출근 · 퇴근 동네 중 나쁜 쪽
    // 이미 지난 출근 · 퇴근은 결론 · 챙길 것에서 뺌 (둘 다 지났으면 그대로)
    const ps = o.now != null && o.now >= o.s, pe = o.now != null && o.now >= o.e, both = ps && pe;
    const vsD = ps && !both ? null : vs, veD = vsD === null && !ve ? vs : ve;
    const ws = wet(vsD), we = wet(veD), sn = snowy(vsD) || snowy(veD);
    let i, h, hs;
    if (ws || we) {
      const which = ws && we ? LB : ws ? LS : LE;
      i = sn ? '❄️' : '☔'; h = `${which}길 ${sn ? '눈' : '비'} 와요 · ${sn ? '미끄럼 조심해요' : '우산 챙겨요'}`; hs = `${which}길 ${sn ? '눈' : '비'} · ${sn ? '조심' : '우산'}`;
    } else if (a && a.g >= 3) {
      i = a.g >= 4 ? '😫' : '😷'; h = airHead(a); hs = a.g >= 4 ? '미세먼지 매우 나쁨 · KF94' : '미세먼지 나쁨 · 마스크';
    } else {
      const ts = [vs, ve].filter(Boolean).map(v => v.tp), lo = Math.min(...ts), hi = Math.max(...ts);
      if (vs && ve && Math.abs(vs.tp - ve.tp) >= 10) { i = '🧥'; h = '기온차가 커요, 외투 챙겨요'; hs = '기온차 커요 · 외투'; }
      else if (lo <= 0) { i = '🧣'; h = '많이 추워요 · 따뜻하게 입어요'; hs = '추워요 · 따뜻하게'; }
      else if (hi >= 30) { i = '🥵'; h = '오늘 더워요 · 물 챙겨요'; hs = '더워요 · 물 챙겨요'; }
      else if ([vs, ve].filter(Boolean).every(v => v.sky <= 1)) { i = '☀️'; h = `${LB}길 맑아요`; hs = '맑아요'; }
      else { i = (ve || vs).sky >= 4 ? '☁️' : '⛅'; h = '무난한 날씨예요'; hs = '무난해요'; }
    }
    // q: 그 줄을 누르면 열 날씨 페이지 검색어 (출근 = 집, 퇴근 = 직장)
    const row = (l, ms, pl, v, sq) => Object.assign(v ? { l: `${l} ${hm12(ms)}`, p: pl || '', i: icon(v), tp: v.tp, d: desc(v), pop: v.pop, pcp: v.pcp, ws: v.ws, reh: v.reh, tag: wet(v) ? (snowy(v) ? '조심' : '우산') : '' } : { l: `${l} ${hm12(ms)}`, p: pl || '', i: '', tp: null, d: '예보 없음' }, sq ? { q: sq } : {});
    const place = s => String(s || '').split(' · ').pop();
    const same = place(o.hn) === place(o.wn);   // 집 = 직장 (같은 동네 · 직장 안 정함 · 같은 지역으로 보기) → 칸마다 이름 안 붙임
    const card = (l, ms, v, pl, sq) => {
      const x = { l: `${l} ${hm12(ms)}`, p: same ? '' : place(pl), sk: sky(v, ms), tp: v ? v.tp : null, d: !v ? '예보 없음' : wet(v) ? `${snowy(v) ? '눈' : '비'} ${v.pop}%` : feelD(v), hot: wet(v) && !(o.now != null && o.now >= ms), past: o.now != null && o.now >= ms };
      return Object.assign(x, wearOf(v) || {}, sq ? { q: sq } : {});
    };
    let c = [card(LS, o.s, vs, o.hn, o.hq), card(LE, o.e, ve, o.wn, o.wq || o.hq)];
    // 활동이 있는 날: 그날 순서대로 3칸 (출근 · 퇴근 + 다가올 활동 하나)
    const ac = actCards(home, o.acts, o.now), acK = actK(ac), pick = ac.filter(z => !z.x.past).concat(ac.filter(z => z.x.past))[0];
    if (pick) {
      c = [[o.s, c[0]], [o.e, c[1]], [pick.ms, pick.x]].sort((p, q) => p[0] - q[0]).map(z => z[1]);
    }
    const dz = [];
    const dh = dustOf(ah), dw = dustOf(aw);
    if (dh) dz.push(Object.assign({ p: LS, pl: LS + '길', n: place(o.hn) }, dh));
    if (dw) dz.push(Object.assign({ p: LE, pl: LE + '길', n: place(o.wn) }, dw));
    if (pick && !pick.x.past) {   // 활동이 있는 날: 미세먼지도 출근 · 퇴근 · 활동 칸 (날씨 칸과 같은 모양)
      if (!dw) { const de = dzAt(home, o.e, o.now, LE, LE + '길', place(o.wn)); if (de) dz.push(de); }
      const da = actDz(home, pick.a, null, o.now, place(o.hn)); if (da) dz.push(da);
    }
    const worst = dz.slice().sort((x, y) => y.g - x.g || y.lv - x.lv)[0];
    const vD = [vsD, veD].filter(Boolean).concat(ac.map(z => z.v).filter(Boolean)), sunny = vD.length > 0 && vD.every(v => v.sky <= 1 && !wet(v));
    const uv = uvMax([home, work], ps && !both ? o.now : o.s, o.e);
    const ak = alertK([home, work], [keyD(o.s), keyD(o.e)], o.now, { p: [[`${LS} 때`, vsD], [`${LE} 때`, veD]], lo: loOf(home, o.now) });
    // 한 줄 결론 (그림 + 큰 글씨 + 한마디): 특보 → 비 · 눈 → 미세먼지 → 자외선 → 기온
    let k;
    if (ak) k = ak;
    else if (acK && !(ws || we)) k = acK;
    else if (ws || we) {
      const which = ws && we ? LB : ws ? LS : LE, fr = !ws && we ? wetFrom(W, o.s, o.e) : null;
      k = sn ? { t: `${which}길에 눈 와요`, s: '미끄럼 조심해요', i: 'sky/snow' } : { t: `${which}길에 비 와요`, s: `우산 챙기세요${fr ? ' · ' + fromH(fr) : ''}`, i: 'wear/umbrella' };
    } else if (worst && worst.g >= 3) {
      k = { t: `미세먼지 ${worst.lb}`, s: dz.length > 1 && dz.some(z => z.g !== worst.g) ? `${worst.pl || worst.p + '길'}(${worst.n}) ${worst.m}` : worst.m, i: worst.f, dz: 1 };
    } else if (uv != null && uv >= 8) {
      k = { t: `자외선 ${UVN(uv)}`, s: '선크림 · 모자 챙기세요', i: 'sky/uv' };
    } else {
      const vv = vD.length ? vD : [vs, ve].filter(Boolean), cold = vv.slice().sort((x, y) => x.tp - y.tp)[0], cw = cold === vs ? LS : LE;
      if (vs && ve && Math.abs(vs.tp - ve.tp) >= 10) k = { t: '기온차가 커요', s: '벗기 쉬운 겉옷 챙기세요', i: 'wear/cardigan' };
      else if (cold.tp <= 0) k = { t: `${cw}길 ${cold.tp < 0 ? '영하 ' + (-cold.tp) : 0}°`, s: '따뜻하게 입으세요', i: 'wear/scarf_red' };
      else if (Math.max(...vv.map(v => v.tp)) >= 30) k = { t: '오늘 더워요', s: '물 챙기세요', i: 'wear/bottle' };
      else k = { t: sunny ? (ps && !both ? `${LE}길 맑아요` : `${LB}길 맑아요`) : '무난한 날씨예요', s: '', i: (c.filter(x => !x.past).map(x => x.sk).find(Boolean) || c[1].sk || c[0].sk) };
      if (!k.s) { const wv = coldWear(c); if (wv) k.s = `${wv.ws} 입으세요`; }   // v0.127 팝업 "오늘 옷"과 같은 기준 (안 지난 칸 중 가장 추운 때)
    }
    return {
      i, h, hs,
      t: [vs ? `${LS} ${vs.tp}°` : '', ve ? `${LE} ${ve.tp}°` : ''].filter(Boolean).join(' · '),
      a: airLine(a), an: airNums(a), ag: a ? a.g : 0,
      r: [row(LS, o.s, o.hn, vs, o.hq), row(LE, o.e, o.wn, ve, o.wq || o.hq)],
      ...((oc => oc ? { o: oc.o, ox: oc.ox, ol: LB + '길' } : {})(outfit([vs, ve]))),
      ...((t => t ? { ot: t } : {})(otipOf(vs, ve, LS, LE, LB, kst(o.s).h >= 15))),
      // v0.252 챙길 것: 활동 끝날 때만이 아니라 갈 때 비가 와도 우산
      k, c, b: bring(vD.concat(ac.map(z => z.v0).filter(wet)), a ? a.g : 0, sunny, uv), dz, ...(uv != null ? { uv: [uv, UVN(uv)] } : {}),
      src: srcLine(home, work)
    };
  }
  // v0.252 쉬는 날 옷 기준 = 나갈 만한 때(아침 9시 ~ 밤 9시 · 오늘은 지금부터) 중 가장 낮은 체감 — 예전엔 새벽 최저 기온이라 너무 두껍게 권했음
  // 시간별 예보가 없는 먼 날은 최저 · 최고로 어림 (기온은 아침 9시쯤 최저에서 일교차의 30% 올라와 있음)
  function outing(raw, dk, d, now) {
    const h = raw && raw.s && raw.s.h, td = now != null && keyD(now) === dk, h0 = td ? Math.max(9, kst(now).h) : 9, fs = [];
    if (h) for (let i = h0; i <= Math.max(21, h0); i++) { const v = h[dk + p2(i)]; if (v && v[0] != null) fs.push(feel(v[0], v[5])); }
    if (fs.length >= (td ? 1 : 3)) { const f = Math.min(...fs); return { f, wb: `외출 ${f}° 기준` }; }
    return d.lo != null && d.hi != null ? { f: Math.round(d.lo + (d.hi - d.lo) * .3), wb: '낮 기준' } : null;
  }
  // 쉬는 날 · 근무 시간이 없는 날: 하루 요약 (오전 · 오후)
  function dayCard(home, dk, o) {
    const d = day(home, dk); if (!d) return null;
    const a = air(home, dk, o && o.now);
    let i = d.i, h, hs;
    if (d.wet) { h = `${d.am && d.am.wet && !(d.pm && d.pm.wet) ? '오전에' : d.pm && d.pm.wet && !(d.am && d.am.wet) ? '오후에' : ''} ${d.snow ? '눈' : '비'} 소식 있어요`.trim(); hs = d.snow ? '눈 소식' : '비 소식'; }
    else if (a && a.g >= 3) { i = a.g >= 4 ? '😫' : '😷'; h = airHead(a); hs = '미세먼지 나쁨'; }
    else if (d.hi >= 30) { h = '더운 날이에요'; hs = '더워요'; }
    else if (d.lo <= 0) { h = '추운 날이에요'; hs = '추워요'; }
    else if (d.hi - d.lo >= 10) { h = '일교차가 커요'; hs = '일교차 커요'; }
    else { h = d.i === '☀️' ? '맑은 날이에요' : '무난한 날씨예요'; hs = d.i === '☀️' ? '맑아요' : '무난해요'; }
    const half = (l, x) => x ? Object.assign({ l, p: '', i: x.i, tp: null, d: x.d, pop: x.pop, tag: x.wet ? (x.snow ? '조심' : '우산') : '' }, o && o.hq ? { q: o.hq } : {}) : null;
    // 쉬는 날 옷차림: 최저 · 최고 기온 + 비/눈 (바람은 하루 평균이 없어서 기온으로만)
    const oc = d.lo != null && d.hi != null ? outfit([{ tp: d.lo, pty: d.snow ? 3 : 0, pop: d.wet ? 60 : 0 }, { tp: d.hi, pty: 0, pop: 0 }]) : null;
    // 그림 화면용: 오전 = 최저 · 오후 = 최고 기온 칸
    const hv = (x, tp) => x ? { tp, pty: x.snow ? 3 : x.wet ? 1 : 0, pop: x.pop || 0 } : null;
    const cd = (l, x, tp) => x ? Object.assign({ l, p: (o && o.hp) || '', sk: x.sk || '', tp: tp != null ? tp : null, d: x.wet ? `${x.snow ? '눈' : '비'} ${x.pop}%` : x.d, hot: !!x.wet }, wearOf(hv(x, tp)) || {}, o && o.hq ? { q: o.hq } : {}) : null;
    const ac = actCards(home, o && o.acts, o && o.now), acK = actK(ac), og = outing(home, dk, d, o && o.now), ow = x => x && og ? Object.assign(x, wearOf({ tp: og.f }), { wb: og.wb }) : x;
    const c = ac.length ? ac.slice().sort((p, q) => p.ms - q.ms).slice(0, 3).map(z => z.x) : [ow(cd('오전 6~12시', d.am, d.lo)), ow(cd('오후 12~6시', d.pm, d.hi))].filter(Boolean);   // v0.130 근무 날 칸처럼 시각 · 동네 줄 (높이 같게)   // 쉬는 날 활동이 있으면 활동만
    const dd = dustOf(a), dz = dd ? [Object.assign({ p: '', n: '' }, dd)] : [];
    { const ap = ac.slice().sort((p, q) => p.ms - q.ms).find(z => !z.x.past), da = ap ? actDz(home, ap.a, null, o && o.now, '') : null; if (da) { if (dz[0]) Object.assign(dz[0], { p: '🏠집', pl: '집' }); dz.push(da); } }
    const d0 = Date.UTC(+dk.slice(0, 4), +dk.slice(4, 6) - 1, +dk.slice(6, 8)) - 9 * H, uv = uvMax([home], d0 + 9 * H, d0 + 17 * H), ak = alertK([home], [dk], o && o.now, { p: peakOf(home, dk, o && o.now), lo: loOf(home, o && o.now) });
    const k = ak ? ak : acK ? acK : d.wet ? { t: h, s: d.snow ? '미끄럼 조심해요' : '우산 챙기세요', i: d.snow ? 'sky/snow' : 'wear/umbrella' }
      : dd && dd.g >= 3 ? { t: `미세먼지 ${dd.lb}`, s: dd.m, i: dd.f, dz: 1 }
      : uv != null && uv >= 8 ? { t: `자외선 ${UVN(uv)}`, s: '선크림 · 모자 챙기세요', i: 'sky/uv' }
      : { t: h, s: coldWear(c) ? `${coldWear(c).ws} 입으세요` : '', i: d.hi >= 30 ? 'wear/bottle' : d.lo <= 0 ? 'wear/scarf_red' : d.sk || '' };
    const sunny = [d.am, d.pm].filter(Boolean).every(x => x.sk === 'sky/sun');
    return { i, h, hs, t: d.lo != null && d.hi != null ? `${d.lo}° ~ ${d.hi}°` : '', a: airLine(a), an: airNums(a), ag: a ? a.g : 0, r: [half('오전', d.am), half('오후', d.pm)].filter(Boolean), ...(oc ? { o: oc.o, ox: oc.ox, ol: '오늘 하루' } : {}),
      k, c, b: bring(c.length ? [hv(d.am, og ? og.f : d.lo), hv(d.pm, d.hi)].concat(ac.map(z => z.v).concat(ac.map(z => z.v0)).filter(wet)) : [], a ? a.g : 0, sunny, uv), dz, ...(uv != null ? { uv: [uv, UVN(uv)] } : {}), day: d, src: srcLine(home, null, d.src) };
  }
  function srcLine(h, w, only) {
    const x = h && h.s && h.s.b, m = h && h.m && h.m.b;
    const t = b => b ? `${+b.slice(8, 10)}시 발표` : '';
    const parts = [];
    if (only !== 'm' && x) parts.push(`기상청 단기예보 ${t(x)}`);
    if (only === 'm' && m) parts.push(`기상청 중기예보 ${t(m)}`);
    if ((h && (h.a || h.q))) parts.push('에어코리아');
    return parts.join(' · ');
  }
  // 가족 카드 한 칸: 출근 · 퇴근 앞뒤 2시간 안에만 (예 "☔ 퇴근 12° 비") — 아니면 null
  function brief(home, work, o) {
    const now = o.now, near = t => Math.abs(now - t) <= 2 * H;
    const useE = near(o.e) && (!near(o.s) || Math.abs(now - o.e) < Math.abs(now - o.s));
    if (!useE && !near(o.s)) return null;
    const v = useE ? at(work || home, o.e) : at(home, o.s);
    if (!v) return null;
    const a = air(home, keyD(useE ? o.e : o.s), now);
    const bad = a && a.g >= 3;
    return { sk: bad && !wet(v) ? dustOf(a).f : sky(v, useE ? o.e : o.s), i: wet(v) ? (snowy(v) ? '❄️' : '☔') : bad ? '😷' : icon(v), t: `${useE ? (o.le || '퇴근') : (o.ls || '출근')} ${v.tp}°${wet(v) ? (snowy(v) ? ' 눈' : ' 비') : bad ? ' 마스크' : ''}`, wet: wet(v), bad: !!bad };
  }
  const naver = q => `https://m.search.naver.com/search.naver?query=${encodeURIComponent(String(q || '').trim() + ' 날씨')}`;
  // 지난 날짜 관측 한 줄: "☔ 6°~12° · 비 8mm" / "❄️ … · 눈 3cm" / "🌡 6°~12°"
  function pastLine(p) {
    if (!p) return null;
    const [mn, mx, rn, sn] = p, t = mn != null && mx != null ? `${mn}°~${mx}°` : mn != null ? `최저 ${mn}°` : `최고 ${mx}°`;
    if (sn > 0) return { i: '❄️', sk: 'sky/snow', t: `${t} · 눈 ${sn}cm` };
    if (rn >= 0.5) return { i: '☔', sk: 'sky/rain', t: `${t} · 비 ${rn >= 1 ? Math.round(rn) : rn}mm` };
    return { i: '🌡', t };
  }
  return { naver, pastLine, keyD, keyH, hm, hm12, kst, at, day, air, airLine, airNums, commute, dayCard, brief, wfIcon, icon, desc, G10, G25, feel, outfit, sky, skyT, dustOf, dustInfo, dzAt, bring, wearOf, wearList, wearBase, coldWear, air4: g4of8, L8, hours, alertK, uvMax };
});
