// 개항: 제물포 1883~1889. 화면을 전혀 모르는 규칙 모듈이라 봇으로 수백 판을 돌려 볼 수 있다.
// 돈 단위는 '천 원'. 수치는 모두 게임을 위해 정한 값이다.
import { MORE } from "./events.js";
export const TURNS = 26;
export const SEASON = ["봄", "여름", "가을", "겨울"];
export const when = (q) => { const a = q + 1; return { y: 1883 + Math.floor(a / 4), s: a % 4 }; };
export const label = (q) => { const w = when(q); return `${w.y}년 ${SEASON[w.s]}`; };

export const BUILD = {
  pier: { n: "잔교", cost: 34, d: "썰물에도 거룻배가 짐을 내립니다. 드나드는 배가 크게 늡니다." },
  wh: { n: "창고", cost: 30, d: "짐을 재워 둘 자리가 생겨 큰 배가 들릅니다." },
  light: { n: "등대", cost: 28, d: "암초 사고를 막고 밤배를 받습니다." },
  tele: { n: "전신", cost: 40, d: "한성과 상하이의 쌀값을 그날 압니다." },
  gran: { n: "곡물 창고", cost: 26, d: "쌀값이 뛸 때 풀 쌀을 쌓아 둡니다." },
  school: { n: "세관 학교", cost: 24, d: "우리 손으로 장부를 적습니다. 새는 세금이 줄어듭니다." },
  guild: { n: "객주 상회소", cost: 32, d: "객주가 한 목소리로 값을 부릅니다." },
};
export const TARIFF = [0.05, 0.08, 0.1];
export const RICE = ["막음", "한도", "자유"];
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

export function create(seed = 1) {
  const taste = Array.from({ length: 12 }, (_, i) => { let v = Math.imul(seed + i * 977, 2654435761) >>> 0; v ^= v >>> 13; return ((Math.imul(v, 1597334677) >>> 0) / 4294967296); }); // 판마다 자주 나오는 이야기가 다르다
  return { q: 0, seed, taste, r: (seed * 2654435761) >>> 0, gold: 64, debt: 0, trade: 18, price: 100, infl: 0, folk: 58, guild: 48, foreign: 26,
    tariff: 1, rice: 1, collect: 0.7, harvest: 0, gap: 4, grp: { farm: 58, dock: 57, town: 59 }, pop: 34, clean: 62, order: 58, know: 22, smug: 30, lord: 34, stir: 2, trust: 50, owe: 24, hide: 0, p0: 100, prev: null, cause: {}, echo: null, by: {}, run: 0, at: {}, b: {}, m: {}, done: {}, log: [], hist: [], pend: null, end: null, last: {} };
}
export const rnd = (s) => { s.r = (Math.imul(s.r ^ (s.r >>> 15), 2246822519) + 374761393) >>> 0; return s.r / 4294967296; };
export const mark = (s, k) => { if (s.m[k] === undefined) s.m[k] = s.q; };
const since = (s, k) => (s.m[k] === undefined ? -1 : s.q - s.m[k]);
const sumFolk = (s) => { for (const g in s.grp) s.grp[g] = clamp(s.grp[g]); s.folk = 0.4 * s.grp.farm + 0.3 * s.grp.dock + 0.3 * s.grp.town; };
export const put = (s, o) => { for (const k in o) { if (k === "folk") { for (const g in s.grp) s.grp[g] += o.folk; sumFolk(s); continue; } s[k] += o[k]; if (["folk", "guild", "foreign", "clean", "order", "know", "smug", "lord", "stir", "trust", "owe", "hide"].includes(k)) s[k] = clamp(s[k]); } s.infl = Math.max(0, s.infl); s.debt = Math.max(0, s.debt); };
const raise = (s, id) => { s.b[id] = s.q; mark(s, "b_" + id); };

// ---------- 사건 ----------
// th 실마리, who 말하는 사람, at 카메라가 볼 곳, if 조건, why 원인(앞선 선택과 지금 수치), opt 선택지
export const THREADS = { rice: "쌀", folk: "사람", coin: "돈", gate: "세관", land: "조계" };
const CORE = [
  { id: "open", th: "gate", who: "seo", at: "customs", if: (s) => s.q >= 0, t: "세관 문을 여는 날",
    x: "갯벌 끝에 하얀 건물이 섰습니다. 배가 들어오면 세금을 매겨야 하는데, 조선에는 아직 그 일을 해 본 사람이 없습니다.", why: () => [],
    opt: [
      { t: "청이 보낸 서양인에게 맡긴다", h: "세금이 잘 걷힙니다. 장부는 남의 손에 있습니다.", go: (s) => { s.collect = 0.88; put(s, { foreign: 8 }); mark(s, "hired"); } },
      { t: "통역 서진에게 맡긴다", h: "처음엔 새는 돈이 많습니다. 장부는 우리 글로 남습니다.", go: (s) => { s.collect = 0.64; put(s, { guild: 5, foreign: -3 }); mark(s, "clerk"); } },
      { t: "일본 은행에 수납을 맡긴다", h: "은행이 세관 안에 자리를 잡습니다.", go: (s) => { s.collect = 0.92; put(s, { gold: 40, foreign: 14 }); mark(s, "bank"); } }] },
  { id: "rice1", th: "rice", who: "moon", at: "pier", if: (s) => s.q >= 1, t: "쌀을 사러 온 배",
    x: "기선 한 척이 빈 배로 들어왔습니다. 싣고 갈 것은 쌀입니다. 값을 후하게 부른다고 합니다.", why: () => [],
    opt: [
      { t: "사 가는 대로 둔다", h: "배가 늘고 세금이 늡니다. 쌀값도 따라 오릅니다.", go: (s) => { s.rice = 2; mark(s, "rice_open"); put(s, { gold: 10 }); } },
      { t: "배마다 한도를 둔다", h: "느리지만 쌀값이 덜 흔들립니다.", go: (s) => { s.rice = 1; mark(s, "rice_cap"); } },
      { t: "객주를 거쳐야만 사게 한다", h: "객주가 힘을 얻습니다. 모리상회는 이 일을 기억합니다.", go: (s) => { s.rice = 1; mark(s, "rice_guild"); put(s, { guild: 12, foreign: -3 }); } }] },
  { id: "coin1", th: "coin", who: "seo", at: "customs", if: (s) => s.q >= 2, t: "다섯 푼짜리 새 동전",
    x: "한성에서 새 동전이 내려왔습니다. 쇠는 두 푼어치인데 다섯 푼으로 쓰라고 합니다. 이 항구에서도 찍을 수 있습니다.", why: () => [],
    opt: [
      { t: "넉넉히 찍는다", h: "장터가 언제까지 받아 줄지는 모릅니다.", go: (s) => { put(s, { gold: 70, infl: 42 }); mark(s, "coin_big"); } },
      { t: "급한 만큼만 찍는다", h: "급한 불만 끕니다.", go: (s) => { put(s, { gold: 30, infl: 20 }); mark(s, "coin_small"); } },
      { t: "찍지 않는다", h: "객주들이 안심합니다.", go: (s) => { put(s, { gold: -8, guild: 7 }); mark(s, "coin_no"); } }] },
  { id: "land1", th: "land", who: "mori", at: "hill", if: (s) => s.q >= 4, t: "언덕에 박힌 말뚝",
    x: "외국 상인들이 언덕 위까지 말뚝을 박았습니다. 여기부터는 자기네 순사가 돌겠다고 합니다.",
    why: (s) => [s.m.bank !== undefined && "세관 수납을 일본 은행에 맡겼다", s.m.rice_guild !== undefined && "쌀을 객주에게만 팔게 해 모리상회가 땅으로 눈을 돌렸다"],
    opt: [
      { t: "부르는 만큼 내준다", h: "언덕이 조계가 됩니다.", go: (s) => { put(s, { gold: 34, foreign: 11 }); mark(s, "land_wide"); } },
      { t: "언덕 아래까지만", h: "조계가 부둣가에 머뭅니다.", go: (s) => { put(s, { gold: 10, foreign: 3 }); mark(s, "land_low"); } },
      { t: "필지마다 경매에 부친다", h: "장부를 아는 사람이 있어야 합니다.", need: (s) => s.m.clerk !== undefined || s.b.school !== undefined, nt: "서진을 세관장으로 뽑았거나 세관 학교가 있어야 합니다", go: (s) => { put(s, { gold: 22, foreign: 2, guild: 4 }); mark(s, "land_auction"); } }] },
  { id: "coup", th: "gate", who: "seo", at: "sea", pri: 9, if: (s) => s.q >= 6, t: "한성에서 올라온 불빛",
    x: "우정국 잔치에서 칼부림이 났습니다. 사흘 만에 뒤집힌 조정이 다시 뒤집혔고, 도망친 사람들이 항구로 내려옵니다.", why: () => [],
    opt: [
      { t: "문을 닫고 배를 묶는다", h: "한 철 장사를 접습니다. 거리는 조용합니다.", go: (s) => { s.trade *= 0.62; put(s, { folk: 5 }); mark(s, "shut"); } },
      { t: "배를 띄워 내보낸다", h: "어느 나라 배에 태웠는지 말이 돕니다.", go: (s) => { put(s, { gold: 12, foreign: 6 }); mark(s, "ferry"); } },
      { t: "장부부터 숨긴다", h: "언젠가 꺼내 보일 날이 있을지 모릅니다.", go: (s) => { put(s, { gold: -6 }); mark(s, "ledger"); } }] },
  { id: "wreck", th: "gate", who: "mori", at: "reef", if: (s) => s.b.light === undefined && s.q >= 5 && s.trade > 22, t: "암초에 걸린 기선",
    x: "안개 낀 새벽, 모리상회의 배가 암초에 올라앉았습니다. 물길을 알리는 불이 없었습니다.", why: () => ["등대를 짓지 않은 채 배가 늘었다"], on: (s) => mark(s, "wrecked"),
    opt: [
      { t: "짐값을 물어 준다", h: "모리상회와 탈 없이 끝냅니다.", go: (s) => put(s, { gold: -28 }) },
      { t: "건진 짐을 팔아 치운다", h: "모리상회가 청구서를 보관합니다.", go: (s) => { put(s, { gold: 12, foreign: 8, folk: 3 }); mark(s, "salvage"); } },
      { t: "그 자리에 등대를 세운다", h: "등대를 얻습니다.", go: (s) => { put(s, { gold: -34, foreign: -2 }); raise(s, "light"); } }] },
  { id: "rice2", th: "rice", who: "moon", at: "market", if: (s) => s.price > 121 && s.q >= 4, t: "쌀값이 뜁니다",
    x: "장터에서 쌀 한 되를 두고 실랑이가 벌어집니다. 문 행수가 지난해 값을 적은 종이를 들고 왔습니다.",
    why: (s) => [s.m.rice_open !== undefined && "쌀을 사 가는 대로 두었다", s.m.coin_big !== undefined && "새 동전을 넉넉히 찍었다", s.m.coin_small !== undefined && "새 동전이 풀렸다", `쌀값이 ${Math.round(s.price)}까지 올랐다`],
    opt: [
      { t: "곡물을 풀어 값을 누른다", h: "곡물 창고가 있으면 훨씬 싸게 풉니다.", go: (s) => { put(s, { gold: s.b.gran !== undefined ? -8 : -24, folk: 7 }); s.price -= 17; mark(s, "relief"); } },
      { t: "쌀 싣는 한도를 줄인다", h: "쌀 수출이 한 단계 내려갑니다.", go: (s) => { s.rice = Math.max(0, s.rice - 1); put(s, { foreign: 2, guild: -2 }); mark(s, "rice_cut"); } },
      { t: "장마 탓이라고 방을 붙인다", h: "돈은 들지 않습니다.", go: (s) => { put(s, { folk: -9 }); mark(s, "blame"); } }] },
  { id: "coin2", th: "coin", who: "moon", at: "market", if: (s) => s.infl > 11 && (since(s, "coin_big") >= 3 || since(s, "coin_small") >= 3), t: "동전을 받지 않는 장터",
    x: "새 동전을 내밀면 장사꾼들이 고개를 젓습니다. 옛 동전은 항아리 속으로 들어가고 있습니다.",
    why: (s) => [s.m.coin_big !== undefined ? "새 동전을 넉넉히 찍었다" : "새 동전을 찍었다"],
    opt: [
      { t: "세관이 먼저 받는다", h: "사람들이 다시 씁니다. 걷은 세금의 값이 떨어집니다.", go: (s) => { s.collect -= 0.12; put(s, { guild: 7, folk: 6, infl: -6 }); mark(s, "coin_accept"); } },
      { t: "세금은 옛 동전으로만", h: "거리의 원망을 삽니다.", go: (s) => { put(s, { gold: 16, folk: -9, guild: -9 }); mark(s, "coin_double"); } },
      { t: "거둬들여 녹인다", h: "물가가 가라앉습니다.", go: (s) => { put(s, { gold: -34, infl: -26, folk: 5 }); mark(s, "coin_melt"); } }] },
  { id: "loan1", th: "gate", who: "mori", at: "customs", if: (s) => s.q >= 5 && (s.gold < 16 || s.q >= 10), t: "모리 지배인의 봉투",
    x: "봉투 안에는 차관 계약서가 들어 있습니다. 숫자는 넉넉하고, 담보 칸에는 세관이라고 적혀 있습니다.",
    why: (s) => [s.gold < 16 && `국고가 ${Math.round(s.gold)}까지 내려갔다`, s.m.coin_melt !== undefined && "동전을 거둬들이느라 국고를 썼다", s.m.salvage !== undefined && "난파선의 짐을 팔아 모리상회에 빚을 졌다"],
    opt: [
      { t: "세관을 담보로 빌린다", h: "담보 칸에 세관이 적힙니다.", go: (s) => { put(s, { gold: 110, debt: 110, foreign: 10 }); mark(s, "pledged"); mark(s, "loan"); } },
      { t: "객주들에게 빌린다", h: "이자는 그들의 발언권입니다.", need: (s) => s.guild >= 45, nt: "객주의 힘이 45 이상이어야 합니다", go: (s) => { put(s, { gold: 45, debt: 45, guild: 6 }); mark(s, "loan_guild"); mark(s, "loan"); } },
      { t: "봉투를 돌려보낸다", h: "가진 돈으로 버팁니다.", go: (s) => { put(s, { foreign: -3 }); mark(s, "loan_no"); } }] },
  { id: "tele", th: "land", who: "seo", at: "hill", if: (s) => s.q >= 9 && s.b.tele === undefined, t: "전신줄은 누구 돈으로",
    x: "한성까지 전신줄을 놓자는 말이 나왔습니다. 청나라가 돈과 기술자를 함께 보내겠다고 합니다.", why: (s) => [s.m.hired !== undefined && "청이 보낸 세관장이 다리를 놓았다", s.m.coup !== undefined && "정변 소식이 이틀 늦게 닿았다"],
    opt: [
      { t: "청의 차관으로 놓는다", h: "전신을 얻습니다. 전보는 청의 관리가 봅니다.", go: (s) => { put(s, { debt: 22, foreign: 9 }); raise(s, "tele"); mark(s, "tele_qing"); } },
      { t: "우리 돈으로 놓는다", h: "전신을 얻습니다.", need: (s) => s.gold >= 40, nt: "국고가 40 이상이어야 합니다", go: (s) => { put(s, { gold: -40, foreign: -5 }); raise(s, "tele"); mark(s, "tele_own"); } },
      { t: "미룬다", h: "한성 소식은 계속 이틀 늦게 옵니다.", go: (s) => mark(s, "tele_late") }] },
  { id: "strike", th: "coin", who: "moon", at: "market", if: (s) => s.q >= 6 && s.guild < 36, t: "문을 닫은 장터",
    x: "아침이 되어도 덧문이 열리지 않습니다. 객주들이 한날한시에 장사를 접었습니다.", on: (s) => { s.m.strike_on = s.q; },
    why: (s) => [s.m.coin_double !== undefined && "세금을 옛 동전으로만 받았다", s.m.rice_open !== undefined && "외국 상인이 산지에서 쌀을 바로 샀다", s.foreign > 50 && "조계 상점이 객주의 자리를 차지했다"],
    opt: [
      { t: "관세를 낮춰 달랜다", h: "세율이 가장 낮아집니다.", go: (s) => { s.tariff = 0; put(s, { guild: 14 }); mark(s, "cut_tax"); } },
      { t: "군졸을 보낸다", h: "문은 열립니다.", go: (s) => { put(s, { folk: -13, guild: -5 }); mark(s, "force"); } },
      { t: "상회소를 인정한다", h: "객주 상회소를 얻습니다.", go: (s) => { put(s, { gold: -22, guild: 18, foreign: -5 }); raise(s, "guild"); } }] },
  { id: "book", th: "gate", who: "seo", at: "customs", if: (s) => s.q >= 8 && (s.b.school !== undefined ? since(s, "b_school") >= 3 : s.m.clerk !== undefined && s.q >= 12), t: "서진의 두 번째 장부",
    x: "서진이 밤새 맞춰 본 장부를 내밉니다. 모리상회가 적어 낸 짐과 실제로 내린 짐이 다릅니다. 두 해 치입니다.",
    why: (s) => [s.b.school !== undefined && "세관 학교에서 장부를 배운 사람이 나왔다", s.m.clerk !== undefined && "세관을 서진에게 맡겼다"],
    opt: [
      { t: "장부를 펼쳐 보인다", h: "장부가 서진의 이름으로 남습니다.", go: (s) => { put(s, { gold: 34, foreign: -9 }); s.collect += 0.06; mark(s, "exposed"); } },
      { t: "조용히 값을 치르게 한다", h: "서진이 당신을 다시 봅니다.", go: (s) => { put(s, { gold: 52, folk: -4 }); s.collect -= 0.05; mark(s, "hush"); } },
      { t: "때를 기다린다", h: "장부를 금고에 넣어 둡니다.", go: (s) => { put(s, { foreign: 3 }); mark(s, "ledger"); } }] },
  { id: "due", pri: 5, th: "gate", who: "mori", at: "customs", if: (s) => s.debt > 60 && since(s, "loan") >= 4, t: "이자 날",
    x: "모리 지배인이 이번에는 봉투 없이 왔습니다. 계약서의 담보 칸을 손가락으로 짚습니다.",
    why: (s) => [s.m.pledged !== undefined ? "세관을 담보로 빌렸다" : "객주에게 빌렸다", s.m.tele_qing !== undefined && "전신을 차관으로 놓았다"],
    opt: [
      { t: "제때 갚는다", h: "담보 칸의 숫자가 작아집니다.", go: (s) => { put(s, { gold: -42, debt: -45, foreign: -3 }); mark(s, "paid"); } },
      { t: "빌려서 갚는다", h: "다음 이자는 더 무겁습니다.", go: (s) => { put(s, { gold: 20, debt: 45, foreign: 8 }); mark(s, "roll"); } },
      { t: "수납 창구를 넘긴다", h: "빚이 없어집니다. 세금의 절반이 바로 은행으로 갑니다.", go: (s) => { s.debt = 0; s.collect *= 0.55; put(s, { foreign: 18 }); mark(s, "handed"); } }] },
  { id: "ship", th: "land", who: "moon", at: "pier", if: (s) => s.q >= 11 && s.guild >= 62 && s.trade >= 34, t: "객주들이 배를 삽니다",
    x: "문 행수가 중고 기선 한 척의 그림을 펼칩니다. 삯을 남에게 주지 말자고 합니다. 돈이 조금 모자랍니다.",
    why: (s) => [s.b.guild !== undefined && "객주 상회소가 돈을 모았다", s.m.rice_guild !== undefined && "쌀을 객주를 거쳐 팔게 했다", s.m.coin_no !== undefined && "새 동전을 찍지 않아 객주의 돈이 상하지 않았다"],
    opt: [
      { t: "모자란 돈을 보탠다", h: "조선 배가 항로에 나섭니다.", need: (s) => s.gold >= 44, nt: "국고가 44 이상이어야 합니다", go: (s) => { put(s, { gold: -44, guild: 10, foreign: -11, folk: 5 }); mark(s, "ownship"); } },
      { t: "관세만 깎아 준다", h: "배는 내년으로 미뤄집니다.", go: (s) => { put(s, { guild: 4 }); mark(s, "ship_late"); } }] },
  { id: "dry", th: "rice", who: "moon", at: "market", pri: 9, if: (s) => s.q >= world(s).dry && (s.q + 1) % 4 === 2, t: "비가 오지 않은 여름", on: (s) => { s.harvest = 34; s.price += 12; },
    x: "논바닥이 갈라졌습니다. 가을 쌀이 절반이라는 소식이 돌자, 외국 상인들이 먼저 산지로 사람을 보냈습니다.",
    why: (s) => [s.rice === 2 && "쌀 수출이 자유로워 남은 쌀이 적다", s.b.gran === undefined ? "곡물 창고를 짓지 않았다" : "곡물 창고에 쌀이 조금 있다"],
    opt: [
      { t: "바깥 쌀을 사들인다", h: "전신이 있으면 싼값을 찾아 삽니다.", go: (s) => { put(s, { gold: s.b.tele !== undefined ? -22 : -38, foreign: 3, folk: 6 }); s.harvest -= 18; mark(s, "import"); } },
      { t: "곡물 창고를 연다", h: "쌓아 둔 쌀을 풉니다.", need: (s) => s.b.gran !== undefined, nt: "곡물 창고가 있어야 합니다", go: (s) => { put(s, { folk: 13 }); s.harvest -= 20; mark(s, "gran_open"); } },
      { t: "각자 넘기게 둔다", h: "돈은 들지 않습니다.", go: (s) => { put(s, { folk: -12 }); mark(s, "dry_ignored"); } }] },
  { id: "ban", th: "rice", who: "moon", at: "pier", if: (s) => s.done.dry !== undefined && s.price > 124 && s.rice > 0, t: "쌀을 막아 달라는 사람들",
    x: "부두에 가마니가 산처럼 쌓였는데 거리에서는 죽을 끓입니다. 통상장정에는 곡식을 막으려면 한 달 전에 알려야 한다고 적혀 있습니다.",
    why: (s) => ["흉년이 들었다", s.m.rice_open !== undefined && "쌀을 사 가는 대로 두었다", s.m.dry_ignored !== undefined && "흉년을 각자 넘기게 두었다"],
    opt: [
      { t: "오늘 밤부터 막는다", h: "쌀이 항구에 남습니다. 한 달은 기다리지 않습니다.", go: (s) => { s.rice = 0; put(s, { folk: 15 }); mark(s, "ban_now"); } },
      { t: "한 달 뒤부터라고 알린다", h: "장정대로 합니다. 그 한 달이 문제입니다.", go: (s) => { put(s, { folk: 3 }); s.price += 9; mark(s, "ban_notice"); } },
      { t: "막지 않는다", h: "세금은 계속 들어옵니다.", go: (s) => { put(s, { folk: -16, gold: 14 }); mark(s, "ban_no"); } }] },
  { id: "rush", pri: 5, th: "rice", who: "seo", at: "pier", if: (s) => since(s, "ban_notice") >= 1, t: "한 달 동안의 사재기",
    x: "알리자마자 배가 두 배로 들어왔습니다. 금지가 시작되기 전에 실어 내려는 배들입니다.", why: () => ["한 달 뒤부터 막는다고 알렸다"], on: (s) => { s.rice = 0; },
    opt: [
      { t: "짐을 하나하나 검사한다", h: "느려진 만큼 쌀이 남습니다.", go: (s) => { put(s, { gold: -8, folk: 6 }); s.price -= 14; mark(s, "inspect"); } },
      { t: "나가는 쌀에 세금을 더 물린다", h: "외국 상인들이 항의합니다.", go: (s) => { put(s, { gold: 26, foreign: 5 }); mark(s, "surtax"); } }] },
  { id: "claim", pri: 5, th: "rice", who: "mori", at: "customs", if: (s) => since(s, "ban_now") >= 2, t: "배상 청구서",
    x: "막힌 쌀의 값에 이자를 붙인 청구서가 왔습니다. 한 달 전에 알리지 않았으니 장정을 어겼다는 것입니다.",
    why: (s) => ["알리지 않고 쌀을 막았다", s.m.salvage !== undefined && "난파선 짐값까지 함께 적혀 있다"],
    opt: [
      { t: "모두 갚는다", h: "청구서를 돌려보냅니다.", go: (s) => { put(s, { gold: s.m.salvage !== undefined ? -70 : -56, foreign: 3 }); mark(s, "claim_paid"); } },
      { t: "숨겨 둔 장부를 꺼낸다", h: "모리상회가 속인 세금과 맞바꿉니다.", need: (s) => s.m.ledger !== undefined || s.m.exposed !== undefined, nt: "정변 때 장부를 지켰거나 서진의 장부가 있어야 합니다", go: (s) => { put(s, { gold: -10, foreign: -9, guild: 5 }); mark(s, "claim_won"); } },
      { t: "갚지 않는다", h: "군함이 외항에 들어옵니다.", go: (s) => { s.trade *= 0.74; put(s, { foreign: 13, folk: 5 }); mark(s, "gunboat"); } }] },
  { id: "riot", th: "rice", who: "moon", at: "customs", pri: 9, if: (s) => s.q >= 5 && (s.stir > 46 || s.folk < 24), t: "세관 앞의 횃불",
    x: "해가 지자 횃불이 언덕을 내려왔습니다. 맨 앞에 선 사람들은 어제까지 부두에서 짐을 지던 이들입니다.",
    why: (s) => [s.m.blame !== undefined && "쌀값을 장마 탓으로 돌렸다", s.m.force !== undefined && "장터에 군졸을 보냈다", s.m.ban_no !== undefined && "흉년에 쌀을 막지 않았다", s.m.coin_double !== undefined && "세금을 옛 동전으로만 받았다", `민심이 ${Math.round(s.folk)}까지 떨어졌다`],
    opt: [
      { t: "쌀을 풀고 이야기를 듣는다", h: "오늘 밤은 길어집니다.", go: (s) => { put(s, { gold: -30, folk: 21, stir: -60 }); s.price -= 10; mark(s, "heard"); } },
      { t: "문을 걸어 잠근다", h: "배가 돌아갑니다.", go: (s) => { s.trade *= 0.66; put(s, { folk: 6, guild: -6, stir: -34 }); mark(s, "barred"); } },
      { t: "모리상회 창고를 열게 한다", h: "쌀은 나옵니다. 대가는 나중에 옵니다.", go: (s) => { put(s, { folk: 24, foreign: 11, stir: -70 }); s.price -= 14; mark(s, "seized"); } }] },
  { id: "key", th: "gate", who: "mori", at: "customs", if: (s) => s.q >= 10 && s.foreign > 63, t: "세관 열쇠",
    x: "각국 영사가 나란히 앉았습니다. 세관을 공동으로 관리하겠다고 합니다. 탁자 위에 열쇠를 올려놓으라는 뜻입니다.",
    why: (s) => [s.m.pledged !== undefined && "세관을 담보로 빌렸다", s.m.bank !== undefined && "수납을 일본 은행에 맡겼다", s.m.land_wide !== undefined && "언덕까지 조계로 내주었다", s.m.tele_qing !== undefined && "전신을 청의 돈으로 놓았다", s.m.gunboat !== undefined && "배상을 거절해 군함이 들어왔다"],
    opt: [
      { t: "열쇠를 내려놓는다", h: "오늘부터 문은 그쪽이 엽니다.", go: (s) => { put(s, { gold: 80, foreign: 14 }); s.collect *= 0.5; mark(s, "handed"); } },
      { t: "객주와 함께 버틴다", h: "객주가 일제히 거래를 끊겠다고 나섭니다.", need: (s) => s.guild >= 55, nt: "객주의 힘이 55 이상이어야 합니다", go: (s) => { put(s, { foreign: -19, guild: 4 }); s.trade *= 0.85; mark(s, "held"); } },
      { t: "혼자 버틴다", h: "배가 끊깁니다.", go: (s) => { put(s, { foreign: -7, folk: -4 }); s.trade *= 0.55; mark(s, "held_alone"); } }] },
];
// ---------- 조건식과 효과식 읽기 ----------
const GRP = ["farm", "dock", "town"];
const get = (s, k) => (k === "sn" ? (s.q + 1) % 4 : GRP.includes(k) ? s.grp[k] : k === "collect" ? s.collect * 100 : s[k]);
const TITLE = {}; // 사건 제목과 선택지: 원인 설명에 쓴다
const SAY = { price: (s, up) => `쌀값이 ${Math.round(s.price)}까지 ${up ? "올랐다" : "내렸다"}`, clean: (s, up) => (up ? "거리가 깨끗해졌다" : "마을이 지저분해졌다"), order: (s, up) => (up ? "거리가 안정됐다" : "치안이 나빠졌다"), smug: (s, up) => up && "밀수가 늘었다", know: (s, up) => up && "글과 셈을 아는 사람이 늘었다", pop: (s, up) => up && "사람이 몰려들었다", infl: (s, up) => up && "새 동전 값이 떨어지고 있다", harvest: (s, up) => up && "흉년이 들었다", foreign: (s, up) => up && s.foreign > 34 && `외세의 몫이 ${Math.round(s.foreign)}이 됐다`, guild: (s, up) => (up ? s.guild > 52 && "객주의 힘이 커졌다" : "객주의 힘이 약해졌다"), trade: (s, up) => up && s.trade > 34 && "드나드는 배가 늘었다", farm: (s, up) => !up && "농민의 형편이 나빠졌다", dock: (s, up) => !up && "부두 일꾼의 형편이 나빠졌다", town: (s, up) => !up && "장터 사람의 형편이 나빠졌다", folk: (s, up) => !up && "민심이 떨어졌다", gold: (s, up) => (up ? "국고에 여유가 생겼다" : "국고가 비어 간다"), debt: (s, up) => up && "빚이 남아 있다", tariff: (s, up, v) => (s.tariff === 2 ? "관세를 가장 높게 매겼다" : s.tariff === 0 ? "관세를 가장 낮게 매겼다" : ""), rice: (s) => (s.rice === 2 ? "쌀 수출을 풀었다" : s.rice === 0 ? "쌀 수출을 막았다" : "") };
function parse(src) {
  return src.split(" ").filter(Boolean).map((w) => {
    let m;
    if ((m = w.match(/^(!?)b\.(\w+)$/))) return { ok: (s) => (s.b[m[2]] !== undefined) !== !!m[1], why: () => (m[1] ? `${BUILD[m[2]].n} 없이 지냈다` : `${BUILD[m[2]].n}${josa(BUILD[m[2]].n)} 세웠다`), core: !m[1] };
    if ((m = w.match(/^(!?)m\.(\w+)$/))) return { ok: (s) => (s.m[m[2]] !== undefined && s.m[m[2]] < s.q) !== !!m[1], why: () => null };
    if ((m = w.match(/^@(\w+?)(?::(\d))?(?:\+(\d+))?$/))) return { ok: (s) => s.done[m[1]] !== undefined && (m[2] === undefined || s.done[m[1]] === +m[2]) && s.q - (s.at[m[1]] ?? 99) >= +(m[3] ?? 2), why: (s) => { const t = TITLE[m[1]]; return t && `「${t.t}」에서 '${t.o[s.done[m[1]]]}'${/[가-힣]$/.test(t.o[s.done[m[1]]]) ? "" : ""} 쪽을 골랐다`; }, core: true, link: m[1], pick: m[2] !== undefined };
    m = w.match(/^(\w+)(>=|<|>|=)(\d+)$/); if (!m) throw new Error("조건 " + w); const v = +m[3];
    return { ok: (s) => { const x = get(s, m[1]); return m[2] === ">" ? x > v : m[2] === "<" ? x < v : m[2] === "=" ? x === v : x >= v; }, why: (s) => { const up = m[2][0] === ">", t = SAY[m[1]]?.(s, up, v); return t ? since2(s, m[1], up) + t : null; }, core: !["q", "sn"].includes(m[1]), vars: m[1] };
  });
}
function effect(src) {
  const L = src.split(" ").filter(Boolean).map((w) => { const m = w.match(/^([a-z]+)([+-]\d+)$/); if (m) return [m[1], +m[2]]; const n = w.match(/^([bm])\.(\w+)$/); if (!n) throw new Error("효과 " + w); return [n[1] + ".", n[2]]; });
  return (s) => { for (const [k, v] of L) { if (k === "b.") { if (s.b[v] === undefined) raise(s, v); } else if (k === "m.") { mark(s, v); if (v === "taxdown") s.tariff = Math.max(0, s.tariff - 1); } else if (GRP.includes(k)) { s.grp[k] += v; sumFolk(s); } else if (k === "collect") s.collect = Math.min(1, Math.max(0.2, s.collect + v / 100)); else if (k === "trade") s.trade = Math.max(4, s.trade + v); else if (k === "gap") { s.gap += v; s.price += v * 0.7; } else put(s, { [k]: v }); } };
}
const NEED = { know: "글과 셈을 아는 사람이 더 있어야 합니다", guild: "객주의 힘이 더 커야 합니다", order: "거리가 더 안정돼야 합니다" };
const sys = MORE.map(([id, th, who, at, t, x, cond, opt]) => {
  const C = parse(cond); TITLE[id] = { t, o: opt.map((o) => o[0]) };
  return { id, th, who, at, t, x, src: cond, sys: true, cond: C, if: (s) => C.every((c) => c.ok(s)), why: (s) => { const m = cond.match(/(?:^| )m\.(\w+)/); const src = m && ORIGIN[m[1]]; const a = C.map((c) => c.why(s)); if (src && s.done[src] !== undefined && !cond.includes("@" + src)) a.unshift(`「${TITLE[src].t}」에서 '${TITLE[src].o[s.done[src]]}' 쪽을 골랐다`); return a; },
    opt: opt.map(([ot, h, fx, need]) => { const n = need && parse(need), key = need && need.match(/^[a-z]+/)?.[0]; return { t: ot, h, go: effect(fx), need: n && ((s) => n.every((c) => c.ok(s))), nt: need && (need.startsWith("@") ? `「${need.slice(1) === "kye" ? "지게꾼 계" : need.slice(1)}」가 먼저 있어야 합니다` : need.startsWith("b.") ? `${BUILD[need.slice(2)].n}${josa(BUILD[need.slice(2)].n) === "을" ? "이" : "가"} 있어야 합니다` : NEED[key]) }; }) };
});
const ORIGIN = {}; for (const e of MORE) for (const o of e[7]) for (const m of o[2].matchAll(/m\.(\w+)/g)) ORIGIN[m[1]] ??= e[0];
for (const e of CORE) TITLE[e.id] = { t: e.t, o: e.opt.map((o) => o.t) };
export const EVENTS = [...CORE, ...sys];
const BY = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
export const event = (id) => BY[id];
export const why = (s, e) => e.why(s).filter(Boolean);

// ---------- 플레이어가 아무 때나 하는 일 ----------
export const canBuild = (s, id) => s.b[id] === undefined && s.gold >= BUILD[id].cost && !s.end;
export function build(s, id) { if (!canBuild(s, id)) return false; s.gold -= BUILD[id].cost; raise(s, id); if (id === "guild") put(s, { guild: 8 }); s.log.push({ q: s.q, th: null, t: `${BUILD[id].n}을(를) 세웠다`.replace("을(를)", josa(BUILD[id].n)) }); return true; }
function josa(w) { return (w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "을" : "를"; }
const _j = (w) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "을" : "를");
export const setTariff = (s, i) => { s.tariff = i; };
export function setRice(s, i) { if (s.done.rice1 === undefined || s.m.ban_now !== undefined || s.done.rush !== undefined) return false; if (i === 2) mark(s, "rice_open"); s.rice = i; return true; }
export const repay = (s) => { const v = Math.min(20, s.debt, Math.floor(s.gold)); if (v <= 0) return false; s.gold -= v; s.debt -= v; return true; };

/** 들고 나는 돈(이번 계절 기준) */
export function flow(s) {
  const tax = s.trade * TARIFF[s.tariff] * 4.9 * Math.min(1, s.collect + (s.b.school !== undefined ? 0.14 : 0)) * (1 - Math.min(0.2, s.infl * 0.004)) * (1.08 - s.smug * 0.003) * (0.94 + s.trust * 0.0012);
  const keep = 4.6 + 0.85 * Object.keys(s.b).length, interest = s.debt * 0.035, levy = Math.max(0, s.gold - 85) * 0.075; // 돈이 쌓이면 한성이 먼저 안다
  return { tax, keep, interest, levy, net: tax - keep - interest - levy };
}
/** 배: 항구가 받을 수 있는 자리와 오려는 배 가운데 작은 쪽으로 간다 */
export function ships(s) {
  const has = (k) => (s.b[k] !== undefined ? 1 : 0);
  const room = [["갯벌과 거룻배", 24], ["잔교", 17 * has("pier")], ["창고", 14 * has("wh")], ["등대", 9 * has("light")], ["전신", 8 * has("tele")], ["객주 상회소", 5 * has("guild")], ["객주의 기선", s.m.ownship !== undefined ? 8 : 0]];
  const base = 26 + 1.7 * s.q, rice = [-6, 2, 11][s.rice], tax = -(base + rice) * 3 * (TARIFF[s.tariff] - 0.05), sum = base + rice + tax;
  const pull = [["해마다 느는 뱃길", base + world(s).sea], ["실어 갈 쌀", rice], ["관세 부담", tax], ["흉흉한 거리", s.folk < 30 ? -sum * 0.18 : 0], ["문 닫은 객주", s.guild < 30 ? -sum * 0.14 : 0], ["숨어 버린 좋은 돈", -s.hide * 0.12], ["믿고 맡기는 항구", (s.trust - 50) * 0.08]];
  const t = (a) => a.reduce((x, y) => x + y[1], 0); return { room, pull, cap: t(room), want: t(pull) };
}
/** 쌀값이 100에서 얼마나, 왜 벗어났는지 */
export const priceParts = (s) => [["배에 실려 나간 쌀", s.gap * 0.62 - 2], ["새 동전", s.infl * 0.72], ["흉년", s.harvest], ["곡물 창고", s.b.gran !== undefined ? -5 : 0], ["해마다 느는 입", s.q * 0.35]];
/** 이번 계절에 사람들과 상인, 외세의 몫을 움직이는 힘. 규칙과 화면 설명이 같은 목록을 쓴다 */
/** 한 사람 품삯으로 살 수 있는 쌀(1이 보통). 일감이 있을 확률을 곱한다 */
export const jobs = (s) => Math.min(1.25, (s.trade * 1.05 + 8) / Math.max(12, s.pop));
export const meal = (s) => jobs(s) * (100 / s.price) * (1 + (s.m.pact !== undefined ? 0.1 : 0));
export function forces(s) {
  const has = (k) => (s.b[k] !== undefined ? 1 : 0), m = (k) => (s.m[k] !== undefined ? 1 : 0), P = s.price, calm = (v, to) => ["시간이 흐르며 제자리로", (to - v) * 0.06];
  const unfair = (s) => (P > 114 && s.rice > 0 ? -Math.min(1.5, (P - 114) * 0.045 * s.rice) : 0); // 값보다 '실어 낸다'는 사실이 더 미움을 산다
  return {
    farm: [["가을에 판 쌀값이 좋다", Math.max(-1.1, Math.min(1.3, (P - 100) * 0.05)) * (1.25 - s.lord / 62)], ["봄에 되사 먹는 쌀이 비싸다", s.q % 4 === 3 || s.q % 4 === 0 ? Math.min(0, (106 - P) * 0.05) : 0], ["논이 지주에게 넘어간다", s.lord > 40 ? -(s.lord - 40) * 0.04 : 0], ["갚을 빚", s.owe > 32 ? -(s.owe - 32) * 0.022 : 0], ["쌀이 모자란데 배에 싣는다", unfair(s)], ["받은 동전 값이 떨어졌다", -s.infl * 0.035], ["그해 비와 볕", world(s).soil], ["논이 말랐다", -s.harvest * 0.09], calm(s.grp.farm, 57)],
    dock: [["일감 하나에 매달린 사람 수", (jobs(s) - 1) * 4.2], ["품삯으로 살 수 있는 쌀", (meal(s) - jobs(s)) * 7.5], ["쌀이 모자란데 배에 싣는다", unfair(s)], ["잔교 덕에 덜 다친다", 0.3 * has("pier")], ["갚을 빚", s.owe > 32 ? -(s.owe - 32) * 0.028 : 0], ["지게꾼 계가 돕는다", s.done.kye === 0 ? 0.6 : 0], ["병치레가 잦다", s.clean < 48 ? (s.clean - 48) * 0.05 : 0], calm(s.grp.dock, 55)],
    town: [["장터 쌀값", (110 - P) * 0.09], ["쌀이 모자란데 배에 싣는다", unfair(s)], ["새 동전을 꺼린다", -s.infl * 0.03], ["좋은 돈이 숨어 거래가 뜸하다", s.hide > 10 ? -(s.hide - 10) * 0.03 : 0], ["조계 상점에 손님을 뺏긴다", s.foreign > 50 ? -0.6 : 0], ["밤길이 무섭다", s.order < 46 ? (s.order - 46) * 0.05 : 0], calm(s.grp.town, 57)],
    guild: [["쌀 거래를 맡았다", s.rice === 1 ? 0.4 : 0], ["외국 상인이 산지에서 바로 산다", s.rice === 2 ? -0.7 : 0], ["실어 낼 쌀이 없다", s.rice === 0 ? -0.2 : 0], ["조계 상점이 자리를 차지했다", s.foreign > 52 ? -0.8 : 0], ["상회소에서 뜻을 모은다", 0.6 * has("guild")], ["동전 값이 흔들린다", s.infl > 22 ? -0.7 : 0], ["높은 관세", s.tariff === 2 ? -0.5 : 0], ["글과 셈을 아는 사람", (s.know - 22) * 0.012], ["객주끼리 다툰다", s.guild > 62 ? -(s.guild - 62) * 0.045 : 0], ["손을 벌리는 새 객주", s.guild < 38 ? (38 - s.guild) * 0.03 : 0]],
    foreign: [["드나드는 외국 배", s.trade * 0.021], ["서로 견제하는 열강", (34 - s.foreign) * 0.036], ["열강의 관심", world(s).eye], ["쌀을 마음껏 사 간다", s.rice === 2 ? 0.35 : 0], ["갚지 못한 빚", s.debt * 0.006], ["언덕까지 내준 조계", 0.35 * m("land_wide")], ["세관에 들어온 일본 은행", 0.2 * m("bank")], ["세관 학교 졸업생", -0.32 * has("school")], ["객주 상회소", -0.25 * has("guild")], ["객주의 기선", -0.3 * m("ownship")], ["글과 셈을 아는 사람", -(s.know - 22) * 0.01]],
    clean: [["사람이 몰려 산다", -(s.pop - 32) * 0.075], ["조계 하수도와 병원", 0.5 * m("clinic")], calm(s.clean, 60), ["비가 씻어 간다", s.clean < 30 ? (30 - s.clean) * 0.07 : 0]],
    order: [["장터 살림", (s.grp.town - 54) * 0.04], ["두 나라 순사가 따로 돈다", s.foreign > 45 ? -0.7 : 0], ["동전을 두고 다툰다", -s.infl * 0.025], calm(s.order, 58)],
    smug: [["높은 관세를 피한다", (s.tariff - 0.6) * 1.2], ["장부가 허술하다", (0.86 - s.collect) * 3], ["등대가 밤바다를 비춘다", -0.5 * has("light")], ["치안이 느슨하다", (52 - s.order) * 0.03], calm(s.smug, 30)],
    trust: [["약속을 지킨 세관", 0.45 * m("paid") + 0.5 * m("scale") + 0.4 * m("exposed") + 0.35 * m("paper") + 0.4 * m("pact")], ["함께 만든 모임", (s.done.kye === 0 ? 0.5 : 0) + 0.35 * has("guild")], ["돈값이 흔들린다", -s.infl * 0.045], ["밤길과 다툼", s.order < 50 ? (s.order - 50) * 0.04 : 0], ["숨긴 일이 드러났다", -0.5 * m("hidplague") - 0.4 * m("blame") - 0.4 * m("hush") - 0.4 * m("force")], calm(s.trust, 50)],
    owe: [["품삯이 밥값에 못 미친다", (0.92 - meal(s)) * 9], ["값이 내려 빚이 무거워졌다", s.price < s.p0 - 1 ? (s.p0 - s.price) * 0.28 : 0], ["높은 이자", s.done.usury === 2 ? 0.8 : 0], ["관이 연 전당포와 환곡", -0.7 * m("seedloan") - (s.done.usury === 1 ? 1 : 0)], calm(s.owe, 26)],
    hide: [["새 동전을 내놓고 옛 돈은 묻는다", s.infl * 0.16], ["다시 꺼내 쓴다", -s.hide * 0.12]],
    know: [["세관 학교", 0.8 * has("school")], ["전보와 신문", 0.25 * has("tele") + 0.3 * m("paper")], ["밤 글방", 0.35 * m("nightclass")], ["선교사 학교", 0.35 * m("mission")]],
  };
}
/** 판마다 다른 바깥 형편. 시작할 때 정해지고 화면에는 첫 줄 소식으로만 알려 준다 */
export const world = (s) => ({ sea: (s.taste[0] - 0.5) * 9, eye: (s.taste[1] - 0.5) * 0.9, soil: (s.taste[2] - 0.5) * 0.9, dry: s.taste[3] < 0.5 ? 17 : 21 });
const GN = { farm: "농민", dock: "부두 일꾼", town: "장터 사람" };
const total = (a) => a.reduce((x, y) => x + y[1], 0);
/** 선택지를 고르면 바로 달라지는 것(나중 일은 알려 주지 않는다) */
export function preview(s, e, i) { const c = structuredClone(s); e.opt[i].go(c); const o = {}; for (const k of ["gold", "debt", "folk", "guild", "foreign", "price", "trade", "clean", "order", "know", "trust"]) { const d = c[k] - s[k]; if (Math.abs(d) >= 1) o[k] = Math.round(d); } return o; }
const BIG = { gold: 14, price: 6, debt: 20 };
function note(s, k, d, e) { if (Math.abs(d) < (BIG[k] ?? 5)) return; const a = d > 0 ? "+" : "-", p = s.by[k + a]; if (!p || s.q - p.q > 3 || Math.abs(d) >= p.d) s.by[k + a] = { q: s.q, d: Math.abs(d), t: e.t }; }
function since2(s, k, up) { const p = s.by[k + (up ? "+" : "-")]; return p && s.q - p.q >= 1 && s.q - p.q <= 9 ? `「${p.t}」 뒤로 ` : ""; }
export function choose(s, i) {
  const e = BY[s.pend]; if (!e) return; const o = e.opt[i]; if (o.need && !o.need(s)) return;
  const b0 = { ...s, grp: null }; const g0 = { ...s.grp }; o.go(s);
  // 수치를 크게 바꾼 선택을 기억한다: 뒤에 그 수치가 사건을 부르면 이 선택이 까닭으로 적힌다
  for (const k of ["foreign", "guild", "clean", "order", "know", "smug", "infl", "price", "trade", "gold", "trust", "lord", "owe", "stir", "debt", "pop"]) note(s, k, s[k] - b0[k], e, o); for (const k in g0) note(s, k, s.grp[k] - g0[k], e, o);
  s.echo = { q: s.q, t: o.t, d: Object.fromEntries(["gold", "folk", "guild", "foreign", "price", "trade", "clean", "order", "know", "trust"].map((k) => [k, Math.round(s[k] - b0[k])]).filter((x) => x[1])) }; s.done[e.id] = i; s.at[e.id] = s.q; s.log.push({ q: s.q, th: e.th, e: e.id, t: e.t, o: o.t, why: s.last.why ?? [] }); s.pend = null;
  if (s.gold < -45) s.end = "broke"; else nextEvent(s, true);
}
function nextEvent(s, chained = false) { if (chained || s.pend || s.end || s.mute) return; const had = s.log.some((l) => l.e && l.q === s.q - 1); s.run = had ? s.run + 1 : 0; nextEvent2(s, chained); }
function nextEvent2(s, chained) {
  if (s.pend || s.end) return;
  if (chained) return; // 한 계절에 사건은 하나만. 나머지는 다음 계절로 미룬다
  const big = CORE.filter((e) => s.done[e.id] === undefined && e.if(s)).sort((a, b) => (b.pri ?? 0) + why(s, b).length - (a.pri ?? 0) - why(s, a).length);
  let e = big[0];
  const small = sys.filter((x) => s.done[x.id] === undefined && x.if(s));
  // 앞선 선택의 뒷일이 먼저, 그다음이 큰 줄기, 그다음이 지금 형편이 부른 일
  const isLink = (x) => x.cond.some((c) => c.link && c.pick) || (/(^| )m\./.test(x.src) && x.why(s).some((t) => t && t[0] === "「")), links = small.filter(isLink);
  const pick = (L) => { const w = L.map((x) => (s.log.slice(-2).some((l) => l.th === x.th) ? 0.35 : 1) * (0.6 + 0.35 * x.cond.length) * (0.7 + 0.6 * s.taste[(x.id.length * 7 + x.id.charCodeAt(0)) % 12])); let t = rnd(s) * w.reduce((p, c) => p + c, 0), k = 0; while ((t -= w[k]) > 0 && k < w.length - 1) k++; return L[k]; };
  if (s.q > 3 && !(e && e.pri) && (s.run >= 2 || (s.run >= 1 && rnd(s) < 0.45))) return; // 판세를 읽을 틈을 남긴다
  if (s.q >= 2 && !(e && e.pri)) {
    const roll = rnd(s);
    if (links.length && roll < 0.72) e = pick(links);
    else if (small.length && (!e || (s.q >= 5 && roll < 0.86))) { if (!e && rnd(s) < 0.3) return; e = pick(small); } // 가끔은 숨 돌릴 계절
  }
  if (!e) return;
  s.last = { why: [...new Set(why(s, e))].slice(0, 4) }; e.on?.(s); s.pend = e.id;
}
export function begin(s) { nextEvent(s); }
export function tick(s) {
  if (s.pend || s.end) return false;
  const f = flow(s), p = ships(s), F = forces(s), P0 = s.price; // 모두 지난 계절의 상태를 보고 한꺼번에 움직인다
  s.prev = { gold: s.gold, trade: s.trade, price: s.price, folk: s.folk, guild: s.guild, foreign: s.foreign, clean: s.clean, order: s.order, know: s.know };
  const top = (L, g) => L.filter((x) => x[1] * g > 0.12 && !x[0].startsWith("시간")).sort((a, b) => (b[1] - a[1]) * g)[0]?.[0], both = (L) => [top(L, 1), top(L, -1)], gr = (g) => ["farm", "dock", "town"].map((k) => [k, total(F[k])]).sort((a, b) => (b[1] - a[1]) * g)[0][0];
  s.cause = { gold: [f.tax > 0 && "관세가 들어왔다", f.interest > f.keep ? "이자가 나갔다" : f.levy > 3 ? "한성이 몫을 떼어 갔다" : "봉급과 유지비가 더 들었다"], trade: p.cap < p.want ? ["댈 자리가 차 간다", "댈 자리가 모자란다"] : both(p.pull), price: both(priceParts(s)), folk: [`${GN[gr(1)]}: ${top(F[gr(1)], 1) ?? "숨을 돌렸다"}`, `${GN[gr(-1)]}: ${top(F[gr(-1)], -1) ?? "지쳐 간다"}`], guild: both(F.guild), foreign: both(F.foreign), clean: both(F.clean), order: both(F.order), know: both(F.know) };
  s.gold += f.net;
  s.trade = Math.max(4, s.trade + (Math.min(p.cap, p.want) - s.trade) * 0.34 + (rnd(s) - 0.5) * (s.b.tele !== undefined ? 3.4 : 2));
  s.gap += [0, 2.2, 6][s.rice] * (0.45 + s.trade / 62) - 2 - s.gap * 0.12;
  s.price += (100 + total(priceParts(s)) + (rnd(s) - 0.5) * (s.b.tele !== undefined ? 3.5 : 10) - s.price) * 0.36;
  s.infl *= 0.93; s.harvest *= 0.9;
  for (const g of ["farm", "dock", "town"]) s.grp[g] += total(F[g]);
  sumFolk(s); s.pop = Math.max(20, s.pop + Math.max(-2.5, Math.min(3.4, (jobs(s) * 55 - s.grp.farm * 0.9 - Math.max(0, s.pop - 58) * 0.7) * 0.13)));
  s.lord = clamp(s.lord + (P0 > 106 ? (P0 - 106) * 0.03 : -0.15) * (0.4 + s.rice * 0.4) + (s.grp.farm < 44 ? 0.5 : 0));
  // 군중: 몇 사람일 때는 조용하다가 문턱을 넘으면 한꺼번에 번진다
  const heat = (48 - s.folk) / 22, x = s.stir / 100; const voice = Math.min(1, 0.45 + s.know / 170 + (s.done.kye === 0 ? 0.12 : 0) + (s.pop - 45) / 160); // 떠날 것인가, 남아서 말할 것인가
  s.stir = clamp(100 * (x + (heat > 0 ? 0.012 + 1.7 * heat * voice * x * (1 - x) : x * heat * 0.6)), 1, 100); if (heat > 0) s.pop = Math.max(20, s.pop - heat * (1.15 - voice) * 3.4);
  put(s, { guild: total(F.guild), foreign: total(F.foreign), clean: total(F.clean), order: total(F.order), smug: total(F.smug), know: total(F.know), trust: total(F.trust), owe: total(F.owe), hide: total(F.hide) });
  s.p0 = P0;
  s.hist.push({ q: s.q, gold: s.gold, price: s.price, trade: s.trade, folk: s.folk, foreign: s.foreign, guild: s.guild });
  s.q++;
  if (s.gold < -45) s.end = "broke"; else if (s.q >= TURNS) s.end = ending(s); else nextEvent(s);
  return true;
}
/** 결말은 이 항구에서 가장 뚜렷해진 것이 정한다. 값이 클수록 뚜렷하다 */
export function signs(s) {
  const m = (k) => s.m[k] !== undefined;
  const o = Object.entries({
    theirs: m("handed") ? 1.2 + s.foreign / 200 : (s.foreign - 66) / 26,
    empty: (30 - s.folk) / 34, quiet: (34 - s.trade) / 24, owing: (s.debt - 25) / 70, sick: (37 - s.clean) / 20, lords: (s.lord - 45) / 21, torch: (s.done.riot === 1 ? 0.35 : 0) + (s.stir - 45) / 75,
    guilds: (s.guild - 74) / 36 - Math.max(0, s.foreign - 50) / 40, school: (s.know - 44) / 24 - Math.max(0, s.foreign - 56) / 40, smug: (s.smug - 43) / 17,
    ours: s.foreign < 40 && s.trade >= 46 && s.folk >= 48 ? 0.3 + (40 - s.foreign) / 45 + (s.folk - 48) / 60 : -1, held: 0.12,
  }).sort((a, b) => b[1] - a[1]); return o;
}
export const ending = (s) => (s.m.final >= 2 && s.m.handed === undefined && s.foreign > 45 ? "theirs" : signs(s)[0][0]);
export const ENDINGS = {
  ours: { t: "우리 세관", x: "하얀 건물의 장부가 한글로 적히고 있습니다. 새로 온 영사는 먼저 문 행수를 찾아갑니다. 언덕에는 아직 빈 땅이 남아 있습니다." },
  held: { t: "버텨 낸 항구", x: "부자가 되지는 못했습니다. 열쇠는 아직 서랍 안에 있고, 배는 내일도 들어옵니다." },
  owing: { t: "이자를 싣는 배", x: "항구는 붐빕니다. 아침마다 가장 먼저 부두를 떠나는 것은 이자입니다." },
  quiet: { t: "조용한 포구", x: "큰 배들은 부산과 원산으로 갔습니다. 갯벌에는 다시 조개 캐는 사람들이 나옵니다." },
  empty: { t: "빈 장터", x: "세관의 금고는 닫혀 있고 장터의 덧문도 닫혀 있습니다. 남쪽에서 흉흉한 소식이 올라옵니다." },
  theirs: { t: "남의 항구", x: "부두는 전보다 밝고 배도 많습니다. 세관에 들어가려면 이제 허가증이 필요합니다." },
  sick: { t: "약 달이는 냄새", x: "우물마다 줄이 쳐져 있습니다. 배는 바다 위에서 짐을 내리고, 사람들은 물을 끓인 뒤에야 마십니다. 겨울이 오면 잠잠해질 거라고들 합니다." },
  lords: { t: "논문서가 쌓인 집", x: "항구에서 번 돈은 강 건너 논으로 흘러갔습니다. 부두로 내려오는 사람마다 예전에 자기 논이 있던 자리를 말합니다." },
  torch: { t: "횃불을 기억하는 거리", x: "세관 문에는 아직 그을린 자국이 있습니다. 새로 온 서기들은 해가 지기 전에 퇴근합니다." },
  guilds: { t: "객주의 항구", x: "값은 문 행수의 마루에서 정해집니다. 외국 상인도 신을 벗고 올라와 차례를 기다립니다. 작은 장사꾼들은 문밖에 서 있습니다." },
  school: { t: "글 읽는 부두", x: "지게꾼들이 점심때 신문을 돌려 읽습니다. 계약서는 두 번씩 읽히고, 틀린 셈은 그날로 고쳐집니다. 한성에서는 이 항구를 조금 불편해합니다." },
  smug: { t: "불 끈 거룻배", x: "장부에 적힌 배보다 밤에 들어온 배가 많습니다. 모두가 조금씩 벌었고, 세관만 그 셈을 모릅니다." },
  dark: { t: "불 꺼진 항구", x: "부두를 따라 켜 두던 등불이 모두 꺼졌습니다. 배들은 이제 이 포구를 지나쳐 갑니다." },
  broke: { t: "금고 바닥", x: "봉급을 받지 못한 세관 사람들이 하나둘 떠났습니다. 마지막 사람이 불을 껐습니다." },
};
const lived = (s) => s.end !== "broke" && s.end !== "dark";
export const stars = (s) => [lived(s), lived(s) && s.m.final === 0 && s.m.handed === undefined, lived(s) && s.trade >= 40 && s.folk >= 50];
/** 계절 소식: 이번 계절에 가장 크게 움직인 두 가지와 그 까닭 */
export const NAME = { gold: "국고", trade: "드나드는 배", price: "쌀값", folk: "민심", guild: "객주의 힘", foreign: "외세의 몫", clean: "위생", order: "치안", know: "글과 셈", trust: "믿음" };
export function brief(s) {
  if (!s.prev) return []; const scale = { gold: 8, trade: 2.4, price: 3.2, folk: 1.3, guild: 1.2, foreign: 1.1, clean: 1.8, order: 1.5, know: 1.4 };
  return Object.keys(scale).map((k) => { const d = s[k] - s.prev[k]; return { k, d, w: Math.abs(d) / scale[k], why: s.cause[k]?.[d > 0 ? 0 : 1] }; }).filter((x) => x.w > 0.45 && x.why).sort((a, b) => b.w - a.w).slice(0, 2).map((x) => ({ k: x.k, up: x.d > 0, n: Math.max(1, Math.round(Math.abs(x.d))), why: x.why }));
}
/** 곧 닥칠 일의 징후. 조건에 가까워진 사건을 한 줄로 알린다. */
export function omens(s) {
  const o = [];
  if (s.done.rice2 === undefined && s.price > 112) o.push(["rice", `쌀값 ${Math.round(s.price)}. 장터가 술렁입니다`]);
  if (s.done.wreck === undefined && s.b.light === undefined && s.q >= 3) o.push(["gate", "안개가 짙은데 물길을 알리는 불이 없습니다"]);
  if (s.done.coin2 === undefined && s.infl > 11) o.push(["coin", "새 동전을 꺼리는 가게가 늘었습니다"]);
  if (s.done.strike === undefined && s.guild < 43) o.push(["coin", "객주들이 자주 모입니다"]);
  if (s.done.due === undefined && s.debt > 60) o.push(["gate", `이자가 계절마다 ${Math.round(flow(s).interest)}씩 나갑니다`]);
  if (s.done.riot === undefined && s.stir > 9) o.push(["rice", s.stir > 26 ? "사람들이 셋만 모여도 세관 이야기를 합니다" : "부두에서 욕설이 늘었습니다"]);
  if (s.clean < 46) o.push(["folk", "우물물에서 냄새가 납니다"]);
  if (s.smug > 44) o.push(["gate", "밤마다 불 끈 배가 드나듭니다"]);
  if (s.owe > 44) o.push(["folk", "외상 장부가 두꺼워졌습니다"]);
  if (s.hide > 16) o.push(["coin", "옛 동전이 장터에서 사라졌습니다"]);
  if (s.order < 44) o.push(["folk", "해가 지면 골목이 빕니다"]);
  if (s.done.key === undefined && s.foreign > 52) o.push(["gate", "영사들이 세관 이야기를 자주 꺼냅니다"]);
  if (s.done.claim === undefined && s.m.ban_now !== undefined) o.push(["rice", "모리상회가 막힌 쌀을 세고 있습니다"]);
  if (s.done.dry === undefined && s.q >= world(s).dry - 2) o.push(["rice", "봄비가 적었습니다"]);
  if (s.done.ship === undefined && s.guild >= 56 && s.q >= 9) o.push(["land", "객주들이 배값을 묻고 다닙니다"]);
  return o.slice(0, 3);
}
