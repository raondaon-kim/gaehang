// 판세판: 닥칠 위기, 네 사람, 일터, 결판 장면. 규칙은 siege.js가 정하고 여기서는 보여 주기만 한다.
import * as G from "./siege.js";
import * as S from "./sim.js";
const $ = (id) => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const badge = (k) => { const b = el("i", "sk " + k, G.SK[k[0]]); return b; };
const eta = (s, t) => (t.on === s.q ? "이번 계절" : `${t.on - s.q}계절 뒤`);
export const lantern = (on) => { const i = el("i", "lan" + (on ? "" : " off")); i.innerHTML = '<svg viewBox="0 0 20 30" aria-hidden="true"><path d="M7 1h6v3H7z" fill="#22252b"/><path class="t" d="M4 4h12l1.5 11h-15z"/><path class="b" d="M2.500 15h15L15.500 25h-11z"/><path d="M9.200 25h1.600v5H9.200z" fill="#dfa53c"/></svg>'; return i; };

export function makeBoard({ get, view, snd, face, phone, refresh, crisisInfo }) {
  let sel = null, busy = false; const pick = (w) => { snd.knock(); sel = sel === w ? null : w; paint(); };
  function place(key) {
    const s = get(); if (!sel) { const w = G.WHO.find((x) => s.sg.as[x] === key); if (w) { pick(w); return true; } return false; }
    if (G.send(s, sel, key)) { snd.knock(); sel = null; refresh(); return true; } snd.no(); return true;
  }
  const toks = {}; for (const w of G.WHO) { const b = el("button", "tok"); b.id = "tok-" + w; b.innerHTML = `<svg viewBox="20 14 160 150" aria-hidden="true">${face[w].svg}</svg>`; b.style.setProperty("--c", face[w].bg); const n = el("b", "", G.CREW[w].n), k = el("span", "ks"), d = el("em"); b.append(n, k, d); b.onclick = () => pick(w); $("crewL").append(b); toks[w] = { b, k, d }; }
  const spots = {}; for (const k in G.WORK) { const b = el("button", "work"); b.id = "work-" + k; b.onclick = () => { if (!place(k)) { $("hint").textContent = "먼저 아래에서 보낼 사람을 누르세요"; $("hint").hidden = false; } }; $("works").append(b); spots[k] = b; }
  const mini = (w) => { const i = el("i", "mini"); i.innerHTML = `<svg viewBox="40 20 120 115" aria-hidden="true">${face[w].svg}</svg>`; i.style.setProperty("--c", face[w].bg); return i; };

  function row(s, t, i) {
    const f = G.CRISIS[t.id].f[i], key = `${t.n}.${i}`, n = G.need(s, t, i).v, h = t.have[i], p = G.sent(s, t, i), r = el("div", "row"), b = el("button", "slot"); b.id = `slot-${t.id}-${i}`;
    const can = sel && (h + p < n || s.sg.as[sel] === key) && G.skill(s, sel, f[1]) > 0 && (s.sg.as[sel] === key || G.count(s, key) < 2); b.classList.toggle("can", !!can); b.classList.toggle("no", !!sel && !can);
    const bar = el("div", "bar"); for (let k = 0; k < n; k++) bar.append(el("i", k < h ? "on" : k < h + p ? "go" : "")); const who = el("span", "whos"); G.WHO.filter((w) => s.sg.as[w] === key).forEach((w) => who.append(mini(w)));
    b.append(badge(f[1]), el("b", "", f[0]), who, el("u", h + p >= n ? "full" : t.on === s.q ? "short" : "", can && s.sg.as[sel] !== key ? `+${G.skill(s, sel, f[1])}` : `${h + p}/${n}`), bar);
    b.setAttribute("aria-label", `${f[0]}, ${G.SK[f[1]]} ${h + p}, 필요 ${n}`); b.onclick = () => { if (!place(key)) crisisInfo(t.n); }; r.append(b);
    if (h + p < n && t.buy[i] < G.MAXBUY) { const c = G.price(s, t, i), m = el("button", "pay"); m.append(el("b", "", "+1"), el("span", "", `돈 ${c}`)); m.disabled = s.gold < c; m.setAttribute("aria-label", `${f[0]}에 돈 ${c}을 들여 1 채우기`); m.onclick = () => { if (G.buy(s, t, i)) { snd.build(); refresh(true); } }; r.append(m); }
    return r;
  }
  function paint() {
    const s = get(); if (!s?.sg) return; const on = document.body.className.includes("play") && !s.pend && !s.end && !busy; document.body.classList.toggle("pickon", !!sel);
    $("lans").replaceChildren(...Array.from({ length: G.MAXL }, (_, i) => lantern(i < s.sg.L))); $("lans").setAttribute("aria-label", `남은 등불 ${s.sg.L}`);
    const L = [...s.sg.th].sort((a, b) => a.on - b.on), y = $("threat").scrollTop;
    $("threat").replaceChildren(...L.map((t) => { const C = G.CRISIS[t.id], op = G.open(s, t), c = el("section", "cr" + (t.on === s.q ? " now" : "") + (C.boss ? " boss" : "") + (op ? "" : " far")), h = el("button", "crh"); h.id = "cr-" + t.id; h.append(el("b", "", C.n), el("span", "", eta(s, t))); h.onclick = () => { if (C.at) view.focus(C.at); crisisInfo(t.n); }; c.append(h);
      if (op) C.f.forEach((f, i) => c.append(row(s, t, i))); else { const d = el("div", "farr"); C.f.forEach((f, i) => { const x = el("span"); x.append(badge(f[1]), el("u", "", G.need(s, t, i).v)); d.append(x); }); c.append(d); } return c; })); $("threat").scrollTop = y;
    for (const w of G.WHO) { const { b, k, d } = toks[w], a = s.sg.as[w], tr = s.sg.tired[w]; b.setAttribute("aria-pressed", sel === w); b.classList.toggle("out", !!a); b.classList.toggle("tired", tr > 0); k.replaceChildren(...["p", "l", "w"].map((x) => { const i = badge(x); i.textContent = `${G.SK[x]}${G.skill(s, w, x)}`; if (!G.skill(s, w, x)) i.classList.add("z"); return i; })); let t = "쉰다"; if (a) { if (G.WORK[a]) t = G.WORK[a].n; else { const [n, i] = a.split("."), c = s.sg.th.find((x) => x.n === +n); t = G.CRISIS[c.id].f[i][0]; } } d.textContent = tr ? `${t} · 지침 ${tr}` : t; }
    for (const k in spots) { const W = G.WORK[k], b = spots[k], who = G.WHO.find((w) => s.sg.as[w] === k), v = sel ? G.workv(s, sel, k) : who ? G.workv(s, who, k) : 0; b.replaceChildren(...(who ? [mini(who)] : []), el("b", "", W.n), el("span", "", v ? W.d(v) : W.k.split("").map((x) => G.SK[x]).join("·"))); b.classList.toggle("can", !!sel && v > 0); b.classList.toggle("no", !!sel && !v); b.classList.toggle("has", !!who); }
    const F = G.forecast(s), idle = G.WHO.filter((w) => !s.sg.as[w]).length; $("passD").textContent = F.out ? `이대로면 등불 ${F.out}개가 꺼집니다` : L.some((t) => t.on === s.q) ? "이번 결판은 막을 수 있습니다" : idle ? `${idle}명이 쉽니다` : "모두 일하러 갑니다"; $("pass").classList.toggle("risk", F.out > 0); $("pass").disabled = !on;
    if (sel) { $("hint").hidden = phone() && !s.sg.as[sel]; $("hint").textContent = s.sg.as[sel] ? `${G.CREW[sel].n}: 다른 곳을 누르면 옮기고, 여기를 누르면 불러들입니다` : `${G.CREW[sel].n}${josa(G.CREW[sel].n)} 보낼 곳을 누르세요`; } else if (!coach) $("hint").hidden = true;
  }
  const josa = (w) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "을" : "를"); let coach = false;
  $("hint").onclick = () => { const s = get(); if (sel && s.sg.as[sel]) { G.send(s, sel, null); snd.knock(); sel = null; refresh(); } else { sel = null; coach = false; paint(); } };
  function teach(s) { coach = s.sg.lv === 0 && s.q < 3 && !sel; if (coach) { $("hint").hidden = false; $("hint").textContent = ["사람을 누르고, 보낼 곳을 누르세요. 막으러 가면 지치고, 쉬면 풀립니다", "왼쪽 막대를 날짜 안에 다 채우면 막아 냅니다. 여러 계절에 나눠 채워도 됩니다", "모자라면 돈으로 1씩 메우거나, 이름을 눌러 무엇을 내줄지 볼 수 있습니다"][s.q]; } }
  function setPlaces() { const s = get(), vis = !!s?.sg && document.body.className.includes("play") && !s.pend && !busy; $("works").hidden = !vis || document.body.classList.contains("building"); if (!vis || phone()) { if (phone()) for (const k in spots) spots[k].style.transform = ""; return; } const done = [], low = $("omens").childElementCount ? 172 + $("omens").offsetHeight : 0; for (const k in spots) { const p = view.project(k), b = spots[k], w = b.offsetWidth / 2 + 4; let x = Math.max(372 + w, Math.min(innerWidth - w - 16, p.x)), y = Math.max(190, Math.min(innerHeight - 350, p.y)); if (x + w > innerWidth - 360) y = Math.max(y, Math.min(innerHeight - 350, low + 30)); for (let n = 0; n < 4; n++) { const h = done.find(([a, c, v]) => Math.abs(a - x) < v + w && Math.abs(c - y) < 58); if (!h) break; y = h[1] - 60; } done.push([x, y, w]); b.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; } }

  // ---------- 결판 ----------
  const wait = (ms) => new Promise((r) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); $("clash").removeEventListener("click", done); r(); } $("clash").addEventListener("click", done); });
  async function clash(res, L0) {
    let L = L0; busy = true; const c = $("clash"); document.body.classList.add("fight"); c.hidden = false; view.setOffset(0, phone() ? 0.12 : 0.08);
    for (const r of res) { const C = G.CRISIS[r.id]; view.focus(["ship", "b1", "b2", "b3"].includes(r.id) ? "fleet" : C.at); view.clash(r.id); (C.boss || r.id === "ship" ? snd.horn : snd.bell).call(snd); $("clT").textContent = C.n; $("clB").replaceChildren(); $("clE").textContent = ""; $("clGo").hidden = true; $("clL").replaceChildren(...Array.from({ length: G.MAXL }, (_, i) => lantern(i < L))); await wait(1100);
      for (const x of r.R) { const d = el("div", "cf"), u = el("u", "", `${x.have}/${x.need}`), st = el("em", x.ok ? "ok" : "ng", x.ok ? "막았다" : "뚫렸다"), tx = el("span", "", x.ok ? "" : x.hit); d.append(badge(x.k), el("b", "", x.n), u, st, tx); $("clB").append(d); await wait(480); d.classList.add("in"); view.clash(r.id, x.ok); if (x.ok) snd.drum(); else { snd.crash(); const n = r.id === "b3" ? 2 : 1; for (let k = 0; k < n && L > 0; k++) { L--; $("clL").children[L].classList.add("off", "gone"); } } await wait(x.ok ? 620 : 1050); }
      L = r.L; $("clL").replaceChildren(...Array.from({ length: G.MAXL }, (_, i) => lantern(i < L))); $("clE").textContent = r.bad === 0 ? (C.boss ? "모두 막아 냈습니다. 등불 하나가 다시 켜집니다" : "모두 막아 냈습니다") : r.bad === r.R.length ? "한 곳도 지키지 못했습니다" : `${r.R.length - r.bad}곳을 지키고 ${r.bad}곳을 잃었습니다`; $("clGo").hidden = false; $("clGo").focus({ preventScroll: true }); await new Promise((k) => ($("clGo").onclick = (e) => { e.stopPropagation(); k(); })); snd.knock(); }
    view.clash(null); c.hidden = true; document.body.classList.remove("fight"); view.setOffset(0, 0); view.focus("home"); busy = false;
  }
  function gain() { return new Promise((done) => { const s = get(), o = s.sg.offer?.[0]; if (!o) return done(); busy = true; $("gain").hidden = false; document.body.classList.add("fight"); $("gainL").replaceChildren(...o.map((k, i) => { const b = el("button"); b.id = "gain-" + i; b.append(el("b", "", G.PERK[k][0]), el("span", "", G.PERK[k][1])); b.onclick = () => { G.take(s, k); snd.build(); $("gain").hidden = true; document.body.classList.remove("fight"); busy = false; gain().then(done); }; return b; })); $("gain-0").focus({ preventScroll: true }); }); }
  return { paint, setPlaces, clash, gain, teach, clear: () => { sel = null; }, get sel() { return sel; }, get busy() { return busy; }, set busy(v) { busy = v; } };
}
