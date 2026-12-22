// 제물포신보: 이번 계절에 알아야 할 것을 한 장에 모은다. 모든 숫자는 규칙을 실제로 돌려서 얻는다.
import * as S from "./sim.js";
import * as G from "./siege.js";
const YEAR = 4, NM = { price: "쌀값", folk: "민심", foreign: "외세의 몫", guild: "객주의 힘" };
const has = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0, iga = (w) => w + (has(w) ? "이" : "가");
/** 사건 없이 몇 계절을 미리 굴려 본다. 같은 운을 쓰므로 차이는 바꾼 것 때문에만 생긴다 */
function ahead(s, change, n) { const c = structuredClone(s); c.pend = null; c.mute = true; change?.(c); const g0 = s.gold; for (let i = 0; i < n; i++) S.tick(c); return { gold: c.gold - g0, price: c.price, folk: c.folk, foreign: c.foreign, guild: c.guild }; }
export function money(s) {
  const n = Math.min(YEAR, S.TURNS - 1 - s.q); if (n < 1) return { n: 0, L: [], miss: [] }; const base = ahead(s, null, n), L = [], say = (t, change, o = {}) => { const r = ahead(s, change, n); L.push({ t, v: r.gold - base.gold, side: Object.keys(NM).map((k) => [k, r[k] - base[k]]).filter(([, d]) => Math.abs(d) >= 1.5).map(([k, d]) => `${NM[k]} ${d > 0 ? "+" : "−"}${Math.round(Math.abs(d))}`), ...o }); };
  S.TARIFF.forEach((v, i) => { if (i !== s.tariff) say(`관세를 ${Math.round(v * 100)}%로 ${i > s.tariff ? "올린다" : "내린다"}`, (c) => S.setTariff(c, i)); });
  if (s.done.rice1 !== undefined && s.m.ban_now === undefined && s.done.rush === undefined) S.RICE.forEach((v, i) => { if (i !== s.rice) say(`쌀 수출을 '${v}'${i === 2 ? "로" : "으로"} 바꾼다`, (c) => { c.rice = i; }); });
  const miss = []; for (const id of Object.keys(S.BUILD)) if (s.b[id] === undefined) { const put = (c) => { c.b[id] = c.q; if (id === "guild") c.guild += 8; }, r = ahead(s, put, n), c = structuredClone(s), bad = [], good = []; put(c); for (const t of s.sg.th) { const u = c.sg.th.find((x) => x.n === t.n); G.CRISIS[t.id].f.forEach((f, i) => { const d = G.need(s, t, i).v - G.need(c, u, i).v; if (d > 0) bad.push([`${G.CRISIS[t.id].n} ${f[0]}`, d]); if (d < 0) good.push([`${G.CRISIS[t.id].n} ${f[0]}`, -d]); }); } const v = r.gold - base.gold; miss.push({ id, n: S.BUILD[id].n, cost: S.BUILD[id].cost, v, bad, good, w: Math.max(0, v) + bad.reduce((a, b) => a + b[1], 0) * 6 }); }
  return { n, L: L.filter((x) => x.v >= 1).sort((a, b) => b.v - a.v).slice(0, 2), miss: miss.filter((m) => m.w >= 1).sort((a, b) => b.w - a.w).slice(0, 3) };
}
// 넘으면 위기가 세지는 문턱. siege.js의 조건과 같은 값이다
const EDGE = [["foreign", 1, [40, 50, 58], "군함과 담판"], ["debt", 1, [30, 40, 90], "담판과 어음"], ["price", 1, [108, 118, 130], "보릿고개"], ["folk", -1, [50, 38], "거리를 달래는 일"], ["clean", -1, [54, 44, 34], "괴질"], ["order", -1, [52, 48, 42], "검문과 대피"], ["guild", -1, [48, 36], "어음 날"], ["trust", -1, [46, 36], "소문과 어음"]];
const FULL = { foreign: "외세의 몫", debt: "빚", price: "쌀값", folk: "민심", clean: "위생", order: "치안", guild: "객주의 힘", trust: "세관의 믿음" };
export function edges(s) { const o = []; for (const [k, g, L, t] of EDGE) for (const v of L) { const d = (v - s[k]) * g; if (d > 0 && d <= 3) { o.push({ d, t: `${iga(FULL[k])} ${Math.round(s[k])}입니다. ${v}${g > 0 ? "을 넘으면" : " 아래로 내려가면"} ${t}에 힘이 1 더 듭니다.` }); break; } } return o.sort((a, b) => a.d - b.d); }
export function paper(s) {
  const g = s.sg, act = g.th.filter((t) => G.open(s, t)).sort((a, b) => a.on - b.on), m = money(s), f = S.flow(s), p = S.ships(s);
  const threats = act.map((t) => { const C = G.CRISIS[t.id], R = C.f.map((x, i) => ({ n: x[0], k: x[1], hit: t.id === "b3" ? "" : x[3], left: Math.max(0, G.need(s, t, i).v - t.have[i]) })); return { id: t.id, no: t.n, n: C.n, x: C.x, at: C.at, eta: t.on - s.q, fresh: t.from === s.q, boss: C.boss, R, left: R.reduce((a, b) => a + b.left, 0), lose: R.filter((r) => r.left).length * (t.id === "b3" ? 2 : 1) }; });
  // 머리기사
  const last = s.log.filter((l) => l.cr && l.q === s.q - 1), lost = last.find((l) => l.cr === "lost"), held = last.find((l) => l.cr === "held"), fresh = threats.find((t) => t.fresh), near = threats.find((t) => t.left); let head, sub, at = "home";
  if (s.q === 0) { head = "제물포 세관, 오늘 문을 연다"; sub = "여섯 해 뒤 겨울, 군함 세 척이 세관 열쇠를 받으러 온다. 그날까지 항구의 등불 여섯 개를 지켜야 한다."; at = "customs"; }
  else if (lost) { head = `「${lost.t}」 ${lost.o}`; sub = `남은 등불은 ${g.L}개다.${near ? ` 다음은 ${near.n}, ${near.eta ? near.eta + "계절 남았다" : "바로 이번 계절이다"}.` : ""}`; at = "pier"; }
  else if (near && near.eta === 0) { head = `${near.n}, 이번 계절이 고비`; sub = near.x; at = near.at; }
  else if (fresh) { head = `${iga(fresh.n)} 온다`; sub = fresh.x; at = fresh.at; }
  else if (held) { head = `「${held.t}」 ${held.o}`; sub = near ? `숨 돌릴 틈은 짧다. ${near.n}까지 ${near.eta}계절 남았다.` : "모처럼 항구가 조용하다. 다음을 준비할 때다."; at = "market"; }
  else if (near) { head = `${near.n}까지 ${near.eta}계절`; sub = near.x; at = near.at; }
  else { head = "바다가 잔잔하다"; sub = "막을 것이 없는 계절이다. 사람을 쉬게 하거나 일터로 보내 곳간을 채울 때다."; }
  // 할 일: 답은 적지 않고, 무엇이 모자란지만 적는다
  const todo = s.q === 0 ? [{ b: "네 사람을 나눠 보내기", t: "막으러 가면 지치고, 쉬면 풀립니다. 세관 장부는 돈을, 장터는 민심을, 골목은 위생을 벌어 옵니다." }] : [], cap = (k) => G.WHO.map((w) => G.skill(s, w, k)).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
  for (const t of threats.filter((t) => t.left).slice(0, 2)) { const parts = t.R.filter((r) => r.left).map((r) => `${r.n}에 ${G.SK[r.k]} ${r.left}`), hard = t.eta === 0 && t.R.find((r) => r.left > cap(r.k)); todo.push({ b: t.eta === 0 ? `${t.n}, 이번 계절에 끝난다` : `${t.n}, ${t.eta + 1}번 안에 막기`, t: `더 필요한 힘: ${parts.join(", ")}.${hard ? ` ${hard.n}은 사람만으로는 못 채웁니다. 돈으로 메우거나 내주는 길도 셈해 보세요.` : ""}` }); }
  const tired = G.WHO.filter((w) => g.tired[w] >= 2).map((w) => G.CREW[w].n); if (tired.length) todo.push({ b: "지친 사람 쉬게 하기", t: `${tired.join(", ")}의 재주가 2씩 줄었습니다. 한 계절 쉬면 돌아옵니다.` });
  if (f.net < 0 && s.gold / -f.net < 6) todo.push({ b: "국고 채우기", t: `지금대로면 ${Math.max(1, Math.ceil(s.gold / -f.net))}계절 뒤 금고가 빕니다. −45 아래로 내려가면 세관 문을 닫습니다.` });
  const E = edges(s); if (E.length && todo.length < 3) todo.push({ b: "문턱 조심", t: E[0].t }); if (s.debt > 20 && s.gold > 60 && todo.length < 3) todo.push({ b: "빚 갚기", t: `빚 ${Math.round(s.debt)}에 계절마다 이자 ${f.interest.toFixed(1)}이 나갑니다.` });
  if (!todo.length) todo.push({ b: "준비할 틈", t: "급한 불이 없습니다. 짓고, 쉬고, 벌기에 좋은 계절입니다." });
  const rate = Math.round(Math.min(1, s.collect + (s.b.school !== undefined ? 0.14 : 0)) * 100);
  const neck = p.want > p.cap + 1.5 ? `오려는 배 가운데 ${Math.round(p.want - p.cap)}척이 댈 자리가 없어 돌아갑니다. 자리를 늘려야 돈이 됩니다.` : p.cap > p.want + 1.5 ? `댈 자리는 ${Math.round(p.cap - p.want)}척분이 남습니다. 배를 더 불러야 돈이 됩니다.` : "배와 자리가 딱 맞습니다. 둘을 함께 늘려야 돈이 됩니다.";
  const clerk = [...G.WHO].sort((a, b) => G.workv(s, b, "book") - G.workv(s, a, "book"))[0], cv = G.workv(s, clerk, "book"), ten = f.tax / Math.max(1, s.trade) * 10;
  if (cv) m.L.push({ t: `세관 장부에 ${G.CREW[clerk].n} 보내기`, v: cv * 3, now: true, side: [] });
  return { no: s.q + 1, head, sub, at, todo: todo.slice(0, 3), threats, end: G.FINAL - s.q, money: { net: f.net, neck: `${neck} 배 10척이 늘면 계절마다 ${ten.toFixed(1)}이 더 들어옵니다.`, rate, L: m.L, n: m.n }, miss: m.miss, news: S.brief(s).map((b) => ({ k: b.k, t: `${S.NAME[b.k]} ${b.up ? "▲" : "▼"} ${b.n}`, w: b.why })), omen: S.omens(s).map((o) => o[1]).slice(0, 2) };
}
