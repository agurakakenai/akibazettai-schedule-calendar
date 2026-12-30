"use strict";
const $ = (id) => document.getElementById(id);
const STORES = { s1: "1号店", s2: "A.D.1912", s3: "+e", s4: "A.D.2045" };
const STATES = { official: "公式", personal: "本人", plan: "予定", cancel: "お休みに変更" };
const WEEK = "日月火水木金土";
const FRESH_HOURS = 24;

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// 端末の時計がどの国でも、お店の日付（日本時間）で考える。
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const addDays = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
const addMonths = (month, n) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const weekday = (date) => new Date(date).getUTCDay();
const label = (date) => `${+date.slice(5, 7)}/${+date.slice(8)}（${WEEK[weekday(date)]}）`;

const saved = (() => {
  try { return JSON.parse(localStorage.getItem("oshi")) ?? {}; } catch { return {}; }
})();
const state = {
  index: null, months: new Map(), month: today().slice(0, 7), mode: "date",
  favs: new Set(saved.favs), only: Boolean(saved.only), who: saved.who ?? null, seen: today()
};
function save() {
  try {
    localStorage.setItem("oshi", JSON.stringify({ favs: [...state.favs], only: state.only, who: state.who }));
  } catch { /* 保存できない設定でも、この画面の間は使える */ }
}

// ---- データ -------------------------------------------------------------
async function getJSON(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}
// 月のファイル名には中身の版が付くので、同じ版は二度と取りに行かない。
async function loadMonth(month) {
  const version = state.index.months[month];
  const have = state.months.get(month);
  if (!version || have?.version === version) return have?.data;
  const data = await getJSON(`${month}.json?v=${version}`);
  state.months.set(month, { version, data });
  return data;
}
async function refresh() {
  try {
    const before = JSON.stringify(state.index);
    state.index = await getJSON("index.json", { cache: "no-cache" });
    const changed = before !== JSON.stringify(state.index) || state.seen !== today();
    state.seen = today();
    const near = [today(), addDays(today(), 1)].map((d) => d.slice(0, 7));
    await Promise.all([...new Set([state.month, ...near])].map(loadMonth));
    if (changed) render();
    prefetch();
  } catch (error) {
    console.error(error);
    $("updated").textContent = state.index ? "更新を確認できませんでした" : "読み込めませんでした。電波の良いところで開き直してください";
    $("updated").classList.add("old");
  }
}
const prefetch = () => [-1, 1].forEach((n) => loadMonth(addMonths(state.month, n)).catch(() => {}));
const dayOf = (date) => state.months.get(date.slice(0, 7))?.data.days[date.slice(8)] ?? {};
const eventsOf = (date) => (state.months.get(date.slice(0, 7))?.data.events ?? []).filter((e) => e.date === date);
const filtering = () => state.only && state.favs.size > 0;
const visible = (entry) => !filtering() || state.favs.has(entry.name);
const working = (date, shift) => (dayOf(date)[shift] ?? []).filter((e) => e.state !== "cancel" && visible(e));

// ---- 部品 ---------------------------------------------------------------
const member = (name) => state.index.members.find((m) => m.name === name);
const mark = (e) => (e.trainee ? "🔰" : "") + esc(e.name) + (member(e.name)?.kitchen ? "🍳" : "");
function eventLines(date) {
  const seen = new Set();
  return eventsOf(date).filter((e) => !seen.has(e.name + e.label) && seen.add(e.name + e.label))
    .map((e) => `<p class="event">🎉 ${esc(e.name)} ${esc(e.label)}${e.shift && !eventsOf(date).some((x) => x !== e && x.name === e.name) ? `（${e.shift}）` : ""}</p>`).join("");
}
function storeGroups(people) {
  return [...Object.keys(STORES), undefined].map((id) => [id, people.filter((e) => e.store === id)]).filter(([, list]) => list.length);
}
function shiftBlock(date, shift) {
  const people = working(date, shift);
  const groups = storeGroups(people).map(([id, list]) => `<div class="store" style="--c:var(--${id})"><b>${id ? STORES[id] : "お店未定"}</b><ul class="people">${
    list.map((e) => `<li class="${e.state}${state.favs.has(e.name) ? " fav" : ""}">${mark(e)}${e.tag ? `<small>${esc(e.tag)}</small>` : ""}</li>`).join("")}</ul></div>`).join("");
  const plans = people.length && people.every((e) => e.state === "plan") ? "・予定" : "";
  return `<div class="shift"><h3>${shift} <small>${people.length ? `${people.length}人${plans}` : ""}</small></h3>${
    groups || `<p class="none">${filtering() ? "推しの情報はありません" : "まだ情報がありません"}</p>`}</div>`;
}

// ---- 画面 ---------------------------------------------------------------
function renderNear() {
  $("near").innerHTML = [["今日", today()], ["明日", addDays(today(), 1)]].map(([name, date]) =>
    `<article class="card"><h2>${name}<small>${label(date)}</small></h2>${eventLines(date)}${shiftBlock(date, "昼")}${shiftBlock(date, "夜")}
     <button type="button" data-date="${date}">くわしく・投稿を見る</button></article>`).join("");
}
function cell(date) {
  const now = today();
  const day = ["昼", "夜"].map((s) => [s, working(date, s)]);
  const favs = day.flatMap(([s, list]) => list.filter((e) => state.favs.has(e.name)).map((e) => ({ ...e, shift: s })));
  const events = [...new Set(eventsOf(date).map((e) => e.name))];
  return `<button type="button" class="cell${date === now ? " now" : date < now ? " past" : ""}" data-date="${date}" aria-label="${label(date)}">
    <span class="d ${["sun", , , , , , "sat"][weekday(date)] ?? ""}">${+date.slice(8)}</span>
    ${events.length ? `<span class="e">🎉${events.map(esc).join("・")}</span>` : ""}
    ${favs.map((e) => `<span class="f" style="--c:var(--${e.store})">${e.shift}${esc(e.name)}</span>`).join("")}
    ${filtering() ? "" : day.map(([s, list]) => list.length ? `<span class="n">${s} ${list.length}人</span>` : "").join("")}</button>`;
}
function datesOf(month) {
  const count = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}
function renderCalendar() {
  const dates = datesOf(state.month);
  $("view").innerHTML = `<div class="grid">${[...WEEK].map((w, i) => `<span class="wd ${["sun", , , , , , "sat"][i] ?? ""}">${w}</span>`).join("")}${
    "<span></span>".repeat(weekday(dates[0]))}${dates.map(cell).join("")}</div>`;
}
function renderPerson() {
  const names = new Set(state.index.members.filter((m) => !m.left || m.left >= `${state.month}-01`).map((m) => m.name));
  for (const day of Object.values(state.months.get(state.month)?.data.days ?? {}))
    for (const list of Object.values(day)) for (const e of list) names.add(e.name);
  state.who ??= [...state.favs][0] ?? [...names][0];
  names.add(state.who);
  const order = [...names].sort((a, b) => state.favs.has(b) - state.favs.has(a));
  $("who").innerHTML = order.map((n) => `<option${n === state.who ? " selected" : ""} value="${esc(n)}">${state.favs.has(n) ? "★ " : ""}${esc(n)}</option>`).join("");
  const rows = datesOf(state.month).map((date) => {
    const parts = ["昼", "夜"].flatMap((s) => (dayOf(date)[s] ?? []).filter((e) => e.name === state.who).map((e) =>
      `<span class="${e.state}"><b>${s}</b> ${e.state === "cancel" ? "お休みに変更" : `${e.store ? STORES[e.store] : "お店未定"} <small>${esc([STATES[e.state], e.tag, e.time].filter(Boolean).join("・"))}</small>`}</span>`));
    return parts.length ? `<li><button type="button" class="${date < today() ? "past" : ""}" data-date="${date}"><b>${label(date)}</b><span>${parts.join("<br>")}</span></button></li>` : "";
  }).join("");
  $("view").innerHTML = rows ? `<ul class="rows card">${rows}</ul>` : `<p class="card none">この月の情報はまだありません</p>`;
}
function renderUpdated() {
  const times = Object.values(state.index.updated).map((t) => Date.parse(t));
  const last = Math.max(...times);
  const old = times.length && Date.now() - last > FRESH_HOURS * 3600e3;
  $("updated").classList.toggle("old", Boolean(old));
  $("updated").textContent = times.length
    ? `${new Date(last).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 更新${old ? "（自動更新が止まっています）" : ""}` : "";
}
function render() {
  if (!state.index) return;
  const person = state.mode === "person";
  const [y, m] = state.month.split("-");
  $("title").textContent = `${y}年${+m}月`;
  $("near").hidden = person;
  $("person").hidden = !person;
  $("only").hidden = person;
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === state.mode));
  $("only").setAttribute("aria-pressed", filtering());
  $("pick").textContent = state.favs.size ? `推し ${state.favs.size}人` : "推しを選ぶ";
  const months = Object.keys(state.index.months);
  $("prev").disabled = state.month <= months[0];
  $("next").disabled = state.month >= addMonths(today().slice(0, 7), 1) && state.month >= months.at(-1);
  renderUpdated();
  if (person) renderPerson(); else { renderNear(); renderCalendar(); }
}
async function go(month) {
  state.month = month;
  if (state.index.months[month] && !state.months.has(month)) await loadMonth(month).catch(console.error);
  if (state.month === month) { render(); prefetch(); }
}
function sourceLink(e) {
  const id = e.src?.[0];
  const handle = id?.[0] === "o" ? "akibazettai" : member(e.name)?.handle ?? "i";
  return id ? `<a href="https://x.com/${esc(handle)}/status/${esc(id.slice(1))}" target="_blank" rel="noopener">投稿を見る</a>` : "";
}
function openDay(date) {
  const blocks = ["昼", "夜"].map((s) => {
    const all = (dayOf(date)[s] ?? []).filter(visible);
    const row = (e) => `<div class="detail"><b class="${state.favs.has(e.name) ? "fav" : ""} ${e.state === "cancel" ? "cancel" : ""}">${mark(e)}</b><span class="badge">${STATES[e.state]}</span><span>${esc([e.tag, e.time].filter(Boolean).join(" "))}</span>${sourceLink(e)}</div>`;
    const groups = storeGroups(all.filter((e) => e.state !== "cancel")).map(([id, list]) =>
      `<h4 style="color:var(--${id});margin:10px 0 2px">${id ? STORES[id] : "お店未定"}</h4>${list.map(row).join("")}`).join("");
    return `<div class="shift"><h3>${s}</h3>${groups}${all.filter((e) => e.state === "cancel").map(row).join("")}${all.length ? "" : '<p class="none">まだ情報がありません</p>'}</div>`;
  }).join("");
  $("day").innerHTML = `<div class="dialog-head"><h2 id="day-title">${label(date)}</h2><button type="button" data-close>閉じる</button></div>${eventLines(date)}${blocks}`;
  $("day").showModal();
  $("day").scrollTop = 0;
}
function openPicker() {
  const now = today();
  const names = state.index.members.filter((m) => !m.left || m.left >= now).map((m) => m.name);
  for (const n of state.favs) if (!names.includes(n)) names.push(n);
  $("names").innerHTML = names.map((n) => `<button type="button" data-fav="${esc(n)}" aria-pressed="${state.favs.has(n)}">${esc(n)}</button>`).join("");
  $("picker").showModal();
}

// ---- 操作 ---------------------------------------------------------------
document.addEventListener("click", (event) => {
  if (event.target instanceof HTMLDialogElement) return event.target.close();
  const button = event.target.closest("button");
  if (!button || !state.index) return;
  const { date, mode, fav } = button.dataset;
  if (date) openDay(date);
  else if (mode) { state.mode = mode; render(); }
  else if (fav) {
    if (!state.favs.delete(fav)) state.favs.add(fav);
    button.setAttribute("aria-pressed", state.favs.has(fav));
    if (!state.favs.size) state.only = false;
    save(); render();
  }
  else if ("close" in button.dataset) button.closest("dialog").close();
  else if (button.id === "only") {
    if (!state.favs.size) return openPicker();
    state.only = !state.only; save(); render();
  }
  else if (button.id === "pick") openPicker();
  else if (button.id === "prev") go(addMonths(state.month, -1));
  else if (button.id === "next") go(addMonths(state.month, 1));
  else if (button.id === "today") go(today().slice(0, 7));
});
$("who").addEventListener("change", (event) => { state.who = event.target.value; save(); render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 5 * 60e3);
refresh();
