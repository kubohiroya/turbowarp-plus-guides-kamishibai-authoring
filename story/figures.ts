import type {Figure} from '../scripts/visual.ts';

export const figures = {
  "plan": {title: "二つの場面の役割", type: "flow",
    cards: [["昼の場面", "greet で案内を読む"], ["夜の場面", "find で星の絵を見る"], ["もう一度", "緑の旗で初めから再生"]]},
  "scene": {title: "実行される順序", type: "flow",
    cards: [["昼の背景", "最初に舞台を変える"], ["案内役を表示", "話す人が登場"], ["セリフを表示", "読む時間を取る"]]},
  "assets": {title: "名前から画像へ", type: "flow",
    cards: [["背景の指定", "「昼」の名前"], ["ステージの背景", "同じ名前の画像"], ["再生結果", "どこで切り替わるか確認"]]},
  "navigate": {title: "選ぶと場面が切り替わる", type: "flow",
    cards: [["昼の場面", "「シーン find へ移る」"], ["夜の場面", "夜の背景とセリフ"], ["初めから見る", "緑の旗を押す"]]},
  "guide": {title: "どこに案内を出す？", type: "compare",
    cards: [["作品のステージ", "背景・役者・セリフ"], ["Editor の Guide", "作品の検索欄を指す"], ["続き", "案内先を操作して舞台へ"]]},
  "finish": {title: "渡す SB3 を確認する", type: "flow",
    cards: [["編集した作品", "動きとセリフを確認"], ["SB3 を保存", "渡すファイルを選ぶ"], ["開き直す", "変えたセリフと背景を確認"]]},
} satisfies Record<string, Figure>;
