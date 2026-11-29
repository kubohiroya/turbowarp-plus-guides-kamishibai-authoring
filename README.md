# プラとモコの紙芝居制作講座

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
