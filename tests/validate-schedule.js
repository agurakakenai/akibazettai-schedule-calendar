"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const api = require("../app.js");

const schedulePath = path.join(__dirname, "..", "data", "schedule.js");
const source = fs.readFileSync(schedulePath, "utf8");
const context = { window: {} };
vm.runInNewContext(source, context, { filename: schedulePath });

const data = context.window.SCHEDULE_DATA;
const validShifts = new Set(["昼", "夜"]);
const roster = new Set(data.roster);
const rosterOrder = new Map(data.roster.map((name, index) => [name, index]));
// Members registered in members.json after the legacy roster may appear in source-confirmed plans;
// they are not part of the legacy lists below and sort after the legacy roster.
const laterMembers = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "members.json"), "utf8"))
  .members.filter(member => member.membership === "active" && !roster.has(member.canonicalName))
  .map(member => member.canonicalName));
const featuredEntries = [];

assert.ok(data, "SCHEDULE_DATA must be defined");
assert.equal(roster.size, data.roster.length, "roster contains duplicate names");

const kitchenStaff = [...(data.kitchenStaff ?? [])];
assert.ok(Array.isArray(data.kitchenStaff ?? []), "kitchenStaff must be an array");
assert.equal(
  new Set(kitchenStaff).size,
  kitchenStaff.length,
  "kitchenStaff contains duplicate names"
);
for (const name of kitchenStaff) {
  assert.ok(roster.has(name), `unknown kitchen staff "${name}"`);
}
assert.deepEqual(
  [...kitchenStaff].sort((a, b) => rosterOrder.get(a) - rosterOrder.get(b)),
  kitchenStaff,
  "kitchenStaff must follow official roster order"
);
assert.deepEqual(
  kitchenStaff,
  ["まこっちゃん", "あらた", "うる", "みりん", "けだま"],
  "kitchenStaff does not match the maids without a maid uniform on the official site"
);

// 所属店舗。roster と過不足なく揃っていないと、記念日の主役を置く店が
// 静かに推定へ落ちるので、そこを見張る。公式サイトにまだ載っていない人も、
// お店からの案内で配属は分かるため、ここには全員そろっていなければならない。
const homeStore = data.homeStore ?? {};
const unposted = data.unpostedMaids ?? [];
for (const name of unposted) {
  assert.ok(roster.has(name), `unpostedMaids has "${name}", who is not on the roster`);
}
assert.deepEqual(
  Object.keys(homeStore),
  [...data.roster],
  "homeStore must list every rostered maid, in the same order as the roster"
);

// 昇格日。見習いだったころの出勤を「事前に分かっていた人数」に数えると、
// 店舗数の閾値が上にずれる（実測で夜の3店舗判定が13名から15名に動く）。
const promotedAt = data.promotedAt ?? {};
for (const [name, date] of Object.entries(promotedAt)) {
  assert.ok(roster.has(name), `promotedAt has "${name}", who is not on the roster`);
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `${name}'s promotion date must be a date`);
  assert.ok(
    date <= data.defaultDateTo,
    `${name} cannot be promoted after the calendar ends`
  );
}
// 公式サイトに載っていない人は、載っていないこと自体が最近の昇格を示すので、
// いつ昇格したかが要る。載っている人は昔から在籍しているので要らない。
for (const name of unposted) {
  assert.ok(
    promotedAt[name],
    `${name} is not on the site yet, so promotedAt must say when she stopped being a trainee`
  );
}
const storeIds = new Set(["s1", "s2", "s3", "s4"]);
for (const [name, label] of Object.entries(data.displayNames ?? {})) {
  assert.ok(roster.has(name), `display name key "${name}" must remain canonical`);
  assert.equal(typeof label, "string");
  assert.ok(label.trim());
}
assert.equal(data.displayNames["まこっちゃん"], "まこと");
assert.equal(new Set(data.roster.map(name => data.displayNames?.[name] ?? name)).size, roster.size,
  "display names must not collapse two current roster entries");
for (const [id, review] of Object.entries(data.personalEventAdditions ?? {})) {
  assert.match(id, /^\d{10,25}$/);
  assert.ok(roster.has(review.name));
  assert.match(review.authorId, /^[1-9]\d{0,24}$/);
  assert.match(review.authorScreenName, /^[A-Za-z0-9_]{1,15}$/);
  assert.match(review.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(`${review.date}T00:00:00Z`).toISOString().slice(0, 10), review.date);
  assert.ok(typeof review.reason === "string" && review.reason.trim());
  assert.ok(Array.isArray(review.events) && review.events.length);
  assert.equal(new Set(review.events.map(event => event.shift)).size, review.events.length);
  for (const event of review.events) {
    assert.equal(event.kind, "placement");
    assert.ok(validShifts.has(event.shift) && storeIds.has(event.storeId));
    assert.ok(data.schedule[review.date]?.[event.shift]?.some(entry => entry.name === review.name),
      "reviewed additions must use this person's original scheduled shift");
    assert.ok(typeof event.excerpt === "string" && event.excerpt.trim() &&
      event.excerpt.length <= 160 && !/[\r\n]/.test(event.excerpt));
  }
}
for (const [name, store] of Object.entries(homeStore)) {
  assert.ok(storeIds.has(store), `${name} is posted to an unknown store "${store}"`);
}
// 公式サイトは4店とも人を抱えている。1店に寄っていたら転記を間違えている。
const posted = new Map([...storeIds].map((id) => [id, 0]));
for (const store of Object.values(homeStore)) {
  posted.set(store, posted.get(store) + 1);
}
for (const [store, count] of posted) {
  assert.ok(count > 0, `no one is posted to ${store}`);
}

for (const [date, day] of Object.entries(data.schedule)) {
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `invalid date format: ${date}`);
  const parsed = new Date(`${date}T00:00:00Z`);
  assert.equal(
    parsed.toISOString().slice(0, 10),
    date,
    `invalid calendar date: ${date}`
  );

  for (const shift of Object.keys(day)) {
    assert.ok(validShifts.has(shift), `invalid shift "${shift}" on ${date}`);
  }

  for (const shift of validShifts) {
    assert.ok(Array.isArray(day[shift]), `${date} ${shift} must be an array`);
    const names = new Set();
    let previousRosterIndex = -1;

    for (const entry of day[shift]) {
      assert.ok(roster.has(entry.name) || laterMembers.has(entry.name), `unknown maid "${entry.name}" on ${date} ${shift}`);
      assert.ok(!names.has(entry.name), `duplicate maid "${entry.name}" on ${date} ${shift}`);
      const rank = rosterOrder.get(entry.name) ?? data.roster.length;
      assert.ok(
        roster.has(entry.name) ? rank > previousRosterIndex : rank >= previousRosterIndex,
        `${date} ${shift} must follow official roster order`
      );
      names.add(entry.name);
      previousRosterIndex = rank;

      if (entry.featured) {
        assert.equal(typeof entry.eventLabel, "string", `featured entry needs an event label`);
        assert.ok(entry.eventLabel.trim(), `featured entry needs a non-empty event label`);
        featuredEntries.push(`${date}|${shift}|${entry.name}|${entry.eventLabel}`);
      } else {
        assert.equal(
          entry.eventLabel,
          undefined,
          `non-featured entry has an event label on ${date} ${shift}`
        );
      }
    }
  }
}

assert.deepEqual(
  featuredEntries,
  [
    "2026-09-01|夜|もなか|1周年",
    "2026-09-03|昼|ちま|生誕",
    "2026-09-08|昼|あらた|7周年",
    "2026-09-08|夜|あらた|7周年",
    "2026-09-13|夜|あくび|生誕"
  ],
  "featured event entries do not match the confirmed schedule"
);

assert.ok(
  data.schedule["2026-09-01"]["夜"].some((entry) => entry.name === "こえび"),
  "Sep 1 night must include こえび's corrected shift"
);

function shiftsFor(name) {
  return Object.entries(data.schedule).filter(([date]) => date <= "2026-09-15").flatMap(([date, day]) =>
    [...validShifts]
      .filter((shift) => day[shift].some((entry) => entry.name === name))
      .map((shift) => `${date}|${shift}`)
  );
}

{
  const allPlans = data.sourceConfirmedPlans;
  const plans = allPlans.filter(plan => plan.source.period.from === "2026-09-16");
  const legacyContext = { window: {} };
  vm.runInNewContext(source.slice(0, source.indexOf("// Reviewed original sources")), legacyContext);
  for (const [date, day] of Object.entries(legacyContext.window.SCHEDULE_DATA.schedule)) {
    assert.equal(JSON.stringify(data.schedule[date]), JSON.stringify(day),
      `${date}: the original manual data must remain unchanged`);
  }
  assert.ok(allPlans.every(plan => ["2026-09-16", "2026-10-16", "2026-11-01", "2026-11-16", "2026-12-01", "2026-12-16"].includes(plan.source.period.from)));
  assert.equal(new Set(plans.map(plan => plan.source.name)).size, 36);
  assert.equal(plans.length, 37);
  assert.equal(plans.reduce((total, plan) => total + plan.days.length, 0), 230);
  assert.equal(plans.reduce((total, plan) =>
    total + plan.days.reduce((count, day) => count + day.shifts.length, 0), 0), 265);
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "members.json"), "utf8"));
  // No September source was found for the four kitchen members; later halves may have their own posts.
  const excluded = ["まこっちゃん", "うる", "みりん", "けだま"];
  for (const plan of allPlans) {
    const source = plan.source;
    const member = registry.members.find(member => member.canonicalName === source.name);
    assert.ok(member && member.membership === "active");
    assert.equal(member.xProfileUrl, `https://x.com/${source.authorScreenName}`);
    assert.equal(source.url, `https://x.com/${source.authorScreenName}/status/${source.id}`);
    assert.equal(source.confirmation.method, "source-confirmed");
    assert.match(source.confirmation.bodySha256, /^[a-f0-9]{64}$/);
    for (const hash of source.confirmation.imageSha256) assert.match(hash, /^[a-f0-9]{64}$/);
    if (source.period.from === "2026-09-16") assert.ok(!excluded.includes(source.name));
    for (const day of plan.days) {
      assert.ok(source.period.from <= day.date && day.date <= source.period.to);
      for (const shift of day.shifts) {
        const entry = data.schedule[day.date][shift].find(entry => entry.name === source.name);
        assert.ok(entry.halfMonthSources.some(item => item.id === source.id));
        if (entry.workTiming) api.validateWorkTiming(entry.workTiming);
        if (day.derivedHours) {
          assert.equal(day.explicitStart, undefined);
          assert.equal(day.explicitEnd, undefined);
          assert.ok(entry.workTiming.facts.every(fact => fact.explicitTime === null));
        }
      }
    }
  }
  const today = [...new Set(Object.values(data.schedule["2026-09-23"]).flat().map(entry => entry.name))].sort();
  assert.deepEqual(today, ["ひかり", "みりあ", "ちさと", "える", "あめる", "うな", "こえび",
    "かなた", "まひろ", "るるか", "こん", "えみ", "つぼみ", "ちゆ", "ららこ", "ぴあの", "もち", "あらた"].sort());
  const ito = data.schedule["2026-09-26"]["夜"].find(entry => entry.name === "いと").workTiming.facts[0];
  assert.equal(ito.qualifier, "early");
  assert.equal(ito.explicitTime, null);
  assert.match(api.workTimingDescription(ito), /明示語/);
  const kanata = data.schedule["2026-09-30"]["夜"].find(entry => entry.name === "かなた").workTiming.facts
    .find(fact => fact.boundary === "start");
  assert.equal(kanata.explicitTime, "17:30");
  assert.match(api.workTimingDescription(kanata), /17:30/);
  const monakaReply = plans.find(plan => plan.source.confirmation.replyTo);
  assert.equal(monakaReply.source.name, "もなか");
  assert.equal(monakaReply.source.authorId, "2010583256014729217");
  assert.deepEqual([...monakaReply.days.map(day => day.date)], ["2026-09-26", "2026-09-28"]);
  assert.equal(plans.find(plan => plan.source.name === "こん").days.length, 8);
  assert.ok(plans.find(plan => plan.source.name === "える").days.every(day => !day.qualifier));
  assert.equal(plans.find(plan => plan.source.name === "はぴる").days.length, 6);
  const hinari = plans.find(plan => plan.source.name === "ひなり");
  const chima = plans.find(plan => plan.source.name === "ちま");
  assert.equal(chima.source.id, "2098796207346975066");
  assert.deepEqual(Array.from(chima.days, day => [day.date.slice(8), day.shifts.join("")]),
    ["16", "17", "20", "21", "24", "25", "26", "30"].map(day => [day, "昼"]));
  assert.ok(chima.days.every(day => !day.explicitStart && !day.explicitEnd && !day.derivedHours));
  assert.deepEqual(JSON.parse(JSON.stringify(hinari.days.map(day => [
    day.date.slice(8), day.shifts.join(""), day.qualifier ?? day.unmappedQualifier ?? null
  ]))), [
    ["16", "昼", null], ["17", "昼", "long"], ["18", "昼", null], ["20", "昼", null],
    ["21", "昼", "long"], ["22", "昼", "long"], ["24", "夜", "ながめ夜"],
    ["25", "夜", null], ["27", "昼", "long"], ["28", "夜", "ながめ夜"], ["30", "昼", null]
  ]);
  for (const day of ["2026-09-18", "2026-09-19"]) {
    assert.ok(!data.schedule[day]["夜"].some(entry => entry.name === "ひなり"));
  }
  for (const day of ["2026-09-24", "2026-09-28"]) {
    assert.equal(data.schedule[day]["夜"].find(entry => entry.name === "ひなり").workTiming, undefined);
  }
  assert.ok(!data.schedule["2026-09-19"]["夜"].some(entry => entry.name === "ちぇる"));
  const cheru = plans.find(plan => plan.source.name === "ちぇる");
  const oldAnalysis = { ...cheru.source, observedAt: "2026-09-19T00:00:00Z",
    days: [{ date: "2026-09-19", shifts: ["昼", "夜"] }] };
  const merged = api.buildEffectiveSchedule(data.schedule, { schedules: [oldAnalysis] });
  assert.ok(merged["2026-09-19"]["昼"].some(entry => entry.name === "ちぇる"));
  assert.ok(!merged["2026-09-19"]["夜"].some(entry => entry.name === "ちぇる"));
  // Any automatic table reading of a half month with her own source-confirmed plan is not used,
  // even from another post; a different half month is unaffected.
  const anotherSource = { ...oldAnalysis, id: "2101144673276641666" };
  assert.ok(!api.buildEffectiveSchedule(data.schedule, { schedules: [anotherSource] })
    ["2026-09-19"]["夜"].some(entry => entry.name === "ちぇる"));
  const otherHalf = { ...anotherSource, period: { ...anotherSource.period, from: "2026-09-01", to: "2026-09-15" },
    days: [{ date: "2026-09-12", shifts: ["夜"] }] };
  assert.ok(api.buildEffectiveSchedule(data.schedule, { schedules: [otherHalf] })
    ["2026-09-12"]["夜"].some(entry => entry.name === "ちぇる"));

  // October second half: visually reviewed originals, not model inference.
  const october = allPlans.filter(plan => plan.source.period.from === "2026-10-16");
  assert.equal(october.length, 25);
  assert.equal(new Set(october.map(plan => plan.source.name)).size, 25);
  assert.equal(october.reduce((total, plan) => total + plan.days.length, 0), 155);
  assert.equal(october.reduce((total, plan) =>
    total + plan.days.reduce((count, day) => count + day.shifts.length, 0), 0), 175);
  const oct = (name) => october.find(plan => plan.source.name === name);
  const compact = (name) => Array.from(oct(name).days, day => `${day.date.slice(8)}${day.shifts.join("")}`);
  assert.deepEqual(compact("るるか"), ["17昼", "18昼", "19昼", "21昼夜", "22夜", "23夜", "26昼", "29昼", "30昼夜", "31夜"]);
  assert.deepEqual(compact("あらた"), ["16夜", "20昼", "21昼", "23昼夜", "26昼", "27昼", "28昼", "30昼", "31昼"]);
  assert.deepEqual(compact("ひなり"), ["18昼"], "first-half rows of a whole-month post stay out of this period");
  assert.ok(oct("ちゆ").days.every(day => day.date >= "2026-10-16"));
  const miria22 = oct("みりあ").days.find(day => day.date === "2026-10-22");
  assert.deepEqual([...miria22.shifts], ["昼"]);
  assert.match(miria22.reviewNote, /おーらす with 12-17/);
  assert.deepEqual(Array.from(oct("いと").days.filter(day => day.unmappedQualifier), day => day.date.slice(8)),
    ["21", "28"], "早め昼 has no hour rule and stays unmapped");
  const kanataLate = data.schedule["2026-10-21"]["夜"].find(entry => entry.name === "かなた").workTiming.facts
    .find(fact => fact.boundary === "start");
  assert.equal(kanataLate.explicitTime, "17:30");
  assert.equal(kanataLate.qualifier, "late");
  const yume = oct("ゆめ").days.map(day => day.date);
  assert.ok(yume.every(date => date <= "2026-10-27"), "no plan after the announced graduation");
  assert.deepEqual(compact("あくび"), ["16夜"], "graduation service only");
  assert.deepEqual(compact("こえび"), ["17夜", "19夜", "24夜", "26夜"]);
  assert.deepEqual(compact("すくい"), ["18昼", "20昼", "27昼", "29昼"]);
  assert.deepEqual(compact("こん"), ["19夜", "23夜", "26夜", "28夜", "31夜"]);
  assert.equal(october.filter(plan => plan.source.name === "こん").length, 1,
    "the later single-day body post is folded into the table post, not a second plan");
  const kon19 = data.schedule["2026-10-19"]["夜"].filter(entry => entry.name === "こん");
  assert.equal(kon19.length, 1);
  assert.deepEqual(Array.from(kon19[0].halfMonthSources.filter(item => item.period.from === "2026-10-16"),
    item => item.id), ["2109785827832467849"]);
  const oct21 = [...new Set(Object.values(data.schedule["2026-10-21"]).flat().map(entry => entry.name))].sort();
  assert.deepEqual(oct21, ["あらた", "いと", "うな", "かなた", "ちま", "はぴる", "ひかり", "みえる", "みりあ", "るるか"].sort());

  // November first half: visually reviewed originals for members the cloud reader could not confirm.
  const november = allPlans.filter(plan => plan.source.period.from === "2026-11-01");
  assert.ok(november.every(plan => plan.source.period.to === "2026-11-15"));
  assert.equal(november.length, 19);
  assert.equal(new Set(november.map(plan => plan.source.name)).size, 19);
  assert.equal(november.reduce((total, plan) => total + plan.days.length, 0), 112);
  assert.equal(november.reduce((total, plan) =>
    total + plan.days.reduce((count, day) => count + day.shifts.length, 0), 0), 134);
  const nov = (name) => november.find(plan => plan.source.name === name);
  const novCompact = (name) => Array.from(nov(name).days, day => `${day.date.slice(8)}${day.shifts.join("")}`);
  for (const name of ["あくび", "つぼみ", "ゆめ", "まひろ", "いと", "うな", "こい", "すくい", "あめる"]) {
    assert.equal(nov(name), undefined, `${name}: graduated or already confirmed automatically`);
  }
  assert.deepEqual(novCompact("ちゆ"), ["02昼夜", "03夜", "08昼夜", "09昼", "10昼夜", "12昼夜", "13昼", "15昼夜"],
    "October rows printed on the same calendar stay out of this period");
  assert.deepEqual(novCompact("ちま"), ["02夜", "03昼夜", "07夜", "09昼", "10昼", "12昼", "13昼"]);
  assert.ok(nov("ちま").days.every(day => !day.explicitStart && !day.explicitEnd), "icon calendar has no hours");
  assert.deepEqual(novCompact("ひかり"), ["01夜", "02昼", "03昼", "05昼", "12夜", "13昼", "14夜"],
    "clock-only rows: 16-22 is 夜, 12-18 is 昼");
  const kanata8 = nov("かなた").days.find(day => day.date === "2026-11-08");
  assert.deepEqual([kanata8.explicitStart, kanata8.qualifier], ["16:00", "early"]);
  const kanata4 = data.schedule["2026-11-04"]["夜"].find(entry => entry.name === "かなた").workTiming.facts
    .find(fact => fact.boundary === "start");
  assert.equal(kanata4.explicitTime, "17:30");
  assert.equal(kanata4.qualifier, "late");
  assert.deepEqual(Array.from(nov("みりあ").days.filter(day => day.qualifier === "long"), day => day.date.slice(8)),
    ["08", "15"]);
  // Supplements beside an automatic reading of a different post: the table post for あらた,
  // and もなか's own continuation reply.
  assert.equal(nov("あらた").source.id, "2115096185786466336");
  assert.deepEqual(novCompact("あらた"), ["01夜", "03昼", "04昼", "05昼夜", "09昼夜", "11昼", "12昼夜", "14昼", "15昼"]);
  const monaka = nov("もなか");
  assert.equal(monaka.source.confirmation.replyTo, "2115104845510344735");
  assert.deepEqual(novCompact("もなか"), ["10昼", "12昼夜", "13昼", "15昼"]);
  assert.equal(monaka.days.find(day => day.date === "2026-11-13").explicitEnd, "18:00");
  const nono = nov("のの");
  assert.ok(nono.source.confirmation.replyTo);
  assert.deepEqual(novCompact("のの"), ["01昼", "03昼夜", "09夜"]);
  assert.ok(nono.days.every(day => /一旦/.test(day.reviewNote)));
  const nov12 = [...new Set(Object.values(data.schedule["2026-11-12"]).flat().map(entry => entry.name))].sort();
  assert.deepEqual(nov12, ["あらた", "こん", "ちま", "ちゆ", "にゃな", "はぴる", "ひかり", "ぴあの", "みえる",
    "みりあ", "もなか"].sort());

  // November second half: same method, for members whose images the cloud reader could not fetch.
  const lateNovember = allPlans.filter(plan => plan.source.period.from === "2026-11-16");
  assert.ok(lateNovember.every(plan => plan.source.period.to === "2026-11-30"));
  assert.equal(lateNovember.length, 21);
  assert.equal(new Set(lateNovember.map(plan => plan.source.name)).size, 21);
  assert.equal(lateNovember.reduce((total, plan) => total + plan.days.length, 0), 125);
  assert.equal(lateNovember.reduce((total, plan) =>
    total + plan.days.reduce((count, day) => count + day.shifts.length, 0), 0), 158);
  const late = (name) => lateNovember.find(plan => plan.source.name === name);
  const lateCompact = (name) => Array.from(late(name).days, day => `${day.date.slice(8)}${day.shifts.join("")}`);
  for (const name of ["あくび", "つぼみ", "ゆめ", "まひろ", "いと", "あめる", "かなた", "こい", "こえび", "すくい",
    "ちぇる", "ちょこ", "にゃな"]) {
    assert.equal(late(name), undefined, `${name}: graduated or already confirmed automatically`);
  }
  assert.deepEqual(lateCompact("あらた"), ["16昼夜"], "graduation day only");
  assert.deepEqual(lateCompact("ひなり"), ["16夜", "18昼", "19夜", "20夜", "22昼", "25昼", "26昼", "28昼", "29昼", "30昼"],
    "first-half rows of the same whole-month image stay out of this period");
  assert.equal(late("ひなり").days.find(day => day.date === "2026-11-19").unmappedQualifier, "長め夜");
  assert.ok(late("るるか").days.every(day => day.date >= "2026-11-16"));
  const una19 = late("うな").days.find(day => day.date === "2026-11-19");
  assert.deepEqual([...una19.shifts], ["夜"]);
  assert.equal(una19.explicitStart, undefined, "word beats a conflicting clock");
  assert.match(una19.reviewNote, /よる with 12-17/);
  assert.deepEqual(lateCompact("ひかり"), ["17昼夜", "18夜", "21夜", "23夜", "25昼夜", "27夜", "28夜", "29夜", "30夜"],
    "16-22 is 夜");
  const monakaLate = late("もなか");
  assert.equal(monakaLate.source.confirmation.replyTo, "2120935115845169485");
  assert.deepEqual(lateCompact("もなか"), ["25昼夜", "26昼夜", "27昼", "30昼夜"]);
  // The table image carries the period; the post body is only a hashtag line.
  assert.deepEqual(lateCompact("しゃち"), ["18昼", "24昼夜", "25昼", "30夜"]);
  // あむ's table post body is only a URL; clock-only rows map by store hours, and the nap note is not hours.
  assert.deepEqual(lateCompact("あむ"), ["16昼夜", "17夜", "19昼夜", "21夜", "22夜", "23夜", "24夜", "25昼夜", "27昼",
    "28夜", "30昼夜"]);
  const amu17 = data.schedule["2026-11-17"]["夜"].find(entry => entry.name === "あむ").workTiming.facts
    .find(fact => fact.boundary === "start");
  assert.equal(amu17.explicitTime, "16:00");
  assert.equal(amu17.qualifier, null);
  assert.ok(late("あむ").days.filter(day => day.reviewNote).every(day => day.explicitStart === "12:00" &&
    day.explicitEnd === "22:00" && /nap/.test(day.reviewNote)));
  const nov25 = [...new Set(Object.values(data.schedule["2026-11-25"]).flat().map(entry => entry.name))].sort();
  assert.deepEqual(nov25, ["あむ", "うな", "きらり", "こん", "しゃち", "ちま", "ちゆ", "ひかり", "ひなり", "ぴあの", "まこっちゃん",
    "みえる", "もなか", "ららこ", "るるか"].sort());

  // December first half: same method; two plans re-read posts whose automatic reading was wrong.
  const december = allPlans.filter(plan => plan.source.period.from === "2026-12-01");
  assert.ok(december.every(plan => plan.source.period.to === "2026-12-15"));
  assert.equal(december.length, 20);
  assert.equal(new Set(december.map(plan => plan.source.name)).size, 19);
  assert.equal(december.reduce((total, plan) => total + plan.days.length, 0), 134);
  assert.equal(december.reduce((total, plan) =>
    total + plan.days.reduce((count, day) => count + day.shifts.length, 0), 0), 163);
  const dec = (id) => december.find(plan => plan.source.id === id);
  const decCompact = (plan) => Array.from(plan.days, day => `${day.date.slice(8)}${day.shifts.join("")}`);
  for (const name of ["あくび", "つぼみ", "ゆめ", "まひろ", "いと", "あらた", "あめる", "えみ", "かなた", "きらり", "こい",
    "こえび", "すくい", "ちさと", "にゃな", "ぴあの", "みえる"]) {
    assert.ok(!december.some(plan => plan.source.name === name), `${name}: graduated or confirmed automatically`);
  }
  const monakaDec = dec("2126347822635356494");
  assert.equal(monakaDec.source.confirmation.replyTo, "2126347564404658624");
  assert.deepEqual(decCompact(monakaDec), ["11昼", "14昼夜", "15昼"]);
  // Automatic readings corrected by re-reading the same post: こん 10日 had no shift, ちゆ 9日 gained 昼.
  assert.equal(dec("2126493229482951166").days.find(day => day.date === "2026-12-10").shifts.join(""), "昼");
  assert.ok(!data.schedule["2026-12-09"]["昼"].some(entry => entry.name === "ちゆ"));
  const auto = { ...dec("2126330455397929016").source, observedAt: "2026-12-01T00:00:00Z",
    days: [{ date: "2026-12-09", shifts: ["昼", "夜"] }] };
  const decMerged = api.buildEffectiveSchedule(data.schedule, { schedules: [auto] });
  assert.ok(!decMerged["2026-12-09"]["昼"].some(entry => entry.name === "ちゆ"));
  assert.ok(decMerged["2026-12-09"]["夜"].some(entry => entry.name === "ちゆ"));
  assert.deepEqual(decCompact(december.find(plan => plan.source.name === "ちぇる")), ["06昼", "07昼", "12昼", "14昼"]);
  assert.equal(december.find(plan => plan.source.name === "るるか").days
    .find(day => day.date === "2026-12-14").unmappedQualifier, "ながめ夜");
  // ちぇる's partial automatic reading listed 14 days; only her four confirmed days remain.
  const cheruPlan = december.find(plan => plan.source.name === "ちぇる");
  const cheruPartial = { ...cheruPlan.source, observedAt: "2026-12-01T00:00:00Z",
    days: ["01昼", "02昼", "03夜", "04昼", "05夜", "06夜", "07昼", "08昼", "09夜", "10昼", "11昼", "12夜", "13夜", "14昼"]
      .map(text => ({ date: `2026-12-${text.slice(0, 2)}`, shifts: [text.slice(2)] })) };
  const cheruMerged = api.buildEffectiveSchedule(data.schedule, { schedules: [], partialSchedules: [cheruPartial] });
  const cheruDays = Object.entries(cheruMerged).filter(([date]) => date.startsWith("2026-12-"))
    .flatMap(([date, day]) => Object.entries(day).filter(([, entries]) => entries.some(entry => entry.name === "ちぇる"))
      .map(([shift]) => `${date.slice(8)}${shift}`)).sort();
  assert.deepEqual(cheruDays, ["06昼", "07昼", "12昼", "14昼"]);
  const unreviewed = { ...cheruPartial, name: "あめる", id: "2127344553703399792" };
  assert.ok(api.buildEffectiveSchedule(data.schedule, { schedules: [], partialSchedules: [unreviewed] })
    ["2026-12-02"]["昼"].some(entry => entry.name === "あめる"), "people without a reviewed plan keep automatic readings");
  // Members registered after the legacy roster, with their own first-half table posts.
  const newMembers = ["みらい", "のあ", "りま"];
  assert.ok(newMembers.every(name => laterMembers.has(name) && !roster.has(name)));
  assert.deepEqual(decCompact(december.find(plan => plan.source.name === "みらい")),
    ["03昼", "04昼", "05昼", "08昼", "10昼", "12昼", "15昼"]);
  assert.deepEqual(decCompact(december.find(plan => plan.source.name === "のあ")), ["06夜", "11夜", "12夜", "13夜"]);
  assert.deepEqual(decCompact(december.find(plan => plan.source.name === "りま")),
    ["01夜", "03昼夜", "04夜", "08夜", "11昼", "13昼", "14昼"]);
  const dec3 = Array.from(data.schedule["2026-12-03"]["昼"], entry => entry.name);
  assert.deepEqual(dec3.slice(-2), ["みらい", "りま"], "later members follow the legacy roster");

  // December second half: same method; せの's reviewed table replaces an automatic reading with a wrong 29日.
  const lateDecember = allPlans.filter(plan => plan.source.period.from === "2026-12-16");
  assert.ok(lateDecember.every(plan => plan.source.period.to === "2026-12-31"));
  assert.equal(lateDecember.length, 20);
  assert.equal(new Set(lateDecember.map(plan => plan.source.name)).size, 20);
  assert.equal(lateDecember.reduce((total, plan) => total + plan.days.length, 0), 160);
  assert.equal(lateDecember.reduce((total, plan) =>
    total + plan.days.reduce((count, day) => count + day.shifts.length, 0), 0), 190);
  const lateDec = (name) => lateDecember.find(plan => plan.source.name === name);
  for (const name of ["あくび", "つぼみ", "ゆめ", "まひろ", "いと", "あらた", "うな", "かなた", "きらり", "こえび", "こん",
    "ちぇる", "ちさと", "ちま", "みらい"]) {
    assert.ok(!lateDec(name), `${name}: graduated or confirmed automatically`);
  }
  assert.ok(laterMembers.has("せの") && !roster.has("せの"));
  const seno = lateDec("せの");
  assert.deepEqual(decCompact(seno), ["16夜", "17昼", "19夜", "20夜", "23昼", "24昼", "25夜", "27夜", "28夜", "29夜", "30夜"]);
  const senoAuto = { ...seno.source, observedAt: "2026-12-16T00:00:00Z",
    days: [{ date: "2026-12-29", shifts: ["昼"] }, { date: "2026-12-30", shifts: ["夜"] }] };
  const senoMerged = api.buildEffectiveSchedule(data.schedule, { schedules: [senoAuto] });
  assert.ok(!senoMerged["2026-12-29"]["昼"].some(entry => entry.name === "せの"));
  assert.ok(senoMerged["2026-12-29"]["夜"].some(entry => entry.name === "せの"));
  // Countdown rows print an end past midnight; only the start is kept as a clock time.
  for (const name of ["こい", "すくい", "ちゆ", "ひかり", "はぴる", "るるか"]) {
    const eve = lateDec(name).days.find(day => day.date === "2026-12-31");
    assert.ok(eve.explicitEnd === undefined && /24/.test(eve.reviewNote), name);
  }
  assert.deepEqual(decCompact(lateDec("ちょこ")), ["19昼夜", "21昼", "25昼", "27昼", "30昼"]);
  assert.ok(lateDec("のあ").days.every(day => /weekday/.test(day.reviewNote)));
  const dec31 = [...new Set(Object.values(data.schedule["2026-12-31"]).flat().map(entry => entry.name))];
  assert.equal(dec31.length, 15);
}

assert.deepEqual(
  shiftsFor("あめる"),
  [
    "2026-09-02|昼",
    "2026-09-02|夜",
    "2026-09-04|昼",
    "2026-09-04|夜",
    "2026-09-05|夜",
    "2026-09-06|夜",
    "2026-09-08|夜",
    "2026-09-09|昼",
    "2026-09-11|夜",
    "2026-09-12|夜",
    "2026-09-13|昼",
    "2026-09-13|夜",
    "2026-09-14|夜"
  ],
  "あめる's shifts do not match the verified schedule and corrections"
);

assert.deepEqual(
  shiftsFor("ちさと"),
  [
    "2026-09-02|昼",
    "2026-09-05|昼",
    "2026-09-08|昼",
    "2026-09-09|夜",
    "2026-09-10|夜",
    "2026-09-15|昼"
  ],
  "ちさと's shifts do not match the verified schedule"
);

assert.deepEqual(
  shiftsFor("けだま"),
  [
    "2026-09-01|昼",
    "2026-09-02|昼",
    "2026-09-05|夜",
    "2026-09-07|昼",
    "2026-09-08|昼",
    "2026-09-10|昼",
    "2026-09-12|昼",
    "2026-09-14|昼"
  ],
  "けだま's shifts do not match the schedule published in her X profile"
);

assert.deepEqual(
  shiftsFor("ひかり"),
  [
    "2026-09-02|昼",
    "2026-09-02|夜",
    "2026-09-03|夜",
    "2026-09-08|昼",
    "2026-09-11|夜",
    "2026-09-12|昼",
    "2026-09-14|夜",
    "2026-09-15|夜"
  ],
  "ひかり's shifts do not match her published 9月前半 post"
);

for (const [postId, names] of Object.entries(data.observationNameCorrections ?? {})) {
  assert.match(postId, /^[1-9][0-9]{9,24}$/, "corrections must be scoped to a precise post ID");
  assert.ok(names && typeof names === "object" && !Array.isArray(names));
  for (const [rawName, correction] of Object.entries(names)) {
    assert.ok(rawName.trim() && correction && typeof correction.name === "string");
    assert.ok(correction.name.trim() && correction.name !== rawName);
    assert.ok(typeof correction.reason === "string" && correction.reason.trim(),
      "an explicit correction needs a traceable confirmation reason");
  }
}
for (const [name, before] of Object.entries(data.normalOrderBefore ?? {})) {
  assert.ok(name.trim() && typeof before === "string" && before.trim() && name !== before);
}

// --- キャッシュ避け -----------------------------------------------------
// GitHub Pages は max-age=600 を返すので、読み込みにハッシュが付いていないと、
// データを更新してもブラウザーは古いファイルを使い続ける。実際に9月1日と2日の
// 実績を反映したあと、画面には予測が出たままだった。
// ハッシュは tools/build-insights.py が中身から付け直す。
{
  const indexPath = path.join(__dirname, "..", "index.html");
  const html = fs.readFileSync(indexPath, "utf8");
  const refs = [...html.matchAll(/(?:href|src)="([^"]+\.(?:js|css))(\?v=([0-9a-f]+))?"/g)];
  assert.ok(refs.length >= 4, "index.html must load the stylesheet, both data files and the app");

  for (const [, file, , stamp] of refs) {
    assert.ok(stamp, `${file} is loaded without a version, so a stale copy can survive a deploy`);
    const onDisk = path.join(__dirname, "..", ...file.split("/"));
    assert.ok(fs.existsSync(onDisk), `index.html loads ${file}, which is not in the repository`);
    // 手元は CRLF、CI と GitHub Pages は LF。生のバイトで取ると同じ内容でも
    // 値が変わり、Windows で通したものが CI で落ちる。改行を揃えてから計算する。
    // generatedAt は回すたびに動くので数えない（刻印は中身が変わったときだけ
    // 変わってほしい。数えると、変わっていないファイルまで取り直しになる）。
    const normalised = fs
      .readFileSync(onDisk)
      .toString("binary")
      .replace(/\r\n/g, "\n")
      .replace(/^\s*"generatedAt":.*$/gm, "");
    const digest = crypto.createHash("sha256").update(Buffer.from(normalised, "binary")).digest("hex");
    assert.equal(
      stamp,
      digest.slice(0, stamp.length),
      `${file} has changed since index.html was stamped; run tools/build-insights.py`
    );
  }
}

console.log(
  `Schedule valid: ${data.roster.length} rostered maids ` +
    `(${kitchenStaff.length} kitchen) in official site order, ` +
    `posted across ${[...posted].filter(([, count]) => count > 0).length} stores, ` +
    `${Object.keys(data.schedule).length} scheduled dates, ${featuredEntries.length} featured shifts.`
);
