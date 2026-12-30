# アキバ絶対領域 お給仕カレンダー

<https://agurakakenai.github.io/akibazettai-schedule-calendar/>

アキバ絶対領域のお給仕予定と実績を、公開されている X の投稿から集めて見せる非公式カレンダーです。

## しくみ

```
Yahoo!リアルタイム検索・X・公式サイト
  → collector/   新しい投稿だけ読む（標準ライブラリだけの Python）
  → data/        1投稿1事実の行。投稿の本文は残さない
  → _site/       月ごとの JSON と画面（web/）
```

| ファイル | 役目 |
|---|---|
| `collector/sources.py` | 取ってくる |
| `collector/read.py` | 投稿を事実に直す（公式の出勤投稿は規則で、本人の投稿と予定表は AI で） |
| `collector/merge.py` | 食い違う事実から1つに決めて、公開用の JSON を作る |
| `collector/main.py` | 上をつないで1回ぶん動かす |

どれを採るかは `merge.py` の `resolve()` だけで決まります。手で直した行 → 当日の公式・本人のうち新しいほう → 半月予定、の順です。

`.github/workflows/update.yml` が定期的に、収集・保存・公開をまとめて行います。

## 手で直す

- 予定: `data/facts/YYYY-MM.json` に `"source": "manual"` の行を足す。ほかのどの情報よりも優先される。
- 名簿: `data/members.json`。卒業は `"left": "YYYY-MM-DD"`。

## 動かす

```sh
python3 -m unittest discover -s tests -t .
python3 -m collector.merge && python3 -m http.server -d _site
python3 -m collector.main --dry-run   # AZURE_OPENAI_ENDPOINT と AZURE_OPENAI_API_KEY が要る
```

## 守ること

- AI は1回の実行で25回、月1,500回まで（`collector/main.py`）。
- 403・429 を返した相手には、言われた時間が過ぎるまで近づかない。
- 投稿の本文や鍵を、保存もログ出力もしない。
