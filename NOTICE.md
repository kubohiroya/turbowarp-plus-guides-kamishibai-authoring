# 素材とライセンス

Copyright 2026 Hiroya Kubo

台本、練習、生成スクリプトと素材は [MPL-2.0](LICENSE.MPL-2.0) の条件で管理します。プラとモコの原画は同シリーズの教材から引き継ぎ、AI画像生成の支援を用いて制作した [生成記録](story/asset-generation.json) を保持しています。台本と制作支援コードにもAI支援を使用しました。

SB3は公式 [Kamishibai App 4.0.115](https://github.com/kubohiroya/turbowarp-kamishibai-app/releases/tag/v4.0.115) を基に生成し、同梱物の告知を保持します。Guideの実装は [Editor Guideパッケージ](https://github.com/kubohiroya/turbowarp-plus-editor-guide) が持ちます。

会話版の練習スプライトと星のSVGは、このリポジトリの生成スクリプトから生成します。プラ・モコは既存の同梱画像を使用し、各素材の出典記録を保持します。会話版の画面・状態管理・案内は独立したEditor Guideパッケージが担当し、AppベースSB3は従来の紙芝居版と指定されたスターターに使用します。

教材で使うプラとモコの絵は、原画のPNGをパスだけのSVGに変換したものです（AI支援を使用）。会話用のSB3には原画のPNGを使っています。原画と同じ条件で利用できます。

## ブロック台本編

第12単元のポーズ認識モデルと見本の絵は [TurboWarp 紙芝居サンプルの浦島太郎](https://github.com/kubohiroya/turbowarp-kamishibai-samples/tree/eb85234a2bbb6f0ef091c5ffda9fa2ad2b27de47/stories/urashima) から使用しました。[配布元のライセンス表示](https://github.com/kubohiroya/turbowarp-kamishibai-samples/blob/eb85234a2bbb6f0ef091c5ffda9fa2ad2b27de47/stories/urashima/LICENSES.md) に従い、いずれも [MPL-2.0](LICENSE.MPL-2.0) で提供します。

- `pose-models/3and4` の3ファイルを [exercises/blocks/dance](exercises/blocks/dance) に収録し、カメラ版の `pose.sb3` に同梱しています。
- `assets/images/d2823262fff990e461b9949e365d69e7.png` と `6e5100ae8618327d33dd25283b9538f5.png` を `docs/blocks/dance1.png`、`dance2.png` として使用しています。

各単元のブロック図は、本講座の練習作品を TurboWarp Plus Editor で表示した画面です。

第19単元の Walk と Bell は、本講座用に [生成スクリプト](scripts/practice-assets.ts) で合成した音です。第20単元の [星](exercises/blocks/gold.svg) は入門編の夜空の星をもとに作成しました。第22単元の表情には同梱の `moko-surprise.svg` と `moko-celebrate.svg` を使っています。
