# プラとモコの紙芝居制作講座

## 会話版の6単元

[講座一覧](docs/talk-lessons/index.html)から各単元を開きます。タイトルと「とびだすガイド」のチェックボックス、概要、動機・機能・使い方・補足、会話履歴、前・次ボタンは、Editor Guideの共通画面を使います。矢印キーでの移動、会話のスクロール、実際のエディタ上の案内も共通です。

「とびだすガイド」をオンにすると、現在の作品へ練習スプライトとプラ・モコを追加し、練習スプライトを選びます。オフにしてもコードと編集は残ります。元の作品を保存してから試してください。各単元の初期コードは独立しており、別単元の編集を自動では引き継ぎません。会話の進行は操作の成功判定ではありません。

この会話版は未公開のEditor Guide実装候補と組み合わせて検証しています。既存の公開版0.2.1だけでは新しい講座画面は使えません。公開先URLでの利用は、共通UIの対応版と教材の公開後に可能になります。ローカル検証では講座一覧へ `?editor=http://127.0.0.1:8613/editor.html` を指定します。

- 台本と追加手順: [story/talk-lessons.json](story/talk-lessons.json)
- 既存の解説・確認問題: [story/lesson.ts](story/lesson.ts)
- 実際の練習スプライト: [exercises/talk/practice.ts](exercises/talk/practice.ts)
- 詳しい操作と確認事項: [docs/index.html](docs/index.html#talk-lessons)
- 今回の検証記録: [verification/talk-lessons-20261213.json](verification/talk-lessons-20261213.json)
- 作業範囲・依存・受け入れ条件: [Intro #5](https://github.com/kubohiroya/turbowarp-plus-guides-intro/issues/5#issuecomment-7661821655)

```sh
npm ci --ignore-scripts
npm run build:talk
npm run check:talk
```

生成物のハッシュ、全6単元の構成、リンク、案内先、スプライト内の参照を検査します。実際のEditorでの読み込み・選択・表示・練習結果は、Guideパッケージのヘッドレス統合テストで別に確認します。古い紙芝居SB3も再生成する場合だけ、下記のApp準備と全体buildを使います。

切り戻しは、講座の台本・練習コード・生成物を直前版へ揃えて戻します。画面の案内だけを止める場合はチェックを外します。既存作品全体を置き換えないため、練習用に追加したスプライトを消すか残すかは利用者が選べます。

## 従来の紙芝居版

短い案内を題材に、場面・役者・セリフ・遷移を組み立てます。台本ブロックと素材がそろったスターターを TurboWarp Plus Editor で開いて編集・再生し、紙芝居のステージに出す演出と、Editor 上に出す Guide を選び分けます。

- [機能ガイドと各単元の練習](docs/index.html)
- [紙芝居作品の SB3](docs/work/kamishibai-authoring-4.0.sb3)
- [練習用スターターの SB3](docs/work/starter-4.0.sb3)
- [読み進め方の検証](verification/reader-pacing.json)
- [App 4.0.39 とブロック編集への移行の検証](verification/app-4.0.39.json)

## 再生

[TurboWarp Plus Editor](https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja) で SB3 を開き、拡張の内容を確認して有効にします。ステージが閉じている場合は、実行画面の表示メニューから「引出しで表示」を選びます。 緑の旗を押すと単元メニューが開きます。▼が点滅している間はステージをクリックするかSpaceを押して、文章やセリフを一つずつ進めます。A・Bのボタンで確認問題に答えます。
Guide が出たら案内された検索欄をクリックします。案内を省略するには、ステージの余白をクリックして X を押します。

2シーンのスターターは [docs/work/starter-4.0.sb3](docs/work/starter-4.0.sb3) です。Plus Editor で開き、台本ブロックと背景の絵を編集します。

## 再生成

Node.js 24 以上を使用します。紙芝居 App v4.0.39 の SB3 を GitHub Release から取得し、サイズとハッシュを検証します。SB3 を保存し直すときは、先に元のファイルを保管してください。

```sh
npm ci --ignore-scripts
npm run prepare:app
npm run build
npm run preview
```

章の原稿は [story/lesson.ts](story/lesson.ts) にあります。紙芝居の YAML と SVG はビルドで生成します。本文や練習を変更したときは [ガイド](docs/index.html) にも反映します。

ライセンスと素材の出所は [NOTICE.md](NOTICE.md) を参照してください。

## 練習用スターター

[スターターの編集手順](exercises/starter/README.md) に沿って、Plus Editor でセリフのブロックと背景の絵を変えます。教材の作者は `npm run build:starter` で、6単元の本編を再生成せずにスターターを作り直せます。
