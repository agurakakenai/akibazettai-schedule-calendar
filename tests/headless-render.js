"use strict";

/* 最小の DOM シムでカレンダーを実際に描画し、ランタイムエラーと描画結果を検証する。
   既存のテストは純関数しか通らないため、IIFE が走ったあとの DOM はここでしか確認できない。
   依存パッケージは無し。第1引数で別のチェックアウトも指定できる。 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const { emptyHalfMonthSchedules, halfMonthEvidence, readingSource } = require("./fixtures/half-month-schedules.js");

const repo = process.argv[2] || path.join(__dirname, "..");
const { orderRosterEntries } = require(path.join(repo, "app.js"));
const listeners = [];

function makeClassList() {
  const set = new Set();
  return {
    _set: set,
    add: (...names) => names.forEach((name) => name && set.add(name)),
    remove: (...names) => names.forEach((name) => set.delete(name)),
    contains: (name) => set.has(name),
    get value() {
      return [...set].join(" ");
    }
  };
}

function makeElement(tagName = "div") {
  const element = {
    tagName: String(tagName).toUpperCase(),
    children: [],
    attributes: {},
    dataset: {},
    style: {},
    _text: "",
    hidden: false,
    checked: false,
    value: ""
  };
  element.classList = makeClassList();
  element.appendChild = (child) => {
    if (child && child._isFragment) {
      child.children.forEach((node) => element.children.push(node));
      child.children = [];
    } else if (child) {
      element.children.push(child);
    }
    return child;
  };
  element.append = (...nodes) => nodes.forEach((node) => element.appendChild(node));
  element.replaceChildren = (...nodes) => {
    element.children = [];
    element.append(...nodes);
  };
  element.replaceChild = (child, previous) => {
    const index = element.children.indexOf(previous);
    assert.ok(index >= 0);
    element.children[index] = child;
    return previous;
  };
  element.setAttribute = (key, value) => {
    element.attributes[key] = String(value);
  };
  element.getAttribute = (key) => (key in element.attributes ? element.attributes[key] : null);
  element.addEventListener = (type, fn) => listeners.push({ element, type, fn });
  element.focus = () => { documentShim.activeElement = element; };
  element.showModal = () => { element.open = true; };
  element.close = () => { element.open = false; };
  element.querySelector = () => null;
  element.querySelectorAll = () => [];
  Object.defineProperty(element, "textContent", {
    get() {
      return element._text || element.children.map((child) => child.textContent ?? "").join("");
    },
    set(value) {
      element._text = String(value ?? "");
      element.children = [];
    }
  });
  Object.defineProperty(element, "className", {
    get() {
      return element.classList.value;
    },
    set(value) {
      element.classList._set.clear();
      String(value ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => element.classList._set.add(name));
    }
  });
  return element;
}

// index.html に実際にある id と radio を読み、シムがそれ以外を黙って作らないようにする。
const markup = fs.readFileSync(path.join(repo, "index.html"), "utf8");
const declaredIds = new Set([...markup.matchAll(/\sid="([\w-]+)"/g)].map((match) => match[1]));
const viewModeValues = [...markup.matchAll(/<input[^>]*name="view-mode"[^>]*>/g)].map((tag) => {
  const value = /value="([\w-]+)"/.exec(tag[0]);
  assert.ok(value, `a view-mode radio in index.html has no value: ${tag[0]}`);
  return value[1];
});
assert.ok(viewModeValues.length >= 2, "index.html must offer at least two view modes");

const byId = new Map();
function elementById(id) {
  if (!byId.has(id)) {
    byId.set(id, makeElement("div"));
  }
  return byId.get(id);
}

const viewModeInputs = viewModeValues.map((value) => {
  const input = makeElement("input");
  input.value = value;
  input.attributes.name = "view-mode";
  return input;
});

const documentShim = {
  createElement: makeElement,
  createDocumentFragment: () => {
    const fragment = makeElement("#fragment");
    fragment._isFragment = true;
    return fragment;
  },
  getElementById: elementById,
  querySelector: (selector) => {
    const match = /^#([\w-]+)$/.exec(String(selector).trim());
    assert.ok(match, `the shim only resolves id selectors, got "${selector}"`);
    assert.ok(
      declaredIds.has(match[1]),
      `app.js looks up #${match[1]}, which does not exist in index.html`
    );
    return elementById(match[1]);
  },
  querySelectorAll: (selector) => {
    assert.equal(
      String(selector).trim(),
      'input[name="view-mode"]',
      `the shim does not implement "${selector}"`
    );
    return viewModeInputs;
  },
  addEventListener: (type, fn) => listeners.push({ element: "document", type, fn }),
  documentElement: makeElement("html"),
  body: makeElement("body")
};

const windowShim = {
  PERSONAL_SHIFTS: {
    schemaVersion: 1, complete: false, checkedAt: null, lastSuccessAt: null,
    posts: [], lastRun: { status: "never" }
  },
  // Curated-data baseline; observation integration has its own offline cases.
  OBSERVED_SHIFTS: {
    schemaVersion: 1, complete: false, checkedAt: null, lastSuccessAt: null,
    posts: [], pending: [], lastRun: { status: "never" }
  },
  addEventListener: (type, fn) => listeners.push({ element: "window", type, fn }),
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  localStorage: {
    _store: new Map(),
    getItem(key) {
      return this._store.has(key) ? this._store.get(key) : null;
    },
    setItem(key, value) {
      this._store.set(key, String(value));
    },
    removeItem(key) {
      this._store.delete(key);
    }
  },
  location: { hash: "", search: "" }
};

const sandbox = {
  window: windowShim,
  document: documentShim,
  console,
  Intl,
  Date: class extends Date {
    constructor(...args) {
      super(...(args.length ? args : ["2026-09-06T03:00:00Z"]));
    }
  },
  Math,
  JSON,
  Set,
  Map,
  Array,
  Object,
  String,
  Number,
  Boolean,
  navigator: { language: "ja-JP" }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

function run(relativePath) {
  const file = path.join(repo, relativePath);
  let source = fs.readFileSync(file, "utf8");
  if (relativePath === "app.js") {
    // Exercise in-flight snapshot updates without reintroducing removed UI controls.
    source = source.replace(/\}\)\(\);\s*$/, `window.testRefresh = {
      observations: refreshObservedData, personal: refreshPersonalData, halfMonth: refreshHalfMonthData
    }; })();`);
  }
  vm.runInContext(source, sandbox, { filename: relativePath });
}

run("data/schedule.js");
run("data/store-insights.js");
run("data/members.js");
run("app.js");

const insights = sandbox.window.STORE_INSIGHTS;
const schedule = sandbox.window.SCHEDULE_DATA;

function dispatch(id, type) {
  const refresh = {
    "refresh-observations": "observations", "refresh-personal": "personal", "refresh-half-month": "halfMonth"
  }[id];
  if (refresh) {
    assert.equal(type, "click");
    assert.ok(!declaredIds.has(id), "refresh controls must not exist in the page");
    return windowShim.testRefresh[refresh]();
  }
  const target = elementById(id);
  const matched = listeners.filter((entry) => entry.element === target && entry.type === type);
  assert.ok(matched.length > 0, `#${id} has no "${type}" listener`);
  return Promise.all(matched.map((entry) => entry.fn({ type, target })));
}

function selectViewMode(mode) {
  const input = viewModeInputs.find((candidate) => candidate.value === mode);
  assert.ok(input, `index.html has no "${mode}" view mode`);
  viewModeInputs.forEach((candidate) => {
    candidate.checked = candidate === input;
  });
  const matched = listeners.filter((entry) => entry.element === input && entry.type === "change");
  assert.ok(matched.length > 0, `the "${mode}" radio has no change listener`);
  matched.forEach((entry) => entry.fn({ type: "change", target: input }));
}

function walk(node, out = []) {
  if (!node || !node.children) {
    return out;
  }
  out.push(node);
  node.children.forEach((child) => walk(child, out));
  return out;
}

const withClass = (root, name) =>
  walk(root).filter((node) => node.classList && node.classList.contains(name));

function assertDisplayOrder(members, message) {
  const entries = members.map(member => ({
    name: withClass(member, "maid-name")[0].dataset.name,
    trainee: member.classList.contains("is-trainee")
  }));
  assert.deepEqual(entries.map(entry => entry.name),
    orderRosterEntries(entries, schedule.roster, schedule.kitchenStaff, schedule.normalOrderBefore)
      .map(entry => entry.name), message);
}

const calendar = elementById("calendar");

assert.equal(withClass(calendar, "day-button").length, 30, "the default September view is a full month");
assert.equal(withClass(calendar, "shift-section").length, 0, "shift rosters belong in details, not date cells");
assert.equal(withClass(calendar, "day-events").length, 4, "confirmed events decorate four dates");
assert.equal(withClass(calendar, "weekday").length, 7, "the month is Sunday-first and seven columns");
// Keep the existing forecast-specific assertions on unrecorded dates.
// Recorded rosters are exercised independently below.
const afterRecord = new Date(`${Object.keys(insights.actual).sort().at(-1)}T00:00:00Z`);
afterRecord.setUTCDate(afterRecord.getUTCDate() + 1);
elementById("date-from").value = afterRecord.toISOString().slice(0, 10);
elementById("date-to").value = Object.keys(schedule.schedule).sort().at(-1);
dispatch("date-from", "change");
selectViewMode("forecast");

// --- カレンダー本体 -----------------------------------------------------
const dayCells = withClass(calendar, "calendar-day");
assert.ok(dayCells.length > 0, "the calendar must render day cells");
assert.equal(
  withClass(calendar, "weekday").length,
  7,
  "the calendar must render a 7-column weekday header"
);

const shiftSections = withClass(calendar, "shift-section");
assert.equal(
  shiftSections.length,
  dayCells.length * insights.shifts.length,
  `each day must render ${insights.shifts.length} shift sections`
);

const knownBadges = new Set(["実績", "翌日見込み", "同日の実績", "曜日傾向"]);
const storeIds = new Set(insights.stores.map((store) => store.id));

// 記念日の主役はかならず所属店に立つので、その店だけは見込みの日でも「営業」で確定する。
function hostingStores(dateKey, shift) {
  const entries = schedule.schedule[dateKey]?.[shift] ?? [];
  return new Set(
    entries
      .filter((entry) => entry.featured)
      .map((entry) => insights.maidTendency[entry.name]?.home)
      .filter(Boolean)
  );
}

// 記念日の主役の扱いは、記録の前と後で違う。両方を通ったことを確かめる。
let hostsAhead = 0;
let hostsOnRecord = 0;

for (const cell of dayCells) {
  const label = cell.getAttribute("aria-label");
  const [, year, month, day] = /(\d+)年(\d+)月(\d+)日/.exec(label);
  const cellKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const sections = withClass(cell, "shift-section");
  assert.equal(sections.length, insights.shifts.length, `${cellKey} must render both shifts`);

  sections.forEach((section, shiftIndex) => {
    const shift = insights.shifts[shiftIndex];
    const hosts = hostingStores(cellKey, shift);
    const badges = withClass(section, "store-status-badge");
    assert.equal(badges.length, 1, "each shift section must carry exactly one badge");
    assert.ok(knownBadges.has(badges[0].textContent), `unexpected badge "${badges[0].textContent}"`);
    assert.equal(
      badges[0].getAttribute("aria-hidden"),
      "true",
      "the badge is decorative; the spoken summary carries the same information"
    );

    const outlooks = withClass(section, "store-outlook");
    assert.equal(outlooks.length, 1, "each shift section must carry one store outlook");
    assert.ok(outlooks[0].title, "the outlook must expose its reasoning as a tooltip");

    const spoken = withClass(outlooks[0], "visually-hidden");
    assert.equal(spoken.length, 1, "the outlook must expose exactly one spoken summary");
    assert.ok(
      spoken[0].textContent.includes(badges[0].textContent),
      "the spoken summary must state which basis was used"
    );

    const chipLists = withClass(section, "store-chips");
    assert.equal(chipLists.length, 1, "each shift section must carry one chip list");
    assert.equal(
      chipLists[0].getAttribute("aria-hidden"),
      "true",
      "chips duplicate the spoken summary, so they must be hidden from assistive tech"
    );

    // 表に出るのは、開くと見込んだ店だけ（と僅差で落とした店）。4店ぶん並べても
    // どの店を開けるかは当日決まるので、読み手は選べない。割合は HTML に残る。
    const chips = withClass(section, "store-chip");
    assert.ok(chips.length > 0, "a shift must show at least one shop");
    assert.ok(
      chips.length <= insights.stores.length,
      "a shift cannot show more shops than exist"
    );
    const shownIds = chips.map((chip) => chip.dataset.store);
    assert.deepEqual(
      shownIds,
      [...insights.stores].map((store) => store.id).filter((id) => shownIds.includes(id)),
      "chips must stay in store order"
    );

    const isRecord = badges[0].textContent === "実績";
    chips.forEach((chip) => {
      const storeId = chip.dataset.store;
      assert.ok(storeIds.has(storeId), `unknown store id "${storeId}"`);
      assert.ok(
        chip.title && chip.title.includes(`${insights.headcountProfile[shift][storeId].mode}人態勢`),
        `${storeId} must explain how many staff it usually runs`
      );

      const state = chip.className.split(/\s+/).find((name) => name.startsWith("is-")) ?? "";
      assert.ok(
        /^is-(open|closed|likely|unlikely)$/.test(state),
        `chip must carry a state class, got "${chip.className}"`
      );
      assert.ok(
        /^\d号(営業|休み|\d+%)$/.test(chip.textContent),
        `chip text must be a store label plus a state or a rate, got "${chip.textContent}"`
      );

      const settled = state === "is-open" || state === "is-closed";
      if (isRecord) {
        assert.ok(settled, `${cellKey} ${shift} is recorded, so ${storeId} must be settled`);
      } else if (hosts.has(storeId)) {
        assert.equal(
          state,
          "is-open",
          `${cellKey} ${shift} hosts an event at ${storeId}, so it must be certain to be open`
        );
      } else {
        assert.ok(
          !settled,
          `${cellKey} ${shift} is not recorded, so ${storeId} must stay a probability`
        );
      }
    });

    // 表から消えた店の情報は、読み上げ用テキストに残っていること。
    const described = withClass(section, "visually-hidden")[0]?.textContent ?? "";
    for (const store of insights.stores) {
      assert.ok(
        described.includes(store.short),
        `${store.short} must still be described even when it has no chip`
      );
    }

    // 主役は自分の所属店に割り振られ、確率ではなく確定として出る。
    //
    // ただし記録のある日は別。実際にどこにいたか分かっているので、所属店とは
    // 限らないし、推測でもない。以前はここを分けておらず、記念日の日に記録が
    // 届いた瞬間に落ちた。「記念日だから所属店」は見込みのときの話。
    const settledByRecord = Boolean(insights.actual[cellKey]?.[shift]);
    for (const entry of schedule.schedule[cellKey]?.[shift] ?? []) {
      if (!entry.featured) {
        continue;
      }
      const row = withClass(section, "maid-entry").find(
        (item) => withClass(item, "maid-name")[0].dataset.name === entry.name
      );
      if (settledByRecord) {
        // 記録の日に主役が出ないことはある（予定表に載っていても休むなど）。
        if (row) {
          assert.match(
            row.title,
            /記録があります|にいた記録/,
            `${entry.name} on ${cellKey} ${shift}: this day is on the record, so say so`
          );
          hostsOnRecord += 1;
        }
        continue;
      }
      assert.ok(row, `${entry.name} must be rendered on ${cellKey} ${shift}`);
      // 店は見出しが名乗る。見出しと同じ店ならチップは出さない（繰り返しになる）。
      const lists = withClass(section, "maid-list");
      const labels = withClass(section, "maid-group-label");
      const index = lists.findIndex((list) => withClass(list, "maid-entry").includes(row));
      assert.ok(index >= 0, `${entry.name} must sit in one of the shop groups`);
      assert.equal(
        labels[index].dataset.store,
        schedule.homeStore[entry.name],
        `${entry.name} must be placed at her own store on ${cellKey} ${shift}`
      );
      assert.ok(
        row.title.includes(entry.eventLabel),
        "the tooltip must say the event is what fixes her store"
      );
      assert.ok(
        row.title.includes("確定") || row.title.includes("所属店"),
        "the tooltip must say the event is what makes it certain"
      );
      hostsAhead += 1;
    }
  });
}
assert.ok(hostsAhead > 0, "no anniversary falls before a record, so that wording is untested");

// --- メイドさんの行 -----------------------------------------------------
const roster = new Set(schedule.roster);
// 記録には、予定表に載らない方（見習いなど）も出てくる。名簿だけで照合すると
// 記録を出した日に落ちるので、記録に名前がある人も知っている人として扱う。
const recordedNames = new Set(
  Object.values(insights.actualRoster ?? {}).flatMap((day) =>
    Object.values(day).flatMap((entry) => Object.values(entry.stores).flat())
  )
);
const maidEntries = withClass(calendar, "maid-entry");
// 見込みの見習いにゃんこは名前を持たない。実在の顔ぶれを数えるときは外す。
const realMaidEntries = maidEntries.filter(
  (entry) => !entry.classList.contains("is-trainee-guess")
);
assert.ok(maidEntries.length > 0, "the default range must render some maids");

for (const entry of maidEntries) {
  const names = withClass(entry, "maid-name");
  assert.equal(names.length, 1, "each maid entry must render exactly one name");
  // 見習いにゃんこの見込みは、誰なのかが分からないので名前を名乗らない。
  if (entry.classList.contains("is-trainee-guess")) {
    continue;
  }
  assert.ok(
    roster.has(names[0].dataset.name) || recordedNames.has(names[0].dataset.name),
    `unknown maid "${names[0].textContent}"`
  );

  const chips = withClass(entry, "maid-store-chip");
  assert.ok(chips.length <= 1, "a maid entry must not render more than one store chip");
  if (chips.length === 1) {
    assert.ok(storeIds.has(chips[0].dataset.store), "the maid chip must name a known store");
    assert.equal(
      chips[0].getAttribute("aria-hidden"),
      "true",
      "the maid chip is covered by the entry's aria-label"
    );
    assert.ok(entry.title, "a maid entry with a chip must explain it in a tooltip");
    assert.ok(
      entry.getAttribute("aria-label"),
      "a maid entry with a chip must expose the same information to screen readers"
    );
    assert.ok(
      entry.getAttribute("aria-label").startsWith(names[0].textContent),
      "the aria-label must lead with the maid's name"
    );
  }
}

const linkedNames = withClass(calendar, "maid-name").filter((node) => node.tagName === "A");
assert.equal(linkedNames.length, 265, "reviewed half-month sources link only their exact person/date/shift");
const reviewedUrls = new Set(schedule.sourceConfirmedPlans.map(plan => plan.source.url));
assert.ok(linkedNames.every(node => reviewedUrls.has(node.href)),
  "daily names must use their verified source, never a profile fallback");

// 1人ずつ独立に決めると全員が1号店になるので、複数店に割れることを確かめる。
// ただし少人数のシフトは1店で収まるのが正しいので、標準人数を超えた場合だけ2店以上を要求する。
// 割り振り先は見出しが名乗る（チップは見出しと違う店のときだけ出る）。
let splitSections = 0;
let forcedSections = 0;
for (const cell of dayCells) {
  const [, year, month, day] = /(\d+)年(\d+)月(\d+)日/.exec(cell.getAttribute("aria-label"));
  const cellKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  withClass(cell, "shift-section").forEach((section, shiftIndex) => {
    const shift = insights.shifts[shiftIndex];
    const assigned = withClass(section, "maid-group-label").map((label) => label.dataset.store);
    if (assigned.length === 0) {
      return;
    }
    if (new Set(assigned).size > 1) {
      splitSections += 1;
    }
    const biggestShop = Math.max(...Object.values(insights.typicalHeadcount[shift]));
    const scheduled = (schedule.schedule[cellKey]?.[shift] ?? []).length;
    if (scheduled > biggestShop) {
      forcedSections += 1;
      assert.ok(
        new Set(assigned).size > 1,
        `${cellKey} ${shift} has ${scheduled} maids, more than any single shop holds, so it must open more than one`
      );
    }
  });
}
assert.ok(forcedSections > 0, "the schedule must contain a shift too big for a single shop");
assert.ok(splitSections > 0, "some shifts must spread across stores");

const allAssigned = withClass(calendar, "maid-group-label").map((label) => label.dataset.store);
assert.ok(
  new Set(allAssigned).size >= 2,
  "the calendar must not send every maid to the same store"
);

// 開く店舗の数は日によって変わる。最頻値で固定すると3店舗の日も1店舗の日も出せない。
const shopCounts = new Set();
for (const cell of dayCells) {
  withClass(cell, "shift-section").forEach((section) => {
    const assigned = withClass(section, "maid-group-label").map((label) => label.dataset.store);
    if (assigned.length > 0) {
      shopCounts.add(new Set(assigned).size);
    }
  });
}
assert.ok(
  shopCounts.size >= 2,
  `the calendar must not use the same shop count everywhere, got ${[...shopCounts].join(",")}`
);
for (const count of shopCounts) {
  assert.ok(
    (insights.openCountPerShift["昼"][String(count)] ?? 0) +
      (insights.openCountPerShift["夜"][String(count)] ?? 0) > 0,
    `${count} shops open at once has never actually happened`
  );
}

const featured = maidEntries.filter((entry) => entry.classList.contains("is-featured"));
assert.ok(featured.length > 0, "the September range still contains featured shifts");
for (const entry of featured) {
  assert.ok(
    entry.getAttribute("aria-label").includes("主役"),
    "a featured maid must keep her event description"
  );
}


// 予測モードでは、店舗ごとに見出しを付けてまとめる。
// 一本のリストに混ぜると掲載順が飛ぶので、並びが崩れて見える。
const rosterIndex = new Map(schedule.roster.map((name, index) => [name, index]));
const storeOrder = new Map(insights.stores.map((store, index) => [store.id, index]));
let groupedSections = 0;

for (const section of shiftSections) {
  const labels = withClass(section, "maid-group-label");
  const lists = withClass(section, "maid-list");
  if (withClass(section, "maid-entry").length === 0) {
    continue;
  }
  groupedSections += 1;
  assert.equal(labels.length, lists.length, "every group must have a heading");

  let previousRank = -1;
  labels.forEach((label, index) => {
    const storeId = label.dataset.store;
    assert.ok(storeIds.has(storeId), `unknown store heading "${storeId}"`);
    const rank = storeOrder.get(storeId);
    assert.ok(rank > previousRank, "shop headings must follow the shop order");
    previousRank = rank;

    const members = withClass(lists[index], "maid-entry");
    assert.ok(members.length > 0, "a shop heading must have maids under it");
    assert.equal(
      label.textContent,
      insights.stores.find((store) => store.id === storeId).short,
      "the common heading names the store without repeating a tally"
    );

    assertDisplayOrder(members, `${storeId}: first-service rank, trainees and kitchen`);
    for (const member of members) {
      const name = withClass(member, "maid-name")[0].dataset.name;

      // 見出しがその店を名乗っているので、チップは繰り返さない。
      assert.equal(
        withClass(member, "maid-store-chip").length,
        0,
        `${name} sits under ${storeId}, so her row must not repeat the shop`
      );
    }
  });
}
assert.ok(groupedSections > 0, "some shifts must render grouped line-ups");

// --- 表示モードの切り替え -----------------------------------------------
assert.ok(
  withClass(calendar, "store-chip").length > 0,
  "the forecast mode must show the store outlook"
);

selectViewMode("roster");
assert.equal(
  withClass(calendar, "store-chip").length,
  0,
  "the roster mode must not show any store outlook"
);
assert.equal(
  withClass(calendar, "store-status-badge").length,
  0,
  "the roster mode must not show the basis badges"
);
assert.equal(
  withClass(calendar, "maid-store-chip").length,
  0,
  "the roster mode must not guess where each maid will be"
);
// 見込みの見習いにゃんこは予測なので、予測を隠すモードでは出ない。
// 実在のメイドさんの顔ぶれが変わっていないことだけを見る。
assert.equal(
  withClass(calendar, "maid-entry").filter((entry) => entry.classList.contains("is-trainee-guess")).length,
  0,
  "the roster mode must not guess at trainees it cannot name"
);
assert.equal(
  withClass(calendar, "maid-entry").length,
  realMaidEntries.length,
  "switching modes must not change who is on the calendar"
);

// 素の並びは data/schedule.js の公式順に戻る。
const rosterOrder = new Map(schedule.roster.map((name, index) => [name, index]));
for (const cell of withClass(calendar, "calendar-day")) {
  for (const section of withClass(cell, "shift-section")) {
    assertDisplayOrder(withClass(section, "maid-entry"),
      "the roster mode must keep the shared display order");
  }
}

selectViewMode("forecast");
assert.ok(
  withClass(calendar, "store-chip").length > 0,
  "switching back must restore the store outlook"
);

// --- 人 → 日付 → 店 のモード -------------------------------------------
// この画面は店ごとの画面と同じ割り振りを引く約束になっている。別々に計算すると
// 「カレンダーでは2号店、人の一覧では3号店」という食い違いが黙って出るので、
// 二つの画面から同じ (人・日付・シフト) を拾って突き合わせる。
const placementsByView = new Map();
for (const cell of withClass(calendar, "calendar-day")) {
  const [, , month, day] = /(\d+)年(\d+)月(\d+)日/.exec(cell.getAttribute("aria-label"));
  const stopKey = `${Number(month)}/${Number(day)}`;
  withClass(cell, "shift-section").forEach((section, shiftIndex) => {
    const shift = insights.shifts[shiftIndex];
    // 割り振り先は見出しが名乗る。チップは見出しと違う店のときしか出ない。
    // キッチンの一覧は店を名乗らないので、そこに入った時点で見出しを手放す。
    let current = null;
    for (const node of walk(section)) {
      if (!node.classList) {
        continue;
      }
      if (node.classList.contains("maid-group-label")) {
        current = node.dataset.store || null;
      } else if (
        node.classList.contains("maid-kitchen-list") ||
        node.classList.contains("maid-trainee-list") ||
        // 見出し自体でも手放す。開く店の名前を持つようになったので、拾わない
        // ことに頼らず、そこから先は店を名乗っていない領域だと決めておく。
        node.classList.contains("maid-kitchen-label") ||
        node.classList.contains("maid-trainee-label")
      ) {
        current = null;
      } else if (node.classList.contains("maid-name") && current) {
        placementsByView.set(`${node.dataset.name}|${stopKey} ${shift}`, current);
      }
    }
  });
}
assert.ok(placementsByView.size > 0, "the forecast mode must place maids in shops");

selectViewMode("maid");
assert.equal(
  withClass(calendar, "calendar-day").length,
  0,
  "the maid mode replaces the calendar grid"
);

const plans = withClass(calendar, "maid-plan");
assert.ok(plans.length > 0, "the maid mode must list some maids");
assert.ok(
  plans.length <= schedule.roster.length,
  "the maid mode cannot list more maids than the roster holds"
);

const stopStates = new Set();
const planNames = [];
let agreed = 0;
let accuracyShown = 0;
let unmeasuredShown = 0;
// 記録のある日と、これからの日。既定期間は丸ごと未来なので、ここで通るのは
// 未来の側だけ。記録の側は下の「過ぎた日とこれからの日を混ぜない」で見る。
const lastRecorded = Object.keys(insights.actual).sort().at(-1);
let guessedAhead = 0;
for (const plan of plans) {
  const heading = withClass(plan, "maid-name");
  assert.equal(heading.length, 1, "each plan must name exactly one maid");
  const name = heading[0].dataset.name;
  assert.ok(
    roster.has(name) || recordedNames.has(name),
    `unknown maid "${name}" in the maid mode`
  );
  planNames.push(name);

  const stops = withClass(plan, "maid-plan-stop");
  assert.ok(stops.length > 0, "a plan with no shifts must not be rendered at all");

  // 件数を先に言っておかないと、外れが縦に積み上がったときに裏切りに見える。
  const notes = withClass(plan, "maid-plan-note");
  assert.equal(notes.length, 1, "each plan must carry exactly one caveat");
  assert.match(notes[0].textContent, /\d+件/, "the caveat must count the days it is guessing at");

  // 的中はその人の実測。全体値で代用したり、母数を落としたりしていないこと。
  const measured = insights.maidTendency?.[name]?.accuracy;
  const caveat = notes[0].textContent;
  if (measured && plan !== undefined) {
    const stopsHere = withClass(plan, "maid-plan-stop");
    const open = stopsHere.filter((s) => !s.classList.contains("is-open")).length;
    if (open > 0) {
      assert.ok(
        caveat.includes(`${measured.n}件を試して`),
        `${name}: the caveat must say how many tries the rate is based on`
      );
      assert.ok(
        caveat.includes(`${Math.round(measured.rate * 100)}%`),
        `${name}: the caveat must quote her own measured rate`
      );
      // 主語はこちら側に置く。低い数字が出る方もいるので「当てられ」と書く。
      assert.ok(
        caveat.includes("当てられて"),
        `${name}: the sentence must put the guessing on us, not on her`
      );
      assert.ok(caveat.includes("条件付き"), "the measured rate assumes the true opening set");
      assert.ok(caveat.includes("本番の精度ではありません"), "conditional scores are not shipped itinerary accuracy");
      if (open > 1) assert.ok(caveat.includes("独立"), "p^n requires an explicit independence assumption");
      if (schedule.kitchenStaff.includes(name)) {
        assert.ok(caveat.includes("キッチン"), `${name}: a kitchen maid must get the reason too`);
      }
      accuracyShown += 1;
    }
  } else if (!measured) {
    assert.ok(
      caveat.includes("測れていません"),
      `${name}: without a measured rate the caveat must say so, not borrow one`
    );
    assert.doesNotMatch(
      caveat,
      /\d+%当てられ/,
      `${name}: an unmeasured maid must not be handed someone else's figure`
    );
    unmeasuredShown += 1;
  }

  const counted = withClass(plan, "maid-plan-count");
  assert.equal(counted.length, 1, "each plan must show its own shift count");
  assert.equal(counted[0].textContent, `${stops.length}件`, "the count must match the list");

  // 日付は行ごとに書く。片シフトだけの日が83%なので、日ごとに束ねても
  // ほとんどの行は1件のままで、入れ子が増えるだけになる。
  assert.deepEqual(
    stops.map((stop) => stop.dataset.date),
    [...stops.map((stop) => stop.dataset.date)].sort(),
    "a plan must read in date order"
  );
  assert.equal(
    withClass(plan, "maid-plan-stops").length,
    1,
    "a plan must keep one flat list of shifts"
  );

  for (const stop of stops) {
    const label = withClass(stop, "maid-plan-when")[0].textContent;
    const [, month, day] = stop.dataset.date.split("-").map(Number);
    const shift = insights.shifts.find((candidate) => label.endsWith(candidate));
    assert.ok(shift, `a stop must name a real shift, got "${label}"`);
    // 日付は行に書く。曜日も添える（「9/3」だけでは何曜日か分からない）。
    assert.ok(
      label.startsWith(`${month}/${day}(`),
      `a stop must lead with its own date and weekday, got "${label}"`
    );
    const when = `${month}/${day} ${shift}`;
    const where = withClass(stop, "maid-plan-where")[0];
    const storeId = where.dataset.store;
    assert.ok(
      storeId === "" || storeIds.has(storeId),
      `the maid mode named an unknown shop "${storeId}"`
    );
    // 確度の低い日を空欄にすると「出ない日」と読まれる。かならず何か書く。
    assert.ok(where.textContent.length > 0, "a stop must never render an empty shop");
    if (storeId === "") {
      assert.equal(where.textContent, "未発表", "an unplaced stop must say so in words");
    }
    // 色だけで確度を伝えないよう、状態はクラスで分け、読み上げ文も添える。
    const state = ["open", "likely", "unlikely", "unknown"].find((candidate) =>
      stop.classList.contains(`is-${candidate}`)
    );
    assert.ok(state, `a stop carries no state class: ${stop.classList.value}`);
    stopStates.add(state);
    assert.ok(stop.title, "a stop must explain itself in a tooltip");
    // 過ぎた日とこれからの日を混ぜない。記念日は主役の所属店を「営業」で確定
    // させるので、店の状態だけを見ていると、同じ店に置かれた他の人まで確定に
    // 見える。実際に未来の日付で「◯号店にいた記録があります」と出ていた。
    if (stop.dataset.date > lastRecorded) {
      assert.doesNotMatch(
        stop.title,
        /記録が/,
        `${name} ${when}: this day has not happened yet, so there is no record of it`
      );
      assert.ok(
        !stop.classList.contains("is-open") || stop.title.includes("主役"),
        `${name} ${when}: only the host of an anniversary may read as settled before the day`
      );
      guessedAhead += 1;
    }
    // 置いた理由には予定表の顔ぶれも入っている。営業率だけを表に出すと
    // 「15%の店になぜ置いたのか」と読まれるので、本文では数字を名乗らない。
    assert.doesNotMatch(
      stop.title,
      /\d+%/,
      "a stop must not quote a bare opening rate it did not decide on"
    );
    const kept = withClass(stop, "maid-plan-rate");
    assert.ok(kept.length <= 1, "a stop must not carry more than one hidden rate");
    if (kept.length === 1) {
      assert.match(kept[0].textContent, /^\d+%$/, "the hidden rate must stay readable in the markup");
    }
    // 読み上げは aria-label だけ。同じ文を隠し要素にも置くと二度読まれる。
    const spoken = stop.getAttribute("aria-label");
    assert.ok(spoken, "a stop must expose its explanation to screen readers");
    assert.ok(spoken.startsWith(label), "the spoken text must say which day it is talking about");
    assert.ok(spoken.endsWith(stop.title), "the spoken text and the tooltip must not drift apart");
    assert.equal(
      withClass(stop, "visually-hidden").length,
      0,
      "the aria-label already carries the explanation; a hidden copy would be read twice"
    );

    const seen = placementsByView.get(`${name}|${when}`);
    if (seen !== undefined) {
      agreed += 1;
      assert.equal(
        storeId,
        seen,
        `${name} ${when}: the maid mode says ${storeId} but the calendar says ${seen}`
      );
    }
  }
}
assert.ok(agreed > 0, "the two views must overlap enough to be compared at all");
assert.ok(
  guessedAhead > 0,
  "no stop falls after the last record, so the wording for days ahead is untested"
);
assert.ok(
  accuracyShown > 0,
  "no plan quoted a measured accuracy, so that wording is untested"
);
assert.ok(
  stopStates.size >= 2,
  `every stop looks equally certain (${[...stopStates].join(",")}), so the reader cannot tell them apart`
);

// 並びは公式の掲載順のまま。モードを変えても顔ぶれの順序は変わらない。
// 記録にしかいない方は名簿に位置が無いので、最後にまとめて並ぶ。
const displayRoster = [...schedule.roster];
for (const [name, before] of Object.entries(schedule.normalOrderBefore ?? {})) {
  displayRoster.splice(displayRoster.indexOf(name), 1);
  displayRoster.splice(displayRoster.indexOf(before), 0, name);
}
const planOrder = planNames.map((name) => displayRoster.includes(name) ? displayRoster.indexOf(name) : Infinity);
assert.deepEqual(
  planOrder,
  [...planOrder].sort((a, b) => a - b),
  "the maid mode must keep the roster order with the saved normal-member anchors"
);

selectViewMode("forecast");
assert.equal(
  withClass(calendar, "maid-plan").length,
  0,
  "switching back must clear the per-maid list"
);
assert.ok(
  withClass(calendar, "calendar-day").length > 0,
  "switching back must restore the calendar grid"
);

// カレンダーの下に解説ブロックは出さない。根拠は README にまとめてある。
assert.equal(
  walk(elementById("calendar")).filter((node) =>
    node.classList && (node.classList.contains("insight-notes") || node.classList.contains("unlisted-maids"))
  ).length,
  0,
  "the long explanation block must stay out of the page"
);

// --- キッチンにゃんこを隠す ---------------------------------------------
const kitchenNames = new Set(schedule.kitchenStaff);

// 絞り込みの一覧でも、キッチンにゃんこはキッチンだと分かること。
// `roster` にはフロアもキッチンも一緒に入っている（公式サイトがどちらも
// 「メイドさん紹介」に載せていて、キッチンの方も予定表に出るため）。分ける
// のは `kitchenStaff` の役目で、一覧では 🍳 とクラスで見分けられる状態を保つ。
// 実際に「キッチンに追記しただけで、キャストの側から消えていない」と読まれた。
{
  const rows = walk(elementById("maid-checkboxes")).filter(
    (node) => node.classList?.contains("checkbox-label")
  );
  // The filter lists the registry roster: the legacy roster plus members registered after it.
  const laterRegistered = sandbox.window.MEMBER_REGISTRY.members
    .filter(member => member.membership === "active" && !schedule.roster.includes(member.canonicalName));
  assert.equal(rows.length, schedule.roster.length + laterRegistered.length, "the filter must list the whole roster");
  let marked = 0;
  for (const row of rows) {
    const name = row.dataset.name;
    assert.equal(walk(row).find(node => node.tagName === "INPUT").value, name);
    if (name === "まこっちゃん") {
      assert.match(row.textContent, /まこと/);
      assert.doesNotMatch(row.textContent, /まこっちゃん/);
    }
    const isCook = kitchenNames.has(name);
    assert.ok(schedule.roster.includes(name) || laterRegistered.some(member => member.canonicalName === name),
      `the filter listed an unknown name "${name}"`);
    assert.equal(
      Boolean(row.classList?.contains("is-kitchen")),
      isCook,
      `${name}: the filter row must say whether she is kitchen staff`
    );
    // 色やクラスだけで伝えない。読み上げにも文字を残す。
    const badge = withClass(row, "kitchen-badge");
    assert.equal(badge.length, isCook ? 1 : 0, `${name}: the mark must match her role`);
    if (isCook) {
      assert.equal(
        badge[0].getAttribute("aria-label"),
        "キッチンにゃんこ",
        `${name}: the mark must be readable, not just an emoji`
      );
      // 読み上げだけでは目で見て分からない。見えている印も要る。
      assert.ok(
        badge[0].textContent.length > 0,
        `${name}: the mark must be visible as well as spoken`
      );
      assert.ok(
        (row.textContent ?? "").startsWith(schedule.displayNames?.[name] ?? name),
        `${name}: the mark goes after the name, not inside it`
      );
      marked += 1;
    }
  }
  assert.equal(marked, kitchenNames.size, "every kitchen maid must be marked in the filter");
}

const kitchenBefore = withClass(calendar, "maid-entry").filter((entry) =>
  kitchenNames.has(withClass(entry, "maid-name")[0].dataset.name)
).length;
assert.ok(kitchenBefore > 0, "the default range must show some kitchen staff");

const chipsBeforeHiding = withClass(calendar, "store-chip").length;
const assignedBeforeHiding = withClass(calendar, "maid-group-label").map(
  (label) => label.dataset.store
);

elementById("hide-kitchen").checked = true;
dispatch("hide-kitchen", "change");

assert.equal(
  withClass(calendar, "maid-entry").filter((entry) =>
    kitchenNames.has(withClass(entry, "maid-name")[0].dataset.name)
  ).length,
  0,
  "checking the box must hide every kitchen maid"
);
assert.equal(
  withClass(calendar, "maid-entry").length,
  maidEntries.length - kitchenBefore,
  "only the kitchen maids may disappear"
);
assert.equal(
  withClass(calendar, "store-chip").length,
  chipsBeforeHiding,
  "hiding the kitchen must not change the store outlook"
);

// 隠しても割り振りは動かない。残った人の店は同じまま。見出しが名乗る。
const stillShown = withClass(calendar, "maid-group-label").map((label) => label.dataset.store);
assert.ok(
  stillShown.every((store) => assignedBeforeHiding.includes(store)),
  "the remaining maids must keep the shops they were already assigned to"
);

// フィルター側でもキッチンは操作できなくなる。
const mutedLabels = withClass(elementById("maid-checkboxes"), "is-muted");
assert.equal(mutedLabels.length, kitchenNames.size, "every kitchen row must be greyed out");

elementById("hide-kitchen").checked = false;
dispatch("hide-kitchen", "change");
assert.equal(
  withClass(calendar, "maid-entry").length,
  maidEntries.length,
  "unchecking the box must bring the kitchen maids back"
);

// --- 絞り込みを変えても店舗の見込みは残る -------------------------------
const beforeChips = withClass(calendar, "store-chip").length;
dispatch("clear-all", "click");
assert.equal(
  withClass(calendar, "maid-entry").length,
  0,
  "clearing the maid filter must hide every maid"
);
assert.equal(
  withClass(calendar, "store-chip").length,
  beforeChips,
  "the store outlook must not depend on the maid filter"
);

dispatch("select-all", "click");
assert.equal(
  withClass(calendar, "maid-entry").length,
  maidEntries.length,
  "re-selecting every maid must restore the original entries"
);

// --- 実績・見込みの月へ移動する -----------------------------------------
// 実績は日ごとに伸びるので、月を決め打ちしない。記録の最終日を含む月まで動かす。
const lastActual = Object.keys(insights.actual).sort().at(-1);
const shiftDate = (key, days) => {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const monthOf = (key) => key.slice(0, 7);

elementById("date-from").value = shiftDate(lastActual, -5);
dispatch("date-from", "change");
elementById("date-to").value = shiftDate(lastActual, 2);
dispatch("date-to", "change");

// カレンダーは schedule.js の initialMonth から始まる。記録の月まで前後させる。
const monthsBetween = (from, to) => {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
};
let steps = monthsBetween(monthOf(schedule.initialMonth), monthOf(lastActual));
while (steps < 0) {
  dispatch("previous-month", "click");
  steps += 1;
}
while (steps > 0) {
  dispatch("next-month", "click");
  steps -= 1;
}

const shiftBasis = (section) => withClass(section, "recorded-roster")[0]?.dataset.recordType
  ?? withClass(section, "store-status-badge")[0]?.textContent;
const recordMonthBadges = withClass(calendar, "calendar-day").map((cell) => ({
  day: withClass(cell, "day-number")[0].textContent,
  badges: withClass(cell, "shift-section").map(shiftBasis)
}));
const rendered = new Set(recordMonthBadges.flatMap((cell) => cell.badges));
assert.ok(rendered.has("recorded"), "the recorded window must render the shared recorded roster");

const dayLabel = (key) => String(Number(key.slice(-2)));
const lastActualCell = recordMonthBadges.find((cell) => cell.day === dayLabel(lastActual));
assert.ok(lastActualCell, `${lastActual} must be visible in the selected range`);
// 最新の記録日は片シフトだけのことがある（その日の夜がまだ来ていない等）。
const recordedShifts = Object.keys(insights.actual[lastActual]).length;
assert.equal(
  lastActualCell.badges.filter((badge) => badge === "recorded" || badge === "実績").length,
  recordedShifts,
  `${lastActual} must distinguish records from forecasts without a repeated badge`
);

const forecastKey = shiftDate(lastActual, 1);
if (monthOf(forecastKey) === monthOf(lastActual)) {
  const forecastCell = recordMonthBadges.find((cell) => cell.day === dayLabel(forecastKey));
  assert.ok(forecastCell, `${forecastKey} must be visible in the selected range`);
  // 見込みは前日の同じシフトの記録から出す。前日が片シフトだけなら、
  // もう片方は前日を引けないので曜日傾向に落ちる。
  assert.equal(
    forecastCell.badges.filter((badge) => badge === "翌日見込み").length,
    recordedShifts,
    `${forecastKey} must forecast exactly the ${recordedShifts} shift(s) recorded the day before`
  );
}

// 片方のシフトしか記録が無い日は、記録のある側だけが 実績 になる。
const partialDate = Object.keys(insights.actual).find(
  (date) =>
    monthOf(date) === monthOf(lastActual) &&
    date >= shiftDate(lastActual, -5) &&
    Object.keys(insights.actual[date]).length === 1
);
if (partialDate) {
  const cell = recordMonthBadges.find((entry) => entry.day === dayLabel(partialDate));
  assert.ok(cell, `${partialDate} must be visible in the selected range`);
  assert.equal(
    cell.badges.filter((badge) => badge === "recorded" || badge === "実績").length,
    1,
    `${partialDate} has one recorded shift, so exactly one 実績 badge is correct`
  );
  // 記録の無い側は、同じ日のもう片方の実績から見込むか、曜日傾向に落ちる。
  // どちらでもよいが、「実績」を名乗ってはいけない（＝休みと読まれてはいけない）。
  const fallback = cell.badges.filter((badge) => badge !== "recorded" && badge !== "実績");
  assert.equal(
    fallback.length,
    1,
    `${partialDate}'s missing shift must fall back instead of being called closed`
  );
  assert.ok(
    knownBadges.has(fallback[0]),
    `${partialDate}'s fallback badge must be one we know, got "${fallback[0]}"`
  );
}

// --- 人ごとの画面で、過ぎた日とこれからの日を混ぜない -------------------
// 上の既定期間は丸ごと未来なので、「記録があります」の側が一度も通らない。
// いまの期間は記録の最終日をまたいでいるので、両側を同じ画面から読める。
selectViewMode("maid");
let citedRecord = 0;
let guessedHere = 0;
for (const plan of withClass(calendar, "maid-plan")) {
  const who = withClass(plan, "maid-name")[0].dataset.name;
  for (const stop of withClass(plan, "maid-plan-stop")) {
    const on = stop.dataset.date;
    if (on > lastActual) {
      // 記念日は主役の所属店を「営業」で確定させる。店の状態だけを見ていると、
      // 同じ店に置かれた他の人まで確定に見え、未来の日付に「◯号店にいた記録が
      // あります」と出る。店が開くことと、その人がそこにいることは別の話。
      assert.doesNotMatch(
        stop.title,
        /記録が/,
        `${who} ${on}: this day has not happened yet, so there is no record of it`
      );
      guessedHere += 1;
    } else if (insights.actual[on]) {
      assert.match(
        stop.title,
        /記録が|主役/,
        `${who} ${on}: this day is on the record, so do not call it a guess`
      );
      if (stop.title.includes("記録が")) {
        citedRecord += 1;
      }
    }
  }
}
assert.ok(citedRecord > 0, "no stop cites a record, so the wording for days gone by is untested");
assert.ok(guessedHere > 0, "no stop falls after the last record, so the other wording is untested");


// 予測モードに戻して、その日そのシフトに誰が出ていたかを画面から読む。
selectViewMode("forecast");
const recordedCells = withClass(calendar, "calendar-day").filter((cell) =>
  withClass(cell, "recorded-roster").some((block) => block.dataset.recordType === "recorded")
);
assert.ok(recordedCells.length > 0, "the recorded window must render some recorded days");

let checkedRecordedShifts = 0;
let traineesShown = 0;
for (const cell of recordedCells) {
  const [, year, month, day] = /(\d+)年(\d+)月(\d+)日/.exec(cell.getAttribute("aria-label"));
  const cellKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  withClass(cell, "shift-section").forEach((section, shiftIndex) => {
    const shift = insights.shifts[shiftIndex];
    const record = insights.actualRoster?.[cellKey]?.[shift];
    if (!record) {
      return;
    }
    checkedRecordedShifts += 1;
    const blocks = withClass(section, "recorded-roster");
    assert.equal(blocks.length, 1, `${cellKey} ${shift}: use the common record renderer`);
    assert.equal(blocks[0].dataset.recordType, "recorded");
    for (const redundant of ["store-status-badge", "store-outlook", "shift-evidence", "entry-evidence", "unmatched-roster"]) {
      assert.equal(withClass(section, redundant).length, 0, `${cellKey} ${shift}: no ${redundant} repetition`);
    }
    const details = withClass(section, "observation-details");
    assert.equal(details.length, 0, "curated records without individual URLs do not create empty disclosures");
    assert.doesNotMatch(section.textContent, /data\/store-insights|データ生成|投稿URL/);
    assert.equal(withClass(section, "maid-list").length, withClass(section, "maid-group-label").length);
    assert.ok(withClass(section, "maid-list").every((list) => list.children.length > 0),
      "recorded store groups must never be empty");
    const shown = withClass(section, "maid-entry").map(
      (entry) => withClass(entry, "maid-name")[0].dataset.name
    );
    const inRecord = Object.values(record.stores).flat();
    assert.deepEqual(
      [...shown].sort(),
      [...inRecord].sort(),
      `${cellKey} ${shift}: the calendar must show the maids the record names, no more and no fewer`
    );

    // 予定表に名前があってもお休みだった方は出さない。出すと「未定」と書くことになる。
    const posted = (schedule.schedule[cellKey]?.[shift] ?? []).map((entry) => entry.name);
    for (const name of posted) {
      if (!inRecord.includes(name)) {
        assert.ok(
          !shown.includes(name),
          `${cellKey} ${shift}: ${name} was on the rota but not in the record, so she must not be shown`
        );
      }
    }

    // 割り振り先も記録どおり。見出しがその店を名乗る。
    let group = null;
    for (const node of walk(section)) {
      if (!node.classList) {
        continue;
      }
      if (node.classList.contains("maid-group-label")) {
        group = node.dataset.store || null;
      } else if (node.classList.contains("maid-name") && group) {
        assert.ok(
          record.stores[group]?.includes(node.dataset.name),
          `${cellKey} ${shift}: ${node.textContent} is under ${group}, which the record does not say`
        );
      }
    }

    // 見習いにゃんこの印。判定した日だけ、判定された人にだけ付く。
    const judged = Array.isArray(record.trainees);
    for (const entry of withClass(section, "maid-entry")) {
      const name = withClass(entry, "maid-name")[0].dataset.name;
      const marked = withClass(entry, "maid-trainee");
      const expected = judged && record.trainees.includes(name);
      assert.equal(
        marked.length,
        expected ? 1 : 0,
        `${cellKey} ${shift}: ${name} ${expected ? "is" : "is not"} a trainee in the record`
      );
      if (marked.length === 1) {
        traineesShown += 1;
        assert.equal(marked[0].textContent, "🔰", "the trainee mark must be the badge emoji");
        assert.equal(
          marked[0].getAttribute("aria-hidden"),
          "true",
          "the mark is decorative; the entry's own label carries the words"
        );
        // 色や絵文字だけに頼らない。読み上げにも枠線にも出す。
        assert.ok(
          entry.classList.contains("is-trainee"),
          "a trainee entry must be marked in the class list too, not only by the emoji"
        );
        assert.ok(
          (entry.getAttribute("aria-label") ?? "").includes("見習いにゃんこ"),
          "a trainee must be described in words for screen readers"
        );
        assert.ok(
          (entry.title ?? "").includes("見習いにゃんこ"),
          "a trainee must be named in the tooltip too"
        );
      }
    }

    // 記録の日に確率は出さない。誰がどこにいたかは分かっている。
    for (const entry of withClass(section, "maid-entry")) {
      assert.doesNotMatch(
        entry.title ?? "",
        /\d+%/,
        `${cellKey} ${shift}: a recorded shift must not quote odds for a maid`
      );
    }
  });
}
assert.ok(checkedRecordedShifts > 0, "at least one recorded shift must have been checked");
assert.ok(traineesShown > 0, "the recorded window must include a trainee, or the mark is untested");

// --- 見込みのシフトに、名前の分からない見習いにゃんこを出す -------------
// 人数は「1店あたり × 開く店の数」を丸めた値。データ側の割合は半減期30日で
// 動くので、期待値は表から引き直す（数字を書くと集計のたびに落ちる）。
let guessedShifts = 0;
let guessedTotal = 0;
let headedTrainees = 0;
for (const cell of withClass(calendar, "calendar-day")) {
  const [, year, month, day] = /(\d+)年(\d+)月(\d+)日/.exec(cell.getAttribute("aria-label"));
  const cellKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  withClass(cell, "shift-section").forEach((section, shiftIndex) => {
    const shift = insights.shifts[shiftIndex];
    const guesses = withClass(section, "maid-entry").filter((entry) =>
      entry.classList.contains("is-trainee-guess")
    );
    const recorded = Boolean(insights.actualRoster?.[cellKey]?.[shift]);
    if (recorded) {
      // 誰がいたか分かっている日に推測を混ぜない。
      assert.equal(
        guesses.length,
        0,
        `${cellKey} ${shift} is recorded, so it must not guess at trainees`
      );
      return;
    }
    const shops = new Set(withClass(section, "maid-group-label").map((l) => l.dataset.store));
    if (shops.size === 0) {
      return;
    }
    const rate = insights.traineeOutlook?.[shift]?.perStore ?? 0;
    assert.equal(
      guesses.length,
      Math.round(rate * shops.size),
      `${cellKey} ${shift} opens ${shops.size} shop(s), so the trainee count must follow the table`
    );
    guessedShifts += 1;
    guessedTotal += guesses.length;
    for (const guess of guesses) {
      // 名前は出さない。誰なのかが分からないため。
      assert.equal(
        withClass(guess, "maid-name")[0].textContent,
        "見習い",
        "a guessed trainee must not borrow a real maid's name"
      );
      assert.equal(withClass(guess, "maid-trainee").length, 1, "a guess must carry the 🔰");
      assert.equal(
        withClass(guess, "maid-trainee")[0].getAttribute("aria-hidden"),
        "true",
        "the mark is decorative; the row's own label carries the words"
      );
      const spoken = guess.getAttribute("aria-label") ?? "";
      assert.ok(spoken.includes("見習いにゃんこ"), "a guess must say what it is in words");
      assert.ok(
        spoken.includes("分かりません"),
        "a guess must admit it cannot name the maid"
      );
      assert.equal(guess.title, spoken, "the tooltip and the spoken text must not drift apart");
      // 半減期30日で動く値なので、文言に割合を焼き込まない。
      assert.doesNotMatch(spoken, /\d+%|0\.\d+/, "a guess must not quote a rate that moves monthly");
    }
    // どの店にいるかは読めない。店の見出しの下に置くと、その店にいると読まれる。
    for (const list of withClass(section, "maid-list")) {
      assert.equal(
        withClass(list, "maid-entry").filter((e) => e.classList.contains("is-trainee-guess")).length,
        0,
        `${cellKey} ${shift}: a guessed trainee must not sit under a shop heading`
      );
    }
    // クラスを分けるだけでは足りない。見出しが無いと直前の店の <ul> にそのまま
    // 続いて見え、店は s1→s4 の順に並ぶので、いつも番号のいちばん大きい店に
    // ぶら下がって読める。実測では見習いがいちばん少ないのがその4号店なので、
    // 黙っていると実測と正反対のことを言うことになる。
    if (guesses.length > 0) {
      const lists = withClass(section, "maid-trainee-list");
      assert.equal(lists.length, 1, `${cellKey} ${shift}: the trainees must form one list`);
      const nodes = section.children;
      const before = nodes[nodes.indexOf(lists[0]) - 1];
      assert.ok(
        before && before.classList?.contains("maid-trainee-label"),
        `${cellKey} ${shift}: the trainee list must be introduced by its own heading, ` +
          `otherwise it reads as part of the shop above it (got "${before?.classList?.value}")`
      );
      // 見出しは店を名乗らない。名乗ったら、この一覧を分けた意味が消える。
      assert.ok(!before.dataset.store, "the trainee heading must not claim a shop");
      assert.ok(
        before.textContent.includes(`${guesses.length}人`),
        `${cellKey} ${shift}: the trainee heading must count them`
      );
      // 予定表から数えた人数ではないので、キッチンと同じ書き方にはしない。
      assert.ok(
        before.textContent.includes("ほど"),
        "the trainee count is an estimate, so it must not read like a headcount"
      );
      assert.ok(
        (before.title ?? "").includes("分かりません"),
        "the trainee heading must say the maid cannot be named"
      );
      // 店ごとの見出しの「かならず店を名乗る」約束を壊していないこと。
      assert.equal(
        withClass(section, "maid-group-label").length,
        withClass(section, "maid-list").length,
        "the trainee heading must not be counted as a shop group"
      );
      // 見えている文字が「どこにいそうか」に答えること。
      //
      // 見出しを足しても「絶対に1号店には来ない見た目」と言われ、開く店を
      // 並べたら「どこかにいるのは当たり前で、知りたいのはどこにいそうか」と
      // 言われた。この一覧はかならず店の一覧の後ろに来るので、文字が店について
      // 何も言わないかぎり、位置だけが答えになる。
      //
      // ただし濃さは書けない。店ごとの実績で選んでも当てずっぽうに勝てず
      // （50.3% 対 55.1%）、確率で言う形も較正が壊れる（65%と言った組が実際0%）。
      // **測って言えなかったことを、言えたふりで書かない。**
      const where = withClass(before, "maid-group-where");
      assert.equal(
        where.length,
        1,
        `${cellKey} ${shift}: the heading must answer where they are likely to be`
      );
      for (const id of shops) {
        const short = insights.stores.find((s) => s.id === id).short.replace(/号店$/, "号");
        assert.ok(
          where[0].textContent.includes(short),
          `${cellKey} ${shift}: ${short} is open, so it must be named (got "${where[0].textContent}")`
        );
      }
      assert.doesNotMatch(
        where[0].textContent,
        /\d+%|0\.\d+/,
        `${cellKey} ${shift}: ranking the shops does not beat guessing, so quote no odds`
      );
      // 並べるだけでは「どこかにいる」しか言っていない。測った結果まで言う。
      //
      // ただし「どれも同じくらい」とは書かない。それは店についての主張で、表が
      // 否定する（byStore は昼で 0.243〜0.503）。当てられないのはこちらのほうで、
      // 店が横並びだからではない。**「当てられない」と「同じくらい」は別のこと。**
      assert.ok(
        where[0].textContent.includes("店舗は特定できません") && where[0].textContent.includes("予測"),
        `${cellKey} ${shift}: the candidate set is predicted, not a known set of shops ` +
          `(got "${where[0].textContent}")`
      );
      assert.doesNotMatch(
        where[0].textContent,
        /同じくらい|横並び|変わりません/,
        `${cellKey} ${shift}: the shops are not level in the table, so do not say they are`
      );
      headedTrainees += 1;
    }
  });
}
assert.ok(guessedShifts > 0, "some forecast shift must have been checked for trainees");
assert.ok(guessedTotal > 0, "the forecast window must guess at least one trainee, or this is untested");
assert.ok(headedTrainees > 0, "no trainee list was checked for its heading");

// --- 表の上限に当たったら、そう断る -------------------------------------
// 上限は insights.openCountByHeadcount の要素数+1。3店と出したのは
// 「3店がいちばんありそう」だからではなく、4店を数える材料が無いから。
//
// 上限に当たるシフトが予定表に無い日もある。以前は「1件も無ければ落ちる」に
// していて、記録が伸びて見込みの期間が動いた日に、実装が正しいまま落ちた。
// **出るはずの件数をデータから数えて、それと一致することを見る。**0件なら
// 0件で正しい。文言そのものは store-outlook.js が直接呼んで確かめている。
let cappedShifts = 0;
let cappedExpected = 0;
for (const cell of withClass(calendar, "calendar-day")) {
  const [, year, month, day] = /(\d+)年(\d+)月(\d+)日/.exec(cell.getAttribute("aria-label"));
  const cellKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  withClass(cell, "shift-section").forEach((section, shiftIndex) => {
    const shift = insights.shifts[shiftIndex];
    const shops = new Set(withClass(section, "maid-group-label").map((l) => l.dataset.store));
    if (shops.size === 0) {
      return;
    }
    const ceiling = insights.openCountByHeadcount[shift].length + 1;
    const capped = withClass(section, "store-outlook-capped");
    const recorded = Boolean(insights.actualRoster?.[cellKey]?.[shift]);
    // 記録の日は数え直す必要がない。実際に何店開いたか分かっている。
    const expected = !recorded && shops.size === ceiling && ceiling < insights.stores.length;
    if (expected) {
      cappedExpected += 1;
    }
    if (capped.length > 0) {
      cappedShifts += 1;
    }
    assert.equal(
      capped.length,
      expected ? 1 : 0,
      `${cellKey} ${shift}: ${shops.size} shop(s) against a ceiling of ${ceiling}`
    );
    if (expected) {
      assert.ok(capped[0].textContent.includes(`${ceiling}店`), "the note must say where the ceiling is");
      assert.equal(
        capped[0].getAttribute("aria-hidden"),
        "true",
        "the visible note is a summary; the spoken text carries the reason"
      );
      const spoken = withClass(section, "visually-hidden")[0]?.textContent ?? "";
      assert.ok(
        spoken.includes("いちばんありそう、という意味ではなく"),
        "screen readers must get the reason, not just the count"
      );
    }
  });
}
// 「上限に当たった数」と「当たったと言った数」が一致すること。0件なら0件でよい。
// 見込みが上限まで届かない期間はふつうにある（いまは2店止まりの日が続く）。
assert.equal(
  cappedShifts,
  cappedExpected,
  "every shift that hits the ceiling must say so, and no others"
);

// --- キッチンにゃんこは、見込みの日には店を名乗らない ---------------------
// 開いた店の枠に90%載っていて各店1人ずつなので、「どの店にいるか」は
// 「どの店が開くか」とほとんど同じことしか言わない。当てられもしない。
{
  const cooks = new Set(schedule.kitchenStaff);
  let looseCooks = 0;
  let recordedCooks = 0;
  let ordersChecked = 0;
  for (const cell of withClass(calendar, "calendar-day")) {
    const [, year, month, day] = /(\d+)年(\d+)月(\d+)日/.exec(cell.getAttribute("aria-label"));
    const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    withClass(cell, "shift-section").forEach((section, shiftIndex) => {
      const shift = insights.shifts[shiftIndex];
      const recorded = Boolean(insights.actualRoster?.[key]?.[shift]);
      const inShops = new Set(
        withClass(section, "maid-list").flatMap((list) =>
          withClass(list, "maid-entry").map((e) => withClass(e, "maid-name")[0].dataset.name)
        )
      );
      const inKitchen = withClass(section, "maid-kitchen-list").flatMap((list) =>
        withClass(list, "maid-entry").map((e) => withClass(e, "maid-name")[0].dataset.name)
      );
      for (const name of inKitchen) {
        assert.ok(cooks.has(name), `${name} is not kitchen staff but sits in the kitchen list`);
        assert.ok(!recorded, `${key} ${shift} is recorded, so ${name}'s shop is known`);
        looseCooks += 1;
      }
      // 店を名乗らないと決めた以上、チップで店を出しては辻褄が合わない。
      for (const list of withClass(section, "maid-kitchen-list")) {
        assert.equal(
          withClass(list, "maid-store-chip").length,
          0,
          `${key} ${shift}: the kitchen list must not name a shop on a chip either`
        );
      }
      for (const name of inShops) {
        if (!cooks.has(name)) {
          continue;
        }
        // 記録の日と、記念日の主役だけは店の下に出てよい。どちらも分かっている。
        const row = withClass(section, "maid-entry").find(
          (e) => withClass(e, "maid-name")[0].dataset.name === name
        );
        const featured = row.classList.contains("is-featured");
        assert.ok(
          recorded || featured,
          `${key} ${shift}: ${name} is kitchen staff on a guessed shift, so no shop should be claimed`
        );
        if (recorded) {
          recordedCooks += 1;
        }
      }
      if (inKitchen.length > 0) {
        const heading = withClass(section, "maid-kitchen-label");
        assert.equal(heading.length, 1, "the kitchen list must carry one heading");
        assert.ok(heading[0].textContent.includes(`${inKitchen.length}人`), "the heading must count them");
        assert.ok(heading[0].title.includes("配属とも関係なく"), "the heading must say why no shop is named");
        // 見出しが店を名乗らないことが、店ごとの見出しの約束を壊していないこと。
        assert.equal(
          withClass(section, "maid-group-label").length,
          withClass(section, "maid-list").length,
          "the kitchen heading must not be counted as a shop group"
        );
        // 並びは 店ごと → 見習い → キッチン。
        const order = section.children.map((node) => node.classList?.value ?? "");
        const kitchenAt = order.findIndex((c) => c.includes("maid-kitchen-list"));
        const traineeAt = order.findIndex((c) => c.includes("maid-trainee-list"));
        const lastShopAt = order.map((c, i) => (c.includes("maid-list") ? i : -1)).pop();
        assert.ok(kitchenAt > lastShopAt, "the kitchen list must come after the shop groups");
        if (traineeAt >= 0) {
          assert.ok(traineeAt < kitchenAt, "trainees must be listed above the kitchen staff");
          ordersChecked += 1;
        }
      }
    });
  }
  assert.ok(looseCooks > 0, "no kitchen maid was pulled out of the shops, so this is untested");
  assert.ok(recordedCooks > 0, "a recorded shift must still place its kitchen staff");
  assert.ok(
    ordersChecked > 0,
    "no shift carried both a trainee and a kitchen list, so their order is untested"
  );
  // 記念日の主役が所属店に残ることは、既定の期間を見ている上のブロックが確かめている
  // （あらたさんがキッチンかつ主役で、店ごとの見出しの下にいることを要求している）。
  // この期間には主役のキッチンにゃんこがいないので、ここでは件数を求めない。
}

{
  for (const id of ["schedule-system-note", "schedule-pending-note", "observation-status", "personal-status",
    "half-month-status", "refresh-observations", "refresh-personal", "refresh-half-month"]) {
    assert.ok(!declaredIds.has(id), `${id} is removed, not CSS-hidden`);
  }
  assert.equal(elementById("last-updated").textContent,
    `最終更新：${schedule.lastUpdated.replace(/\s*JST\b/g, "")}`);
}

// 判定していない日には印を付けない。「全員が昇格済み」ではなく「分からない」ため。
const unjudgedDay = Object.keys(insights.actualRoster ?? {}).find((key) =>
  insights.shifts.some((s) => insights.actualRoster[key][s] && !insights.actualRoster[key][s].trainees)
);
assert.ok(unjudgedDay, "the record must reach past the window where trainees are judged");
assert.ok(
  unjudgedDay < Object.keys(insights.actualRoster).sort().at(-1),
  "the unjudged days must be the older ones"
);

// R2: exercise both legacy surfaces with store evidence but no person roster.
{
  const key = lastActual;
  const shift = "昼";
  const original = insights.actualRoster[key][shift];
  const storesOnly = insights.actualWithoutRoster[key];
  assert.ok(original && schedule.schedule[key][shift].length > 0);
  try {
    delete insights.actualRoster[key][shift];
    insights.actualWithoutRoster[key] = { [shift]: [...insights.actual[key][shift]] };
    elementById("date-from").value = key;
    elementById("date-to").value = key;
    dispatch("date-from", "change");
    selectViewMode("forecast");
    const day = withClass(calendar, "shift-day")[0];
    assert.equal(withClass(day, "store-outlook").length, 0,
      "the evening's person evidence keeps the daytime in the shared unknown-store mode");
    assert.equal(withClass(day, "unmatched-roster").length, 1);
    const people = withClass(day, "maid-entry").filter((entry) =>
      !entry.classList.contains("is-trainee-guess"));
    assert.ok(people.length > 0, "the fixture must contain assigned people");
    for (const person of people) {
      assert.notEqual(person.dataset.evidence, "recorded");
      assert.doesNotMatch(person.title ?? "", /にいた記録/);
    }
    selectViewMode("maid");
    const stops = withClass(calendar, "maid-plan-stop").filter((stop) =>
      withClass(stop, "maid-plan-when")[0].textContent.endsWith(" 昼"));
    assert.ok(stops.length > 0);
    for (const stop of stops) {
      assert.notEqual(stop.dataset.evidence, "recorded");
      assert.doesNotMatch(stop.title, /にいた記録/);
    }
    assert.ok(withClass(calendar, "maid-plan-stop").some((stop) =>
      stop.dataset.evidence === "recorded"), "the evening still has valid person records");
  } finally {
    insights.actualRoster[key][shift] = original;
    if (storesOnly) insights.actualWithoutRoster[key] = storesOnly;
    else delete insights.actualWithoutRoster[key];
  }
}

// All surfaces use retained day evidence; dates without it keep their predictions.
{
  const key = "2026-09-05";
  const originalPlans = schedule.schedule[key];
  const originalRecord = insights.actualRoster[key];
  const originalActual = insights.actual[key];
  const originalStoreOnly = insights.actualWithoutRoster[key];
  const snapshot = windowShim.OBSERVED_SHIFTS;
  const personalSnapshot = windowShim.PERSONAL_SHIFTS;
  const entries = names => names.map(name => ({ name }));
  const plansByShift = {
    "昼": entries(["つぼみ", "かなた", "まこっちゃん", "わたげ"]),
    "夜": entries(["あむ", "かなた", "あらた"])
  };
  const post = (shift, names) => ({
    id: shift === "昼" ? "2096074325120237794" : "2096000000000000002",
    url: shift === "昼" ? "https://x.com/akibazettai/status/2096074325120237794"
      : "https://x.com/akibazettai/status/2096000000000000002",
    date: key, shift, storeId: "s1", names,
    authorId: "822429861218131969", authorScreenName: "akibazettai",
    createdAt: "2026-09-05T03:00:00Z", observedAt: "2026-09-05T05:00:00Z"
  });
  const personalPost = (kind, storeId, number = 1) => ({
    id: `209650000000000000${number}`, url: `https://x.com/amu_zettai/status/209650000000000000${number}`,
    name: "あむ", authorId: "1180156105181159424", authorScreenName: "amu_zettai",
    createdAt: `2026-09-05T${number === 1 ? "02" : "10"}:00:00Z`, observedAt: "2026-09-05T11:00:00Z",
    date: key, events: [{ shift: "夜", kind, ...(storeId ? { storeId } : {}), excerpt: `${kind}の案内` }]
  });
  const latePlans = { "昼": entries(["あむ"]), "夜": entries(["あむ"]) };
  const explicitStoreLate = {
    ...personalPost("late", "s2", 2),
    events: [{ shift: "夜", kind: "late", storeId: "s2", time: "18:30", excerpt: "夜は2号店、18:30からです" }]
  };
  const cases = [
    { name: "official cancellation is applied without waiting for every store", mode: true,
      posts: [post("夜", ["あむ"]), {
        ...post("夜", []), id: "2097000000000000098",
        url: "https://x.com/akibazettai/status/2097000000000000098",
        createdAt: "2026-09-05T04:00:00Z", replyTo: post("夜", []).id,
        notices: [{ name: "あむ", kind: "absent", excerpt: "あむ" }]
      }], personal: [], officialCancelled: true,
      confirmed: [[], []],
      unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "fetched edited version replaces old active roster and source", mode: true,
      posts: [post("昼", ["つぽみ", "まこと"]), {
        ...post("昼", ["かなた"]), id: "2097000000000000099",
        url: "https://x.com/akibazettai/status/2097000000000000099", storeId: "s2",
        editTweetIds: ["2096074325120237794", "2097000000000000099"]
      }],
      confirmed: [["かなた"], []], unknown: [["つぼみ", "まこっちゃん", "わたげ"], ["あむ", "かなた", "あらた"]],
      activeSource: "https://x.com/akibazettai/status/2097000000000000099" },
    { name: "partial edit chain keeps both earlier versions superseded", mode: true,
      posts: [post("昼", ["つぽみ", "まこと"]), {
        ...post("昼", ["かなた"]), id: "2097000000000000099",
        url: "https://x.com/akibazettai/status/2097000000000000099", storeId: "s2",
        editTweetIds: ["2096074325120237794", "2097000000000000099"]
      }, {
        ...post("昼", ["わたげ"]), id: "2098000000000000099",
        url: "https://x.com/akibazettai/status/2098000000000000099", storeId: "s4",
        editTweetIds: ["2097000000000000099", "2098000000000000099"]
      }],
      confirmed: [["わたげ"], []], unknown: [["つぼみ", "かなた", "まこっちゃん"], ["あむ", "かなた", "あらた"]],
      activeSource: "https://x.com/akibazettai/status/2098000000000000099" },
    { name: "official late stays an announced placement", posts: [{
      ...post("昼", ["まこと"]), storeId: "s4",
      notices: [{ name: "みりあ", kind: "late", excerpt: "みりあちゃんもあとから来るにゃんね" }]
    }], plans: { "昼": entries(["まこっちゃん", "みりあ"]), "夜": entries(["みりあ", "あむ"]) },
    mode: true, officialLate: true, confirmed: [["まこっちゃん", "みりあ"], []], unknown: [[], ["みりあ", "あむ"]] },
    { name: "no person evidence", posts: [], mode: false },
    { name: "store-only actual", posts: [], mode: false, storeOnly: true },
    { name: "empty curated roster", posts: [], mode: false, records: { "昼": { stores: { s1: [] } } } },
    { name: "day only with alias and correction", posts: [post("昼", ["つぽみ", "まこと"])], mode: true,
      confirmed: [["つぼみ", "まこっちゃん"], []], unknown: [["かなた", "わたげ"], ["あむ", "かなた", "あらた"]] },
    { name: "night only", posts: [post("夜", ["あむ"])], mode: true,
      confirmed: [[], ["あむ"]], unknown: [["つぼみ", "かなた", "まこっちゃん", "わたげ"], ["かなた", "あらた"]] },
    { name: "everyone confirmed", posts: ["昼", "夜"].map(shift => post(shift, plansByShift[shift].map(entry => entry.name))),
      mode: true, confirmed: ["昼", "夜"].map(shift => plansByShift[shift].map(entry => entry.name)), unknown: [[], []] },
    { name: "no plans with a confirmed person", posts: [post("昼", ["かなた"])], plans: {}, mode: true,
      confirmed: [["かなた"], []], unknown: [[], []] },
    { name: "empty day", posts: [], plans: {}, mode: false },
    { name: "curated day keeps its authoritative names", posts: [], mode: true,
      records: { "昼": { stores: { s2: ["かなた"] }, trainees: [] } },
      confirmed: [["かなた"], []], unknown: [[], ["あむ", "かなた", "あらた"]] },
    { name: "unresolved absence candidate", posts: [post("昼", ["つぽみ"])],
      pending: [{ id: "2096000000000099999" }], mode: true,
      confirmed: [["つぼみ"], []], unknown: [["かなた", "まこっちゃん", "わたげ"], ["あむ", "かなた", "あらた"]] },
    { name: "personal evening placement", posts: [], personal: [personalPost("placement", "s2")], mode: true,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]], own: true, linkPost: 1 },
    { name: "matching personal and collection", posts: [post("夜", ["あむ"])],
      personal: [personalPost("placement", "s1")], mode: true, linkPost: 1,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "latest corrected placement is the name link", posts: [],
      personal: [personalPost("placement", "s2"), personalPost("placement", "s4", 2)], mode: true, own: true, linkPost: 2,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "storeless update links the newer post without changing placement evidence", posts: [],
      personal: [personalPost("placement", "s2"), personalPost("late", null, 2)], mode: true, own: true, linkPost: 2,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "canonical name selects post before display conversion", posts: [],
      personal: [{ ...personalPost("placement", "s4"), name: "まこっちゃん",
        authorScreenName: insights.maidTendency["まこっちゃん"].x,
        url: `https://x.com/${insights.maidTendency["まこっちゃん"].x}/status/2096500000000000001` }],
      plans: { "昼": entries(["まこっちゃん"]), "夜": entries(["まこっちゃん"]) },
      mode: true, linkPost: 1, linkedName: "まこっちゃん",
      confirmed: [[], ["まこっちゃん"]], unknown: [["まこっちゃん"], []] },
    { name: "later collection supersedes old personal placement", posts: [post("夜", ["あむ"])],
      personal: [personalPost("placement", "s2")], mode: true,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "later personal correction supersedes collected placement", posts: [post("夜", ["あむ"])],
      personal: [personalPost("placement", "s2", 2)], mode: true, own: true, linkPost: 2,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "same-store official late time replaces old personal time",
      posts: [{ ...post("夜", ["かなた"]), storeId: "s4",
        notices: [{ name: "あむ", kind: "late", time: "15:00", excerpt: "あむ" }] }],
      personal: [{ ...personalPost("late", "s4"),
        events: [{ shift: "夜", kind: "late", storeId: "s4", time: "14:30", excerpt: "夜4号店" }] }],
      mode: true, arrivalLabel: "15:00", obsoleteArrival: "14:30",
      confirmed: [[], ["あむ", "かなた"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["あらた"]] },
    { name: "later storeless personal time keeps official shop and one current arrival",
      posts: [{ ...post("夜", ["かなた"]), storeId: "s4",
        notices: [{ name: "あむ", kind: "late", time: "15:00", excerpt: "あむ" }] }],
      personal: [{ ...personalPost("late", null, 2),
        events: [{ shift: "夜", kind: "late", time: "16:00", excerpt: "夜" }] }],
      mode: true, arrivalLabel: "16:00", obsoleteArrival: "15:00", linkPost: 2,
      confirmed: [[], ["あむ", "かなた"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["あらた"]] },
    { name: "uncertainty does not revive an obsolete arrival time",
      posts: [{ ...post("夜", ["かなた"]), storeId: "s4",
        notices: [{ name: "あむ", kind: "late", time: "15:00", excerpt: "あむ" }] }],
      personal: [{ ...personalPost("late", "s4"),
        events: [{ shift: "夜", kind: "late", storeId: "s4", time: "14:30", excerpt: "夜4号店" }] },
      personalPost("uncertain", null, 2)],
      mode: true, arrivalLabel: "15:00到着予定・保留", obsoleteArrival: "14:30",
      confirmed: [[], ["あむ", "かなた"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["あらた"]] },
    { name: "definite placement after both late notices has no stale arrival",
      posts: [{ ...post("夜", ["かなた"]), storeId: "s4",
        notices: [{ name: "あむ", kind: "late", time: "15:00", excerpt: "あむ" }] }],
      personal: [{ ...personalPost("late", "s4"),
        events: [{ shift: "夜", kind: "late", storeId: "s4", time: "14:30", excerpt: "夜4号店" }] },
      personalPost("placement", "s4", 2)],
      mode: true, noArrival: true, own: true, linkPost: 2,
      confirmed: [[], ["あむ", "かなた"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["あらた"]] },
    { name: "cancelled personal placement retains day gate", posts: [],
      personal: [personalPost("placement", "s2"), personalPost("absence", null, 2)], mode: true, cancelled: true,
      confirmed: [[], []], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "cancelled collected person", posts: [post("夜", ["あむ"])],
      personal: [personalPost("placement", "s1"), personalPost("absence", null, 2)], mode: true, cancelled: true,
      confirmed: [[], []], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "return without restoring old store", posts: [post("夜", ["あむ"])],
      personal: [personalPost("placement", "s1"), personalPost("absence", null, 2), personalPost("return", null, 3)], mode: true, linkPost: 3,
      confirmed: [[], []], unknown: ["昼", "夜"].map(shift => plansByShift[shift].map(entry => entry.name)) },
    { name: "late is not absence", posts: [post("夜", ["あむ"])],
      personal: [personalPost("late", null, 2)], mode: true, linkPost: 2,
      confirmed: [[], ["あむ"]], unknown: [plansByShift["昼"].map(entry => entry.name), ["かなた", "あらた"]] },
    { name: "late with explicit shop gates both shifts", posts: [], plans: latePlans,
      personal: [explicitStoreLate], mode: true, own: true, lateStore: true, linkPost: 2,
      confirmed: [[], ["あむ"]], unknown: [["あむ"], []] },
    { name: "late with shop does not revive cancellation", posts: [], plans: latePlans,
      personal: [personalPost("absence", null), explicitStoreLate], mode: true, cancelled: true,
      confirmed: [[], []], unknown: [["あむ"], []] },
    { name: "late without shop does not invent placement", posts: [], plans: latePlans,
      personal: [personalPost("late", null)], shiftModes: [false, true], unplaced: true, linkPost: 1,
      confirmed: [[], []], unknown: [[], ["あむ"]] },
    { name: "curated suppresses personal and old plans", posts: [],
      personal: [personalPost("placement", "s1")], mode: true, curated: true,
      records: { "夜": { stores: { s2: ["かなた"] }, trainees: [] } },
      confirmed: [[], ["かなた"]], unknown: [plansByShift["昼"].map(entry => entry.name), []] }
  ];
  const namesIn = block => withClass(block, "maid-name").map(node => node.dataset.name).sort();
  try {
    for (const fixture of cases) {
      schedule.schedule[key] = fixture.plans ?? plansByShift;
      insights.actualRoster[key] = fixture.records ?? {};
      if (fixture.storeOnly) {
        insights.actual[key] = { "昼": ["s1"] };
        insights.actualWithoutRoster[key] = { "昼": ["s1"] };
      } else {
        delete insights.actual[key];
        delete insights.actualWithoutRoster[key];
      }
      snapshot.posts = fixture.posts;
      snapshot.pending = Array.isArray(fixture.pending) ? fixture.pending : [];
      personalSnapshot.posts = fixture.personal ?? [];
      const preserved = JSON.stringify([schedule.schedule[key], snapshot, personalSnapshot]);
      dispatch("reset-filters", "click");
      selectViewMode("calendar");
      const button = withClass(calendar, "day-button").find(node => node.dataset.date === key);
      const handler = listeners.find(entry => entry.element === button && entry.type === "click");
      assert.ok(handler);
      handler.fn({ target: button });
      const sections = withClass(elementById("day-dialog-content"), "shift-section");
      assert.equal(sections.length, 2);
      for (const [index, section] of sections.entries()) {
        const unknown = withClass(section, "unmatched-roster");
        const confirmed = withClass(section, "recorded-roster");
        if (!(fixture.shiftModes?.[index] ?? fixture.mode)) {
          assert.equal(unknown.length, 0, fixture.name);
          assert.equal(confirmed.length, 0, fixture.name);
          if (fixture.storeOnly && index === 0) {
            assert.ok(withClass(section, "shift-evidence")[0].textContent.includes("店舗のみ実績"));
          }
          continue;
        }
        assert.deepEqual(confirmed.flatMap(namesIn).sort(), [...fixture.confirmed[index]].sort(), fixture.name);
        assert.deepEqual(unknown.flatMap(namesIn).sort(), [...fixture.unknown[index]].sort(), fixture.name);
        assert.equal(unknown.length, fixture.unknown[index].length ? 1 : 0, "no empty or duplicate unknown frame");
        assert.equal(confirmed.length, fixture.confirmed[index].length ? 1 : 0, "no empty confirmed roster");
        for (const frame of unknown) {
          assert.equal(withClass(frame, "unmatched-heading")[0].textContent, "未発表");
          assert.ok(frame.getAttribute("aria-label").includes(["昼", "夜"][index]));
          assert.equal(withClass(frame, "maid-group-label").length, 0);
          const members = withClass(frame, "maid-entry");
          assert.ok(members.every(entry => ["scheduled", "pending"].includes(entry.dataset.evidence) && !entry.dataset.store));
          assertDisplayOrder(members, fixture.name);
        }
        for (const redundant of ["store-outlook", "store-status-badge", "maid-store-chip", "is-trainee-guess"]) {
          assert.equal(withClass(section, redundant).length, 0, `${fixture.name}: no guessed stores or people`);
        }
        const names = namesIn(section);
        assert.equal(new Set(names).size, names.length, `${fixture.name}: no confirmed/unknown duplicates`);
      }
      if (fixture.personal) {
        if (fixture.noArrival) {
          const amu = withClass(sections[1], "maid-entry").find(row => row.dataset.name === "あむ");
          assert.equal(withClass(amu, "entry-update").length, 0);
          assert.ok(!amu.textContent.includes("14:30") && !amu.textContent.includes("15:00"));
        }
        if (fixture.arrivalLabel) {
          const amu = withClass(sections[1], "maid-entry").find(row => row.dataset.name === "あむ");
          const updates = withClass(amu, "entry-update");
          const pending = fixture.arrivalLabel.includes("保留");
          assert.equal(updates.length, pending ? 1 : 0, "hide arrival wording while preserving pending state");
          if (pending) assert.match(updates[0].textContent, /保留/);
          assert.doesNotMatch(amu.textContent, /あとから|到着予定|遅れ/);
          assert.ok(!amu.textContent.includes(fixture.obsoleteArrival));
          assert.equal(amu.dataset.store, "s4");
        }
        assert.equal(withClass(sections[1], "personal-details").length, 0);
        assert.equal(withClass(sections[1], "personal-source-link").length, 0);
        assert.doesNotMatch(sections[1].textContent, /本人ポスト|本人案内|本人の当日案内/);
        if (fixture.linkPost) {
          const canonical = fixture.linkedName ?? "あむ";
          const link = withClass(sections[1], "maid-name").find(node => node.dataset.name === canonical);
          assert.equal(link.tagName, "A");
          assert.equal(link.href, fixture.personal.find(post => post.id === `209650000000000000${fixture.linkPost}`).url);
          assert.equal(link.rel, "noopener noreferrer");
          assert.equal(link.target, "_blank");
          assert.equal(link.dataset.focusKey, `${key}|夜|${canonical}`);
          assert.equal(link.textContent, schedule.displayNames?.[canonical] ?? canonical);
          assert.match(link.title, /本人の当日投稿を開く/);
          assert.equal(link.getAttribute("aria-label"), link.title);
          link.focus();
          assert.equal(documentShim.activeElement, link);
        } else {
          for (const link of withClass(sections[1], "maid-name")) {
            assert.equal(link.href, undefined, "no profile fallback or superseded personal post");
          }
        }
        if (fixture.cancelled) assert.ok(withClass(sections[1], "shift-change").some(node => node.textContent.includes("あむ：取消")));
        if (fixture.lateStore) {
          const person = withClass(sections[1], "maid-entry")[0];
          assert.equal(person.dataset.store, "s2");
          assert.equal(person.dataset.evidence, "personal");
          assert.doesNotMatch(person.textContent, /18:30|遅れ|あとから/);
          assert.ok(withClass(sections[0], "unmatched-roster")[0].textContent.includes("あむ"));
        }
      }
      if (fixture.officialLate) {
          const person = withClass(sections[0], "maid-entry").find(node => node.dataset.name === "みりあ");
          assert.equal(person.dataset.store, "s4");
          assert.equal(person.dataset.evidence, "official-announced");
          assert.doesNotMatch(person.textContent, /あとから|遅れ|到着予定/);
          assert.equal(withClass(person, "entry-update").length, 0);
          assert.doesNotMatch(person.title, /確認|にいた記録|実績/);
          assert.equal(withClass(sections[0], "observation-source").length, 1);
          const cook = withClass(sections[0], "maid-entry").find(node => node.dataset.name === "まこっちゃん");
          assert.ok(cook.classList.contains("is-kitchen"));
          assert.match(cook.textContent, /まこと/);
          assert.doesNotMatch(cook.title + cook.getAttribute("aria-label"), /まこっちゃん/);
      }
      if (fixture.officialCancelled) {
        const changes = withClass(sections[1], "shift-change");
        assert.equal(changes.length, 1, "do not duplicate an obsolete personal announcement");
        assert.match(changes[0].textContent, /あむ：公式の取消（休み）/);
        assert.equal(withClass(changes[0], "observation-source")[0].href, fixture.posts[1].url);
        assert.equal(withClass(sections[0], "shift-change").length, 0);
      }
      if (fixture.activeSource) {
        assert.deepEqual(withClass(sections[0], "observation-source").map(node => node.href), [fixture.activeSource]);
        assert.deepEqual(withClass(sections[0], "official-post").map(node => node.dataset.postId), [fixture.activeSource.split("/").at(-1)]);
        const mount = withClass(sections[0], "official-embed")[0];
        assert.equal(mount.getAttribute("inert"), "");
        assert.equal(mount.getAttribute("aria-hidden"), "true");
        const link = withClass(sections[0], "observation-source")[0];
        assert.match(link.getAttribute("aria-label"), /集合ポストを開く$/);
      }
      assert.equal(JSON.stringify([schedule.schedule[key], snapshot, personalSnapshot]), preserved, "the display never edits plans or evidence");
      dispatch("close-day-dialog", "click");
      if (fixture.personal) {
        elementById("date-from").value = key;
        elementById("date-to").value = key;
        dispatch("date-from", "change");
        selectViewMode("forecast");
        if (!fixture.shiftModes) {
          assert.equal(withClass(calendar, "store-outlook").length, 0, "legacy store view uses the same day gate");
        }
        if (fixture.officialCancelled) {
          assert.ok(!withClass(calendar, "maid-name").some(node => node.dataset.name === "あむ"));
          selectViewMode("roster");
          assert.ok(!withClass(calendar, "maid-name").some(node => node.dataset.name === "あむ"));
          assert.ok(withClass(calendar, "shift-change").some(node => node.textContent.includes("公式の取消（休み）")));
        }
        selectViewMode("maid");
        const amu = withClass(calendar, "maid-plan").find(block =>
          withClass(block, "maid-plan-name")[0].textContent.startsWith("あむ"));
        const nightStop = amu && withClass(amu, "maid-plan-stop").find(stop =>
          withClass(stop, "maid-plan-when")[0].textContent.endsWith("夜"));
        if (fixture.officialCancelled) {
          assert.equal(nightStop, undefined);
          const change = withClass(amu, "shift-change").find(node => node.textContent.includes("公式の取消（休み）"));
          assert.equal(withClass(change, "observation-source")[0].href, fixture.posts[1].url);
        } else if (fixture.cancelled) {
          assert.equal(nightStop, undefined);
          assert.ok(withClass(amu, "shift-change").some(block => block.textContent.includes("あむ：取消")));
        } else if (fixture.own || fixture.pending) {
          assert.equal(nightStop.dataset.evidence, fixture.own ? "personal" : "pending");
          assert.match(nightStop.title, /お給仕予定/);
          assert.doesNotMatch(nightStop.title, /本人|実績/);
          assert.doesNotMatch(nightStop.title, /にいた記録|実績があります/);
          assert.equal(withClass(nightStop, "maid-plan-rate").length, 0);
        } else if (fixture.unplaced) {
          assert.equal(withClass(nightStop, "maid-plan-where")[0].dataset.store, "");
          assert.equal(withClass(nightStop, "maid-plan-rate").length, 0);
        }
      }
    }
  } finally {
    schedule.schedule[key] = originalPlans;
    if (originalRecord) insights.actualRoster[key] = originalRecord;
    else delete insights.actualRoster[key];
    if (originalActual) insights.actual[key] = originalActual;
    else delete insights.actual[key];
    if (originalStoreOnly) insights.actualWithoutRoster[key] = originalStoreOnly;
    else delete insights.actualWithoutRoster[key];
    snapshot.posts = [];
    snapshot.pending = [];
    personalSnapshot.posts = [];
  }
}

test("same-day links agree across daily, store, popup, unannounced, curated and per-person views", () => {
  const key = "2026-09-06";
  const originalPlans = schedule.schedule[key];
  const originalRecords = insights.actualRoster[key];
  const official = windowShim.OBSERVED_SHIFTS;
  const personal = windowShim.PERSONAL_SHIFTS;
  const makePost = (number, name, scope) => {
    const author = insights.maidTendency[name]?.x ?? "link_only";
    const id = `${2097100000000000000n + BigInt(number)}`;
    return { id, url: `https://x.com/${author}/status/${id}`, name,
      authorId: "12345678", authorScreenName: author, date: key,
      createdAt: `${key}T10:00:00+09:00`, observedAt: "2026-09-07T01:00:00+09:00",
      events: [], links: [{ scope, status: "work" }] };
  };
  const posts = [makePost(1, "つぼみ", "unspecified"), makePost(2, "かなた", "昼"),
    makePost(3, "みりあ", "夜"), makePost(4, "リンクだけの人", "unspecified")];
  const officialPosts = ["昼", "夜"].map((shift, index) => {
    const id = `209710000000000001${index}`;
    return { id, url: `https://x.com/akibazettai/status/${id}`,
      authorId: "822429861218131969", authorScreenName: "akibazettai",
      date: key, shift, storeId: "s2", names: ["つぼみ"],
      createdAt: `${key}T12:00:00+09:00`, observedAt: `${key}T13:00:00+09:00`,
      notices: [{ name: "かなた", kind: "late", excerpt: "あとから" }] };
  });
  const expectedHref = (name, shift) => posts.find(post =>
    post.name === name && post.links.some(link => link.scope === shift || link.scope === "unspecified"))?.url;
  const checkLink = (link, name, shift) => {
    const href = expectedHref(name, shift);
    assert.equal(link.href, href, `${name} ${shift}`);
    assert.equal(link.tagName, href ? "A" : "SPAN");
    if (href) {
      assert.equal(link.target, "_blank");
      assert.equal(link.rel, "noopener noreferrer");
      assert.match(link.title, /本人の当日投稿を開く$/);
      assert.match(link.getAttribute("aria-label"), /本人の当日投稿を開く$/);
      assert.doesNotMatch(link.title, /勤務実績|お給仕予定|号店/);
    }
  };
  const checkRows = (root) => {
    const found = [];
    withClass(root, "shift-section").forEach((section, index) => {
      for (const row of withClass(section, "maid-entry")) {
        const link = withClass(row, "maid-name")[0];
        checkLink(link, row.dataset.name, ["昼", "夜"][index]);
        found.push(`${["昼", "夜"][index]}|${row.dataset.name}`);
      }
    });
    assert.ok(!found.some(value => value.endsWith("|リンクだけの人")));
    assert.ok(withClass(root, "observation-source").every(link => link.href.startsWith("https://x.com/akibazettai/status/")));
    assert.equal(withClass(root, "personal-details").length, 0);
    return found.sort();
  };
  try {
    for (const scenario of ["official-with-unannounced", "no-schedule", "curated", "scheduled-only"]) {
      schedule.schedule[key] = scenario === "no-schedule" ? {} : {
        "昼": [{ name: "みりあ" }], "夜": [{ name: "みりあ" }]
      };
      insights.actualRoster[key] = scenario === "curated" ? {
        "昼": { stores: { s2: ["つぼみ", "かなた"] }, trainees: [] },
        "夜": { stores: { s4: ["つぼみ", "かなた"] }, trainees: [] }
      } : {};
      official.posts = scenario === "scheduled-only" ? [] : officialPosts;
      personal.posts = posts;
      const raw = JSON.stringify([schedule.schedule[key], insights.actualRoster[key], official, personal]);
      dispatch("reset-filters", "click");
      elementById("date-from").value = key;
      elementById("date-to").value = key;
      dispatch("date-from", "change");
      const byView = [];
      for (const mode of ["roster", "forecast", "calendar"]) {
        selectViewMode(mode);
        if (mode === "calendar") {
          const button = withClass(calendar, "day-button").find(node => node.dataset.date === key);
          listeners.find(entry => entry.element === button && entry.type === "click").fn({ target: button });
          byView.push(checkRows(elementById("day-dialog-content")));
          dispatch("close-day-dialog", "click");
        } else {
          byView.push(checkRows(calendar));
        }
      }
      assert.deepEqual(byView[0], byView[1], scenario);
      assert.deepEqual(byView[0], byView[2], scenario);
      selectViewMode("maid");
      const found = [];
      for (const plan of withClass(calendar, "maid-plan")) {
        const name = plan.dataset.name;
        assert.notEqual(name, "リンクだけの人");
        const heading = withClass(plan, "maid-name")[0];
        const account = insights.maidTendency[name]?.x;
        assert.equal(heading.href, account ? `https://x.com/${account}` : undefined,
          "only the multi-date person's heading retains a profile link");
        for (const stop of withClass(plan, "maid-plan-stop")) {
          const when = withClass(stop, "maid-plan-when")[0];
          const shift = when.textContent.endsWith("昼") ? "昼" : "夜";
          checkLink(when, name, shift);
          found.push(`${shift}|${name}`);
          assert.ok(withClass(stop, "observation-source").every(link =>
            link.href.startsWith("https://x.com/akibazettai/status/")));
        }
      }
      assert.deepEqual(found.sort(), byView[0], `${scenario}: each-date stop parity`);
      assert.equal(JSON.stringify([schedule.schedule[key], insights.actualRoster[key], official, personal]), raw);
    }
  } finally {
    schedule.schedule[key] = originalPlans;
    if (originalRecords) insights.actualRoster[key] = originalRecords;
    else delete insights.actualRoster[key];
    official.posts = [];
    personal.posts = [];
  }
});

test("link-only refresh updates scoped popup links and preserves filters, focus, scroll and embeds", async () => {
  const key = "2026-09-06";
  const originalPlans = schedule.schedule[key];
  const originalRecords = insights.actualRoster[key];
  const official = windowShim.OBSERVED_SHIFTS;
  const content = elementById("day-dialog-content");
  const dialog = elementById("day-dialog");
  const previousQuery = content.querySelectorAll;
  const previousContains = dialog.contains;
  const originalFetch = windowShim.fetch;
  let payload = { schemaVersion: 1, complete: false, checkedAt: `${key}T14:00:00+09:00`,
    lastSuccessAt: null, lastRun: { status: "partial" }, posts: [] };
  const requests = [];
  windowShim.fetch = async (url) => {
    requests.push(url);
    assert.equal(url, "data/personal-shifts.json", "all refresh responses are offline fixtures");
    return { ok: true, json: async () => JSON.parse(JSON.stringify(payload)) };
  };
  content.querySelectorAll = (selector) => {
    if (selector === "[data-focus-key]") return walk(content).filter(node => node.dataset.focusKey);
    assert.equal(selector, "details[data-state-key]");
    return walk(content).filter(node => node.tagName === "DETAILS" && node.dataset.stateKey);
  };
  dialog.contains = node => walk(content).includes(node);
  const sections = () => withClass(content, "shift-section");
  const names = (index) => withClass(sections()[index], "maid-name");
  const source = () => withClass(content, "official-post");
  const evidence = () => withClass(content, "maid-entry").map(row =>
    [row.dataset.name, row.dataset.store, row.dataset.evidence, row.textContent, row.title]);
  const filters = () => JSON.stringify([
    elementById("date-from").value, elementById("date-to").value,
    viewModeInputs.map(input => [input.value, input.checked]),
    walk(elementById("maid-checkboxes")).filter(node => node.tagName === "INPUT").map(input => [input.value, input.checked])
  ]);
  try {
    schedule.schedule[key] = { "昼": [{ name: "つぼみ" }, { name: "かなた" }],
      "夜": [{ name: "つぼみ" }, { name: "かなた" }] };
    insights.actualRoster[key] = {};
    official.posts = ["昼", "夜"].map((shift, index) => {
      const id = `209720000000000000${index}`;
      return { id, url: `https://x.com/akibazettai/status/${id}`,
        authorId: "822429861218131969", authorScreenName: "akibazettai",
        date: key, shift, storeId: "s1", names: ["つぼみ", "かなた"],
        createdAt: `${key}T12:00:00+09:00`, observedAt: `${key}T13:00:00+09:00` };
    });
    dispatch("reset-filters", "click");
    elementById("date-from").value = key;
    elementById("date-to").value = key;
    dispatch("date-from", "change");
    dispatch("clear-all", "click");
    const selected = walk(elementById("maid-checkboxes")).find(node => node.tagName === "INPUT" && node.value === "つぼみ");
    selected.checked = true;
    listeners.find(entry => entry.element === selected && entry.type === "change").fn({ target: selected });
    selectViewMode("calendar");
    await dispatch("refresh-personal", "click");
    const button = withClass(calendar, "day-button").find(node => node.dataset.date === key);
    listeners.find(entry => entry.element === button && entry.type === "click").fn({ target: button });
    assert.deepEqual(withClass(content, "maid-name").map(node => node.dataset.name), ["つぼみ", "つぼみ"]);
    const beforeEvidence = evidence();
    const beforeFilters = filters();
    const beforeSources = source();
    const frames = beforeSources.map(node => {
      const frame = makeElement("iframe");
      withClass(node, "official-embed")[0].append(frame);
      return frame;
    });
    const firstDay = sections()[0];
    names(0)[0].focus();
    content.scrollTop = 77;
    const author = insights.maidTendency["つぼみ"].x;
    const id = "2097200000000000010";
    payload.posts.push({ id, url: `https://x.com/${author}/status/${id}`, name: "つぼみ",
      authorId: "123456789", authorScreenName: author, date: key, events: [],
      createdAt: `${key}T13:30:00+09:00`, observedAt: `${key}T14:00:00+09:00`,
      links: [{ scope: "夜", status: "work" }] });
    await dispatch("refresh-personal", "click");
    assert.equal(sections()[0], firstDay, "night-only addition does not replace the day section");
    assert.equal(names(0)[0].href, undefined);
    assert.equal(names(1)[0].href, payload.posts[0].url);
    assert.equal(content.scrollTop, 77);
    assert.equal(documentShim.activeElement, names(0)[0]);
    payload.posts[0].links = [{ scope: "unspecified", status: "work" }];
    await dispatch("refresh-personal", "click");
    assert.equal(names(0)[0].href, payload.posts[0].url, "link-only scope change refreshes both independent shifts");
    assert.equal(names(1)[0].href, payload.posts[0].url);
    names(1)[0].focus();
    const focused = documentShim.activeElement;
    const metadataSections = [...sections()];
    payload.checkedAt = "2026-09-07T01:00:00+09:00";
    payload.posts[0].observedAt = "2026-09-07T01:00:00+09:00";
    payload.lastRun.status = "budget-exhausted";
    await dispatch("refresh-personal", "click");
    sections().forEach((section, index) => assert.equal(section, metadataSections[index],
      "metadata-only refresh must not replace existing DOM"));
    assert.equal(documentShim.activeElement, focused);
    payload.posts[0].links.push({ scope: "昼", status: "withdrawn" });
    await dispatch("refresh-personal", "click");
    assert.equal(names(0)[0].href, undefined, "link withdrawal changes only the link, not the roster");
    assert.equal(names(1)[0], focused, "day-only cancellation preserves the night node and focus");
    assert.equal(documentShim.activeElement, focused);
    assert.equal(names(1)[0].href, payload.posts[0].url);
    assert.deepEqual(evidence(), beforeEvidence);
    assert.equal(filters(), beforeFilters);
    assert.equal(content.scrollTop, 77);
    source().forEach((node, index) => {
      assert.equal(node, beforeSources[index], "link changes retain the existing official embed node");
      assert.equal(withClass(node, "official-embed")[0].children[0], frames[index]);
    });
    assert.equal(dialog.open, true);
    assert.equal(requests.length, 5);
    payload.posts = [];
    await dispatch("refresh-personal", "click");
    assert.ok(withClass(content, "maid-name").every(node => node.href === undefined),
      "removing the last verified post never restores profile links");
    assert.deepEqual(evidence(), beforeEvidence);
  } finally {
    dispatch("close-day-dialog", "click");
    content.querySelectorAll = previousQuery;
    dialog.contains = previousContains;
    windowShim.fetch = originalFetch;
    schedule.schedule[key] = originalPlans;
    if (originalRecords) insights.actualRoster[key] = originalRecords;
    else delete insights.actualRoster[key];
    official.posts = [];
  }
});

for (const observedSameDay of [false, true]) {
test(`half-month plans reach all four views with exact source scope and retained evidence (${observedSameDay ? "observed" : "unobserved"} day)`, async () => {
  const api = require(path.join(repo, "app.js"));
  const copy = value => JSON.parse(JSON.stringify(value));
  const emptyHalf = emptyHalfMonthSchedules();
  const { official: savedOfficial, personal: savedPersonal } = halfMonthEvidence({ observedSameDay });
  const savedBefore = JSON.stringify([schedule, insights, savedOfficial, savedPersonal]);
  const datesAndShifts = [
    ["2026-09-02", "夜"], ["2026-09-05", "昼"], ["2026-09-07", "昼"],
    ["2026-09-10", "夜"], ["2026-09-12", "昼"], ["2026-09-14", "昼"]
  ];
  const createdAt = "2026-09-06T11:57:53Z";
  const id = (((BigInt(Date.parse(createdAt)) - 1288834974657n) << 22n) + 1n).toString();
  const handle = insights.maidTendency["いと"]?.x ?? "half_fixture";
  const source = {
    id, url: `https://x.com/${handle}/status/${id}`, name: "いと",
    authorId: "123456789", authorScreenName: handle, createdAt, observedAt: "2026-09-06T12:00:00Z",
    sourceKind: "half-month-schedule",
    period: { from: "2026-09-01", to: "2026-09-15", printedYear: null, yearBasis: "post-context" },
    days: datesAndShifts.map(([date, shift]) => ({ date, shifts: [shift] }))
  };
  source.workTiming = { schemaVersion: 1, facts: ["2026-09-05", "2026-09-12"].map(serviceDate => ({
    serviceDate, shift: "昼", boundary: "end", status: "set", qualifier: "long", explicitTime: null,
    source: Object.fromEntries(["id", "url", "name", "authorId", "authorScreenName", "createdAt", "sourceKind"]
      .map(field => [field, source[field]]))
  })) };
  const snapshot = { ...copy(emptyHalf), schedules: [source],
    checkedAt: source.observedAt, lastSuccessAt: source.observedAt, lastRun: { status: "ok" } };
  let halfPayload = copy(emptyHalf);
  let personalPayload = savedPersonal;
  let officialPayload = savedOfficial;
  let errorMode = null;
  const requests = [];
  const originalFetch = windowShim.fetch;
  const originalError = sandbox.console.error;
  const content = elementById("day-dialog-content");
  const dialog = elementById("day-dialog");
  const originalQuery = content.querySelectorAll;
  const originalCalendarQuery = calendar.querySelectorAll;
  const originalContains = dialog.contains;
  const originalScroll = windowShim.scrollTo;
  const originalScrollX = windowShim.scrollX;
  const originalScrollY = windowShim.scrollY;
  windowShim.scrollX = 12;
  windowShim.scrollY = 345;
  windowShim.scrollTo = (x, y) => { windowShim.scrollX = x; windowShim.scrollY = y; };
  windowShim.fetch = async (url, options) => {
    requests.push(url);
    assert.equal(options.cache, "no-store");
    assert.ok(["data/half-month-schedules.json", "data/personal-shifts.json", "data/observed-shifts.json"].includes(url),
      "no half-month X/Yahoo/image request is permitted");
    if (url === "data/half-month-schedules.json" && errorMode === "http") return { ok: false, status: 503 };
    if (url === "data/half-month-schedules.json" && errorMode === "json") {
      return { ok: true, json: async () => { throw new Error("invalid fixture JSON"); } };
    }
    const payload = url === "data/half-month-schedules.json" ? halfPayload :
      url === "data/personal-shifts.json" ? personalPayload : officialPayload;
    return { ok: true, json: async () => copy(payload) };
  };
  content.querySelectorAll = (selector) => selector === "[data-focus-key]"
    ? walk(content).filter(node => node.dataset.focusKey)
    : walk(content).filter(node => node.tagName === "DETAILS" && node.dataset.stateKey);
  calendar.querySelectorAll = selector => selector === "[data-focus-key]"
    ? walk(calendar).filter(node => node.dataset.focusKey) : [];
  dialog.contains = node => walk(content).includes(node);
  const byDay = (key) => withClass(calendar, "calendar-day")
    .find(day => day.getAttribute("aria-label") === `2026年9月${Number(key.slice(8))}日`);
  const rows = section => withClass(section, "maid-entry");
  const signature = row => [
    row.dataset.name, row.dataset.evidence, row.dataset.store,
    withClass(row, "entry-update")
      .map(node => node.textContent).join("|")
  ];
  const entriesFor = (key, shift) => rows(withClass(byDay(key), "shift-section")[shift === "昼" ? 0 : 1]);
  const openDate = key => {
    const button = withClass(calendar, "day-button").find(node => node.dataset.date === key);
    assert.ok(button && !button.disabled);
    listeners.find(entry => entry.element === button && entry.type === "click").fn({ target: button });
  };
  const halfLinks = root => walk(root).filter(node => node.tagName === "A" &&
    node.dataset.sourceKind === "half-month-schedule" && node.dataset.name === source.name &&
    source.period.from <= node.dataset.date && node.dataset.date <= source.period.to);
  const assertSources = (root, expected = datesAndShifts) => {
    const links = halfLinks(root);
    assert.equal(withClass(root, "half-month-source").length, 0, "no independent source link");
    assert.doesNotMatch(root.textContent, /予定の出典/);
    assert.deepEqual(links.map(link => [link.dataset.date, link.dataset.shift]).sort(), [...expected].sort());
    for (const link of links) {
      assert.equal(link.href, source.url);
      assert.ok(link.classList.contains("maid-name") || link.classList.contains("maid-plan-when"));
      if (link.classList.contains("maid-name")) assert.equal(link.textContent, "いと");
      assert.equal(link.dataset.name, "いと");
      assert.equal(link.dataset.sourceKind, "half-month-schedule");
      assert.equal(link.rel, "noopener noreferrer");
      assert.equal(link.target, "_blank");
      assert.match(link.title, /予定表の投稿を開く/);
      assert.match(link.title, /当日の出勤確認ではありません/);
      assert.ok(link.getAttribute("aria-label").endsWith(link.title));
    }
    assert.ok(walk(root).filter(node => ["IMG", "IFRAME", "SCRIPT"].includes(node.tagName))
      .every(node => !String(node.src ?? "").includes("half_fixture")),
    "half sources are links only, never fetched images/widgets");
  };
  try {
    await dispatch("reset-filters", "click");
    await dispatch("refresh-observations", "click");
    await dispatch("refresh-personal", "click");
    selectViewMode("roster");
    const priorEvidence = new Map();
    for (let day = 1; day <= 15; day += 1) {
      const key = `2026-09-${String(day).padStart(2, "0")}`;
      for (const shift of ["昼", "夜"]) {
        priorEvidence.set(`${key}|${shift}`, entriesFor(key, shift).filter(row =>
          !["scheduled", "pending"].includes(row.dataset.evidence)).map(signature));
      }
    }
    for (const post of savedPersonal.posts) {
      for (const event of post.events) {
        assert.ok(entriesFor(post.date, event.shift).some(row =>
          row.dataset.name === post.name && withClass(row, "maid-name")[0]?.href === post.url),
        "baseline personal links must exist before preservation checks");
      }
    }
    halfPayload = snapshot;
    await dispatch("refresh-half-month", "click");
    assertSources(calendar);
    for (const [key, previous] of priorEvidence) {
      const [date, shift] = key.split("|");
      assert.deepEqual(entriesFor(date, shift).filter(row =>
        !["scheduled", "pending"].includes(row.dataset.evidence)).map(signature), previous,
      `${key}: official/curated/personal evidence, counts, source links and notices are unchanged`);
    }
    for (const post of savedPersonal.posts) {
      for (const event of post.events) {
        assert.equal(withClass(entriesFor(post.date, event.shift).find(row => row.dataset.name === post.name),
          "maid-name")[0].href, post.url, "existing same-day name links are preserved");
      }
    }
    for (const mode of ["roster", "forecast"]) {
      selectViewMode(mode);
      assertSources(calendar);
      for (const [key, shift] of datesAndShifts) {
        const current = entriesFor(key, shift).filter(row => row.dataset.name === "いと");
        assert.equal(current.length, 1, `${mode} ${key} ${shift}`);
        assert.deepEqual(withClass(current[0], "shift-length-note").map(node => node.textContent),
          ["2026-09-05", "2026-09-12"].includes(key) ? ["(ながめ)"] : []);
        if (key === "2026-09-05") {
          assert.match(current[0].title, /明示語に基づく補足/);
          assert.doesNotMatch(current[0].title + current[0].getAttribute("aria-label"), /数値記載なし/);
          assert.match(current[0].getAttribute("aria-label"), /ながめ/);
        }
        assert.equal(withClass(current[0], "maid-name")[0].href, source.url, "the scoped half post is the name link");
        const other = shift === "昼" ? "夜" : "昼";
        assert.equal(entriesFor(key, other).flatMap(halfLinks).length, 0);
      }
      assert.equal(withClass(entriesFor("2026-09-02", "昼").find(row => row.dataset.name === "いと"),
        "maid-name")[0].href, undefined, "curated day does not borrow the half-month night post");
      assert.equal(entriesFor("2026-09-02", "昼").find(row => row.dataset.name === "いと").dataset.store, "s2");
      assert.equal(entriesFor("2026-09-02", "夜").find(row => row.dataset.name === "いと").dataset.store, "s1");
      assert.equal(entriesFor("2026-09-05", "昼").find(row => row.dataset.name === "いと").dataset.store, "s1");
    }
    const effective = api.buildEffectiveSchedule(schedule.schedule, snapshot);
    const forecastRows = new Map(datesAndShifts.map(([key, shift]) => [
      `${key}|${shift}`, entriesFor(key, shift).find(row => row.dataset.name === "いと").dataset.store ?? ""
    ]));
    const key = "2026-09-07";
    const shift = "昼";
    const members = effective[key][shift].map(entry => entry.name);
    const pins = api.eventStorePins({ insights, entries: effective[key][shift],
      homeStore: schedule.homeStore, unpostedMaids: new Set(schedule.unpostedMaids) });
    const base = api.getStoreOutlook({ insights, dateKey: key, shift, lastActualDate: api.lastActualDateOf(insights) });
    const expectedOutlook = api.applyEventCertainty(insights, api.applyPostedTilt(insights,
      api.applyHomeStaff(insights, base, members, schedule.homeStore, schedule.kitchenStaff), shift, members), pins);
    if (observedSameDay) {
      assert.equal(withClass(byDay(key), "store-outlook").length, 0,
        "same-day official evidence suppresses forecasts for the whole day");
      const actual = entriesFor(key, shift).find(row => row.dataset.name === "いと");
      assert.equal(actual.dataset.evidence, "observed");
      assert.equal(actual.dataset.store, "s1", "actual evidence takes priority over half-month guesses");
      assert.equal(halfLinks(actual).length, 1, "actual evidence retains the scoped plan link");
    } else {
      assert.ok(withClass(byDay(key), "store-outlook")[0].title.includes(expectedOutlook.summary),
        "forecast counts/outlook read the same effective plans, without changing the kernel");
    }
    selectViewMode("maid");
    const plan = withClass(calendar, "maid-plan").find(node => node.dataset.name === "いと");
    assertSources(plan);
    const profile = withClass(plan, "maid-plan-name")[0];
    assert.equal(withClass(profile, "maid-name")[0].href, `https://x.com/${handle}`,
      "the multi-date persona heading retains its profile link");
    const stops = withClass(plan, "maid-plan-stop");
    assert.ok(stops.some(row => row.dataset.date === "2026-09-02" && row.dataset.shift === "昼"),
      "curated opposite shift is still in the final itinerary");
    for (const [date, currentShift] of datesAndShifts) {
      const stop = stops.find(row => row.dataset.date === date && row.dataset.shift === currentShift);
      assert.ok(stop);
      assert.deepEqual(withClass(stop, "shift-length-note").map(node => node.textContent),
        ["2026-09-05", "2026-09-12"].includes(date) ? ["(ながめ)"] : []);
      assert.equal(withClass(stop, "maid-plan-when")[0].href, source.url);
      assert.equal(withClass(stop, "maid-plan-where")[0].dataset.store, forecastRows.get(`${date}|${currentShift}`),
        "maid and forecast store placements agree");
    }
    selectViewMode("calendar");
    const artBefore = withClass(calendar, "event-art").map(node => node.dataset.maid);
    for (const [date, currentShift] of datesAndShifts) {
      openDate(date);
      assertSources(content, [[date, currentShift]]);
      const timedEntry = withClass(withClass(content, "shift-section")[currentShift === "昼" ? 0 : 1], "maid-entry")
        .find(row => row.dataset.name === "いと");
      assert.deepEqual(withClass(timedEntry, "shift-length-note").map(node => node.textContent),
        ["2026-09-05", "2026-09-12"].includes(date) ? ["(ながめ)"] : []);
      if (date === "2026-09-02") {
        const sections = withClass(content, "shift-section");
        assert.equal(rows(sections[0]).find(row => row.dataset.name === "いと").dataset.store, "s2");
        assert.equal(rows(sections[1]).find(row => row.dataset.name === "いと").dataset.store, "s1");
      }
      await dispatch("close-day-dialog", "click");
    }
    assert.deepEqual(withClass(calendar, "event-art").map(node => node.dataset.maid), artBefore,
      "half-month refresh never invents featured events or artwork");

    elementById("date-from").value = "2026-09-01";
    elementById("date-to").value = "2026-09-15";
    await dispatch("date-to", "change");
    await dispatch("clear-all", "click");
    const selected = walk(elementById("maid-checkboxes")).find(node => node.tagName === "INPUT" && node.value === "いと");
    selected.checked = true;
    listeners.find(entry => entry.element === selected && entry.type === "change").fn({ target: selected });
    const filters = () => JSON.stringify([
      elementById("date-from").value, elementById("date-to").value,
      viewModeInputs.map(input => [input.value, input.checked]),
      walk(elementById("maid-checkboxes")).filter(node => node.tagName === "INPUT").map(input => [input.value, input.checked])
    ]);
    const beforeFilters = filters();
    openDate("2026-09-07");
    let nameLink = halfLinks(content)[0];
    nameLink.focus();
    content.scrollTop = 77;
    const daySection = withClass(content, "shift-section")[0];
    const nightSection = withClass(content, "shift-section")[1];
    halfPayload = copy(snapshot);
    halfPayload.checkedAt = "2026-09-07T00:00:00Z";
    halfPayload.schedules[0].observedAt = "2026-09-07T00:00:00Z";
    halfPayload.lastRun.status = "budget-exhausted";
    await dispatch("refresh-half-month", "click");
    assert.equal(withClass(content, "shift-section")[0], daySection, "metadata-only refresh does not redraw a popup");
    assert.equal(documentShim.activeElement, nameLink);
    halfPayload.schedules[0].workTiming.facts.push({
      serviceDate: key, shift, boundary: "end", status: "set", qualifier: "short", explicitTime: "16:00",
      source: copy(source.workTiming.facts[0].source)
    });
    await dispatch("refresh-half-month", "click");
    assert.notEqual(withClass(content, "shift-section")[0], daySection, "timing-only updates redraw the affected shift");
    assert.equal(withClass(content, "shift-section")[1], nightSection, "the other shift is not redrawn");
    const changedTimingRow = withClass(withClass(content, "shift-section")[0], "maid-entry")[0];
    assert.deepEqual(withClass(changedTimingRow, "shift-length-note").map(node => node.textContent), ["(みじかめ)"]);
    assert.match(changedTimingRow.title, /16:00まで.*時刻記載/);
    nameLink = halfLinks(content)[0];
    assert.equal(documentShim.activeElement, nameLink);
    assert.equal(content.scrollTop, 77);
    assert.equal(filters(), beforeFilters);
    const timedDaySection = withClass(content, "shift-section")[0];
    const reorder = value => Array.isArray(value) ? value.slice().reverse().map(reorder)
      : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).reverse()
        .map(([field, item]) => [field, reorder(item)])) : value;
    halfPayload = reorder(halfPayload);
    await dispatch("refresh-half-month", "click");
    assert.equal(withClass(content, "shift-section")[0], timedDaySection, "wire key/day order is not a presentation change");
    assert.equal(documentShim.activeElement, nameLink);
    halfPayload.schedules[0].days.push({ date: "2026-09-08", shifts: ["昼"] });
    await dispatch("refresh-half-month", "click");
    assert.equal(withClass(content, "shift-section")[0], timedDaySection, "unrelated dates do not replace popup rows");
    assert.equal(withClass(content, "shift-section")[1], nightSection);
    const sameDayId = "2097000000000000099";
    personalPayload = { ...savedPersonal, posts: [...savedPersonal.posts, {
      id: sameDayId, url: `https://x.com/${handle}/status/${sameDayId}`,
      name: "いと", authorId: source.authorId, authorScreenName: handle, date: key,
      createdAt: `${key}T02:00:00Z`, observedAt: `${key}T03:00:00Z`, events: [],
      links: [{ scope: "昼", status: "work" }]
    }] };
    await dispatch("refresh-personal", "click");
    nameLink = withClass(content, "maid-name")[0];
    assert.equal(documentShim.activeElement, nameLink, "name-link keyboard focus survives source-kind changes");
    assert.equal(nameLink.href, personalPayload.posts.at(-1).url);
    assert.equal(nameLink.dataset.sourceKind, "personal");
    assert.match(nameLink.title, /本人の当日投稿を開く/);
    assert.equal(halfLinks(content).length, 0, "a preferred day post has no extra half-month link");
    assert.equal(withClass(content, "half-month-source").length, 0);
    assert.equal(content.scrollTop, 77);
    assert.equal(filters(), beforeFilters);
    const retained = withClass(content, "shift-section")[0];
    const errors = [];
    sandbox.console.error = (...args) => errors.push(args);
    for (const failure of ["http", "json", "schema"]) {
      errorMode = failure;
      if (failure === "schema") halfPayload.schedules[0].days[0].shifts = ["不明"];
      await dispatch("refresh-half-month", "click");
      assert.equal(errors.at(-1)[0], "Half-month snapshot load failed");
      assert.equal(withClass(content, "shift-section")[0], retained, "invalid fetch preserves last valid facts and DOM");
      assert.equal(documentShim.activeElement, nameLink);
      assert.equal(content.scrollTop, 77);
      assert.equal(filters(), beforeFilters);
    }
    sandbox.console.error = originalError;
    errorMode = null;
    halfPayload = copy(snapshot);
    await dispatch("refresh-half-month", "click");
    assert.equal(errors.length, 3, "failed feeds are reported without discarding saved facts");
    assert.equal(dialog.open, true);
    const replacementId = (BigInt(id) + 20n).toString();
    halfPayload.schedules[0].id = replacementId;
    halfPayload.schedules[0].url = `https://x.com/${handle}/status/${replacementId}`;
    await dispatch("refresh-half-month", "click");
    assert.equal(documentShim.activeElement, withClass(content, "maid-name")[0],
      "a newer plan retains focus on the same name link");
    assert.equal(documentShim.activeElement.href, personalPayload.posts.at(-1).url,
      "even a newer plan cannot replace the verified day post");
    personalPayload = savedPersonal;
    await dispatch("refresh-personal", "click");
    assert.equal(documentShim.activeElement.href, halfPayload.schedules[0].url);
    assert.equal(documentShim.activeElement.dataset.sourceKind, "half-month-schedule");
    assert.equal(content.scrollTop, 77);
    await dispatch("close-day-dialog", "click");
    selectViewMode("roster");
    const listSource = halfLinks(calendar).find(link => link.dataset.date === key);
    listSource.focus();
    calendar.scrollTop = 89;
    calendar.scrollLeft = 21;
    halfPayload.schedules[0].days.push({ date: "2026-09-08", shifts: ["昼"] });
    await dispatch("refresh-half-month", "click");
    assert.equal(documentShim.activeElement.dataset.focusKey, listSource.dataset.focusKey);
    assert.equal(calendar.scrollTop, 89);
    assert.equal(calendar.scrollLeft, 21);
    assert.equal(windowShim.scrollY, 345);
    assert.equal(windowShim.scrollX, 12);
    const unchangedTree = calendar.children[0];
    halfPayload.lastRun.status = "no-new";
    await dispatch("refresh-half-month", "click");
    assert.equal(calendar.children[0], unchangedTree, "status-only timer refresh cannot redraw a list");

    const absence = {
      name: "いと", authorId: source.authorId, authorScreenName: handle, date: key,
      id: "2097000000000000100", createdAt: `${key}T04:00:00Z`,
      observedAt: `${key}T05:00:00Z`, url: `https://x.com/${handle}/status/2097000000000000100`,
      links: [{ scope: "昼", status: "withdrawn" }],
      events: [{ kind: "absence", shift: "昼", excerpt: "synthetic cancellation" }]
    };
    personalPayload = { ...personalPayload, posts: [...personalPayload.posts, absence] };
    await dispatch("refresh-personal", "click");
    for (const mode of ["roster", "forecast", "maid", "calendar"]) {
      selectViewMode(mode);
      if (mode === "calendar") openDate(key);
      const root = mode === "calendar" ? content : calendar;
      assert.equal(walk(root).filter(link =>
        link.dataset.date === key && link.dataset.shift === "昼").length, 0,
      `${mode}: a same-day cancellation suppresses the half-month row and its source`);
      if (observedSameDay && ["roster", "forecast"].includes(mode)) {
        assert.equal(withClass(byDay(key), "store-outlook").length, 0,
          "a later cancellation never restores guesses on a day with retained actual evidence");
      }
      if (mode === "calendar") await dispatch("close-day-dialog", "click");
    }
    const returned = { ...absence, id: "2097000000000000101", createdAt: `${key}T06:00:00Z`,
      observedAt: `${key}T07:00:00Z`, url: `https://x.com/${handle}/status/2097000000000000101`,
      links: [{ scope: "昼", status: "work" }],
      events: [{ kind: "return", shift: "昼", excerpt: "synthetic return" }] };
    personalPayload = { ...personalPayload, posts: [...personalPayload.posts, returned] };
    await dispatch("refresh-personal", "click");
    selectViewMode("roster");
    const returnRow = entriesFor(key, "昼").find(row => row.dataset.name === "いと");
    assert.ok(returnRow);
    assert.equal(withClass(returnRow, "half-month-source").length, 0);
    assert.equal(withClass(returnRow, "maid-name")[0].href, returned.url);

    await dispatch("reset-filters", "click");
    const cooks = schedule.kitchenStaff.map((name, index) => {
      const account = insights.maidTendency[name].x;
      const cookId = (BigInt(source.id) + BigInt(index + 1)).toString();
      return { ...source, name, id: cookId, authorId: String(200 + index), authorScreenName: account,
        url: `https://x.com/${account}/status/${cookId}`, days: [{ date: key, shifts: ["昼"] }],
        workTiming: { schemaVersion: 1, facts: [] } };
    });
    halfPayload = { ...copy(snapshot), schedules: [copy(source), ...cooks] };
    await dispatch("refresh-half-month", "click");
    selectViewMode("forecast");
    const cookRows = entriesFor(key, "昼").filter(row => schedule.kitchenStaff.includes(row.dataset.name));
    assert.equal(cookRows.length, 5);
    assert.ok(cookRows.every(row => row.classList.contains("is-kitchen")));
    elementById("hide-kitchen").checked = true;
    await dispatch("hide-kitchen", "change");
    assert.equal(entriesFor(key, "昼").filter(row => schedule.kitchenStaff.includes(row.dataset.name)).length, 0);
    assert.equal(entriesFor(key, "昼").filter(row => row.dataset.name === "いと").length, 1);
    assert.equal(JSON.stringify([schedule, insights, savedOfficial, savedPersonal]), savedBefore,
      "manual, historical, official and personal source data are never modified");
    assert.ok(requests.filter(url => url === "data/half-month-schedules.json").length >= 10);
  } finally {
    sandbox.console.error = originalError;
    errorMode = null;
    halfPayload = emptyHalf;
    personalPayload = windowShim.PERSONAL_SHIFTS;
    officialPayload = windowShim.OBSERVED_SHIFTS;
    await dispatch("close-day-dialog", "click");
    await dispatch("refresh-half-month", "click");
    await dispatch("refresh-personal", "click");
    await dispatch("refresh-observations", "click");
    windowShim.fetch = originalFetch;
    content.querySelectorAll = originalQuery;
    calendar.querySelectorAll = originalCalendarQuery;
    dialog.contains = originalContains;
    windowShim.scrollTo = originalScroll;
    windowShim.scrollX = originalScrollX;
    windowShim.scrollY = originalScrollY;
  }
});
}

test("v3 date-only, own-reply and bounded hours reach every view without invented shifts or stores", async () => {
  const createdAt = "2026-09-06T11:57:53Z";
  const id = (((BigInt(Date.parse(createdAt)) - 1288834974657n) << 22n) + 1n).toString();
  const handle = insights.maidTendency["いと"].x;
  const base = { id, name: "いと", authorId: "123456789", authorScreenName: handle,
    url: `https://x.com/${handle}/status/${id}`, createdAt, observedAt: "2026-09-06T12:00:00Z",
    sourceKind: "half-month-schedule",
    period: { from: "2026-09-01", to: "2026-09-15", printedYear: null, yearBasis: "post-context" },
    days: [
      { date: "2026-09-03", shifts: [] },
      { date: "2026-09-05", shifts: ["昼"] },
      { date: "2026-09-08", shifts: ["夜"] },
      { date: "2026-09-09", shifts: ["昼", "夜"] }
    ] };
  const source = readingSource(base, { facts: {
    "2026-09-05": { qualifier: "long", hours: {
      start: { time: "13:15", basis: "explicit" }, end: { time: "18:00", basis: "qualifier-rule-v1" }
    } },
    "2026-09-08": { qualifier: "late", hours: {
      start: { time: "18:00", basis: "qualifier-rule-v1" }, end: { time: "22:00", basis: "qualifier-rule-v1" }
    } },
    "2026-09-09": { qualifier: "all_day" }
  } });
  const replyId = (BigInt(id) + 1n).toString();
  const reply = readingSource({ ...base, id: replyId, url: `https://x.com/${handle}/status/${replyId}`,
    sourceKind: "own-reply", replyToId: id, replyToAuthorId: base.authorId,
    days: [{ date: "2026-09-04", shifts: [] }] }, { operation: "add" });
  let payload = { ...emptyHalfMonthSchedules(), partialSchedules: [source, reply] };
  const emptyPersonal = { schemaVersion: 1, complete: false, checkedAt: null, lastSuccessAt: null,
    posts: [], lastRun: { status: "never" } };
  const originalFetch = windowShim.fetch;
  const content = elementById("day-dialog-content");
  const links = root => walk(root).filter(node => node.tagName === "A" && node.dataset.name === "いと" &&
    ["half-month-schedule", "own-reply"].includes(node.dataset.sourceKind));
  const describedText = root => walk(root).map(node =>
    `${node.title ?? ""}|${node.getAttribute?.("aria-label") ?? ""}`).join("\n");
  const check = root => {
    for (const [date, url] of [["2026-09-03", source.url], ["2026-09-04", reply.url]]) {
      const dayLinks = links(root).filter(node => node.dataset.date === date);
      assert.equal(dayLinks.length, 1, `${date}: one name per date, not one per shift`);
      assert.equal(dayLinks[0].dataset.shift, "unassigned");
      assert.equal(dayLinks[0].href, url);
    }
    const lengths = withClass(root, "shift-length-note");
    assert.ok(lengths.some(node => node.dataset.source === "reading" && node.textContent === "(ながめ)"),
      "explicit 13:15 start keeps the qualifier-derived 18:00 end, so the day shift is ながめ");
    assert.ok(lengths.some(node => node.dataset.source === "reading" && node.textContent === "(おそめ)"));
    assert.equal(withClass(root, "reading-hours").length, 0, "exact hours are not visible chips");
    assert.doesNotMatch(root.textContent, /開始|終了|表現から換算/);
    const described = describedText(root);
    assert.match(described, /開始 13:15（明記）/);
    assert.match(described, /終了 18:00（表現から換算）/);
    assert.doesNotMatch(described, /開始 12:00/, "explicit start overrides the qualifier default");
    assert.match(root.textContent, /時間帯未確認/);
    assert.doesNotMatch(root.textContent, /transcriptionHash|imageHash|private/);
  };
  windowShim.fetch = async url => {
    assert.ok(["data/half-month-schedules.json", "data/personal-shifts.json", "data/observed-shifts.json"].includes(url));
    return { ok: true, json: async () => JSON.parse(JSON.stringify(
      url === "data/half-month-schedules.json" ? payload :
        url === "data/personal-shifts.json" ? emptyPersonal : { ...emptyPersonal, pending: [] })) };
  };
  try {
    await dispatch("reset-filters", "click");
    await dispatch("refresh-observations", "click");
    await dispatch("refresh-personal", "click");
    await dispatch("refresh-half-month", "click");
    for (const mode of ["roster", "forecast", "maid"]) {
      selectViewMode(mode);
      check(calendar);
      if (mode !== "maid") {
        assert.equal(withClass(calendar, "unassigned-section").length, 2);
        for (const section of withClass(calendar, "unassigned-section")) {
          assert.ok(withClass(section, "maid-entry").every(entry => !entry.dataset.store));
        }
      }
    }
    selectViewMode("calendar");
    const open = date => {
      const button = withClass(calendar, "day-button").find(node => node.dataset.date === date);
      assert.ok(button);
      listeners.find(listener => listener.element === button && listener.type === "click").fn({ target: button });
    };
    for (const [date, url] of [["2026-09-03", source.url], ["2026-09-04", reply.url]]) {
      open(date);
      assert.equal(withClass(content, "unassigned-section").length, 1);
      assert.equal(links(content).length, 1);
      assert.equal(links(content)[0].href, url);
      assert.match(content.textContent, /時間帯未確認/);
      await dispatch("close-day-dialog", "click");
    }
    open("2026-09-05");
    assert.deepEqual(withClass(content, "shift-length-note").map(node => node.textContent), ["(ながめ)"]);
    assert.match(describedText(content), /開始 13:15（明記）/);
    payload = JSON.parse(JSON.stringify(payload));
    payload.partialSchedules[0].reading.days["2026-09-05"].hours.start.time = "13:30";
    await dispatch("refresh-half-month", "click");
    assert.match(describedText(content), /開始 13:30（明記）/, "hours-only refresh updates an open popup");
    assert.doesNotMatch(content.textContent, /13:30/, "exact hours stay out of the visible text");
    await dispatch("close-day-dialog", "click");
    open("2026-09-09");
    assert.equal(withClass(content, "shift-length-note").length, 0, "all-day has no shift length word");
    assert.doesNotMatch(describedText(content), /半月予定表 (開始|終了)/, "all-day does not synthesize standard hours");
  } finally {
    payload = emptyHalfMonthSchedules();
    await dispatch("close-day-dialog", "click");
    await dispatch("refresh-half-month", "click");
    windowShim.fetch = originalFetch;
    await dispatch("reset-filters", "click");
  }
});

test("half-month initial loading shares the snapshot lifecycle without unsolicited redraws", async () => {
  const empty = emptyHalfMonthSchedules();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const initialize = (bootstrap) => {
    const nodes = new Map([...declaredIds].map(id => [id, makeElement("div")]));
    const modes = viewModeValues.map(value => Object.assign(makeElement("input"), { value }));
    const document = {
      ...documentShim, activeElement: null,
      querySelector: selector => nodes.get(selector.slice(1)),
      querySelectorAll: () => modes, getElementById: id => nodes.get(id),
      body: makeElement("body"), documentElement: makeElement("html")
    };
    const requests = [];
    const timers = [];
    let release;
    let payload = empty;
    const window = {
      ...windowShim, SCHEDULE_DATA: JSON.parse(JSON.stringify(schedule)), STORE_INSIGHTS: JSON.parse(JSON.stringify(insights)),
      PERSONAL_SHIFTS: { ...windowShim.PERSONAL_SHIFTS, posts: [] },
      OBSERVED_SHIFTS: { ...windowShim.OBSERVED_SHIFTS, posts: [] },
      location: { hash: "", search: "" }, localStorage: { getItem: () => null, setItem() {} },
      fetch: (url, options) => {
        requests.push([url, options.cache]);
        return new Promise(resolve => {
          release = () => resolve({ ok: true, json: async () => JSON.parse(JSON.stringify(payload)) });
        });
      },
      setInterval: (callback, milliseconds) => { timers.push({ callback, milliseconds }); }
    };
    if (bootstrap) window.HALF_MONTH_SCHEDULES = bootstrap;
    const errors = [];
    const context = { ...sandbox, window, document, console: { ...console, error: (...args) => errors.push(args) } };
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(path.join(repo, "app.js"), "utf8"), context);
    return { nodes, document, requests, timers, errors, release: () => release(), setPayload: value => { payload = value; } };
  };
  const bad = initialize({ ...empty, complete: true });
  assert.equal(bad.errors[0][0], "Half-month snapshot load failed");
  assert.equal(bad.requests.length, 0, "invalid injected source does not trigger external requests");
  const loaded = initialize();
  assert.deepEqual(loaded.requests, [["data/half-month-schedules.json", "no-store"]]);
  assert.equal(loaded.timers.length, 1);
  assert.equal(loaded.timers[0].milliseconds, 60000, "same existing snapshot cadence");
  loaded.timers[0].callback();
  assert.equal(loaded.requests.length, 1, "a pending initial request cannot be duplicated");
  loaded.release();
  await flush();
  assert.equal(loaded.errors.length, 0);
  const tree = loaded.nodes.get("calendar").children[0];
  loaded.setPayload({ ...empty, checkedAt: "2026-09-07T00:00:00Z", lastRun: { status: "no-results" } });
  loaded.timers[0].callback();
  loaded.release();
  await flush();
  assert.equal(loaded.nodes.get("calendar").children[0], tree, "metadata-only timer ticks do not redraw");
  assert.equal(loaded.errors.length, 0);
  assert.deepEqual(loaded.requests, [
    ["data/half-month-schedules.json", "no-store"], ["data/half-month-schedules.json", "no-store"]
  ]);
  loaded.document.hidden = true;
  loaded.timers[0].callback();
  loaded.document.hidden = false;
  loaded.nodes.get("day-dialog").open = true;
  loaded.timers[0].callback();
  assert.equal(loaded.requests.length, 2, "hidden pages/open popups follow the existing polling policy");
});

console.log(
  `Headless render valid: ${dayCells.length} day cells, ${shiftSections.length} shift sections, ` +
    `${maidEntries.length} maid entries sorted by assigned store, ` +
    `${viewModeValues.length} view modes with ${plans.length} per-maid plans agreeing with the calendar, ` +
    "and no explanation block below the calendar."
);

function initializeRegistryApp(memberRegistry, { manual = {}, records = {}, tendencies = {} } = {}) {
  const nodes = new Map([...declaredIds].map(id => [id, makeElement("div")]));
  const modes = viewModeValues.map(value => Object.assign(makeElement("input"), { value }));
  const document = {
    ...documentShim, activeElement: null,
    querySelector: selector => nodes.get(selector.slice(1)),
    querySelectorAll: () => modes, getElementById: id => nodes.get(id),
    body: makeElement("body"), documentElement: makeElement("html")
  };
  const window = {
    ...windowShim,
    MEMBER_REGISTRY: memberRegistry,
    SCHEDULE_DATA: { ...JSON.parse(JSON.stringify(schedule)), schedule: manual },
    STORE_INSIGHTS: { ...JSON.parse(JSON.stringify(insights)), actual: {}, actualRoster: records,
      maidTendency: tendencies, schedulePending: { pending: [], rostered: 40 } },
    HALF_MONTH_SCHEDULES: emptyHalfMonthSchedules(),
    PERSONAL_SHIFTS: { ...windowShim.PERSONAL_SHIFTS, posts: [] },
    OBSERVED_SHIFTS: { ...windowShim.OBSERVED_SHIFTS, posts: [] },
    localStorage: { getItem: () => null, setItem() {} },
    fetch: () => { throw new Error("registry UI tests must not fetch"); },
    setInterval: () => { throw new Error("registry UI tests must not poll"); }
  };
  const raw = JSON.stringify([window.SCHEDULE_DATA, window.STORE_INSIGHTS, memberRegistry]);
  const context = { ...sandbox, window, document, console };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(repo, "app.js"), "utf8"), context);
  const trigger = (target, type) => {
    const found = listeners.filter(entry => entry.element === target && entry.type === type);
    assert.ok(found.length, `${target.id ?? target.value ?? target.tagName} needs a ${type} handler`);
    found.forEach(entry => entry.fn({ target, type }));
  };
  return {
    nodes, window, document, raw,
    trigger, dispatch: (id, type) => trigger(nodes.get(id), type),
    selectMode: value => {
      const input = modes.find(input => input.value === value);
      modes.forEach(candidate => { candidate.checked = candidate === input; });
      trigger(input, "change");
    }
  };
}

const registryUiMember = (changes = {}) => ({
  memberId: "m-00000000000000000000000000000001", canonicalName: "新しい人", displayName: "新しい人",
  aliases: [], role: "normal", membership: "active", collection: "enabled", inactiveFrom: null,
  xProfileUrl: "https://x.com/new_member", homeStore: null, homeStoreSource: null,
  officialListing: "unknown", orderBefore: null, graduation: null, ...changes
});

test("registry-only members have a selectable profile without inventing a shift or store", () => {
  const member = registryUiMember({ displayName: "新表示", aliases: ["新表示"] });
  const publicRegistry = { schemaVersion: 1, members: [member], unresolvedNames: ["未解決"] };
  const app = initializeRegistryApp(publicRegistry);
  const filters = app.nodes.get("maid-checkboxes");
  const rows = withClass(filters, "checkbox-label");
  assert.equal(rows.length, 1, "legacy schedule.roster and unresolved names cannot become active filters");
  assert.equal(rows[0].dataset.name, "新しい人");
  const checkbox = walk(rows[0]).find(node => node.tagName === "INPUT");
  assert.equal(checkbox.value, "新しい人");
  assert.equal(checkbox.checked, true);
  const label = walk(rows[0]).find(node => node.tagName === "LABEL");
  assert.equal(label.textContent, "新表示");
  assert.equal(label.getAttribute("for"), checkbox.id);
  const profile = walk(rows[0]).find(node => node.tagName === "A");
  assert.equal(profile.href, member.xProfileUrl);
  assert.equal(profile.getAttribute("aria-label"), "新表示のXを開く");
  assert.equal(profile.rel, "noopener noreferrer");
  assert.equal(profile.target, "_blank");
  assert.ok(!app.nodes.has("schedule-pending-note"));
  for (const mode of ["calendar", "roster", "forecast", "maid"]) {
    app.selectMode(mode);
    assert.equal(withClass(app.nodes.get("calendar"), "maid-entry").length, 0);
    assert.equal(withClass(app.nodes.get("calendar"), "maid-plan").length, 0);
  }
  checkbox.checked = false;
  app.trigger(checkbox, "change");
  assert.match(app.nodes.get("maid-filter-summary").textContent, /0\/1名/);
  assert.equal(JSON.stringify([app.window.SCHEDULE_DATA, app.window.STORE_INSIGHTS, publicRegistry]), app.raw);
});

test("missing or malformed registry stops UI without a stale roster or source fetch", () => {
  for (const value of [undefined, null, {}, { schemaVersion: 2, members: [], unresolvedNames: [] },
    { schemaVersion: 1, members: [registryUiMember({ xProfileUrl: "https://x.com/home" })], unresolvedNames: [] }]) {
    const app = initializeRegistryApp(value);
    const warning = app.nodes.get("calendar").children[0];
    assert.equal(app.nodes.get("calendar").children.length, 1);
    assert.equal(app.nodes.get("maid-checkboxes").children.length, 0);
    assert.equal(warning.getAttribute("role"), "alert");
    assert.match(warning.textContent, /古い名簿への切替は行いません/);
    assert.match(app.nodes.get("result-summary").textContent, /表示を停止/);
  }
});

test("retired kitchen history stays filterable while dated retirement hides only planned rows", () => {
  const member = registryUiMember({ role: "kitchen", membership: "inactive", collection: "paused", inactiveFrom: "2026-09-07" });
  const publicRegistry = { schemaVersion: 1, members: [member], unresolvedNames: [] };
  const manual = { "2026-09-06": { 昼: [{ name: member.canonicalName }] },
    "2026-09-07": { 昼: [{ name: member.canonicalName, featured: true, eventLabel: "記念日" }] } };
  const records = { "2026-09-07": { 夜: { stores: { s2: [member.canonicalName] }, trainees: [] } } };
  const app = initializeRegistryApp(publicRegistry, { manual, records });
  const filters = app.nodes.get("maid-checkboxes");
  const row = withClass(filters, "checkbox-label")[0];
  assert.equal(row.dataset.name, member.canonicalName);
  assert.equal(row.classList.contains("is-kitchen"), true);
  assert.match(row.textContent, /履歴/);
  assert.equal(withClass(row, "kitchen-badge")[0].getAttribute("aria-label"), "キッチンにゃんこ");
  app.selectMode("roster");
  let entries = withClass(app.nodes.get("calendar"), "maid-entry");
  assert.equal(entries.length, 2, "only the pre-retirement plan and later actual row survive");
  assert.equal(entries.filter(entry => entry.dataset.evidence === "recorded").length, 1);
  assert.equal(entries.filter(entry => entry.classList.contains("is-featured")).length, 0);
  app.nodes.get("hide-kitchen").checked = true;
  app.dispatch("hide-kitchen", "change");
  assert.equal(withClass(app.nodes.get("calendar"), "maid-entry").length, 0);
  app.nodes.get("hide-kitchen").checked = false;
  app.dispatch("hide-kitchen", "change");
  app.nodes.get("date-from").value = "2026-09-08";
  app.nodes.get("date-to").value = "2026-09-15";
  app.dispatch("date-from", "change");
  assert.equal(withClass(filters, "checkbox-label").length, 0, "no evidence means no inactive checkbox in this range");
  app.nodes.get("date-from").value = "2026-09-07";
  app.nodes.get("date-to").value = "2026-09-07";
  app.dispatch("date-from", "change");
  assert.equal(withClass(filters, "checkbox-label").length, 1);
  app.dispatch("select-all", "click");
  app.selectMode("calendar");
  const button = withClass(app.nodes.get("calendar"), "day-button").find(node => node.dataset.date === "2026-09-07");
  app.trigger(button, "click");
  entries = withClass(app.nodes.get("day-dialog-content"), "maid-entry");
  assert.equal(entries.length, 1, "opening the popup cannot restore a plan excluded by inactiveFrom");
  assert.equal(entries[0].dataset.evidence, "recorded");
  assert.equal(JSON.stringify([app.window.SCHEDULE_DATA, app.window.STORE_INSIGHTS, publicRegistry]), app.raw);
});

for (const membership of ["active", "inactive"]) {
test(`${membership} paused plans preserve the distinction between collection pause and unknown retirement`, () => {
  const member = registryUiMember({ membership, collection: "paused" });
  const publicRegistry = { schemaVersion: 1, members: [member], unresolvedNames: [] };
  const app = initializeRegistryApp(publicRegistry, {
    manual: { "2026-09-07": { 夜: [{ name: member.canonicalName }] } }
  });
  for (const mode of ["roster", "forecast"]) {
    app.selectMode(mode);
    const entries = withClass(app.nodes.get("calendar"), "maid-entry");
    assert.equal(entries.length, 1);
    assert.equal(entries[0].dataset.store, undefined);
    assert.equal(/要確認/.test(entries[0].textContent), membership === "inactive");
    assert.equal(/適用日が未確認/.test(entries[0].title), membership === "inactive");
  }
  app.selectMode("maid");
  const plan = withClass(app.nodes.get("calendar"), "maid-plan")[0];
  const profile = withClass(plan, "maid-name")[0];
  assert.equal(profile.href, member.xProfileUrl);
  const stop = withClass(plan, "maid-plan-stop")[0];
  assert.equal(withClass(stop, "maid-plan-where")[0].dataset.store, "");
  assert.equal(/要確認/.test(stop.textContent), membership === "inactive");
  assert.equal(/適用日が未確認/.test(stop.title), membership === "inactive");
  assert.doesNotMatch(plan.textContent, /行き先は推測|店舗推測/);
});
}
