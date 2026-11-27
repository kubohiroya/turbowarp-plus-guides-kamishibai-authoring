# 2シーンの紙芝居を作る

「星を見つけよう」という短い練習です。編集とビルドはリポジトリのルートから行います。

1. `npm ci --ignore-scripts` と `npm run prepare:app` を実行します。
2. `exercises/starter/starter.k4.yml` の `greet` にある `Pura.say` の `text` を自分の一文に変えます。読み切れるように `seconds` も調整できます。
3. `exercises/starter/assets/night.svg` の星の塗り色を変えます。例えば `#ffcf72` を `#f4a6dc` にすると薄いピンクになります。
4. `npm run build:starter` を実行します。出力 `.tmp/starter.sb3` を TurboWarp Plus Editor で開き、必要な拡張の内容を確認して有効にします。
5. 緑の旗を押します。昼の背景で変更したセリフが流れ、夜の背景になると新しい色の星が出ます。Space を押すと次のアクションへ進み、緑の旗で初めから再生できます。

`greet` と `find` は場面 ID です。 `goto: find` は、先に `greet` を表示した後に `find` へ進む指定です。 `assets` の `Night` は背景、 `PuraIdle` は `Pura` のコスチュームです。Guide が必要な案内の例は本編の第5単元で試せます。
