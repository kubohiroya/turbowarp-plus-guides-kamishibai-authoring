# 2シーンの紙芝居を作る

「星を見つけよう」という短い練習です。スターターの SB3 を TurboWarp Plus Editor で開き、台本ブロックと背景の絵を編集します。YAML を書いたり、コマンドでビルドしたりする必要はありません。

1. [練習用スターター](../../docs/work/starter-4.0.sb3)をダウンロードし、[TurboWarp Plus Editor](https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja) で開きます。拡張の確認画面が出たら、内容を確認して有効にします。
2. 右下の「ステージ」を選び、「コード」を開きます。タイトル用の2本のスクリプトの下に、「紙芝居 4.0」から始まる台本ブロックがあります。
3. シーン `greet` の「登場人物 Pura が … と 5 秒言う」ブロックで、文を自分の一文に変えます。読み切れるように秒数も変えられます。
4. 「背景」タブで `Night` を選び、星の色を変えます。例えば塗りつぶしで薄いピンクにします。
5. 緑の旗を押し、タイトルの「紙芝居を始める」を押します。昼の背景で変更したセリフが流れ、夜の背景になると新しい色の星が出ます。Space を押すと次のアクションへ進み、緑の旗で初めから再生できます。
6. 「ファイル」→「プロジェクトを保存」で SB3 に保存し、開き直して変更が残っているか確かめます。

`greet` と `find` はシーンの名前です。「シーン find へ移る」ブロックは、`greet` を見せた後に `find` へ進む指定です。`Day` と `Night` はステージの背景、`PuraIdle` は `Pura` のコスチュームの名前で、台本ブロックはこの名前で絵を指します。Guide が必要な案内の例は本編の第5単元で試せます。

## スターターを作り直す（教材の作者向け）

スターターの元は [starter.k4.yml](starter.k4.yml) と [assets](assets) の絵です。リポジトリのルートで次を実行すると、`docs/work/starter-4.0.sb3` を作り直します。

```sh
npm ci --ignore-scripts
npm run prepare:app
npm run build:starter
```

背景と Pura の絵は Scratch の背景・コスチュームとして SB3 に入り、台本は `backdrop`・`costume:Pura` の形でその名前を指します。
