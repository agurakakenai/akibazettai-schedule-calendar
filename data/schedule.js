/*
 * お給仕情報の編集ファイルです。
 *
 * - roster: フィルターに表示する在籍メイド一覧。並びは公式サイト
 *   https://akibazettai.com/staff/ の掲載順そのまま（ひかりさんが先頭、
 *   キッチンにゃんこ5名が末尾）。入れ替わったら公式に合わせ直してください。
 *
 *   公式サイトは `<li class="shopNumNN">` の中に `<p>名前</p>` を持ち、NN が
 *   所属店です。取り直して roster と突き合わせると、抜けと配属替えが一度に見えます。
 *   実際に「サイトには載っているのに roster にいない」方（まひろさん）が
 *   長らく抜けたままで、予測から丸ごと外れていました。
 *
 * - kitchenStaff: メイド服を着ないキッチンにゃんこ（roster の部分集合）
 * - homeStore: 公式サイトに載っている配属店（s1〜s4）。記念日の主役をどこに
 *   立たせるかに使います。実際に多く入る店とは別物で、公式の所属です。
 * - schedule: "YYYY-MM-DD" ごとの昼・夜のお給仕情報
 * - featured: 記念日・生誕の主役だけ true
 * - eventLabel: 主役のツールチップ・読み上げ用イベント名
 *
 * 名前を追加・変更するときは roster と schedule の表記を完全に一致させてください。
 * 編集後は `node tests/validate-schedule.js` を実行してください。
 */
window.SCHEDULE_DATA = {
  initialMonth: "2026-09",
  defaultDateFrom: "2026-09-01",
  defaultDateTo: "2026-09-30",
  lastUpdated: "2026年9月2日 1:18 JST時点",

  // Original placeholder artwork, not portraits or confirmed personal preferences.
  // A date-specific entry in events overrides maids; neither creates a shift.
  eventImages: {
    fallback: {
      src: "assets/events/flower.svg",
      alt: "イベントを飾るオリジナルの花の仮イラスト"
    },
    maids: {
      "もなか": { src: "assets/events/monaka.svg", alt: "もなかのイベント用・猫と花の仮イラスト" },
      "ちま": { src: "assets/events/chima.svg", alt: "ちまのイベント用・花束とリボンの仮イラスト" },
      "あらた": { src: "assets/events/arata.svg", alt: "あらたのイベント用・ティーカップの仮イラスト" },
      "あくび": { src: "assets/events/akubi.svg", alt: "あくびのイベント用・月と猫の仮イラスト" }
    },
    events: {}
  },

  // Display/matching correction only; the observed post and its raw names stay intact.
  observationNameCorrections: {
    "2096074325120237794": {
      "つぽみ": { name: "つぼみ", reason: "利用者確認（2026-09-06）" }
    }
  },

  // Reviewed shift interpretation for this source only; raw events remain intact.
  personalEventAdditions: {
    "2096253883677044837": {
      name: "ららこ",
      authorId: "2065375500131028992",
      authorScreenName: "rarako_zettai",
      date: "2026-09-06",
      events: [
        { shift: "夜", kind: "placement", storeId: "s2", excerpt: "1号店➡️2号店 / お昼1号店" }
      ],
      reason: "User-reviewed 12:00-22:00, day at s1 and current s1-to-s2 announcement (2026-09-06)"
    }
  },

  displayNames: {
    "まこっちゃん": "まこと"
  },

  // Keep the saved official first-service rank. Insert confirmed unpublished normals:
  // debuts.csv: yume 2026-04-17 < milestones.csv: cheru 2026-04-20;
  // debuts.csv: mochi 2026-06-04 < piano 2026-06-08. No observed-first-date inference.
  normalOrderBefore: {
    "ゆめ": "ちぇる",
    "もち": "ぴあの"
  },

  roster: [
    "ひかり",
    "あむ",
    "みりあ",
    "はぴる",
    "ちさと",
    "ねむり",
    "える",
    "あめる",
    "こい",
    "きらり",
    "すくい",
    "ひなり",
    "のの",
    "しゃち",
    "あくび",
    "うな",
    "こえび",
    "もなか",
    "かなた",
    "まひろ",
    "るるか",
    "こん",
    "えみ",
    "つぼみ",
    "みえる",
    "ちょこ",
    "ちゆ",
    "ららこ",
    "ちま",
    "ちぇる",
    "いと",
    "ゆめ",
    "にゃな",
    "ぴあの",
    "もち",
    "まこっちゃん",
    "あらた",
    "うる",
    "みりん",
    "けだま"
  ],

  kitchenStaff: [
    "まこっちゃん",
    "あらた",
    "うる",
    "みりん",
    "けだま"
  ],

  // 公式サイトのメイドさん紹介にまだ載っていない人。載っていないだけで在籍していて、
  // 予定も出しています。配属はお店からの案内で分かるので homeStore には入れますが、
  // 公式サイトと突き合わせて確かめられないので、ここに名前を残しておきます。
  // サイトに載ったら配属を照合して、ここから消してください。
  unpostedMaids: ["ゆめ", "にゃな", "ぴあの", "もち"],

  // 見習いを終えてノーマルになった日。この日より前は見習いなので、予定表には載らず
  // 「当日にならないと分からない人」でした。店舗数の判定はその日の予定表に何人載るかで
  // 決めるため、過去の人数を数えるときも昇格前の出勤は数えません。数えてしまうと
  // 「事前に分かっていた人数」が実際より多く見え、店舗数の閾値が上にずれます。
  //
  // 日付は公式X（`*_zettai`）の開設日です。ノーマルになるとアカウントをもらうので、
  // 開設日が昇格日のかわりになります。正確な告知日が分かったら直してください。
  promotedAt: {
    "ゆめ": "2026-07-18",
    "にゃな": "2026-08-04",
    "ぴあの": "2026-08-21",
    "もち": "2026-08-25"
  },

  // 所属店舗。公式サイトのメイドさん紹介（店舗タブ `shopNum01`〜`04` が `s1`〜`s4`）が
  // 出典ですが、まだ載っていない人（`unpostedMaids`）はお店からの案内によります。
  homeStore: {
    "ひかり": "s1",
    "あむ": "s3",
    "みりあ": "s4",
    "はぴる": "s3",
    "ちさと": "s1",
    "ねむり": "s4",
    "える": "s4",
    "あめる": "s3",
    "こい": "s3",
    "きらり": "s1",
    "すくい": "s4",
    "ひなり": "s3",
    "のの": "s2",
    "しゃち": "s1",
    "あくび": "s2",
    "うな": "s1",
    "こえび": "s4",
    "もなか": "s1",
    "かなた": "s2",
    "まひろ": "s2",
    "るるか": "s4",
    "こん": "s1",
    "えみ": "s1",
    "つぼみ": "s1",
    "みえる": "s4",
    "ちょこ": "s2",
    "ちゆ": "s1",
    "ららこ": "s2",
    "ちま": "s3",
    "ちぇる": "s3",
    "いと": "s2",
    "ゆめ": "s2",
    "にゃな": "s1",
    "ぴあの": "s2",
    "もち": "s2",
    "まこっちゃん": "s2",
    "あらた": "s3",
    "うる": "s3",
    "みりん": "s1",
    "けだま": "s1"
  },

  schedule: {
    "2026-09-01": {
      "昼": [
        { name: "みりあ" },
        { name: "きらり" },
        { name: "すくい" },
        { name: "えみ" },
        { name: "ちゆ" },
        { name: "あらた" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "あむ" },
        { name: "みりあ" },
        { name: "える" },
        { name: "あくび" },
        { name: "こえび" },
        { name: "もなか", featured: true, eventLabel: "1周年" },
        { name: "まこっちゃん" },
        { name: "あらた" }
      ]
    },
    "2026-09-02": {
      "昼": [
        { name: "ひかり" },
        { name: "ちさと" },
        { name: "ねむり" },
        { name: "あめる" },
        { name: "しゃち" },
        { name: "かなた" },
        { name: "るるか" },
        { name: "あらた" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "ひかり" },
        { name: "あめる" },
        { name: "うな" },
        { name: "こえび" },
        { name: "ぴあの" }
      ]
    },
    "2026-09-03": {
      "昼": [
        { name: "あむ" },
        { name: "みりあ" },
        { name: "ねむり" },
        { name: "こい" },
        { name: "ひなり" },
        { name: "しゃち" },
        { name: "もなか" },
        { name: "るるか" },
        { name: "こん" },
        { name: "ちょこ" },
        { name: "ちゆ" },
        { name: "ちま", featured: true, eventLabel: "生誕" },
        { name: "ちぇる" },
        { name: "あらた" }
      ],
      "夜": [
        { name: "ひかり" },
        { name: "あむ" },
        { name: "みりあ" },
        { name: "ひなり" },
        { name: "もなか" },
        { name: "つぼみ" },
        { name: "みえる" },
        { name: "ららこ" },
        { name: "あらた" }
      ]
    },
    "2026-09-04": {
      "昼": [
        { name: "える" },
        { name: "あめる" },
        { name: "こい" },
        { name: "もなか" },
        { name: "かなた" },
        { name: "るるか" },
        { name: "こん" }
      ],
      "夜": [
        { name: "あむ" },
        { name: "あめる" },
        { name: "うな" },
        { name: "るるか" },
        { name: "みえる" },
        { name: "ちゆ" },
        { name: "ぴあの" }
      ]
    },
    "2026-09-05": {
      "昼": [
        { name: "みりあ" },
        { name: "ちさと" },
        { name: "こい" },
        { name: "ひなり" },
        { name: "しゃち" },
        { name: "うな" },
        { name: "かなた" },
        { name: "つぼみ" },
        { name: "ちま" },
        { name: "ちぇる" },
        { name: "あらた" }
      ],
      "夜": [
        { name: "あむ" },
        { name: "みりあ" },
        { name: "はぴる" },
        { name: "あめる" },
        { name: "しゃち" },
        { name: "みえる" },
        { name: "ちゆ" },
        { name: "ららこ" },
        { name: "あらた" },
        { name: "けだま" }
      ]
    },
    "2026-09-06": {
      "昼": [
        { name: "あむ" },
        { name: "みりあ" },
        { name: "あくび" },
        { name: "もなか" },
        { name: "るるか" },
        { name: "こん" },
        { name: "つぼみ" },
        { name: "ちょこ" },
        { name: "ららこ" },
        { name: "ちぇる" },
        { name: "ぴあの" },
        { name: "あらた" }
      ],
      "夜": [
        { name: "あむ" },
        { name: "あめる" },
        { name: "きらり" },
        { name: "ひなり" },
        { name: "しゃち" },
        { name: "こえび" },
        { name: "るるか" },
        { name: "ららこ" },
        { name: "ぴあの" },
        { name: "あらた" }
      ]
    },
    "2026-09-07": {
      "昼": [
        { name: "みりあ" },
        { name: "こい" },
        { name: "うな" },
        { name: "もなか" },
        { name: "かなた" },
        { name: "ちゆ" },
        { name: "ぴあの" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "ひなり" },
        { name: "こえび" },
        { name: "もなか" },
        { name: "みえる" },
        { name: "ちょこ" },
        { name: "ちま" }
      ]
    },
    "2026-09-08": {
      "昼": [
        { name: "ひかり" },
        { name: "あむ" },
        { name: "みりあ" },
        { name: "ちさと" },
        { name: "こい" },
        { name: "もなか" },
        { name: "かなた" },
        { name: "るるか" },
        { name: "ちゆ" },
        { name: "あらた", featured: true, eventLabel: "7周年" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "あむ" },
        { name: "みりあ" },
        { name: "える" },
        { name: "あめる" },
        { name: "うな" },
        { name: "もなか" },
        { name: "かなた" },
        { name: "るるか" },
        { name: "ぴあの" },
        { name: "あらた", featured: true, eventLabel: "7周年" }
      ]
    },
    "2026-09-09": {
      "昼": [
        { name: "ねむり" },
        { name: "あめる" },
        { name: "こい" },
        { name: "きらり" },
        { name: "ひなり" },
        { name: "ちま" },
        { name: "あらた" }
      ],
      "夜": [
        { name: "ちさと" },
        { name: "かなた" },
        { name: "ちゆ" },
        { name: "ららこ" }
      ]
    },
    "2026-09-10": {
      "昼": [
        { name: "みりあ" },
        { name: "ねむり" },
        { name: "きらり" },
        { name: "ひなり" },
        { name: "もなか" },
        { name: "るるか" },
        { name: "こん" },
        { name: "ちぇる" },
        { name: "あらた" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "みりあ" },
        { name: "ちさと" },
        { name: "もなか" },
        { name: "るるか" },
        { name: "ちょこ" },
        { name: "ちま" },
        { name: "ぴあの" },
        { name: "あらた" }
      ]
    },
    "2026-09-11": {
      "昼": [
        { name: "みりあ" },
        { name: "こい" },
        { name: "ひなり" },
        { name: "もなか" },
        { name: "かなた" },
        { name: "ちゆ" }
      ],
      "夜": [
        { name: "ひかり" },
        { name: "あめる" },
        { name: "うな" },
        { name: "こえび" },
        { name: "もなか" },
        { name: "かなた" },
        { name: "みえる" },
        { name: "ちゆ" }
      ]
    },
    "2026-09-12": {
      "昼": [
        { name: "ひかり" },
        { name: "みりあ" },
        { name: "こい" },
        { name: "かなた" },
        { name: "るるか" },
        { name: "こん" },
        { name: "ららこ" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "みりあ" },
        { name: "あめる" },
        { name: "きらり" },
        { name: "るるか" },
        { name: "みえる" },
        { name: "ちゆ" },
        { name: "ららこ" },
        { name: "ちま" },
        { name: "ぴあの" }
      ]
    },
    "2026-09-13": {
      "昼": [
        { name: "みりあ" },
        { name: "あめる" },
        { name: "すくい" },
        { name: "ひなり" },
        { name: "うな" },
        { name: "こん" },
        { name: "ちょこ" },
        { name: "ららこ" },
        { name: "ちま" },
        { name: "ちぇる" },
        { name: "あらた" }
      ],
      "夜": [
        { name: "あむ" },
        { name: "ねむり" },
        { name: "あめる" },
        { name: "きらり" },
        { name: "あくび", featured: true, eventLabel: "生誕" },
        { name: "かなた" },
        { name: "ちゆ" },
        { name: "ぴあの" }
      ]
    },
    "2026-09-14": {
      "昼": [
        { name: "あむ" },
        { name: "こい" },
        { name: "しゃち" },
        { name: "うな" },
        { name: "こん" },
        { name: "けだま" }
      ],
      "夜": [
        { name: "ひかり" },
        { name: "あめる" },
        { name: "ひなり" },
        { name: "しゃち" },
        { name: "ちょこ" }
      ]
    },
    "2026-09-15": {
      "昼": [
        { name: "あむ" },
        { name: "みりあ" },
        { name: "ちさと" },
        { name: "ねむり" },
        { name: "える" },
        { name: "しゃち" },
        { name: "るるか" },
        { name: "ちま" },
        { name: "あらた" }
      ],
      "夜": [
        { name: "ひかり" },
        { name: "あむ" },
        { name: "うな" },
        { name: "こえび" },
        { name: "ちゆ" },
        { name: "ららこ" },
        { name: "あらた" }
      ]
    }
  }
};

// Reviewed original sources, not model inference or observed attendance.
window.SCHEDULE_DATA.sourceConfirmedPlans = [
  {"source":{"id":"2100220713793958154","url":"https://x.com/hikari_zettai/status/2100220713793958154","name":"ひかり","authorId":"834432421604962304","authorScreenName":"hikari_zettai","createdAt":"2026-09-16T13:50:13.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"7fcef91243fbd68a62c51121bf864c89c7dfc2afc499a21b3b5fcb70d3bb4d2b","imageSha256":[]}},"days":[{"date":"2026-09-16","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-18","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-19","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-09-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-09-27","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098952024880758947","url":"https://x.com/amu_zettai/status/2098952024880758947","name":"あむ","authorId":"1180156105181159424","authorScreenName":"amu_zettai","createdAt":"2026-09-13T01:48:54.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"586ebfb5b255046e81765459f6690f1da4e57b24a39f6c1264923cf0696d4999","imageSha256":["2fecc9c2cea44ac930f877bc346bd0b36b633eec775fdd180a92425988fd63ea"]}},"days":[{"date":"2026-09-17","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-18","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-09-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-22","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-24","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-26","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2099067304961257740","url":"https://x.com/miria_zettai/status/2099067304961257740","name":"みりあ","authorId":"1484339322476118028","authorScreenName":"miria_zettai","createdAt":"2026-09-13T09:26:58.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"e4cd95c9fa97006a71683ac93c5296885a9ad5ae4ae254292bfcfd2e06ebb36f","imageSha256":["9c6a512cd29583a8633432627e7581eab1d83f266f091ee7582be8a87876007c","fe21c1dd3d91dec0544b981c73b18ab928886bb912e369860e91177abcb3dce8"]}},"days":[{"date":"2026-09-17","shifts":["昼","夜"]},{"date":"2026-09-18","shifts":["昼"]},{"date":"2026-09-19","shifts":["昼","夜"]},{"date":"2026-09-20","shifts":["夜"]},{"date":"2026-09-22","shifts":["昼","夜"]},{"date":"2026-09-23","shifts":["昼"]},{"date":"2026-09-25","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-26","shifts":["昼","夜"]},{"date":"2026-09-27","shifts":["昼"]},{"date":"2026-09-29","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-30","shifts":["昼"]}]},
  {"source":{"id":"2099868407667839347","url":"https://x.com/hapiru_zettai/status/2099868407667839347","name":"はぴる","authorId":"1555189951083737091","authorScreenName":"hapiru_zettai","createdAt":"2026-09-15T14:30:16.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"b36f58cd1477ffd0441ff26c0fc4eda9e53e16685c875d84fdcf46338cf8120b","imageSha256":["6d1c37cf85349a7330d7e957e75f9a6dc8f473ba126a7b92f403460ad0f42531"]}},"days":[{"date":"2026-09-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-22","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-25","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-30","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098982452190646622","url":"https://x.com/chisato_zettai/status/2098982452190646622","name":"ちさと","authorId":"1650367235700174848","authorScreenName":"chisato_zettai","createdAt":"2026-09-13T03:49:48.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"d72432656f0b5e3db8802a1272da3082f891eb20dbae4af0ee1551b125f9daf7","imageSha256":["191e0fa4f5034213620abe823f2889cbab6761ce4f220fe0e91d1eb11d722cba","59fbe1c00430aa3380b4e25652f9574fdafe2b1ac63bf23be90f673ca9d84fea"]}},"days":[{"date":"2026-09-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-26","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2098792049260793868","url":"https://x.com/nemuri_zettai/status/2098792049260793868","name":"ねむり","authorId":"1709489909621571584","authorScreenName":"nemuri_zettai","createdAt":"2026-09-12T15:13:12.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"11925b86087fbd5d16c29166c85528a0ab93c49c107ce3e9f631f9ccd8930e17","imageSha256":["55e6632de27c7b41435524370ef87e494e5ed0874eb3637c052192bda37fb5f5","0845e2cf50df56b8aa0f6c69cfc85621d13bfb026da17ee6b216d9fe81af450a"]}},"days":[{"date":"2026-09-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-17","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-19","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-09-26","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-09-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-30","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2100527053791731979","url":"https://x.com/eru_zettai/status/2100527053791731979","name":"える","authorId":"1823541746787332096","authorScreenName":"eru_zettai","createdAt":"2026-09-17T10:07:30.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"7a66a7879e8ae3b0c3535bc13226fa6586d060c4c84af71e7d79ae668887c40e","imageSha256":["c3c13608844fea5fd168afe0400da35391f14835a11c6cf20825fcaff321e26d"]}},"days":[{"date":"2026-09-18","shifts":["夜"]},{"date":"2026-09-19","shifts":["夜"]},{"date":"2026-09-23","shifts":["昼"]}]},
  {"source":{"id":"2099156926835896598","url":"https://x.com/ameru_zettai/status/2099156926835896598","name":"あめる","authorId":"1822822097141575680","authorScreenName":"ameru_zettai","createdAt":"2026-09-13T15:23:06.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"cb2b75c37abfeffbe7c9afd0567985eed40a2276631b8709472226cb3b2e9a6d","imageSha256":["c5c812cb8f4ba293eea4af7e326eda2e20aca666c2101b2533ac86158a4238f8"]}},"days":[{"date":"2026-09-17","shifts":["昼"]},{"date":"2026-09-18","shifts":["昼","夜"]},{"date":"2026-09-21","shifts":["夜"]},{"date":"2026-09-22","shifts":["夜"]},{"date":"2026-09-23","shifts":["昼"]},{"date":"2026-09-25","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-26","shifts":["昼"]},{"date":"2026-09-27","shifts":["昼"]},{"date":"2026-09-29","shifts":["昼"]},{"date":"2026-09-30","shifts":["昼"]}]},
  {"source":{"id":"2098860615892971879","url":"https://x.com/koi_zettai/status/2098860615892971879","name":"こい","authorId":"1832320712545333248","authorScreenName":"koi_zettai","createdAt":"2026-09-12T19:45:40.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"deac0d5864fd7618bfc11c24d191a24b3963e7c01ef14b3da8477d8521cafc34","imageSha256":[]}},"days":[{"date":"2026-09-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2099012871837659257","url":"https://x.com/kirari_zettai/status/2099012871837659257","name":"きらり","authorId":"1839927788377387011","authorScreenName":"kirari_zettai","createdAt":"2026-09-13T05:50:41.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"adc3d648b4662007042ab2e52907f7243333d24521d0a5aa9ea6c41da3eed6b2","imageSha256":["2972334fec53e4c2035de2f2cbe51a9c18016001bb26a8974cbed03178cc099b"]}},"days":[{"date":"2026-09-17","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-24","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098819209220493804","url":"https://x.com/sukui_zettai/status/2098819209220493804","name":"すくい","authorId":"1858869123947917314","authorScreenName":"sukui_zettai","createdAt":"2026-09-12T17:01:08.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"bf97946f41ce4c9d7b7b418a056baefc540dcae7117b14dd9373259879f02654","imageSha256":[]}},"days":[{"date":"2026-09-19","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-21","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-26","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00","reviewNote":"user-confirmed-numeric-date; printed weekday Wednesday conflicts with 2026-09-26 Saturday"},{"date":"2026-09-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00","reviewNote":"user-confirmed-numeric-date; printed weekday Thursday conflicts with Sunday"},{"date":"2026-09-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00","reviewNote":"user-confirmed-numeric-date; printed weekday Friday conflicts with Tuesday"}]},
  {"source":{"id":"2099141143233794272","url":"https://x.com/hinari_zettai/status/2099141143233794272","name":"ひなり","authorId":"1891056504125743104","authorScreenName":"hinari_zettai","createdAt":"2026-09-13T14:20:23.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:52:16.621717Z","bodySha256":"657110b07588aa7263e77b3f4cb676a4d3a43bc50470207da9ece83508e52c5a","imageSha256":["b6c4668cec3aad001c973d7aa4f7200ec10949b78e521b6d2664beeceeede7ff"]}},"days":[{"date":"2026-09-16","shifts":["昼"]},{"date":"2026-09-17","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-18","shifts":["昼"]},{"date":"2026-09-20","shifts":["昼"]},{"date":"2026-09-21","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-22","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-24","shifts":["夜"],"unmappedQualifier":"ながめ夜"},{"date":"2026-09-25","shifts":["夜"]},{"date":"2026-09-27","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-28","shifts":["夜"],"unmappedQualifier":"ながめ夜"},{"date":"2026-09-30","shifts":["昼"]}]},
  {"source":{"id":"2101628334845403197","url":"https://x.com/nono_zettai/status/2101628334845403197","name":"のの","authorId":"1935204513381765120","authorScreenName":"nono_zettai","createdAt":"2026-09-20T11:03:36.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"75f262375ad35769a80a5921ac4ad61fd5e37f7bb403ac9aa3e52ca7c2fcc24b","imageSha256":["a05c312efda5b6d7d0b57f23a37f1ef46a1fdcb087c4d48dc6b0113d65d25069"]}},"days":[{"date":"2026-09-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-24","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-26","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098798188904038870","url":"https://x.com/shachi_zettai/status/2098798188904038870","name":"しゃち","authorId":"1937381891445075968","authorScreenName":"shachi_zettai","createdAt":"2026-09-12T15:37:36.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"db3f23def4d558f84c0ca59e58e1cc0dd2b3fa424f8f30f703a19837e5d6dfe0","imageSha256":["18d4faf1ab8dcfc12b9ba98d7c751c7cd0429c260a90c100f6e89d4e3df3b125"]}},"days":[{"date":"2026-09-16","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-24","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-09-26","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-09-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-30","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098804909068148975","url":"https://x.com/akubi_zettai/status/2098804909068148975","name":"あくび","authorId":"1954467457902809088","authorScreenName":"akubi_zettai","createdAt":"2026-09-12T16:04:18.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"70f61f4cc923fd0e46dc8a6b9522d711cbb823b702fc563168621257102f9e8f","imageSha256":["7398cae80a33e118172b9a299e878575603f4e0728dd1e210406c4dd09278142"]}},"days":[{"date":"2026-09-18","shifts":["夜"]},{"date":"2026-09-19","shifts":["夜"]},{"date":"2026-09-22","shifts":["夜"]},{"date":"2026-09-24","shifts":["夜"]},{"date":"2026-09-25","shifts":["夜"]},{"date":"2026-09-29","shifts":["夜"]}]},
  {"source":{"id":"2098788911334240369","url":"https://x.com/una_zettai/status/2098788911334240369","name":"うな","authorId":"1959230080657563648","authorScreenName":"una_zettai","createdAt":"2026-09-12T15:00:44.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"74f0f1fdda65d3e9e4605aa2042d95ccd843319ce008346cf7610dc60817c97b","imageSha256":["39b1f8814b3151a5e48c84c9a788a97e6ac1dbb27bbe2c41ada91df81ceacaa0"]}},"days":[{"date":"2026-09-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2099877928536551726","url":"https://x.com/koebi_zettai/status/2099877928536551726","name":"こえび","authorId":"1966141137833664513","authorScreenName":"koebi_zettai","createdAt":"2026-09-15T15:08:06.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"6faf659ca9d569688dfeb80101bc8082875bb14f72ffbe39592e921f96b98d05","imageSha256":["f6cac5e646ad654332559e0b94ab04e0ad790fef3117b50a9b683515175af478","bcbd60f42d4e814cc4dd59be57595ee7ebb4c22ba13a7cba070cae5538807d6d"]}},"days":[{"date":"2026-09-21","shifts":["夜"]},{"date":"2026-09-23","shifts":["昼"]},{"date":"2026-09-26","shifts":["夜"]}]},
  {"source":{"id":"2099141960229622271","url":"https://x.com/monaka1_zettai/status/2099141960229622271","name":"もなか","authorId":"2010583256014729217","authorScreenName":"monaka1_zettai","createdAt":"2026-09-13T14:23:38.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"91c26f3c49909396bf8252b74c1b177c3ac169a52b55f1fd0c2a6088ba54015d","imageSha256":[]}},"days":[{"date":"2026-09-17","shifts":["昼","夜"]},{"date":"2026-09-18","shifts":["昼"]},{"date":"2026-09-19","shifts":["昼"]},{"date":"2026-09-20","shifts":["昼","夜"]},{"date":"2026-09-24","shifts":["昼","夜"]},{"date":"2026-09-25","shifts":["昼","夜"]}]},
  {"source":{"id":"2099142246499340587","url":"https://x.com/monaka1_zettai/status/2099142246499340587","name":"もなか","authorId":"2010583256014729217","authorScreenName":"monaka1_zettai","createdAt":"2026-09-13T14:24:46.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"d71716f0b5e2407cb0692cf7cc36c3338128211b319908a870f432c00092fbfe","imageSha256":[],"replyTo":"2099141960229622271"}},"days":[{"date":"2026-09-26","shifts":["昼"],"explicitEnd":"18:00"},{"date":"2026-09-28","shifts":["昼","夜"]}]},
  {"source":{"id":"2099317010735956211","url":"https://x.com/kanata2_zettai/status/2099317010735956211","name":"かなた","authorId":"1988584542077370368","authorScreenName":"kanata2_zettai","createdAt":"2026-09-14T01:59:13.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"4d8faccba77551b3bab1164c29f86b991abbd5e68bf701e1b151de4337bff64e","imageSha256":["df98c32926331f3bbb9a1ed30b4086536f259be5821803b66d884231b2453356"]}},"days":[{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-26","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-27","shifts":["昼"],"explicitStart":"11:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-09-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-30","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"}]},
  {"source":{"id":"2098802016588075431","url":"https://x.com/mahiro1_zettai/status/2098802016588075431","name":"まひろ","authorId":"1991081247444258817","authorScreenName":"mahiro1_zettai","createdAt":"2026-09-12T15:52:49.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"ccfdbdee76d94079958634ecbe59984aa7ce3fc5c5586d2329c13c4ff30a9071","imageSha256":["b4ace558b0316b7aef03cf59b2429bc99ee4242ff3eeb1c4cd2f5e3f016ec3bb"]}},"days":[{"date":"2026-09-17","shifts":["夜"]},{"date":"2026-09-19","shifts":["夜"]},{"date":"2026-09-23","shifts":["夜"]},{"date":"2026-09-27","shifts":["夜"]}]},
  {"source":{"id":"2099501210298646698","url":"https://x.com/ruruka_zettai/status/2099501210298646698","name":"るるか","authorId":"2017568855321964544","authorScreenName":"ruruka_zettai","createdAt":"2026-09-14T14:11:10.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"8ef3eecaab1f9fed79e11d99193905d7a177c98904fbea8122501f3c97ed1620","imageSha256":["946c8995b3d16e7ddf90e94260b2da78d6fb5c4779ffe71b26055a613a0ad127"]}},"days":[{"date":"2026-09-16","shifts":["昼"]},{"date":"2026-09-17","shifts":["昼"]},{"date":"2026-09-18","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-20","shifts":["昼","夜"]},{"date":"2026-09-21","shifts":["夜"]},{"date":"2026-09-23","shifts":["昼","夜"]},{"date":"2026-09-25","shifts":["昼","夜"]},{"date":"2026-09-27","shifts":["昼","夜"]},{"date":"2026-09-29","shifts":["昼"]},{"date":"2026-09-30","shifts":["夜"]}]},
  {"source":{"id":"2098789529507561834","url":"https://x.com/kon1_zettai/status/2098789529507561834","name":"こん","authorId":"2025115850811080707","authorScreenName":"kon1_zettai","createdAt":"2026-09-12T15:03:12.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"782f4d3e0e415db5d0679048a2ec5171df611f873db0fece990f6b66018d73ed","imageSha256":["2110688a4070bac0e6f791d3128ddf7ddb0b58081b4121a43c8a2e8dcb1ec2c6"]}},"days":[{"date":"2026-09-16","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-09-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-28","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-09-30","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"}]},
  {"source":{"id":"2101675178933862462","url":"https://x.com/emi_zettai/status/2101675178933862462","name":"えみ","authorId":"2034096297956007936","authorScreenName":"emi_zettai","createdAt":"2026-09-20T14:09:44.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"d9889e6dd26d9c5ea2e770e92c6564928d3d6d653c3a050a22f8c1e845e7f805","imageSha256":["7be221a633b8ca2674c5e039dc28442550edf6ab99ce34275ebb8cf23f438ae2"]}},"days":[{"date":"2026-09-21","shifts":["昼"]},{"date":"2026-09-22","shifts":["昼"]},{"date":"2026-09-23","shifts":["昼"]},{"date":"2026-09-26","shifts":["昼"]}]},
  {"source":{"id":"2098789893166223615","url":"https://x.com/tsubomi_zettai/status/2098789893166223615","name":"つぼみ","authorId":"2033429419910639616","authorScreenName":"tsubomi_zettai","createdAt":"2026-09-12T15:04:38.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"011a64f18981276cb069cff4b00fa206e9a707e80dce85fc435b3e59ffa9f531","imageSha256":["48848d000173b1524e61f2cda927b5b8b8716786fe72aa4dbd0efd45969d202c"]}},"days":[{"date":"2026-09-20","shifts":["昼","夜"]},{"date":"2026-09-21","shifts":["昼"]},{"date":"2026-09-23","shifts":["昼"]},{"date":"2026-09-24","shifts":["夜"]},{"date":"2026-09-29","shifts":["昼"]}]},
  {"source":{"id":"2098789219745534016","url":"https://x.com/mieru_zettai/status/2098789219745534016","name":"みえる","authorId":"2031990697998630913","authorScreenName":"mieru_zettai","createdAt":"2026-09-12T15:01:58.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"43baa4cf9bc529bcbfaa4de335448ea7507ee9625fd7f1f55e476587c6af21c3","imageSha256":["6f2bf3ed03373463d40b3c709ff34e81ede4b7df1aa20a2109d7f9d1a801c007","8d2c043cb7e42f41671b28aa3e00c5d06f76573a7e679a14fd4d51ed890dc479"]}},"days":[{"date":"2026-09-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-30","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098790051366998244","url":"https://x.com/choko_zettai/status/2098790051366998244","name":"ちょこ","authorId":"2041767360751669248","authorScreenName":"choko_zettai","createdAt":"2026-09-12T15:05:16.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"d22182328a44fa008329efa8ad2b2940d9dc32eafb93227f9de77d6bd480b54f","imageSha256":["0b8d5fee022a2e6e4f657df0edc3d9e33f0eb50baf521453b10220f998c7a14f"]}},"days":[{"date":"2026-09-20","shifts":["昼"]},{"date":"2026-09-21","shifts":["昼"]},{"date":"2026-09-24","shifts":["夜"]},{"date":"2026-09-27","shifts":["夜"]},{"date":"2026-09-29","shifts":["昼"]}]},
  {"source":{"id":"2098837865300189236","url":"https://x.com/chiyu_zettai/status/2098837865300189236","name":"ちゆ","authorId":"2055533720107454464","authorScreenName":"chiyu_zettai","createdAt":"2026-09-12T18:15:16.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"b9d5285f127949f5d8433f684cdabf2cca2b5bc2e8abde82a6bc7133370937cc","imageSha256":["f9ebd72a3cb2f7aa1cace54eb3ddcac4eb982d0e23c6008f4ec32c130fbe7961"]}},"days":[{"date":"2026-09-16","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-19","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-22","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-26","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2099534635592208850","url":"https://x.com/rarako_zettai/status/2099534635592208850","name":"ららこ","authorId":"2065375500131028992","authorScreenName":"rarako_zettai","createdAt":"2026-09-14T16:23:59.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"c04111666210041f62d05415bd83b67d023f7017188467894235fdc832022f3b","imageSha256":["55a83655f1df4967cf12ac33b2d640ff7b20c627b14723cec91dfadebc56f930","05e8970b2b4cd96a5a6bb3857734a8c5afefb4ca574fcf1b5565cd7b9109d0a7"]}},"days":[{"date":"2026-09-17","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-09-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-24","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-26","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098796207346975066","url":"https://x.com/chima_zettai/status/2098796207346975066","name":"ちま","authorId":"2070008239794909184","authorScreenName":"chima_zettai","createdAt":"2026-09-12T15:29:44.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T19:44:42.326932Z","bodySha256":"6aa46cf9ad45a896cfdbba0868f9e1730e2aa1b58ae7c0d836acb01b6ab164b6","imageSha256":["60c21f7af6cb4302ab1db3ea0a4b7158cf8367c5915dd1d141c5cbd7d5d1daf0"]}},"days":[{"date":"2026-09-16","shifts":["昼"]},{"date":"2026-09-17","shifts":["昼"]},{"date":"2026-09-20","shifts":["昼"]},{"date":"2026-09-21","shifts":["昼"]},{"date":"2026-09-24","shifts":["昼"]},{"date":"2026-09-25","shifts":["昼"]},{"date":"2026-09-26","shifts":["昼"]},{"date":"2026-09-30","shifts":["昼"]}]},
  {"source":{"id":"2098789438486954247","url":"https://x.com/cheru2_zettai/status/2098789438486954247","name":"ちぇる","authorId":"2075784010819928064","authorScreenName":"cheru2_zettai","createdAt":"2026-09-12T15:02:50.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"016ef418057e080479b0d76d2f559688e2786bc1699ed6a827de5a104f906906","imageSha256":["2c551ba3a6517478df99d89da49151fb671ad623b215378d865ca59546f2703e"]}},"days":[{"date":"2026-09-17","shifts":["夜"]},{"date":"2026-09-19","shifts":["昼"]},{"date":"2026-09-21","shifts":["昼","夜"]},{"date":"2026-09-26","shifts":["昼"]},{"date":"2026-09-27","shifts":["昼"]}]},
  {"source":{"id":"2099142891172188649","url":"https://x.com/ito_zettai/status/2099142891172188649","name":"いと","authorId":"2080944098043977728","authorScreenName":"ito_zettai","createdAt":"2026-09-13T14:27:20.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"6fb65ab95c061a139598eedfb44aeb3fb20c7d5637e20682fea34c19dc528a04","imageSha256":["217a2766513ed2197f0874c6006b29c618d0f62576caffb27a8883287e091b19"]}},"days":[{"date":"2026-09-17","shifts":["夜"]},{"date":"2026-09-19","shifts":["昼"]},{"date":"2026-09-22","shifts":["昼","夜"]},{"date":"2026-09-26","shifts":["夜"],"qualifier":"early","derivedHours":{"start":"16:00","end":"22:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-09-28","shifts":["夜"]},{"date":"2026-09-30","shifts":["夜"]}]},
  {"source":{"id":"2099146543093936376","url":"https://x.com/yume1_zettai/status/2099146543093936376","name":"ゆめ","authorId":"2078348082459373569","authorScreenName":"yume1_zettai","createdAt":"2026-09-13T14:41:50.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"8e4354f6531ea9c22030784801e723bd1c396c37e977cf92af01cb583059cefd","imageSha256":[]}},"days":[{"date":"2026-09-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-19","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-24","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2098794737998483839","url":"https://x.com/nyana_zettai/status/2098794737998483839","name":"にゃな","authorId":"2084466877821329408","authorScreenName":"nyana_zettai","createdAt":"2026-09-12T15:23:53.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"593bbe9d6bf27804fd98c62b9a75058548672b6168935ab77ca4938f888c97e7","imageSha256":["30d68dbf8402ff99535bdf1df3f9b2a489aae23f88c0b3de464a5e10a14a4c88"]}},"days":[{"date":"2026-09-17","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-22","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-09-26","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2099037112658198776","url":"https://x.com/piano1_zettai/status/2099037112658198776","name":"ぴあの","authorId":"2090672918976221185","authorScreenName":"piano1_zettai","createdAt":"2026-09-13T07:27:00.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"c90ae9dc0ea2145be4134b5ae294f73640b846d7e7ed128dd7f65b1338e812df","imageSha256":["ce3ed94bbeb11fc1f1bd8768d018ee66b0e824028f50340ab164615806ebc217","e79c44a07c99d22607be65bd1c2bcb4e9d4c4603d80c68d3677309b6777885d1"]}},"days":[{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-20","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00","qualifier":"early"},{"date":"2026-09-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-09-30","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2098798148886184161","url":"https://x.com/mochi1_zettai/status/2098798148886184161","name":"もち","authorId":"2092131432810569728","authorScreenName":"mochi1_zettai","createdAt":"2026-09-12T15:37:27.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"c8db44063721336b505801022b98512b6fbd8a168dcbb0c13ee031d9a2e82691","imageSha256":["eeb8170b9cb55948f6241e24548fa11faa0ae1827e62b526fafee0fe58bdbde2"]}},"days":[{"date":"2026-09-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-26","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-09-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2100163390434160756","url":"https://x.com/arata_zettai/status/2100163390434160756","name":"あらた","authorId":"1404766254552944645","authorScreenName":"arata_zettai","createdAt":"2026-09-16T10:02:26.000Z","sourceKind":"half-month-schedule","period":{"from":"2026-09-16","to":"2026-09-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-09-22T18:09:08.733356Z","bodySha256":"ce61f235ccf7e66be53d6159fbd976d597ff34e34cd5fcc2e94ecb89b555a692","imageSha256":["83c7f79702f619a450273dbbb7acd83d85e048c20dfda92ba97dd87d35c21da4","97c5f37580d09eeab24a6d298e0d5811bf0fe1c147ad17a1245a8246ffdcee6b"]}},"days":[{"date":"2026-09-18","shifts":["昼","夜"]},{"date":"2026-09-19","shifts":["昼"]},{"date":"2026-09-20","shifts":["昼","夜"]},{"date":"2026-09-23","shifts":["昼"]},{"date":"2026-09-24","shifts":["昼","夜"]},{"date":"2026-09-26","shifts":["昼","夜"]},{"date":"2026-09-27","shifts":["昼"]},{"date":"2026-09-29","shifts":["昼","夜"]},{"date":"2026-09-30","shifts":["昼"]}]},
  {"source":{"id":"2110026761211875395","url":"https://x.com/hikari_zettai/status/2110026761211875395","name":"ひかり","authorId":"834432421604962304","authorScreenName":"hikari_zettai","createdAt":"2026-10-13T15:15:56.931Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"4f4947daa4d0e67dcc6e2a26b41bb8a5b1e2da7495ea109fbc02a840086c03c2","imageSha256":["b719ee5a01cb0c8e5c7e3a76d7f488a562cc078932df3e022d45768883cdf4d3"]}},"days":[{"date":"2026-10-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-10-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-21","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-10-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-27","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-10-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-30","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-10-31","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2109780095154131313","url":"https://x.com/arata_zettai/status/2109780095154131313","name":"あらた","authorId":"1404766254552944645","authorScreenName":"arata_zettai","createdAt":"2026-10-12T22:55:47.160Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"e527294175447a5fc65a8444908e8527103172cbbe7d68e8fc52db46df495445","imageSha256":["a46522bad17ad3635da258592e13d2b5a867e30c3d1fdafcb6526fb1ed45e963","0bbfc1ddddc5eb56805bf8a4d028a5effac564dd86c5ecbc7bfe954a953ef374"]}},"days":[{"date":"2026-10-16","shifts":["夜"]},{"date":"2026-10-20","shifts":["昼"]},{"date":"2026-10-21","shifts":["昼"]},{"date":"2026-10-23","shifts":["昼","夜"]},{"date":"2026-10-26","shifts":["昼"]},{"date":"2026-10-27","shifts":["昼"]},{"date":"2026-10-28","shifts":["昼"]},{"date":"2026-10-30","shifts":["昼"]},{"date":"2026-10-31","shifts":["昼"]}]},
  {"source":{"id":"2110998994071802068","url":"https://x.com/miria_zettai/status/2110998994071802068","name":"みりあ","authorId":"1484339322476118028","authorScreenName":"miria_zettai","createdAt":"2026-10-16T07:39:15.308Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"5e3dff726ed679c6c10ae255f4df0ab2283cbd8f4697ee226f3f7f4c368f7e49","imageSha256":["6bdbb59a3b5a069d2fcb623717a935da163c63d33f8081fbd11ace4fba2ad858","48098e6880d3edfb338b92e37002347c828a86f35732d1d089b138f20536eae5"]}},"days":[{"date":"2026-10-18","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-20","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-21","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00","reviewNote":"printed おーらす with 12-17; recorded as 昼 by the printed hours"},{"date":"2026-10-24","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-25","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-26","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-30","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-31","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2109682758171935156","url":"https://x.com/hapiru_zettai/status/2109682758171935156","name":"はぴる","authorId":"1555189951083737091","authorScreenName":"hapiru_zettai","createdAt":"2026-10-12T16:29:00.215Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"1bcf1eea16cc5fb9853fc6ddc73506bc11e9d6c37920523ff596252a6b2f890d","imageSha256":["e2fa26f317d7e7156dc850f9e74b467e75c3f031c0fa91e988de4e27ec7ff516"]}},"days":[{"date":"2026-10-16","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-21","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-26","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-28","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2109949703018451068","url":"https://x.com/nemuri_zettai/status/2109949703018451068","name":"ねむり","authorId":"1709489909621571584","authorScreenName":"nemuri_zettai","createdAt":"2026-10-13T10:09:44.826Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"8bf3b190aa3818cb3617ba6825ed4a8cac5ec9bcb9288e5e44797e758652d3a4","imageSha256":["e69f20523b65c52f9177659562510ed8b277a492be5c8cbea11a543d8321db93"]}},"days":[{"date":"2026-10-16","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-24","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2110020984459890739","url":"https://x.com/koi_zettai/status/2110020984459890739","name":"こい","authorId":"1832320712545333248","authorScreenName":"koi_zettai","createdAt":"2026-10-13T14:52:59.646Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"90f1ab4357eeb21ef32edfd2e8ca8e65ab467e31f8eaa21463a69c9cbba64628","imageSha256":[]}},"days":[{"date":"2026-10-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-10-17","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-24","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-10-31","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2110519449950581216","url":"https://x.com/kirari_zettai/status/2110519449950581216","name":"きらり","authorId":"1839927788377387011","authorScreenName":"kirari_zettai","createdAt":"2026-10-14T23:53:43.080Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"f52d590f3c60ccc9dcbd61d72ec0360be1ea2f9abdc98f44dcd32f3ec548acd4","imageSha256":["3e29ca982aa0bad82089ef82eb7609d4131a2ce1c080ad77f101864e74c9ea6c"]}},"days":[{"date":"2026-10-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2110053542648287456","url":"https://x.com/sukui_zettai/status/2110053542648287456","name":"すくい","authorId":"1858869123947917314","authorScreenName":"sukui_zettai","createdAt":"2026-10-13T17:02:22.123Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T06:48:23.915151Z","bodySha256":"67ad9c98d4fc36446a64773e8597500c3ccb0b912f7d8bcfad2c91f26084114a","imageSha256":[]}},"days":[{"date":"2026-10-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2109668231736861058","url":"https://x.com/hinari_zettai/status/2109668231736861058","name":"ひなり","authorId":"1891056504125743104","authorScreenName":"hinari_zettai","createdAt":"2026-10-12T15:31:16.843Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"d0e23a17d89196084c40467e70da4d87df531cc31bda4b558df1b3a450aab211","imageSha256":["4f7a256c2efabff9da23aa5c3e78edb1da0353f75ae9158de7d74bb7bd9260c9"]}},"days":[{"date":"2026-10-18","shifts":["昼"]}]},
  {"source":{"id":"2111431925533753449","url":"https://x.com/nono_zettai/status/2111431925533753449","name":"のの","authorId":"1935204513381765120","authorScreenName":"nono_zettai","createdAt":"2026-10-17T12:19:34.212Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"a368701e8ca60d0b385f692f02a61a543ad4a3939c281db654941adf50a1ec66","imageSha256":[]}},"days":[{"date":"2026-10-31","shifts":["夜"]}]},
  {"source":{"id":"2109664298628944019","url":"https://x.com/akubi_zettai/status/2109664298628944019","name":"あくび","authorId":"1954467457902809088","authorScreenName":"akubi_zettai","createdAt":"2026-10-12T15:15:39.117Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T06:48:23.915151Z","bodySha256":"c9c3bfb9fbbbb7bc85dca1a270842f8ea5cf779e2c2f2a0910387a39e64fd50a","imageSha256":["1113179414640c04558933f7e98fb0b6b515873f21b0dbd84c4f84a0c8a34136"]}},"days":[{"date":"2026-10-16","shifts":["夜"],"reviewNote":"graduation service; no later plans"}]},
  {"source":{"id":"2109675003256111566","url":"https://x.com/una_zettai/status/2109675003256111566","name":"うな","authorId":"1959230080657563648","authorScreenName":"una_zettai","createdAt":"2026-10-12T15:58:11.299Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"700012aba392ea1c0c0640f8ce3e0dcafee97c01ee622ec85dcc2e046c4b71ef","imageSha256":["329cd1d24db653a792d179a778e4533230a394482ae5d4c8cf2c4e66fa3d1b4a"]}},"days":[{"date":"2026-10-17","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-21","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-30","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2109792448142832030","url":"https://x.com/koebi_zettai/status/2109792448142832030","name":"こえび","authorId":"1966141137833664513","authorScreenName":"koebi_zettai","createdAt":"2026-10-12T23:44:52.342Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T06:48:23.915151Z","bodySha256":"a5cd23d35e22382631114875a877f1f50a070d4e108f807f0e91dbb298ea4a92","imageSha256":["5c24741525d532d4e265e77f3c94865bbdf531d8707bb54a06592209daff2dcb","375b903f84b5f5792257be748c473ec73795778be6225734273d18067be06a7e"]}},"days":[{"date":"2026-10-17","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-19","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-10-24","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-26","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"}]},
  {"source":{"id":"2110195556257816810","url":"https://x.com/kanata2_zettai/status/2110195556257816810","name":"かなた","authorId":"1988584542077370368","authorScreenName":"kanata2_zettai","createdAt":"2026-10-14T02:26:40.806Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"935db055935c2ae492b7fbaab2479af64f29b199379f7e165aff24f9efd6c7e2","imageSha256":["0e7fce4229b54e551be4c7f7a3f182524087c03c501679abba99f9fcefee1b1c"]}},"days":[{"date":"2026-10-17","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-21","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-10-24","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-31","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"}]},
  {"source":{"id":"2110719631010971876","url":"https://x.com/ruruka_zettai/status/2110719631010971876","name":"るるか","authorId":"2017568855321964544","authorScreenName":"ruruka_zettai","createdAt":"2026-10-15T13:09:09.964Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"7f002ff3eee9c41796af3f717447784a91d38e8d57ee24878dba2e6c8d554d15","imageSha256":["d2508cb69de51ceb9a1fb939f5cd4403bcc5c257bd146fac8562ceea9ec4728a"]}},"days":[{"date":"2026-10-17","shifts":["昼"]},{"date":"2026-10-18","shifts":["昼"]},{"date":"2026-10-19","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-10-21","shifts":["昼","夜"]},{"date":"2026-10-22","shifts":["夜"]},{"date":"2026-10-23","shifts":["夜"]},{"date":"2026-10-26","shifts":["昼"]},{"date":"2026-10-29","shifts":["昼"]},{"date":"2026-10-30","shifts":["昼","夜"]},{"date":"2026-10-31","shifts":["夜"]}]},
  {"source":{"id":"2109785827832467849","url":"https://x.com/kon1_zettai/status/2109785827832467849","name":"こん","authorId":"2025115850811080707","authorScreenName":"kon1_zettai","createdAt":"2026-10-12T23:18:33.937Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T06:48:23.915151Z","bodySha256":"463caf75b0980ddb8cfbfbfcc4cf704df8ee72fadc4e33237d7acc1f102e7f2e","imageSha256":["8b6eb3e59ee47fb53b1c954f68f8433233035bbb62495c8e0201b0406f6d182f"]}},"days":[{"date":"2026-10-19","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","reviewNote":"later own post 2110731400731402601 also states おそめ夜 for this day"},{"date":"2026-10-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-26","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-10-28","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-10-31","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2109660831072100354","url":"https://x.com/mieru_zettai/status/2109660831072100354","name":"みえる","authorId":"2031990697998630913","authorScreenName":"mieru_zettai","createdAt":"2026-10-12T15:01:52.387Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"4d103bc67348da7075f566eae6bb28ee76d498b23ff1e5c267d32d9cb2eb2de2","imageSha256":["f630d5bc84bdfbc297c4eab439b9111154d6e8ad0a53b4b0eb74341cd6b67780","e6b7f2ccb43821da899048b75f12e5c3775c992757bc19f68ffc3f332d6aa7c1"]}},"days":[{"date":"2026-10-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2109667406557974810","url":"https://x.com/choko_zettai/status/2109667406557974810","name":"ちょこ","authorId":"2041767360751669248","authorScreenName":"choko_zettai","createdAt":"2026-10-12T15:28:00.105Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"e646e72473eb7f207d64bbb991fc248f218d79bd4015ebf59ceda2e49a0a926a","imageSha256":["41745f00d0f60b8f076d7beacec19d5acf321658ef263704b1552642d2fc3a00"]}},"days":[{"date":"2026-10-16","shifts":["夜"]},{"date":"2026-10-18","shifts":["夜"]},{"date":"2026-10-22","shifts":["夜"],"qualifier":"early","derivedHours":{"start":"16:00","end":"22:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-10-25","shifts":["夜"]},{"date":"2026-10-30","shifts":["夜"],"qualifier":"early","derivedHours":{"start":"16:00","end":"22:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-10-31","shifts":["夜"]}]},
  {"source":{"id":"2110024633630208377","url":"https://x.com/chiyu_zettai/status/2110024633630208377","name":"ちゆ","authorId":"2055533720107454464","authorScreenName":"chiyu_zettai","createdAt":"2026-10-13T15:07:29.676Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"f149ac4f9460181df45cd229648db6973138308b19f6503e6b4503d3ff6f78cb","imageSha256":["9c2ae594798d08128538377d2aefee608590f6f3af9e034ed25106f6eca45d49"]}},"days":[{"date":"2026-10-16","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-19","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-22","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-10-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-31","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2109962211892637870","url":"https://x.com/rarako_zettai/status/2109962211892637870","name":"ららこ","authorId":"2065375500131028992","authorScreenName":"rarako_zettai","createdAt":"2026-10-13T10:59:27.174Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"bf35b42624f989ce1e489b533c9f3c473d47578d0cf7ed6cdd481971b928ad3a","imageSha256":["036fd3c3f82cbbecc7b8293d45d660f18d3edece339b88d66e5cdde57f340fb7"]}},"days":[{"date":"2026-10-16","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-10-20","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-10-22","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-10-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-27","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-10-31","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2111045740990734465","url":"https://x.com/chima_zettai/status/2111045740990734465","name":"ちま","authorId":"2070008239794909184","authorScreenName":"chima_zettai","createdAt":"2026-10-16T10:45:00.642Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"aa524673227e3decddbe2ded8e69473d46e998d6e955396b9a63a0596929a68b","imageSha256":[]}},"days":[{"date":"2026-10-16","shifts":["昼"]},{"date":"2026-10-19","shifts":["昼"]},{"date":"2026-10-21","shifts":["昼"]},{"date":"2026-10-23","shifts":["昼"]},{"date":"2026-10-24","shifts":["昼"]},{"date":"2026-10-25","shifts":["昼"]},{"date":"2026-10-27","shifts":["昼"]},{"date":"2026-10-28","shifts":["昼"]},{"date":"2026-10-30","shifts":["昼"]},{"date":"2026-10-31","shifts":["昼"]}]},
  {"source":{"id":"2109661316923396251","url":"https://x.com/yume1_zettai/status/2109661316923396251","name":"ゆめ","authorId":"2078348082459373569","authorScreenName":"yume1_zettai","createdAt":"2026-10-12T15:03:48.223Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"4e6031d71cfccb19c29a63c20b2af3c65429bac7f2d5880f3988c16ff814a3b2","imageSha256":["e107bb3783485b2f68aea0b2fd14382d3ef0c44ba96b34c04bc6e06ad1e7e3fe","6fdda36185f5cbfa7744758dee715dad07902cca75053225758d468fca965e30"]}},"days":[{"date":"2026-10-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-24","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-27","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2110249247375307147","url":"https://x.com/ito_zettai/status/2110249247375307147","name":"いと","authorId":"2080944098043977728","authorScreenName":"ito_zettai","createdAt":"2026-10-14T06:00:01.766Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"199cd15b6c05ebce639fca8e508699a8e29723d8a215667348830eb3e6adadac","imageSha256":["a931fcaca1eff7faa3e1cfe3b37fb93e59f03b052de3c8b5c38b740e9d154ea5"]}},"days":[{"date":"2026-10-17","shifts":["昼"]},{"date":"2026-10-21","shifts":["昼"],"unmappedQualifier":"早め昼"},{"date":"2026-10-22","shifts":["昼"]},{"date":"2026-10-27","shifts":["昼","夜"]},{"date":"2026-10-28","shifts":["昼"],"unmappedQualifier":"早め昼"},{"date":"2026-10-29","shifts":["昼"]},{"date":"2026-10-31","shifts":["昼"]}]},
  {"source":{"id":"2110733275274920048","url":"https://x.com/nyana_zettai/status/2110733275274920048","name":"にゃな","authorId":"2084466877821329408","authorScreenName":"nyana_zettai","createdAt":"2026-10-15T14:03:23.010Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"d4c62236a02ae614bf4d42014324cae64c858984020e2f571997c58e1390f61e","imageSha256":["49dd622a62dcf059e51c06d53aff04fbe17aa33ca1d7c340921c0f3627995602"]}},"days":[{"date":"2026-10-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-17","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-22","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-25","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00","qualifier":"early"},{"date":"2026-10-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-30","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-31","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"}]},
  {"source":{"id":"2109984397940392413","url":"https://x.com/piano1_zettai/status/2109984397940392413","name":"ぴあの","authorId":"2090672918976221185","authorScreenName":"piano1_zettai","createdAt":"2026-10-13T12:27:36.740Z","sourceKind":"half-month-schedule","period":{"from":"2026-10-16","to":"2026-10-31"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-10-18T04:21:01.559444Z","bodySha256":"acbb0ede6960f876deff7e4a70a83f30c37ae988d7fa0d9d87840fe60ac26485","imageSha256":["9ea4966c15efe6d538e26868d507aac06b2664706025ac2d85ce1178556e0926","0c9124364103fe55623cc8e8701d5a824865723aeae5a7c42a3ab0fc1719cab5"]}},"days":[{"date":"2026-10-16","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-10-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-10-23","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-10-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-10-31","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2115750453938110490","url":"https://x.com/hikari_zettai/status/2115750453938110490","name":"ひかり","authorId":"834432421604962304","authorScreenName":"hikari_zettai","createdAt":"2026-10-29T10:19:51.618Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"8461789990a5a6bf44060960f262ed4ffe768a62fa12e8b33dd1275ef608df61","imageSha256":["015097af71200fe1b5d28f1df2d85d0864c0b4067b63eb7be136b0f3cb8d21f5"]}},"days":[{"date":"2026-11-01","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-02","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-11-03","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-05","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-11-12","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-14","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2115096185786466336","url":"https://x.com/arata_zettai/status/2115096185786466336","name":"あらた","authorId":"1404766254552944645","authorScreenName":"arata_zettai","createdAt":"2026-10-27T15:00:01.935Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"af97bf18cfc116ce839513ff6d5a19a95a2d6ddf288da0a3bbb4646d81f55d2d","imageSha256":["c0697bc72f3e9381cc1e2219681c4af198138cfe65189bafcced573efa53efe3","4f5a3566837b7e04a55f92e84def083a7cac43dad7b621a9c780041a626856de"]}},"days":[{"date":"2026-11-01","shifts":["夜"]},{"date":"2026-11-03","shifts":["昼"]},{"date":"2026-11-04","shifts":["昼"]},{"date":"2026-11-05","shifts":["昼","夜"]},{"date":"2026-11-09","shifts":["昼","夜"]},{"date":"2026-11-11","shifts":["昼"]},{"date":"2026-11-12","shifts":["昼","夜"]},{"date":"2026-11-14","shifts":["昼"]},{"date":"2026-11-15","shifts":["昼"]}]},
  {"source":{"id":"2116170691649347880","url":"https://x.com/miria_zettai/status/2116170691649347880","name":"みりあ","authorId":"1484339322476118028","authorScreenName":"miria_zettai","createdAt":"2026-10-30T14:09:44.096Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"9c74387451084db458c9f91b04d44a50f73fbf35a2db1e13da6ba87827d9b251","imageSha256":["b3c36113261512b5e1d50b1f48eca65d4a986706a36bee268e90864ae014aa95","aec6bf3842465389a0e8d1c8666e6d6f1239b11bb698be79df7322127cb1643a"]}},"days":[{"date":"2026-11-01","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-03","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-04","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-06","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-07","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-11-10","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-11","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-12","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-14","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"}]},
  {"source":{"id":"2115704293311623447","url":"https://x.com/hapiru_zettai/status/2115704293311623447","name":"はぴる","authorId":"1555189951083737091","authorScreenName":"hapiru_zettai","createdAt":"2026-10-29T07:16:26.067Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"f2b45523995e2f246fbc4c1e380d67ebde6739795fe9e0dd9dbd6aee90d14c7b","imageSha256":["0206f6158a75260d26e0db2618cc9ad5b718b67eb39b03f55dca6e14faabc7c5"]}},"days":[{"date":"2026-11-03","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-05","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-06","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-09","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-11","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-12","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-13","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2115471292686283160","url":"https://x.com/chisato_zettai/status/2115471292686283160","name":"ちさと","authorId":"1650367235700174848","authorScreenName":"chisato_zettai","createdAt":"2026-10-28T15:50:34.389Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"f35d165dd0d10a881bad51ecba2431e097c9b79c2b04c2f1b1cda8d02cf1c051","imageSha256":["a493fd9b72207c97577d95b335f686ae79b6c9f5aaca3344d25e51eae613433b"]}},"days":[{"date":"2026-11-03","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-04","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-07","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-10","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2115398905093554187","url":"https://x.com/nemuri_zettai/status/2115398905093554187","name":"ねむり","authorId":"1709489909621571584","authorScreenName":"nemuri_zettai","createdAt":"2026-10-28T11:02:55.842Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"eb5fa9266b2280e8705e6862cab0bb1e496fba1117b1910cc60399d7866ef290","imageSha256":["12cb4bccb4531690decd1393ef75b506ef088036c892af55d617f6e33128cc63","7c646c2ea57f9357a7afd4df932fe0faf8cdf428c3161ce43b3f2002a5bac497"]}},"days":[{"date":"2026-11-02","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-04","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"}]},
  {"source":{"id":"2116561664598483310","url":"https://x.com/nono_zettai/status/2116561664598483310","name":"のの","authorId":"1935204513381765120","authorScreenName":"nono_zettai","createdAt":"2026-10-31T16:03:19.311Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"e9e95345ca124da7168eaa9df55bdd11a8e33d01fb93e8d6aba490e9ec78aaaf","imageSha256":[],"replyTo":"2116204304478679542"}},"days":[{"date":"2026-11-01","shifts":["昼"],"reviewNote":"own reply lists 11月は1日昼・3日オーラス・9日夜 as current plans (一旦)"},{"date":"2026-11-03","shifts":["昼","夜"],"reviewNote":"own reply lists 11月は1日昼・3日オーラス・9日夜 as current plans (一旦)"},{"date":"2026-11-09","shifts":["夜"],"reviewNote":"own reply lists 11月は1日昼・3日オーラス・9日夜 as current plans (一旦)"}]},
  {"source":{"id":"2115266023108866244","url":"https://x.com/koebi_zettai/status/2115266023108866244","name":"こえび","authorId":"1966141137833664513","authorScreenName":"koebi_zettai","createdAt":"2026-10-28T02:14:54.308Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"31e35842b025d1e1ad81e80c5c74a2446b6737dad27c16e0432727863434fa51","imageSha256":["7aaf8a97f7116f33a1f986c8d6362b18a1ba3aed7a733b4a431b8c857382fcd6","f287afb1facb94ba6ff5ea633427adaed17e87b8976df3ba7b58da904ef064f4"]}},"days":[{"date":"2026-11-01","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-04","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-07","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-14","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2116833838525812761","url":"https://x.com/kanata2_zettai/status/2116833838525812761","name":"かなた","authorId":"1988584542077370368","authorScreenName":"kanata2_zettai","createdAt":"2026-11-01T10:04:50.632Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"fd5711140b8b78169d3282bdd9a048b4c38bee4164cb5b93bf05cad2c9121bf2","imageSha256":["733f0b68b29c56b4961280dcb51b977cd90efd8b4824959090871f98adce09d7"]}},"days":[{"date":"2026-11-04","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-11-07","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-08","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00","qualifier":"early"},{"date":"2026-11-10","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-11","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-11-14","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2115105240051765685","url":"https://x.com/monaka1_zettai/status/2115105240051765685","name":"もなか","authorId":"2010583256014729217","authorScreenName":"monaka1_zettai","createdAt":"2026-10-27T15:36:00.640Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"ead36b35e812c4f7ba0d4c682aa3b329cb7a2ce56ab847325ace42c80bf06439","imageSha256":[],"replyTo":"2115104845510344735"}},"days":[{"date":"2026-11-10","shifts":["昼"]},{"date":"2026-11-12","shifts":["昼","夜"],"reviewNote":"printed おーらすにんこ (typo of おーらすにゃんこ)"},{"date":"2026-11-13","shifts":["昼"],"explicitEnd":"18:00"},{"date":"2026-11-15","shifts":["昼"],"explicitEnd":"18:00"}]},
  {"source":{"id":"2115100428358783314","url":"https://x.com/kon1_zettai/status/2115100428358783314","name":"こん","authorId":"2025115850811080707","authorScreenName":"kon1_zettai","createdAt":"2026-10-27T15:16:53.443Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"8b29c5d999d51387d3b5e098ddc1cb4f51e995da7325417188558ed008364fd9","imageSha256":["f431e29f1c8a5ac3918bb93c8a59e7f42205c8abdcc866c64f9259e6e5ff7495"]}},"days":[{"date":"2026-11-02","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-11-04","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-11-09","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-11-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2115340209831522339","url":"https://x.com/mieru_zettai/status/2115340209831522339","name":"みえる","authorId":"2031990697998630913","authorScreenName":"mieru_zettai","createdAt":"2026-10-28T07:09:41.801Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"7ef7982a40d300c6a4940a5f4070ec4bfec3c46f0c94d6aaad68af0ad5912786","imageSha256":["bfd96f986afd7aba1ab097c1d391e7d41cea7636043c9ee9468c2bb51a12224b","fde427c3f8df4a07073f7c67ddf9a1428e891c09a5a88efb6287593f58129424"]}},"days":[{"date":"2026-11-05","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-07","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-11","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-13","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2115108748784177642","url":"https://x.com/choko_zettai/status/2115108748784177642","name":"ちょこ","authorId":"2041767360751669248","authorScreenName":"choko_zettai","createdAt":"2026-10-27T15:49:57.187Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"a9bcb16f00ef136a22573c92d328b7917a87d12a9f47da3a96cd7d234594f695","imageSha256":["722fd5958565f5cfc41179504510d7f66a0c107306b5b8a88bed829b635c9661"]}},"days":[{"date":"2026-11-06","shifts":["夜"]},{"date":"2026-11-07","shifts":["夜"]},{"date":"2026-11-13","shifts":["夜"]},{"date":"2026-11-15","shifts":["夜"]}]},
  {"source":{"id":"2115096431417512357","url":"https://x.com/chiyu_zettai/status/2115096431417512357","name":"ちゆ","authorId":"2055533720107454464","authorScreenName":"chiyu_zettai","createdAt":"2026-10-27T15:01:00.498Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"8e4072e535c25c08d8a6e5a024e0f8f700bc5df1721e390197394f641436dfdf","imageSha256":["9552df75ddc6d713f2fe2de99ac3b65b77d1444c9dde8f0738e5bb0a9ed940e2"]}},"days":[{"date":"2026-11-02","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-03","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-08","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-09","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-11-10","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-12","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-11-15","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2115141199652921403","url":"https://x.com/rarako_zettai/status/2115141199652921403","name":"ららこ","authorId":"2065375500131028992","authorScreenName":"rarako_zettai","createdAt":"2026-10-27T17:58:54.077Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"65e1c8b8507df0e7212412be9913e4bf3ecf698294074fe5d8b6496a1f293389","imageSha256":["953f4633b16b6006bdfb242bd444d8f0e8a47a8cbdee60605129a8aafb908fe4","b28b3e5bfc2a15299ffa304b0ba3159aa3b18d8b78351b8d521c9aab574a15dd","55a7665b472489729673c7d00a189e37d7f35f106c8e1afa30c395c49df52a84"]}},"days":[{"date":"2026-11-04","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-07","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-13","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-14","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2116166854913958334","url":"https://x.com/chima_zettai/status/2116166854913958334","name":"ちま","authorId":"2070008239794909184","authorScreenName":"chima_zettai","createdAt":"2026-10-30T13:54:29.347Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"fa46ef68a2bb8f1279d4ebba3abd63142433113655aa879d6ae2aaf0169a6ed9","imageSha256":["0b58ceb9813fc6308bd908e00d1ed22cdd05994f7c24c294cb4dee782d59caba"]}},"days":[{"date":"2026-11-02","shifts":["夜"]},{"date":"2026-11-03","shifts":["昼","夜"]},{"date":"2026-11-07","shifts":["夜"]},{"date":"2026-11-09","shifts":["昼"]},{"date":"2026-11-10","shifts":["昼"]},{"date":"2026-11-12","shifts":["昼"]},{"date":"2026-11-13","shifts":["昼"]}]},
  {"source":{"id":"2116915368610738590","url":"https://x.com/nyana_zettai/status/2116915368610738590","name":"にゃな","authorId":"2084466877821329408","authorScreenName":"nyana_zettai","createdAt":"2026-11-01T15:28:48.919Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"04e31d563a72375bbee5633d004740b9f253a87b660be81ff65fc4823278ec79","imageSha256":["d98a2ffbaf9482796b6721251cbb411b5b0c144ceb2dc69c051fecc7ebd881f9"]}},"days":[{"date":"2026-11-02","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-03","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-05","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-07","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-10","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2115333163216249020","url":"https://x.com/piano1_zettai/status/2115333163216249020","name":"ぴあの","authorId":"2090672918976221185","authorScreenName":"piano1_zettai","createdAt":"2026-10-28T06:41:41.757Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"9ac689c73a614b4db7040662057fe04cce2868bf1be22662fd3b746c2a254670","imageSha256":["7c6c6366d21911cb520e21d375a6731ba919a870daaa5e85457a85db084fed9e","11e736f2e14707466c9d8f30ee50024623dd5e25149ed0aa86261f219c599294"]}},"days":[{"date":"2026-11-02","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-05","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-11","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-14","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2115480088708079713","url":"https://x.com/mochi1_zettai/status/2115480088708079713","name":"もち","authorId":"2092131432810569728","authorScreenName":"mochi1_zettai","createdAt":"2026-10-28T16:25:31.524Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-01","to":"2026-11-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-01T16:02:18.379510Z","bodySha256":"1582950d4d051e509ffa0fcb97a82c6416dc81c8f3cc08a58680170566ae765f","imageSha256":["0edb07fe67ee95e437076b5d8e61409cbded92dfa93b973eda3a41af9feed4ff"]}},"days":[{"date":"2026-11-03","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-09","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-14","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2121418014369468850","url":"https://x.com/hikari_zettai/status/2121418014369468850","name":"ひかり","authorId":"834432421604962304","authorScreenName":"hikari_zettai","createdAt":"2026-11-14T01:40:43.323Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"30701ed6e143ddc9e04adecb17829b3622c8d23c67fb331a5b52b15c3bc3de69","imageSha256":["c648283f6013ce0deb2e0b2845aadd9ddacb38b9755caa32cab7e79153fe412b"]}},"days":[{"date":"2026-11-17","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-25","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-29","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-30","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2121891979986661486","url":"https://x.com/makoto2_zettai/status/2121891979986661486","name":"まこっちゃん","authorId":"1350436303721033729","authorScreenName":"makoto2_zettai","createdAt":"2026-11-15T09:04:05.532Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"ac59e9950a12b44a92462c694524cba7feb375e6aab4d575476e27599acebe53","imageSha256":["746aa71e054c0a0336465e62fa563e64c31fea4e5dcc00364cfdff2652d98ca1"]}},"days":[{"date":"2026-11-16","shifts":["昼","夜"]},{"date":"2026-11-17","shifts":["昼","夜"]},{"date":"2026-11-19","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-20","shifts":["昼","夜"]},{"date":"2026-11-21","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-11-22","shifts":["昼","夜"]},{"date":"2026-11-23","shifts":["昼","夜"]},{"date":"2026-11-25","shifts":["昼","夜"]},{"date":"2026-11-28","shifts":["昼","夜"]},{"date":"2026-11-29","shifts":["昼","夜"]},{"date":"2026-11-30","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2120896920071852065","url":"https://x.com/arata_zettai/status/2120896920071852065","name":"あらた","authorId":"1404766254552944645","authorScreenName":"arata_zettai","createdAt":"2026-11-12T15:10:04.761Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"4954c527fd2b7fe92c23bf93d37c375fcd714082e57609430d2c708ba22af710","imageSha256":[]}},"days":[{"date":"2026-11-16","shifts":["昼","夜"],"reviewNote":"graduation service; no later plans"}]},
  {"source":{"id":"2121229871020228963","url":"https://x.com/miria_zettai/status/2121229871020228963","name":"みりあ","authorId":"1484339322476118028","authorScreenName":"miria_zettai","createdAt":"2026-11-13T13:13:06.453Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"a6fd4e0853d8cb1bbf63be653253d22863a5e9b829b60d4caa54234fe894d884","imageSha256":["7b7ad7a8682e79c9866282db439c200af727f18b491a991d897c194eae1a2031","a9b32f346f92c51246b4b40ead935313b9317a0726e7789733d72cbd2733e5b6"]}},"days":[{"date":"2026-11-16","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-19","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-21","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-22","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-11-24","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-26","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-27","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed 27(土); 2026-11-27 is a Friday, recorded by the numeric date"},{"date":"2026-11-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-29","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2122350947951411351","url":"https://x.com/hapiru_zettai/status/2122350947951411351","name":"はぴる","authorId":"1555189951083737091","authorScreenName":"hapiru_zettai","createdAt":"2026-11-16T15:27:52.022Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"6ba29431edbea42ce571e71dbc215099c392364de45fee5c0f7378a412b4e8ee","imageSha256":["f54e0d1e6505ee4874008ee166c99fa9439ac21b7ae088db846ae9818063301e"]}},"days":[{"date":"2026-11-16","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-27","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2122115270307414050","url":"https://x.com/chisato_zettai/status/2122115270307414050","name":"ちさと","authorId":"1650367235700174848","authorScreenName":"chisato_zettai","createdAt":"2026-11-15T23:51:22.093Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"63724914199fb678d07d274e2fa880fee266d5bafb3d51a7e036d076c235494e","imageSha256":["9d45d087c004974131087aeee26deee69add61cd631809c1b81110ec806dd9ea"]}},"days":[{"date":"2026-11-18","shifts":["夜"]},{"date":"2026-11-20","shifts":["夜"]},{"date":"2026-11-21","shifts":["昼"]},{"date":"2026-11-22","shifts":["昼"]},{"date":"2026-11-24","shifts":["昼"]},{"date":"2026-11-26","shifts":["夜"]}]},
  {"source":{"id":"2121202971333800228","url":"https://x.com/nemuri_zettai/status/2121202971333800228","name":"ねむり","authorId":"1709489909621571584","authorScreenName":"nemuri_zettai","createdAt":"2026-11-13T11:26:13.068Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"10d000bdc92983612b9eb9d5799dab37aaec2fd75e4b0bbd1da87293ab8aa9ef","imageSha256":["043e9fef9f44590934115b5f5ff16ed7ff0046e1a206fb94af4f0675a4bf8914","fd0c14e0d49692f4d2800e79a5eae13e48f2e6c6263a5847901f4ca318058cde"]}},"days":[{"date":"2026-11-23","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-27","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2120907342892106003","url":"https://x.com/kirari_zettai/status/2120907342892106003","name":"きらり","authorId":"1839927788377387011","authorScreenName":"kirari_zettai","createdAt":"2026-11-12T15:51:29.755Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"5686a331f79f91b40e171b93defbe0c043017a2ddb1acc463c2d0bcb7e2f84dc","imageSha256":["de028d04e0745813c5432e5d2a4a54f725c1141e9f3bf9676580ad572d33216e"]}},"days":[{"date":"2026-11-17","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-19","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-25","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2120894395624862027","url":"https://x.com/hinari_zettai/status/2120894395624862027","name":"ひなり","authorId":"1891056504125743104","authorScreenName":"hinari_zettai","createdAt":"2026-11-12T15:00:02.886Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"aeef4f6b19b3bb7636e60d525e949a6a2078837306753101f1e395495c24160c","imageSha256":["49c88da6fac5bdbddbf5e003e71b476f2fab293965d68190a26c6b46555081da"]}},"days":[{"date":"2026-11-16","shifts":["夜"]},{"date":"2026-11-18","shifts":["昼"]},{"date":"2026-11-19","shifts":["夜"],"unmappedQualifier":"長め夜"},{"date":"2026-11-20","shifts":["夜"]},{"date":"2026-11-22","shifts":["昼"]},{"date":"2026-11-25","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-11-26","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-11-28","shifts":["昼"]},{"date":"2026-11-29","shifts":["昼"]},{"date":"2026-11-30","shifts":["昼"]}]},
  {"source":{"id":"2121915130032357605","url":"https://x.com/una_zettai/status/2121915130032357605","name":"うな","authorId":"1959230080657563648","authorScreenName":"una_zettai","createdAt":"2026-11-15T10:36:04.933Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"bc91244463ebf69371a8190862ddfcb3734b183371a99f88144f408d8bcf77a0","imageSha256":["a70a956ace6918c82b58730ad979c0aaa0f082d787eecbac0c402948a4397166"]}},"days":[{"date":"2026-11-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-11-17","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-19","shifts":["夜"],"reviewNote":"printed よる with 12-17; recorded as 夜 by the word, hours not applied"},{"date":"2026-11-21","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00","reviewNote":"printed 25日月; 2026-11-25 is a Wednesday, recorded by the numeric date"}]},
  {"source":{"id":"2120935434515775688","url":"https://x.com/monaka1_zettai/status/2120935434515775688","name":"もなか","authorId":"2010583256014729217","authorScreenName":"monaka1_zettai","createdAt":"2026-11-12T17:43:07.320Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"d24463dd133c3dab11590a7a7996d50ea648ed5bf29f78908d1a3dd0b3f79ac1","imageSha256":[],"replyTo":"2120935115845169485"}},"days":[{"date":"2026-11-25","shifts":["昼","夜"]},{"date":"2026-11-26","shifts":["昼","夜"]},{"date":"2026-11-27","shifts":["昼"]},{"date":"2026-11-30","shifts":["昼","夜"]}]},
  {"source":{"id":"2121382982971981996","url":"https://x.com/ruruka_zettai/status/2121382982971981996","name":"るるか","authorId":"2017568855321964544","authorScreenName":"ruruka_zettai","createdAt":"2026-11-13T23:21:31.187Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"51f90fd0903e00cdad2fef5f72b285a13f68182197ff1d3c83bb101b6d17febb","imageSha256":["a24f4469cc95b60772bfda3eecadecc1eaf015c0dc5a08290526d1aa9c394285"]}},"days":[{"date":"2026-11-16","shifts":["夜"],"unmappedQualifier":"ながめ夜","reviewNote":"image header reads 11月前半 but the post body says 11月後半 and rows run 15-30; the 15th (first half) is not added"},{"date":"2026-11-18","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-11-19","shifts":["夜"],"unmappedQualifier":"ながめ夜"},{"date":"2026-11-20","shifts":["夜"]},{"date":"2026-11-23","shifts":["昼"]},{"date":"2026-11-24","shifts":["昼","夜"]},{"date":"2026-11-25","shifts":["夜"]},{"date":"2026-11-27","shifts":["昼"],"qualifier":"long","derivedHours":{"start":"12:00","end":"18:00","basis":"user-approved-qualifier-rule"}},{"date":"2026-11-29","shifts":["昼","夜"]},{"date":"2026-11-30","shifts":["夜"]}]},
  {"source":{"id":"2120897226256081048","url":"https://x.com/kon1_zettai/status/2120897226256081048","name":"こん","authorId":"2025115850811080707","authorScreenName":"kon1_zettai","createdAt":"2026-11-12T15:11:17.761Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"d2cad520b31c0aec22fb3ffa271258c56c6727785e1db9456ae1ae108bc79423","imageSha256":["cb13581d14fce76370e26aa629a3157a122e12972e6d86ed6191c2da768a2bb8"]}},"days":[{"date":"2026-11-19","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-25","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-11-28","shifts":["昼"],"explicitStart":"12:00","reviewNote":"printed ひるにゃん with 12:00-22:00; recorded as 昼 by the word, end time not applied"}]},
  {"source":{"id":"2120894914720674171","url":"https://x.com/mieru_zettai/status/2120894914720674171","name":"みえる","authorId":"2031990697998630913","authorScreenName":"mieru_zettai","createdAt":"2026-11-12T15:02:06.648Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"a5c4ab77a750efee0d3e7acab6cb132d99b2a305e6fb30f442cb8b47e871a3df","imageSha256":["ec8019d9b3f7ed6434efad5366e2bd1efdba7b2df74087eaa2c56ff7be85cad0","a466f70ba93cdfe89359bafb303c6c5b81bb3fce7a69639d0a6060051e1249aa"]}},"days":[{"date":"2026-11-19","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-20","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-21","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-23","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-27","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-29","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2120894636600480155","url":"https://x.com/chiyu_zettai/status/2120894636600480155","name":"ちゆ","authorId":"2055533720107454464","authorScreenName":"chiyu_zettai","createdAt":"2026-11-12T15:01:00.339Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"bfd0dbb9564b355bfc34fea425a65a15cfce25f11eabeb6ed8e76fe5fcacfc87","imageSha256":["c1f670bb665ce47c8fcd182108e4ddfaf437f323b5b67e524ced6386ef762117"]}},"days":[{"date":"2026-11-17","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-20","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-22","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00","qualifier":"early"},{"date":"2026-11-24","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-27","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00","qualifier":"early"},{"date":"2026-11-29","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2121625755746701586","url":"https://x.com/rarako_zettai/status/2121625755746701586","name":"ららこ","authorId":"2065375500131028992","authorScreenName":"rarako_zettai","createdAt":"2026-11-14T15:26:12.727Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"af942d4cf7a72fb8ee88d2a4fad3627bf525b494847f3f05b59a8a7c0c163a1c","imageSha256":["a980e0d509bf801e27574b3a806c8ae1af046f2c4c3e205f7fa7dc41db19247c","01ee2c81d29e7bc7d655b3d0c9aca5f0bede7924db475a64af0091de6ff03c29"]}},"days":[{"date":"2026-11-25","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-11-26","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"}]},
  {"source":{"id":"2120898671231533431","url":"https://x.com/chima_zettai/status/2120898671231533431","name":"ちま","authorId":"2070008239794909184","authorScreenName":"chima_zettai","createdAt":"2026-11-12T15:17:02.270Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"742c34d35216637543f64822cc6431f54ed3cfd53ae2544cafdb05dfce2041e0","imageSha256":["40113743d5749d8479d4349348d01559d8b6d99c70a7c02dd1cd760ee49c1d1e"]}},"days":[{"date":"2026-11-17","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-19","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-22","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-28","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2121239080797425913","url":"https://x.com/piano1_zettai/status/2121239080797425913","name":"ぴあの","authorId":"2090672918976221185","authorScreenName":"piano1_zettai","createdAt":"2026-11-13T13:49:42.235Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"30a5a6cd593627dd91db04d88f228e05d13bfe4211920ed914ef6107ad6e4530","imageSha256":["d0b07e4d74d6acefacab89b1d7bc9737cbb9671944b2aff6d50642e5f72adf5c","ae0f0b2d74f59bbddaba74e11f15afdc426daaac9df00f63db29a4b77ff21e63"]}},"days":[{"date":"2026-11-16","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-18","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-22","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-25","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-30","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2120910592429249014","url":"https://x.com/mochi1_zettai/status/2120910592429249014","name":"もち","authorId":"2092131432810569728","authorScreenName":"mochi1_zettai","createdAt":"2026-11-12T16:04:24.505Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T12:31:57.092252Z","bodySha256":"5128b2df6a5978678d40091d7d3a155e9af2194504ae496faba3982570cd1444","imageSha256":["2df62c2712dba13489f762716546f114f3bde112dabddcf8ed74e8e97a50ce82"]}},"days":[{"date":"2026-11-16","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-21","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2122259388782231604","url":"https://x.com/shachi_zettai/status/2122259388782231604","name":"しゃち","authorId":"1937381891445075968","authorScreenName":"shachi_zettai","createdAt":"2026-11-16T09:24:02.615Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-17T13:53:39.302478Z","bodySha256":"f83f3a02706b5911e387f5c639bcc3c34f7b9c291dfc8934fd3e5c16ec673610","imageSha256":["8ffb839295c38df2c52911ab2e8ac456efe01ea4d9eb5da8823405f85c63741b"]}},"days":[{"date":"2026-11-18","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-24","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-11-25","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-30","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2120894397361324146","url":"https://x.com/amu_zettai/status/2120894397361324146","name":"あむ","authorId":"1180156105181159424","authorScreenName":"amu_zettai","createdAt":"2026-11-12T15:00:03.300Z","sourceKind":"half-month-schedule","period":{"from":"2026-11-16","to":"2026-11-30"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-11-18T12:01:59.539676Z","bodySha256":"6c1eeb668d1fa6a10bf85007cc1aaa4c8843e80746bfdff6c1bfb8e0860c81cf","imageSha256":["11afb2564a09123c2bc60fbaa78f3f1de05a9b398070f41dd4c4b5658b7e5296"]}},"days":[{"date":"2026-11-16","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: 12-22 days include a 1-hour secret nap; not recorded as hours"},{"date":"2026-11-17","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-19","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: 12-22 days include a 1-hour secret nap; not recorded as hours"},{"date":"2026-11-21","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-22","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-23","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-24","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-11-25","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: 12-22 days include a 1-hour secret nap; not recorded as hours"},{"date":"2026-11-27","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-11-28","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-11-30","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: 12-22 days include a 1-hour secret nap; not recorded as hours"}]},
  {"source":{"id":"2126921942603379131","url":"https://x.com/hikari_zettai/status/2126921942603379131","name":"ひかり","authorId":"834432421604962304","authorScreenName":"hikari_zettai","createdAt":"2026-11-29T06:11:22.072Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"4fb765b6f3a9550e70242b601c7d2e5d6ad14fce6ab69a80469ecc278dc7fdb7","imageSha256":["c0d51b48af7cfdcf38b5d9c7d658aa16f149f3ec1341ee327bac28a409c24d99"]}},"days":[{"date":"2026-12-02","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-03","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-12-06","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-07","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-12-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-11","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-13","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-14","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-12-15","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2127654568066781566","url":"https://x.com/makoto2_zettai/status/2127654568066781566","name":"まこっちゃん","authorId":"1350436303721033729","authorScreenName":"makoto2_zettai","createdAt":"2026-12-01T06:42:33.594Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"f766f5a37fddd42441be56a511bd83e4a3045b0163323a5e886606c3e54dfbab","imageSha256":["a15fb019c62a833e2f2081a885f00ded3bc91b543d100e09d2d4dd05b91d11fe"]}},"days":[{"date":"2026-12-01","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-03","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-05","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-06","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-07","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-12-09","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-11","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-12","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00"},{"date":"2026-12-15","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2126861158363832397","url":"https://x.com/miria_zettai/status/2126861158363832397","name":"みりあ","authorId":"1484339322476118028","authorScreenName":"miria_zettai","createdAt":"2026-11-29T02:09:49.980Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"aec9ca407626205ff549acadac839176f1cfd713aa47b69734483ac9fe9de967","imageSha256":["72653c40f6572d4334106ff4b21cde7a0ad07be7b2604ff159caa20f44be3db9","c8da010652287846538b153cbb1c1d05e031b5679267c795d6a06247d8e68550"]}},"days":[{"date":"2026-12-01","shifts":["昼"]},{"date":"2026-12-02","shifts":["昼","夜"]},{"date":"2026-12-04","shifts":["昼","夜"]},{"date":"2026-12-05","shifts":["昼"]},{"date":"2026-12-06","shifts":["昼","夜"],"reviewNote":"printed おーらやさん (typo of おーらすやさん)"},{"date":"2026-12-08","shifts":["昼","夜"],"reviewNote":"printed 8(水); 2026-12-08 is a Tuesday, recorded by the numeric date"},{"date":"2026-12-11","shifts":["昼"]},{"date":"2026-12-12","shifts":["昼","夜"]},{"date":"2026-12-13","shifts":["昼"]},{"date":"2026-12-15","shifts":["昼","夜"]}]},
  {"source":{"id":"2126890834482311294","url":"https://x.com/hapiru_zettai/status/2126890834482311294","name":"はぴる","authorId":"1555189951083737091","authorScreenName":"hapiru_zettai","createdAt":"2026-11-29T04:07:45.318Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"cf1f0e694b7c52c69702b284b04a6cc82e45ffc9ec024f6e394fb14b89e932d5","imageSha256":["af7beb828a8161c500859c85640fb1a7af84582c9cacaee1e53848459948b6f5"]}},"days":[{"date":"2026-12-03","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-04","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00"},{"date":"2026-12-08","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-10","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2126925930144952476","url":"https://x.com/nemuri_zettai/status/2126925930144952476","name":"ねむり","authorId":"1709489909621571584","authorScreenName":"nemuri_zettai","createdAt":"2026-11-29T06:27:12.776Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"52432e650eeeb2057e531dc7461ce67b5cf9b630e3f4254344e1083cedb13e1d","imageSha256":["94b64708f3f528487f84a0afbff096d8f630fd737b66511a8ca274776905d76f","708bc09374010cc5e935e5f73013c2b8702cc524b5bc480ea3b7c31a40da8952"]}},"days":[{"date":"2026-12-02","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-12-04","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-12-05","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2126330454584512614","url":"https://x.com/hinari_zettai/status/2126330454584512614","name":"ひなり","authorId":"1891056504125743104","authorScreenName":"hinari_zettai","createdAt":"2026-11-27T15:01:00.339Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"846e93aaa59c34fc4e3e79f9e3625c2ab57db53445a60edd1c1dcc677fec54d2","imageSha256":["c22aa26711e0719155e173aa17c2b02dafd3e7f522e56354da8d6859953a46eb"]}},"days":[{"date":"2026-12-02","shifts":["昼"],"explicitEnd":"18:00"},{"date":"2026-12-03","shifts":["夜"]},{"date":"2026-12-05","shifts":["昼"]},{"date":"2026-12-06","shifts":["夜"],"explicitStart":"16:00"},{"date":"2026-12-07","shifts":["夜"]},{"date":"2026-12-09","shifts":["昼"]},{"date":"2026-12-12","shifts":["昼"]},{"date":"2026-12-14","shifts":["昼"],"explicitEnd":"18:00"},{"date":"2026-12-15","shifts":["昼"]}]},
  {"source":{"id":"2126338986318930216","url":"https://x.com/una_zettai/status/2126338986318930216","name":"うな","authorId":"1959230080657563648","authorScreenName":"una_zettai","createdAt":"2026-11-27T15:34:54.463Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"7c6bed7c1a56218d31df2789bc91d8b54d695d9679e438da85d5c92e13282c53","imageSha256":["95e33fefc077fc7e502fdbe1ec9f3e49545a987671a7a38178b1607176209462"]}},"days":[{"date":"2026-12-01","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-04","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-05","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-07","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-08","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-11","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00","reviewNote":"printed 11日火; 2026-12-11 is a Friday, recorded by the numeric date"},{"date":"2026-12-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-12-15","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2126347564404658624","url":"https://x.com/monaka1_zettai/status/2126347564404658624","name":"もなか","authorId":"2010583256014729217","authorScreenName":"monaka1_zettai","createdAt":"2026-11-27T16:08:59.638Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"ea6a02b3408fda1ad7c3bd0f48f386c269ee98d813726f580cd94e62b9083bc4","imageSha256":[]}},"days":[{"date":"2026-12-01","shifts":["昼"],"explicitEnd":"18:00"},{"date":"2026-12-03","shifts":["昼"]},{"date":"2026-12-06","shifts":["昼","夜"]},{"date":"2026-12-07","shifts":["昼"]},{"date":"2026-12-09","shifts":["昼","夜"]},{"date":"2026-12-10","shifts":["昼","夜"]}]},
  {"source":{"id":"2126347822635356494","url":"https://x.com/monaka1_zettai/status/2126347822635356494","name":"もなか","authorId":"2010583256014729217","authorScreenName":"monaka1_zettai","createdAt":"2026-11-27T16:10:01.205Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"9d65010727cdc001dd2d24aa06980e4b568339d8b56f3d60be7eb4c9edb4e4ad","imageSha256":[],"replyTo":"2126347564404658624"}},"days":[{"date":"2026-12-11","shifts":["昼"]},{"date":"2026-12-14","shifts":["昼","夜"]},{"date":"2026-12-15","shifts":["昼"]}]},
  {"source":{"id":"2127756942202581370","url":"https://x.com/ruruka_zettai/status/2127756942202581370","name":"るるか","authorId":"2017568855321964544","authorScreenName":"ruruka_zettai","createdAt":"2026-12-01T13:29:21.490Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"f9769274fc1e6899c250f30289b0c889c8b5ce837f817016cbd48e7791d4d40e","imageSha256":["a4cf3a694534d4a4398421f4610baae26e258bc6bba7c789e310915e58723c31"]}},"days":[{"date":"2026-12-02","shifts":["夜"]},{"date":"2026-12-04","shifts":["昼","夜"]},{"date":"2026-12-07","shifts":["昼"]},{"date":"2026-12-08","shifts":["昼"]},{"date":"2026-12-10","shifts":["昼","夜"]},{"date":"2026-12-12","shifts":["昼","夜"]},{"date":"2026-12-13","shifts":["夜"]},{"date":"2026-12-14","shifts":["夜"],"unmappedQualifier":"ながめ夜"}]},
  {"source":{"id":"2126493229482951166","url":"https://x.com/kon1_zettai/status/2126493229482951166","name":"こん","authorId":"2025115850811080707","authorScreenName":"kon1_zettai","createdAt":"2026-11-28T01:47:48.899Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"14ff9e020bfe4532d57e8a87f4fbb2dce88fa4e0381ce43eb31960986046aa0f","imageSha256":["fae48a5cb825f0b8f5a20ff8ea4c4a0e70b60c27b7898f43bc1c30ba06f0ce93"]}},"days":[{"date":"2026-12-02","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-12-04","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-05","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-06","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-09","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00","qualifier":"late"},{"date":"2026-12-10","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long","reviewNote":"automatic reading left this day without a shift"},{"date":"2026-12-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2126342524487000172","url":"https://x.com/choko_zettai/status/2126342524487000172","name":"ちょこ","authorId":"2041767360751669248","authorScreenName":"choko_zettai","createdAt":"2026-11-27T15:48:58.028Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"4548d0c3790340edf6bd12ff22ab400ffe808b095a9339903aeef2fefd925a62","imageSha256":["7e35b26c9a0f3138ad79e8f03d7530c5332aff6916444c30920866fb3d1318c0"]}},"days":[{"date":"2026-12-04","shifts":["夜"]},{"date":"2026-12-06","shifts":["昼","夜"]},{"date":"2026-12-09","shifts":["昼"]},{"date":"2026-12-15","shifts":["夜"]}]},
  {"source":{"id":"2126330455397929016","url":"https://x.com/chiyu_zettai/status/2126330455397929016","name":"ちゆ","authorId":"2055533720107454464","authorScreenName":"chiyu_zettai","createdAt":"2026-11-27T15:01:00.533Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"f61d55302613ae8bf7add92719b0576a8d2ec9c81fad8c993b8d835667fba67e","imageSha256":["7cbcd575657cbabefd600f21b8dafaa2655b0f3de595c0e1986d6e63fa8bf55d"]}},"days":[{"date":"2026-12-01","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-04","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: full-day services include a nap; not recorded as hours"},{"date":"2026-12-05","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-06","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"18:00","qualifier":"long"},{"date":"2026-12-09","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00","reviewNote":"printed 夜にゃん 17-22; the automatic reading also added 昼"},{"date":"2026-12-11","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: full-day services include a nap; not recorded as hours"},{"date":"2026-12-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-13","shifts":["夜"],"explicitStart":"16:00","explicitEnd":"22:00","qualifier":"early"},{"date":"2026-12-14","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2126330214846533871","url":"https://x.com/rarako_zettai/status/2126330214846533871","name":"ららこ","authorId":"2065375500131028992","authorScreenName":"rarako_zettai","createdAt":"2026-11-27T15:00:03.181Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"4b57884670e86c76f8745624fdf1de46908b729b8d2f074c1802e635ddaf3dfd","imageSha256":["881dcef016c3a75e33e53c5d2c934d1f96710e820dac86cda5287e1e6a68728e","7afdcd6ba7002657a8b536684ca0cf13f1c7ad4acb6c95af59eb062846737398"]}},"days":[{"date":"2026-12-03","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-12-06","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00","reviewNote":"printed note: full-day services include a nap somewhere; not recorded as hours"},{"date":"2026-12-10","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-12-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-15","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"}]},
  {"source":{"id":"2127578051479511488","url":"https://x.com/chima_zettai/status/2127578051479511488","name":"ちま","authorId":"2070008239794909184","authorScreenName":"chima_zettai","createdAt":"2026-12-01T01:38:30.618Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"40ae6b1b1be70e8d69171023ca09dfe7396ee7e0c65e91f1fdb216bf2a7937f6","imageSha256":["5af134c604218c87d4ffbf232845903bf2ece213037de06b7caa87e63fa23751"]}},"days":[{"date":"2026-12-01","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-03","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-05","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-06","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-08","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-10","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-12","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-15","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2127054789506912329","url":"https://x.com/cheru2_zettai/status/2127054789506912329","name":"ちぇる","authorId":"2075784010819928064","authorScreenName":"cheru2_zettai","createdAt":"2026-11-29T14:59:15.242Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"2f85cfd71ca67420aaf76e517567a684dab4c63e71c1d5d2b0c6e03390466362","imageSha256":["7e0c6b7b6502ce089eb7be1cb7b36d428ae2a9cd3fde42b1b89a395f51dfd8cf"]}},"days":[{"date":"2026-12-06","shifts":["昼"]},{"date":"2026-12-07","shifts":["昼"]},{"date":"2026-12-12","shifts":["昼"]},{"date":"2026-12-14","shifts":["昼"]}]},
  {"source":{"id":"2127834976431538653","url":"https://x.com/mochi1_zettai/status/2127834976431538653","name":"もち","authorId":"2092131432810569728","authorScreenName":"mochi1_zettai","createdAt":"2026-12-01T18:39:26.300Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:18:48.683681Z","bodySha256":"9a43456523d48fe9b488ba4805befda19cf3186a1a69f65289884a96ea34e63e","imageSha256":["0a939ad7d68309d4407ebf4c9577594b90d71d0ec8dab0ab652c670d14691381"]}},"days":[{"date":"2026-12-01","shifts":["夜"],"explicitStart":"17:30","explicitEnd":"22:00"},{"date":"2026-12-07","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-14","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]},
  {"source":{"id":"2126494981712150964","url":"https://x.com/noa1_zettai/status/2126494981712150964","name":"のあ","authorId":"2111000524955025408","authorScreenName":"noa1_zettai","createdAt":"2026-11-28T01:54:46.663Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:33:54.090622Z","bodySha256":"17410ebd9bbc3ccde0eeef13c376167fefc0d2413a5bf7c27477ad27930932f1","imageSha256":["caefd4a0bbd1a1e2d18a906a8654c666f455d41560a224f6388d260c22e2c008"]}},"days":[{"date":"2026-12-06","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-11","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-12","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-13","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"}]},
  {"source":{"id":"2127960026056982912","url":"https://x.com/mirai1_zettai/status/2127960026056982912","name":"みらい","authorId":"2111702831665459200","authorScreenName":"mirai1_zettai","createdAt":"2026-12-02T02:56:20.454Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:33:54.090622Z","bodySha256":"498c6af3a19fac71c729169076dd535c46668287cdc4500622e05af4a47c4383","imageSha256":[]}},"days":[{"date":"2026-12-03","shifts":["昼"]},{"date":"2026-12-04","shifts":["昼"]},{"date":"2026-12-05","shifts":["昼"]},{"date":"2026-12-08","shifts":["昼"]},{"date":"2026-12-10","shifts":["昼"]},{"date":"2026-12-12","shifts":["昼"]},{"date":"2026-12-15","shifts":["昼"]}]},
  {"source":{"id":"2126338844668940336","url":"https://x.com/rima1_zettai/status/2126338844668940336","name":"りま","authorId":"2121543189316489216","authorScreenName":"rima1_zettai","createdAt":"2026-11-27T15:34:20.691Z","sourceKind":"half-month-schedule","period":{"from":"2026-12-01","to":"2026-12-15"},"confirmation":{"method":"source-confirmed","reviewedAt":"2026-12-04T16:33:54.090622Z","bodySha256":"6923e42ecf701ed422b428efc550363e66f089c45ed2498d68968da4870b34da","imageSha256":["04641b37f4c54aef9763a91369a9cb7e4e08fb52d6595659f91f560543a867d3","518d654a4fc13bfcc13f474b900f331d87dc180678e852e6314ec9bc9a19a0df"]}},"days":[{"date":"2026-12-01","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-03","shifts":["昼","夜"],"explicitStart":"12:00","explicitEnd":"22:00"},{"date":"2026-12-04","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-08","shifts":["夜"],"explicitStart":"17:00","explicitEnd":"22:00"},{"date":"2026-12-11","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-13","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"},{"date":"2026-12-14","shifts":["昼"],"explicitStart":"12:00","explicitEnd":"17:00"}]}
];

{
  const data = window.SCHEDULE_DATA;
  data.lastUpdated = "2026年12月5日 原典確認分（12月前半19名）";
  const sourceFields = ["id", "url", "name", "authorId", "authorScreenName", "createdAt", "sourceKind"];
  const qualifierBoundary = { long: ["昼", "end"], early: ["夜", "start"], late: ["夜", "start"] };
  for (const plan of data.sourceConfirmedPlans) {
    const source = Object.fromEntries(sourceFields.map((key) => [key, plan.source[key]]));
    for (const day of plan.days) {
      const schedule = data.schedule[day.date] ??= { "昼": [], "夜": [] };
      for (const shift of day.shifts) {
        const entries = schedule[shift];
        let entry = entries.find((item) => item.name === source.name);
        if (!entry) {
          entry = { name: source.name };
          entries.push(entry);
        }
        entry.halfMonthSources ??= [];
        if (!entry.halfMonthSources.some((item) => item.id === source.id)) {
          entry.halfMonthSources.push(plan.source);
        }
        const facts = [];
        for (const boundary of ["start", "end"]) {
          const edge = boundary === "start" ? day.shifts[0] : day.shifts[day.shifts.length - 1];
          const explicitTime = shift === edge ? day[boundary === "start" ? "explicitStart" : "explicitEnd"] : null;
          const qualifier = qualifierBoundary[day.qualifier]?.[0] === shift &&
            qualifierBoundary[day.qualifier]?.[1] === boundary ? day.qualifier : null;
          if (explicitTime || qualifier) facts.push({
            serviceDate: day.date, shift, boundary, status: "set",
            qualifier, explicitTime: explicitTime ?? null, source
          });
        }
        if (facts.length) {
          entry.workTiming ??= { schemaVersion: 1, facts: [] };
          for (const fact of facts) {
            if (!entry.workTiming.facts.some((old) => old.source.id === source.id &&
                old.serviceDate === fact.serviceDate && old.shift === shift && old.boundary === fact.boundary)) {
              entry.workTiming.facts.push(fact);
            }
          }
        }
        // Members added after the legacy roster (registered in members.json) follow it.
        const rank = (name) => { const index = data.roster.indexOf(name); return index < 0 ? data.roster.length : index; };
        entries.sort((a, b) => rank(a.name) - rank(b.name));
      }
    }
  }
}
