// SPDX-License-Identifier: MPL-2.0
import {SpriteBuilder, block, wait} from '@kubohiroya/turbowarp-plus-guides-template/src/talk-sprite-builder.mjs';
export function createPractice(unit: string, title: string) {
    const b = new SpriteBuilder('kamishibai-authoring-' + unit, title);
    b.variable('場面', 'greet'); b.variable('案内結果', '未実行');
    const scene = b.procedure('場面を見せる', ['名前', 'セリフ'], ['greet', 'こんにちは'], [b.set('場面', b.argument('名前')), b.say(b.argument('セリフ'))], 526, 40);
    b.stack([b.key('g'), block('looks_show'), scene('greet', 'こんにちは。次の場面で星を探そう。')]);
    b.stack([b.key('h'), scene('find', '星を見つけましたね。Gのかたまりで最初へ戻れますよ。')], 30, 260);
    b.stack([b.key('a'), b.set('案内結果', block('kubohiroyaeditorguide_showAndWait', {TARGET: 'project.search',
        MESSAGE: 'エディタ上部の作品全体からのキーワード検索欄をクリックしてください。', ACTION: 'click'})), b.say(b.read('案内結果'))], 30, 436);
    b.note('GとHは場面・セリフ・戻り方を試す標準ブロックの実行例です。Aは実際のGuideブロックです。星の紙芝居は、講座一覧の「練習作品を開く」から別のタブで作ります。',
        {x: 30, y: 648, width: 834, height: 133});
    return {target: b.target, check: {key: 'g', variables: {'場面': 'greet', '案内結果': '未実行'}}};
}
