// 판세: 예고된 위기를 네 사람으로 막는 수읽기. 화면을 모르는 규칙 모듈이다.
// 원칙 1 모든 숫자는 미리 보인다. 원칙 2 다 막기에는 늘 조금 모자란다. 원칙 3 모자란 만큼 무엇을 내줄지 고른다.
import * as S from "./sim.js";
const { put, mark, rnd } = S;
export const SK = { p: "힘", l: "글", w: "말" };
export const CREW = { moon: { n: "문 행수", p: 1, l: 2, w: 2 }, seo: { n: "서진", p: 0, l: 3, w: 1 }, deok: { n: "덕배", p: 3, l: 0, w: 1 }, wol: { n: "월선", p: 1, l: 1, w: 3 } };
export const WHO = Object.keys(CREW), MAXL = 6;
const has = (s, k) => s.b[k] !== undefined, perk = (s, k) => s.sg.perk.includes(k);

// ---------- 일터: 지치지 않지만 쉬지도 못한다. 한 곳에 한 사람 ----------
export const WORK = {
  book: { n: "세관 장부", k: "l", at: "customs", d: (v) => `국고 +${v * 3}`, go: (s, v) => { put(s, { gold: v * 3, smug: -v }); } },
  talk: { n: "장터 살피기", k: "w", at: "market", d: (v) => `민심 +${v} · 쌀값 −${v * 2}`, go: (s, v) => { put(s, { folk: v, stir: -v * 3 }); s.price -= v * 2; } },
  lane: { n: "골목 치우기", k: "p", at: "pier", d: (v) => `위생 +${v * 2} · 치안 +${v}`, go: (s, v) => { put(s, { clean: v * 2, order: v }); } },
  hall: { n: "객주 모임", k: "lw", at: "hill", d: (v) => `객주 +${v} · 외세 −${v}`, go: (s, v) => { put(s, { guild: v, foreign: -v }); } },
};

// ---------- 위기 ----------
// f: 막을 곳 [이름, 재주, 하는 일, 뚫리면, 뚫렸을 때 규칙, 지금 형편이 필요를 얼마나 바꾸는가]
const up = (v, ...a) => a.reduce((n, x) => n + (v > x ? 1 : 0), 0), dn = (v, ...a) => a.reduce((n, x) => n + (v < x ? 1 : 0), 0);
const sea = (s) => [["외세의 몫", up(s.foreign, 40, 58)], ["등대가 비춘다", has(s, "light") ? -1 : 0]], desk = (s) => [["빚", up(s.debt, 30, 90)], ["외세의 몫", up(s.foreign, 50)], ["세관 학교", has(s, "school") ? -1 : 0]], street = (s) => [["낮은 민심", dn(s.folk, 50, 38)], ["객주 상회소", has(s, "guild") ? -1 : 0]];
export const CRISIS = {
  ship: { n: "외항의 군함", who: "mori", at: "sea", x: "검은 배가 외항에 닻을 내렸습니다. 포문은 아직 닫혀 있습니다.", w: (s) => 0.5 + up(s.foreign, 30, 42, 55) + up(s.debt, 40),
    f: [["뱃길", "p", "거룻배를 띄워 봉쇄를 뚫는다", "배가 3할 줄어듭니다", (s) => { s.trade *= 0.7; }, sea], ["담판", "l", "장정을 펴 놓고 따진다", "외세 +8 · 국고 −12", (s) => put(s, { foreign: 8, gold: -12 }), desk]], give: ["포구 한쪽을 내준다", "외세 +10", (s) => put(s, { foreign: 10 })] },
  sick: { n: "괴질", who: "wol", at: "market", x: "남쪽 포구에서 앓던 사람이 배를 타고 올라온다고 합니다.", w: (s) => 0.5 + dn(s.clean, 60, 52, 44) + up(s.pop, 55),
    f: [["우물", "p", "우물을 치우고 줄을 친다", "민심 −7 · 사람들이 떠납니다", (s) => { put(s, { folk: -7 }); s.pop = Math.max(20, s.pop - 6); }, (s) => [["더러운 골목", dn(s.clean, 54, 44, 34)], ["깨끗한 골목", s.clean > 68 ? -1 : 0]]], ["소문", "w", "끓인 물만 마시라고 알린다", "치안 −8 · 배 −6", (s) => { put(s, { order: -8 }); s.trade = Math.max(4, s.trade - 6); }, (s) => [["세관을 못 믿는다", dn(s.trust, 46, 36)], ["몰려든 사람", up(s.pop, 60)], ["밤 글방과 신문", s.know > 34 ? -1 : 0]]]], give: ["포구를 닫는다", "배가 4할 줄어듭니다", (s) => { s.trade *= 0.6; }] },
  hunger: { n: "보릿고개", who: "moon", at: "market", x: "묵은쌀은 떨어지고 햇보리는 멀었습니다. 되쌀 값이 하루에 두 번 바뀝니다.", w: (s) => 0.4 + up(s.price, 104, 112, 122) + (s.rice === 2 ? 1 : 0),
    f: [["곳간", "l", "남은 쌀을 세고 몫을 나눈다", "쌀값 +12", (s) => { s.price += 12; }, (s) => [["비싼 쌀값", up(s.price, 108, 118, 130)], ["쌀 수출 자유", s.rice === 2 ? 1 : 0], ["곡물 창고", has(s, "gran") ? -2 : 0]]], ["장터 줄", "w", "줄 선 사람들을 달랜다", "민심 −9", (s) => put(s, { folk: -9 }), street]], give: ["세관 돈으로 쌀을 산다", "국고 −32", (s) => put(s, { gold: -32 })] },
  torch: { n: "장날의 횃불", who: "deok", at: "customs", x: "다음 장날에 세관 앞으로 모이자는 종이가 돌고 있습니다.", w: (s) => dn(s.folk, 54, 46, 38) + up(s.stir, 8, 20) + 0.2,
    f: [["세관 문", "p", "문 앞에 사람 벽을 세운다", "국고 −18 · 치안 −6", (s) => put(s, { gold: -18, order: -6 }), (s) => [["번지는 소문", up(s.stir, 10, 28)], ["어지러운 치안", dn(s.order, 48)]]], ["앞줄", "w", "맨 앞 사람들과 이야기한다", "민심 −9", (s) => put(s, { folk: -9 }), street]], give: ["쌀 싣는 배를 막는다", "쌀 수출 막음 · 배 2할 감소 · 외세 +4", (s) => { s.rice = 0; s.trade *= 0.8; put(s, { foreign: 4, folk: 4 }); }] },
  storm: { n: "큰바람", who: "deok", at: "pier", x: "갈매기가 모두 뭍으로 들어왔습니다. 늙은 사공들이 배를 끌어 올립니다.", w: (s) => ((s.q + 1) % 4 === 1 || (s.q + 1) % 4 === 0 ? 1.8 : 0.7) + up(s.trade, 40),
    f: [["부두", "p", "잔교와 창고를 묶는다", "국고 −16", (s) => put(s, { gold: -16 }), (s) => [["지킬 잔교와 창고", (has(s, "pier") ? 1 : 0) + (has(s, "wh") ? 1 : 0)], ["등대가 비춘다", has(s, "light") ? -1 : 0]]], ["물때", "l", "물때를 짚어 배를 들인다", "배가 3할 줄어듭니다", (s) => { s.trade *= 0.7; }, (s) => [["붐비는 외항", up(s.trade, 38, 60)], ["전보로 먼저 안다", has(s, "tele") ? -2 : 0]]]], give: ["배를 모두 돌려보낸다", "배가 4할 줄어듭니다", (s) => { s.trade *= 0.6; }] },
  smug: { n: "불 끈 배들", who: "seo", at: "reef", x: "그믐마다 불을 끈 배가 섬 뒤에 모입니다. 이번 그믐에는 열 척이 넘는답니다.", w: (s) => 0.5 + up(s.smug, 32, 40, 48) + (s.tariff === 2 ? 1 : 0),
    f: [["밤바다", "p", "거룻배로 길목을 지킨다", "밀수 +12 · 치안 −5", (s) => put(s, { smug: 12, order: -5 }), (s) => [["늘어난 밀수", up(s.smug, 36, 46)], ["등대가 비춘다", has(s, "light") ? -2 : 0]]], ["짐표", "l", "짐표와 짐을 맞춰 본다", "국고 −14 · 세금이 더 샙니다", (s) => { put(s, { gold: -14 }); s.collect = Math.max(0.2, s.collect - 0.05); }, (s) => [["높은 관세", s.tariff === 2 ? 1 : 0], ["허술한 장부", s.collect < 0.72 ? 1 : 0], ["세관 학교", has(s, "school") ? -2 : 0]]]], give: ["눈감아 준다", "밀수 +18 · 믿음 −8", (s) => put(s, { smug: 18, trust: -8 })] },
  note: { n: "어음 날", who: "moon", at: "customs", x: "객주들이 서로 써 준 어음이 한날에 돌아옵니다. 한 장이 막히면 다 막힙니다.", w: (s) => 0.5 + dn(s.guild, 52, 42) + up(s.debt, 30, 80) + up(s.owe, 34),
    f: [["셈", "l", "누가 누구에게 얼마인지 푼다", "국고 −20", (s) => put(s, { gold: -20 }), (s) => [["빚", up(s.debt, 40, 90)], ["떨어진 믿음", dn(s.trust, 46)], ["세관 학교", has(s, "school") ? -1 : 0]]], ["보증", "w", "객주들을 한자리에 앉힌다", "객주의 힘 −10", (s) => put(s, { guild: -10 }), (s) => [["약한 객주", dn(s.guild, 48, 36)], ["객주 상회소", has(s, "guild") ? -2 : 0]]]], give: ["모리상회가 떠안게 한다", "빚 +25 · 외세 +6", (s) => put(s, { debt: 25, foreign: 6 })] },
  blaze: { n: "큰불", who: "wol", at: "market", x: "겨우내 마른 초가가 다닥다닥 붙었습니다. 불씨 하나면 된다고들 합니다.", w: (s) => ((s.q + 1) % 4 === 3 || (s.q + 1) % 4 === 0 ? 1.6 : 0.4) + up(s.pop, 48, 62),
    f: [["물줄", "p", "우물에서 장터까지 줄을 선다", "국고 −14 · 치안 −6", (s) => put(s, { gold: -14, order: -6 }), (s) => [["붙어 지은 집", up(s.pop, 46, 62)], ["더러운 골목", dn(s.clean, 44)]]], ["대피", "w", "아이와 노인부터 내보낸다", "민심 −9", (s) => { put(s, { folk: -9 }); s.pop = Math.max(20, s.pop - 4); }, (s) => [["어지러운 치안", dn(s.order, 50, 40)], ["객주 상회소", has(s, "guild") ? -1 : 0]]]], give: ["조계 소방대를 부른다", "외세 +8", (s) => put(s, { foreign: 8 })] },
  hunt: { n: "쫓기는 사람들", who: "seo", at: "pier", x: "한성에서 쫓겨 온 사람들이 숨어 있습니다. 뒤쫓는 사람들도 도착했습니다.", w: (s) => 0.8 + up(s.know, 30) + up(s.foreign, 40),
    f: [["검문", "p", "부두에서 칼 든 사람을 막는다", "치안 −10", (s) => put(s, { order: -10 }), (s) => [["어지러운 치안", dn(s.order, 52, 42)], ["붐비는 부두", up(s.trade, 48)]]], ["밀서", "l", "오간 편지를 먼저 찾는다", "외세 +7 · 믿음 −6", (s) => put(s, { foreign: 7, trust: -6 }), (s) => [["외세의 몫", up(s.foreign, 42, 58)], ["전보로 먼저 안다", has(s, "tele") ? -1 : 0]]]], give: ["모두 넘겨준다", "민심 −8 · 믿음 −8", (s) => put(s, { folk: -8, trust: -8 })] },
  coin: { n: "동전 소동", who: "moon", at: "market", x: "새 동전을 쌓아 둔 사람들이 한꺼번에 바꾸러 온다는 말이 돕니다.", w: (s) => up(s.infl, 6, 14, 24) * 1.3 + up(s.hide, 10),
    f: [["환전", "l", "바꿔 줄 몫을 셈한다", "동전 값이 더 떨어집니다", (s) => put(s, { infl: 10 }), (s) => [["풀린 새 동전", up(s.infl, 10, 20, 32)], ["세관 학교", has(s, "school") ? -1 : 0]]], ["장터 약속", "w", "가게마다 받겠다는 말을 받는다", "객주의 힘 −7 · 민심 −5", (s) => put(s, { guild: -7, folk: -5 }), street]], give: ["옛 동전으로 바꿔 준다", "국고 −30", (s) => { put(s, { gold: -30, infl: -8 }); }] },
  // 큰 위기: 처음부터 날짜가 정해져 있다
  b1: { boss: 1, on: 8, see: 4, base: 4, n: "섬에 꽂힌 깃발", who: "mori", at: "sea", x: "먼 남쪽 섬에 외국 함대가 깃발을 꽂았습니다. 다음은 이 포구라는 말이 돕니다.",
    f: [["바다", "p", "포구 어귀에 배를 늘어세운다", "배가 3할 줄어듭니다", (s) => { s.trade *= 0.7; }, sea], ["담판", "l", "각국 영사에게 편지를 돌린다", "외세 +10", (s) => put(s, { foreign: 10 }), desk], ["거리", "w", "짐 싸는 사람들을 붙잡는다", "민심 −8", (s) => put(s, { folk: -8 }), street]], give: ["섬 앞바다를 내준다", "외세 +14 · 믿음 −6", (s) => put(s, { foreign: 14, trust: -6 })] },
  b2: { boss: 2, on: 17, see: 5, base: 6, n: "상륙 훈련", who: "mori", at: "sea", x: "군함 두 척이 갯벌에 병사를 내립니다. 훈련이라고 적힌 종이를 들고 있습니다.",
    f: [["바다", "p", "갯벌에 말뚝을 박아 길을 막는다", "배가 3할 줄어듭니다", (s) => { s.trade *= 0.7; }, sea], ["담판", "l", "훈련 허가를 내준 적 없다고 적는다", "외세 +11", (s) => put(s, { foreign: 11 }), desk], ["거리", "w", "돌을 쥔 손을 내리게 한다", "민심 −10", (s) => put(s, { folk: -10 }), street]], give: ["언덕에 병영 자리를 내준다", "외세 +16 · 민심 −6", (s) => put(s, { foreign: 16, folk: -6 })] },
  b3: { boss: 3, on: 25, see: 7, base: 9, n: "마지막 통첩", who: "mori", at: "sea", x: "세 척이 한꺼번에 들어옵니다. 봄이 오기 전에 세관 열쇠를 내놓으라고 합니다.",
    f: [["바다", "p", "포구 전체가 배를 띄운다", "등불 둘", () => {}, sea], ["담판", "l", "여섯 해 치 장부를 편다", "등불 둘", () => {}, desk], ["거리", "w", "문을 닫고 함께 버틴다", "등불 둘", () => {}, street]] },
};
// 난이도 [작은 위기의 크기, 자라는 속도, 큰 위기에 더함, 쉬는 사이]
export const LEVEL = [["견습", 4, 6, -1, 1], ["세관장", 4, 6, 0, 0], ["난세", 4, 6, 1, 0]];
/** 건물이 위기에 주는 도움(위의 need 규칙과 같은 내용) */
export const AID = { pier: ["큰바람 때 지킬 것이 1 늘어납니다"], wh: ["큰바람 때 지킬 것이 1 늘어납니다"], light: ["군함과 맞서는 바다 −1", "불 끈 배들의 밤바다 −2", "큰바람의 부두 −1"], tele: ["새 위기를 한 계절 먼저 압니다", "큰바람의 물때 −2", "밀서 −1"], gran: ["보릿고개의 곳간 −2"], school: ["모든 담판 −1", "불 끈 배들의 짐표 −2", "셈과 환전 −1"], guild: ["거리와 장터를 달래는 말 −1", "어음 날의 보증 −2", "큰불의 대피 −1"] };
export const FINAL = 25, MAXBUY = 3;
export const PERK = {
  arm: ["지게꾼 조", "덕배의 힘 +1"], pen: ["밤새는 등잔", "서진의 글 +1"], tale: ["주막 소식통", "월선의 말 +1"], broker: ["객주의 신용", "문 행수의 글과 말 +1"], relay: ["교대조", "한 번까지는 지쳐도 재주가 줄지 않습니다"], duo: ["맞잡은 손", "한 곳에 둘을 보내면 +1"],
  watch: ["산마루 망꾼", "앞으로 올 위기를 한 계절 먼저 봅니다"], fund: ["계돈", "돈으로 메울 때 3할 덜 듭니다"], hand: ["손에 익은 일", "일터에서 재주 +1"], store: ["미리 쌓은 둑", "새 위기의 첫 번째 막을 곳 −1"], lamp: ["등불지기", "꺼진 등불 하나를 다시 켭니다"], purse: ["장날 매상", "국고 +30"],
};

export function init(s, lv = 1) { s.sg = { lv, merit: 0, L: MAXL, th: [], tired: { moon: 0, seo: 0, deok: 0, wol: 0 }, as: {}, perk: [], next: 0, given: 0, seen: [], offer: null, res: null, held: 0, broke: 0, lostQ: -9, n: 0 }; add(s, "b3", FINAL); reveal(s); return s; }
function add(s, id, on) { s.sg.th.push({ id, on, n: s.sg.n++, from: s.q, g: grow(s, id), have: CRISIS[id].f.map(() => 0), buy: CRISIS[id].f.map(() => 0), cut: perk(s, "store") && !CRISIS[id].boss ? 1 : 0 }); }
const grow = (s, id) => (CRISIS[id].boss ? CRISIS[id].base + LEVEL[s.sg.lv][3] * (CRISIS[id].boss === 1 ? 1 : CRISIS[id].boss) : LEVEL[s.sg.lv][1] - (s.q < 3 ? 1 : 0) + Math.floor(s.q / LEVEL[s.sg.lv][2]));
/** 막을 곳 하나에 필요한 힘과 그 까닭 */
export function need(s, t, i) { const C = CRISIS[t.id], L = [["위기의 크기", t.g], ...C.f[i][5](s).filter((x) => x[1])]; if (t.cut && i === 0) L.push(["미리 쌓은 둑", -1]); if (t.id === "b3" && s.sg.given) L.push(["그동안 내준 것", Math.min(4, s.sg.given)]); return { v: Math.max(1, L.reduce((a, b) => a + b[1], 0)), L }; }
export const skill = (s, w, k) => { const c = CREW[w], base = (x) => c[x] + ((w === "deok" && x === "p" && perk(s, "arm")) || (w === "seo" && x === "l" && perk(s, "pen")) || (w === "wol" && x === "w" && perk(s, "tale")) || (w === "moon" && x !== "p" && perk(s, "broker")) ? 1 : 0); const b = k === "lw" ? Math.max(base("l"), base("w")) : base(k); return Math.max(0, b - Math.max(0, s.sg.tired[w] - (perk(s, "relay") ? 1 : 0))); };
export const workv = (s, w, id) => { const v = skill(s, w, WORK[id].k); return v ? v + (perk(s, "hand") ? 1 : 0) : 0; };
export const open = (s, t) => t.on - s.q < (CRISIS[t.id].see ?? 9) + 0 && !t.gone;
/** 지금 보낸 사람까지 더한 값 */
export function sent(s, t, i) { const W = WHO.filter((w) => s.sg.as[w] === `${t.n}.${i}`); return W.reduce((a, w) => a + skill(s, w, CRISIS[t.id].f[i][1]), 0) + (W.length > 1 && perk(s, "duo") ? 1 : 0); }
export const count = (s, key) => WHO.filter((w) => s.sg.as[w] === key).length;
export function send(s, w, key) { const cur = s.sg.as[w]; if (!key || cur === key) { delete s.sg.as[w]; return true; }
  if (WORK[key]) { if (!workv(s, w, key)) return false; for (const o of WHO) if (s.sg.as[o] === key) delete s.sg.as[o]; s.sg.as[w] = key; return true; }
  const [n, i] = key.split(".").map(Number), t = s.sg.th.find((x) => x.n === n); if (!t || !open(s, t) || count(s, key) >= 2 || !skill(s, w, CRISIS[t.id].f[i][1])) return false; s.sg.as[w] = key; return true; }
export const price = (s, t, i) => Math.round((8 + 4 * t.buy[i]) * (perk(s, "fund") ? 0.7 : 1));
export function buy(s, t, i) { const c = price(s, t, i); if (!open(s, t) || t.buy[i] >= MAXBUY || s.gold < c) return false; s.gold -= c; t.buy[i]++; t.have[i]++; return true; }
export function give(s, t) { const C = CRISIS[t.id]; if (!C.give || !open(s, t)) return false; C.give[2](s); s.sg.given++; s.sg.th = s.sg.th.filter((x) => x !== t); for (const w of WHO) if (s.sg.as[w]?.startsWith(t.n + ".")) delete s.sg.as[w]; s.log.push({ q: s.q, th: null, t: C.n, o: C.give[0], cr: "give" }); if (s.gold < -45) s.end = "broke"; return true; }
/** 이대로 계절을 넘기면 무슨 일이 생기는가 */
export function forecast(s) { let out = 0; const hit = []; for (const t of s.sg.th) if (t.on === s.q) CRISIS[t.id].f.forEach((f, i) => { if (t.have[i] + sent(s, t, i) < need(s, t, i).v) { out += t.id === "b3" ? 2 : 1; hit.push([CRISIS[t.id].n, f[0], f[3]]); } }); return { out, hit }; }

/** 새 위기를 고른다. 형편이 나쁜 쪽이 먼저 터지고, 크게 다친 뒤에는 한숨 돌린다 */
function reveal(s) {
  const g = s.sg; for (const id of ["b1", "b2"]) { const C = CRISIS[id]; if (s.q === C.on - C.see + 1 && !g.seen.includes(id)) { g.seen.push(id); add(s, id, C.on); } }
  if (s.q < g.next || s.q > FINAL - 2) return; const act = g.th.filter((t) => !CRISIS[t.id].boss); if (act.length >= (s.q < 6 ? 1 : s.q < 13 ? 2 : 3)) { g.next = s.q + 1; return; }
  const L = Object.keys(CRISIS).filter((k) => !CRISIS[k].boss && !act.some((t) => t.id === k) && !g.seen.slice(-3).includes(k)), W = L.map((k) => CRISIS[k].w(s) / (1 + 0.5 * g.seen.filter((x) => x === k).length)); let r = rnd(s) * W.reduce((a, b) => a + b, 0), k = 0; while ((r -= W[k]) > 0 && k < L.length - 1) k++;
  const id = L[k], eta = Math.min(FINAL - 1 - s.q, 2 + (rnd(s) < 0.45 ? 1 : 0) + (has(s, "tele") ? 1 : 0) + (perk(s, "watch") ? 1 : 0)); g.seen.push(id); add(s, id, s.q + eta - 0);
  g.next = s.q + [2, 1, 2, 1, 1, 2][(g.seen.length + (s.seed % 6)) % 6] + (LEVEL[g.lv][4] && g.seen.length % 2 ? 1 : 0) + (g.L <= 2 ? 1 : 0) + (s.q - g.lostQ < 2 ? 1 : 0) + (s.q < 5 ? 1 : 0);
}
/** 계절을 넘긴다: 보낸 사람 → 위기 결판 → 경제 → 새 소식 */
export function pass(s) {
  if (s.pend || s.end || s.sg.offer) return false; const g = s.sg; g.res = []; g.did = [];
  const base = {}; for (const t of g.th) CRISIS[t.id].f.forEach((f, i) => { const v = sent(s, t, i); if (v) base[`${t.n}.${i}`] = v; });
  for (const w of WHO) { const k = g.as[w]; if (WORK[k]) { const v = workv(s, w, k); WORK[k].go(s, v); g.did.push([w, k, v]); } }
  for (const t of g.th) t.have = t.have.map((v, i) => v + (base[`${t.n}.${i}`] ?? 0));
  const land = g.th.filter((t) => t.on === s.q), N = land.map((t) => CRISIS[t.id].f.map((f, i) => need(s, t, i).v));
  for (const w of WHO) { const k = g.as[w]; if (!k) g.tired[w] = 0; else if (!WORK[k]) g.tired[w] = Math.min(2, g.tired[w] + 1); } g.as = {};
  land.forEach((t, x) => { const C = CRISIS[t.id], R = C.f.map((f, i) => ({ n: f[0], k: f[1], have: t.have[i], need: N[x][i], ok: t.have[i] >= N[x][i], hit: f[3] })), bad = R.filter((r) => !r.ok).length;
    C.f.forEach((f, i) => { if (!R[i].ok) f[4](s); }); const cost = bad * (t.id === "b3" ? 2 : 1); g.L = Math.max(0, g.L - cost); if (bad) { g.lostQ = s.q; g.broke += bad; } g.held += R.length - bad; if (bad === 0 && C.boss) { g.L = Math.min(MAXL, g.L + 1); mark(s, "stood" + C.boss); }
    if (C.boss === 3) s.m.final = bad; const o = bad === 0 ? "모두 막아 냈다" : bad === R.length ? "막지 못했다" : `${R.filter((r) => !r.ok).map((r) => r.n).join(", ")} 쪽이 뚫렸다`; s.log.push({ q: s.q, th: null, t: C.n, o, cr: bad ? "lost" : "held" }); g.res.push({ id: t.id, R, bad, cost, L: g.L });
    if (!bad && C.boss !== 3) { if (C.boss || ++g.merit % 2 === 0) offer(s); } });
  g.th = g.th.filter((t) => t.on !== s.q);
  if (s.gold < -45) s.end = "broke"; if (g.L <= 0) s.end = "dark"; if (s.end) { s.pend = null; return true; }
  S.tick(s); if (!s.end) reveal(s); return true;
}
function offer(s) { const P = Object.keys(PERK).filter((k) => (k === "lamp" ? s.sg.L < MAXL : k === "purse" ? true : !s.sg.perk.includes(k))), o = []; while (o.length < 3 && P.length) o.push(P.splice(Math.floor(rnd(s) * P.length), 1)[0]); (s.sg.offer ??= []).push(o); }
export function take(s, k) { const o = s.sg.offer?.[0]; if (!o?.includes(k)) return false; if (k === "lamp") s.sg.L = Math.min(MAXL, s.sg.L + 1); else if (k === "purse") s.gold += 30; else s.sg.perk.push(k); s.sg.offer.shift(); if (!s.sg.offer.length) s.sg.offer = null; return true; }
