// SPDX-License-Identifier: MPL-2.0
// The chat view refuses SVG images and external references, so the actors are paths traced from the PNG expressions.
// Pictures shown inside Pura and Moko's conversation. The chat column is narrow, so keep labels at 17px or larger.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

type Mood = 'explain' | 'think' | 'celebrate' | 'surprise';
const ink = '#263454', purple = '#6a45a8', blue = '#2f74c0', teal = '#1d7f74', orange = '#a86400', red = '#c0392b';
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const t = (s: string, x: number, y: number, size = 18, fill = ink, anchor = 'middle', weight = 700) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
const card = (x: number, y: number, w: number, h: number, stroke = '#c3cfe4', fill = '#fff', dash = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"${dash && ` stroke-dasharray="${dash}"`}/>`;
/** A command, coloured like the block it stands for. */
const block = (s: string, x: number, y: number, w: number, fill = teal, size = 17) =>
    `<rect x="${x}" y="${y}" width="${w}" height="34" rx="7" fill="${fill}"/>` + t(s, x + w / 2, y + 23, size, '#fff');
const arrow = (x1: number, y1: number, x2: number, y2: number, color = '#5755c2') => {
    const a = Math.atan2(y2 - y1, x2 - x1), p = (d: number) => `${(x2 - 11 * Math.cos(a + d)).toFixed(1)} ${(y2 - 11 * Math.sin(a + d)).toFixed(1)}`;
    return `<path d="M${x1} ${y1}L${x2} ${y2}M${p(0.55)}L${x2} ${y2}L${p(-0.55)}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
};
const star = (x: number, y: number, r: number, opacity = 1) => `<path d="M${Array.from({length: 10}, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r;
    return (x + d * Math.cos(a)).toFixed(1) + ' ' + (y + d * Math.sin(a)).toFixed(1);
}).join('L')}Z" fill="#ffcf5c" stroke="#a87400" stroke-width="1.5" opacity="${opacity}"/>`;
const badge = (n: string | number, x: number, y: number, fill = purple) =>
    `<circle cx="${x}" cy="${y}" r="13" fill="${fill}"/>` + t(String(n), x, y + 6, 17, '#fff');
/** A small stage, 4:3. Day has the sun and night has the star, as in the exercise. */
const stage = (x: number, y: number, w: number, night = false) => {
    const h = w * 0.75, r = w / 12;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${night ? '#21345c' : '#cdeffa'}"/>` +
        `<path d="M${x} ${y + h * .82}Q${x + w / 2} ${y + h * .55} ${x + w} ${y + h * .82}V${y + h - 8}q0 8-8 8H${x + 8}q-8 0-8-8Z" fill="${night ? '#285a5a' : '#9fd8a4'}"/>` +
        (night ? star(x + w * .82, y + h * .2, r) : `<circle cx="${x + w * .84}" cy="${y + h * .2}" r="${r * .8}" fill="#ffc53d"/>`);
};
const say = (s: string, x: number, y: number, w: number, tail: number, size = 17) =>
    `<path d="M${tail - 7} ${y + 32}l3 15 13-15Z" fill="#fff8df" stroke="#8b7440" stroke-width="2"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="34" rx="12" fill="#fff8df" stroke="#8b7440" stroke-width="2"/>` +
    `<path d="M${tail - 4} ${y + 33}h11" stroke="#fff8df" stroke-width="4"/>` + t(s, x + w / 2, y + 23, size);
const box = (name: string, value: string, x: number, y: number, w = 96) =>
    `<path d="M${x} ${y + 18}l-14-14M${x + w} ${y + 18}l14-14" stroke="${orange}" stroke-width="5" stroke-linecap="round"/>` +
    `<rect x="${x}" y="${y + 16}" width="${w}" height="66" rx="6" fill="#ffe3b0" stroke="${orange}" stroke-width="3"/>` +
    t(value, x + w / 2, y + 60, 30) + t(name, x + w / 2, y + 104, 18, orange);
const page = (x: number, y: number, w: number, h: number, title: string, color = purple) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="${color}" stroke-width="3"/>` +
    `<path d="M${x} ${y + 32}v-22q0-10 10-10h${w - 20}q10 0 10 10v22Z" fill="${color}"/>` + t(title, x + w / 2, y + 23, 17, '#fff');

type Kit = {pura: Actor; moko: Actor};
type Actor = (x: number, y: number, h: number, mood?: Mood) => string;
type Picture = {title: string; alt: string; draw: (kit: Kit) => string};

export const lessonPictures: Record<string, Picture> = {
    plan: {title: '紙芝居は場面の絵を順番に見せる', alt: '昼の場面でプラが右上を見てくださいねと話し、次の夜の場面で星が見つかる。',
        draw: ({pura}) => t('昼　greet', 118, 96, 20, blue) + stage(18, 110, 200) + pura(28, 198, 58) + say('右上を見てくださいね', 24, 154, 188, 70) +
            arrow(222, 185, 256, 185) + t('夜　find', 362, 96, 20, purple) + stage(262, 110, 200, true) + pura(272, 198, 58, 'celebrate') + say('見つけた！', 296, 152, 100, 314) +
            t('ヒントを出す', 118, 298, 20) + t('答えを見せる', 362, 298, 20) + t('一つの場面を「シーン」と呼ぶ', 240, 336, 18, purple)},
    screen: {title: '会話を聞いて、練習作品で作る', alt: 'パソコンの画面の図。広いところがブロックを動かす練習作品、横の細いところがプラとモコの会話。',
        draw: ({pura, moko}) => card(18, 84, 286, 184, blue) + t('練習作品', 161, 112, 22, blue) + block('シーン greet', 32, 126, 130, purple) + block('背景を昼に', 46, 164, 116, blue) +
            block('プラが話す', 46, 202, 116) + stage(176, 126, 116) + pura(182, 176, 36) +
            card(316, 84, 146, 184, teal, '#e3f5ee') + t('会話', 389, 112, 22, teal) + moko(326, 128, 56) + pura(396, 194, 56, 'celebrate') +
            t('自分で作るところ', 161, 298, 20, blue) + t('お話を聞くところ', 389, 298, 17, teal) + t('緑の旗と赤い停止ボタンは、練習作品を動かす', 240, 336, 18, purple)},
    scene: {title: '台本は上から順番に動く', alt: '背景、登場、セリフの順に三つのブロックが並び、右の舞台でプラが話している。',
        draw: ({pura}) => badge(1, 30, 127, blue) + block('背景を昼にする', 50, 110, 170, blue) + arrow(135, 148, 135, 172) +
            badge(2, 30, 195, teal) + block('プラが登場する', 50, 178, 170) + arrow(135, 216, 135, 240) +
            badge(3, 30, 263, teal) + block('プラが話す', 50, 246, 170) + stage(240, 110, 222) + pura(252, 206, 68) + say('右上を見てくださいね', 262, 160, 188, 300) +
            t('舞台 → 役者 → 言葉', 351, 306, 18) + t('先に役者を出してから話してもらおう', 240, 340, 18, purple)},
    assets: {title: '名前が同じ絵が出てくる', alt: '背景をNightにするブロックが、Nightという名札の付いた夜の絵につながる。',
        draw: ({moko}) => t('台本', 115, 100, 18, purple) + block('背景を Night にする', 18, 112, 194, blue) + arrow(218, 129, 262, 150) +
            stage(270, 112, 190, true) + `<rect x="315" y="262" width="100" height="32" rx="8" fill="#fff" stroke="${blue}" stroke-width="3"/>` + t('Night', 365, 285, 20, blue) +
            moko(20, 180, 110) + say('星の色を変えたよ', 80, 160, 150, 98) + t('名前はそのまま、絵だけ描き直せる', 240, 338, 19, purple)},
    navigate: {title: '「へ移る」で次の場面へ', alt: '昼の台本の最後にシーンfindへ移るブロックがあり、夜の台本へ矢印が伸びる。',
        draw: ({pura}) => page(18, 92, 204, 150, 'シーン greet（昼）') + block('ヒントを話す', 34, 136, 172) + block('find へ移る', 34, 186, 172, orange) +
            arrow(212, 203, 262, 140, orange) + page(266, 92, 196, 150, 'シーン find（夜）') + block('背景を夜にする', 280, 136, 168, blue) + block('答えを話す', 280, 186, 168) +
            stage(150, 254, 80) + arrow(236, 284, 256, 284) + stage(262, 254, 80, true) + pura(154, 282, 28) + pura(266, 282, 28, 'celebrate') +
            t('昼のあと', 142, 292, 17, blue, 'end') + t('夜になる', 350, 292, 17, purple, 'start') + t('移る先の名前と、シーンの名前を同じにする', 240, 344, 18, purple)},
    guide: {title: '案内できる場所は二つある', alt: '左は作品のステージで話すプラ、右はエディターの検索欄を囲む案内。',
        draw: ({pura, moko}) => t('作品の中', 118, 98, 20, blue) + stage(18, 110, 200) + pura(30, 196, 60) + say('空を見てくださいね', 30, 153, 172, 74) +
            t('エディターの画面', 362, 98, 20, purple) + card(262, 110, 200, 150) + `<rect x="262" y="110" width="200" height="40" rx="10" fill="#dfe8fb"/>` +
            `<rect x="288" y="118" width="148" height="25" rx="12" fill="#fff" stroke="${red}" stroke-width="4"/>` + t('検索', 362, 137, 17) + arrow(362, 182, 362, 152, red) + moko(322, 186, 70) +
            t('お話の案内', 118, 294, 19) + t('ボタンの場所の案内', 362, 294, 19) + t('どこを見てほしいかで使い分ける', 240, 338, 19, purple)},
    finish: {title: '保存して、開き直して確かめる', alt: '作品をSB3ファイルに保存し、開き直して緑の旗で再生する三つの手順。',
        draw: ({pura}) => badge(1, 82, 102) + stage(18, 122, 128) + pura(26, 170, 42) + t('作品を作る', 82, 248, 19) + arrow(152, 170, 176, 170) +
            badge(2, 240, 102) + `<path d="M196 122h62l26 26v72h-88Z" fill="#fff" stroke="${purple}" stroke-width="4"/><path d="M258 122v26h26" fill="none" stroke="${purple}" stroke-width="4"/>` + t('SB3', 240, 195, 26, purple) + t('保存する', 240, 248, 19) + arrow(294, 170, 326, 170) +
            badge(3, 398, 102) + stage(334, 122, 128, true) + `<path d="M382 145v50M382 147q14-8 30 0v24q-16-8-30 0" fill="#4cbf56" stroke="#287a30" stroke-width="4"/>` + t('開いて再生', 398, 248, 19) +
            t('絵・台本・セリフが一つのファイルに入る', 240, 300, 19) + t('渡す前に、最後まで見てみよう', 240, 336, 19, purple)}
};

export const blockPictures: Record<string, Picture> = {
    include: {title: '設定は置くだけ、台本は名前で取り込む', alt: '上の「紙芝居の設定」は置くだけで作品全体に効く。下の昼の台本は、night.k4.ymlという名前で夜の台本を取り込む。',
        draw: ({moko}) => page(18, 78, 208, 118, '紙芝居の設定') + t('登場人物　表紙', 122, 138, 18) + t('終わりのカード', 122, 170, 18) +
            moko(392, 84, 74, 'explain') + t('置いておくだけで', 310, 130, 17, purple) + t('作品全体に効く', 310, 156, 17, purple) +
            page(18, 208, 208, 104, '昼の台本') + t('ブロックを取り込む', 122, 262, 16) + block('night.k4.yml', 34, 270, 176, purple) +
            page(266, 208, 196, 104, 'night.k4.yml', blue) + block('夜のお話', 282, 262, 164, blue) + arrow(262, 279, 216, 279) + t('分けた台本は、同じ名前で取り込む', 240, 342, 18, purple)},
    'include-palette': {title: '「台本の骨組み」から出す', alt: 'ブロックの一覧で「Kamishibai DSL 4.0」「紙芝居」「台本の骨組み」の順に押し、一番上の「紙芝居」を下の空いた所へ運ぶ。',
        draw: ({moko}) => card(14, 82, 176, 40, blue) + t('Kamishibai DSL 4.0', 102, 108, 17, blue) + arrow(194, 102, 212, 102) + card(218, 82, 84, 40, blue) + t('紙芝居', 260, 108, 17, blue) + arrow(306, 102, 324, 102) + card(330, 82, 136, 40, purple, '#f3eefb') + t('台本の骨組み', 398, 108, 18, purple) +
            card(246, 134, 220, 128) + block('紙芝居　4.0', 258, 142, 140, purple) + block('紙芝居の設定', 258, 182, 140, purple) + block('シーン', 258, 222, 140, purple) + `<rect x="252" y="138" width="152" height="42" rx="9" fill="none" stroke="#e5243b" stroke-width="4"/>` +
            moko(150, 146, 78, 'explain') + `<rect x="24" y="254" width="188" height="48" rx="9" fill="none" stroke="${purple}" stroke-width="3" stroke-dasharray="7 6"/>` + block('紙芝居　4.0', 48, 261, 140, purple) + arrow(250, 164, 204, 246, red) +
            t('夜の台本より下の、何もない所に置こう', 240, 338, 19, purple)},
    macro: {title: '手順に名前を付けて、何度も使う', alt: '登場と話すを一つのまとまりcallにし、昼と夜で違う言葉を渡して使う。',
        draw: ({pura}) => card(90, 88, 300, 66, orange, '#fff3dc') + t('命令のまとまり call', 240, 110, 18, orange) + block('登場する', 104, 116, 120) + block('［言葉］を話す', 234, 116, 144) +
            arrow(170, 158, 120, 186) + arrow(310, 158, 360, 186) + stage(38, 190, 160) + pura(44, 262, 46) + say('空を見てくださいね！', 42, 224, 152, 76, 13) +
            stage(282, 190, 160, true) + pura(288, 262, 46, 'celebrate') + say('星が光りましたよ', 288, 226, 148, 320, 16) + t('渡す言葉だけを変えよう', 240, 342, 19, purple)},
    variable: {title: '変数は、数をしまっておく箱', alt: 'starsの箱の0に1を足すと1になり、プラが1点と話す。',
        draw: ({pura}) => box('stars', '0', 38, 110) + arrow(152, 165, 214, 165) + t('+1', 184, 150, 24, orange) + star(184, 200, 17) + box('stars', '1', 236, 110) +
            pura(346, 200, 110, 'celebrate') + say('1 点！', 368, 146, 86, 396) + t('最初は 0', 86, 252, 19) + t('見つけたら +1', 284, 252, 19) +
            t('話すときは、箱の中の今の数を読む', 210, 330, 19, purple)},
    repeat: {title: '枠の中だけを、3回くり返す', alt: '0にしてから枠の中を三回くり返し、枠の外で合計を一回話す。',
        draw: ({moko}) => block('stars を 0 にする', 20, 88, 210, orange) + `<path d="M20 134h300v32H46v78h274v30H20Z" fill="${orange}"/>` + t('3 回くりかえす', 150, 156, 18, '#fff') +
            block('1 増やす', 56, 170, 122, purple) + block('きらり！', 56, 206, 122) + [0, 1, 2].map(i => star(214 + i * 38, 200, 15) + t(`${i + 1}回`, 214 + i * 38, 235, 17)).join('') +
            block('合計を話す', 20, 288, 210) + moko(340, 186, 110, 'celebrate') + say('合計 3 点', 344, 140, 116, 392) + t('合計は枠の外だから1回だけ', 352, 330, 17, purple)},
    click: {title: '押した相手で、道が変わる', alt: 'プラを押すとすぐ夜へ、モコを押すとヒントを聞いてから夜へ進む。',
        draw: ({pura, moko}) => pura(18, 92, 84) + t('プラを押す', 64, 200, 18) + arrow(122, 134, 304, 160) + t('すぐに', 214, 130, 18, blue) +
            moko(18, 220, 84) + t('モコを押す', 64, 328, 18) + arrow(122, 262, 152, 262) + card(156, 230, 112, 62, teal, '#e6f6f0') + t('ヒント', 212, 256, 20, teal) + t('を聞く', 212, 280, 18, teal) + arrow(272, 252, 304, 226) +
            stage(310, 130, 150, true) + t('夜の場面', 385, 270, 20, purple) + t('最後は同じ場面に集まる', 372, 326, 17, purple)},
    pose: {title: 'ポーズが、進む合図になる', alt: 'カメラに映ったポーズをモデルが見分け、dance1とdance2の順にそろうと夜へ進む。',
        draw: () => {
            const person = (x: number, y: number, arms: string) => `<circle cx="${x}" cy="${y}" r="12" fill="${ink}"/><path d="M${x} ${y + 12}v36l-14 28m14-28 14 28M${arms}" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
            return card(18, 96, 132, 118) + person(84, 118, '58 112l4 26 22 4 24 8-6 12') + t('dance1', 84, 240, 19, purple) + card(174, 96, 132, 118) + person(240, 118, '206 100l34 40 40 2') + t('dance2', 240, 240, 19, purple) +
                arrow(152, 155, 172, 155) + arrow(308, 155, 330, 155) + stage(336, 110, 126, true) + t('夜へ進む', 399, 240, 19) +
                t('カメラの姿を「モデル」が見分ける', 240, 288, 19) + t('ポーズに付けた名前が「ラベル」', 240, 324, 19, purple);
        }},
    condition: {title: '条件に合うかで、セリフが変わる', alt: '星が3以上ならやった、3より少なければもう少しと話す分かれ道。',
        draw: ({pura}) => `<path d="M240 88l120 44-120 44-120-44Z" fill="#fff3dc" stroke="${orange}" stroke-width="3"/>` + t('星は3つ以上？', 240, 139, 19, orange) +
            arrow(160, 162, 120, 196) + t('はい', 112, 180, 19, teal) + arrow(320, 162, 360, 196) + t('いいえ', 372, 180, 19, red) +
            card(18, 202, 204, 108, teal) + star(48, 226, 13) + star(80, 226, 13) + star(112, 226, 13) + pura(24, 244, 60, 'celebrate') + say('やった！', 104, 250, 96, 118) +
            card(258, 202, 204, 108, red) + star(288, 226, 13) + star(320, 226, 13) + pura(264, 244, 60, 'think') + say('もう少し', 344, 250, 96, 358) + t('読むのは、どちらか片方だけ', 240, 342, 19, purple)},
    choice: {title: 'ボタンの言葉と、行き先は別', alt: '空を探すボタンはskyへ、丘を探すボタンはhillへ進み、最後は同じ場面に集まる。',
        draw: () => t('読む人に見える言葉', 112, 96, 17, teal) + t('行き先の名前', 316, 96, 17, purple) + block('空を探す', 28, 116, 168) + block('丘を探す', 28, 206, 168) +
            arrow(202, 133, 252, 133) + arrow(202, 223, 252, 223) + card(258, 106, 116, 54, purple) + t('sky', 316, 141, 24, purple) + card(258, 196, 116, 54, purple) + t('hill', 316, 231, 24, purple) +
            arrow(378, 134, 412, 164) + arrow(378, 222, 412, 192) + t('finish', 436, 184, 18, ink) + t('変えるのは左の言葉だけ', 240, 298, 20) + t('行き先の名前は、そのまま残そう', 240, 334, 19, purple)},
    memory: {title: '選んだ道を、箱に覚えておく', alt: '昼の選択をrouteの箱に入れ、同じ夜の場面を通ったあと、箱の中身で結末が分かれる。',
        draw: () => block('空', 20, 112, 70) + block('丘', 20, 166, 70) + t('昼に選ぶ', 55, 226, 17) + arrow(96, 130, 124, 144) + arrow(96, 184, 124, 170) + box('route', 'sky', 146, 100, 88) + arrow(252, 156, 270, 156) +
            stage(276, 112, 104, true) + t('同じ夜', 328, 214, 17) + arrow(384, 134, 404, 120) + arrow(384, 168, 404, 182) + block('空の星', 404, 100, 70, blue) + block('丘の星', 404, 170, 70, teal) + t('結末', 439, 226, 17) +
            t('夜になってから箱の中を見て、', 240, 282, 19) + t('どちらの結末に進むか決める', 240, 312, 19) + t('変数＋分かれ道', 240, 343, 18, purple)},
    list: {title: '一覧を、上から一つずつ読む', alt: '星の名前とヒントの組が上から並び、hintが今読む一組を指す。三つ目の組はあとから足せる。',
        draw: ({pura}) => [['一番星', '右上ですよ'], ['二番星', '丘の上'], ['＋ 三番星', '？']].map(([a, b], i) => card(94, 92 + i * 62, 214, 52, i ? '#c3cfe4' : orange, i ? '#fff' : '#fff3dc', i === 2 ? '7 6' : '') + (i < 2 ? star(116, 118 + i * 62, 11) : '') + t(a, 166, 125 + i * 62, 18) + t(b, 262, 125 + i * 62, 18, teal)).join('') +
            t('hint', 38, 114, 20, orange) + arrow(18, 128, 86, 128, orange) + arrow(50, 146, 50, 256, '#c79a4e') + pura(334, 176, 100) + say('一番星は…', 334, 116, 120, 382) +
            t('名前', 166, 294, 17) + t('ヒント', 262, 294, 17, teal) + t('組を足せば、話すブロックは同じでいい', 240, 336, 18, purple)},
    reader: {title: '読む人を待つ？　時間で進む？', alt: '左は三角の印が出てクリックで進み、右は2秒たつと自動で進む。',
        draw: ({pura}) => card(18, 86, 214, 194, teal) + t('大事な言葉', 125, 114, 19, teal) + say('夜空を見てくださいね ▼', 23, 130, 204, 80, 16) + pura(36, 188, 60) + `<path d="M160 192l4 46 11-10 9 19 10-5-9-18 15-2Z" fill="#fff" stroke="${ink}" stroke-width="3"/>` + t('クリックで進む', 125, 270, 18) +
            card(248, 86, 214, 194, blue) + t('短い言葉', 355, 114, 19, blue) + say('右上ですよ', 290, 130, 120, 312) + pura(266, 188, 60) + `<circle cx="408" cy="218" r="26" fill="#fff" stroke="${blue}" stroke-width="5"/><path d="M408 202v16l11 7" fill="none" stroke="${blue}" stroke-width="5" stroke-linecap="round"/>` + t('2秒で自動で進む', 355, 270, 18) +
            t('ゆっくり読んでほしい所で待つ', 240, 326, 20, purple)},
    move: {title: '動く→暗くする→夜を見せる', alt: 'プラが左下から丘の上へ移動し、画面が暗くなり、夜の背景が現れる。',
        draw: ({pura}) => stage(18, 92, 240) + pura(28, 196, 58) + pura(160, 140, 58, 'celebrate') + `<path d="M88 206L160 178" stroke="${red}" stroke-width="4" stroke-dasharray="8 7"/>` + arrow(148, 183, 162, 177, red) + t('-110, -65', 72, 268, 17) + t('60, -25', 200, 226, 17) +
            arrow(264, 180, 286, 180) + `<rect x="292" y="142" width="74" height="76" rx="8" fill="#10131f"/>` + t('暗くする', 329, 246, 17) + arrow(370, 180, 384, 180) + stage(388, 148, 84, true) + t('夜にする', 430, 246, 17) +
            t('x が大きいほど右、y が大きいほど上', 240, 306, 19) + t('暗いうちに背景を入れ替えよう', 240, 340, 19, purple)},
    sound: {title: '流れ続ける曲と、一度だけの音', alt: '下の段でBGMが流れ続け、上の段ではセリフ、ベル、次のセリフの順に進む。',
        draw: ({moko}) => t('お話', 18, 126, 18, teal, 'start') + block('どこでしょうか？', 70, 104, 134, teal, 16) + arrow(208, 121, 224, 121) + block('♪ Bell', 228, 104, 84, orange) + arrow(316, 121, 332, 121) + block('見つけた！', 336, 104, 126) +
            t('曲', 18, 196, 18, purple, 'start') + `<rect x="70" y="172" width="392" height="38" rx="8" fill="${purple}"/>` + t('♪　Walk（BGM）　♪　　♪　　♪', 266, 197, 18, '#fff') + `<path d="M228 144v26M312 144v26" stroke="${orange}" stroke-width="3" stroke-dasharray="5 5"/>` +
            moko(24, 232, 92, 'surprise') + t('ベルが鳴り終わるまで待ってから、', 304, 256, 19) + t('次の言葉を話す', 304, 284, 19) + t('BGM はその間も流れている', 304, 324, 19, purple)},
    sparkle: {title: '薄くして、戻すと、きらり', alt: '透明度0の星が90まで薄くなり、また0に戻る。これで点滅1回。',
        draw: () => `<rect x="18" y="90" width="444" height="146" rx="12" fill="#21345c"/>` + star(90, 152, 38) + star(240, 152, 38, .2) + star(390, 152, 38) + arrow(142, 152, 188, 152, '#fff') + arrow(292, 152, 338, 152, '#fff') +
            t('0', 90, 222, 22, '#fff') + t('90', 240, 222, 22, '#fff') + t('0', 390, 222, 22, '#fff') + t('はっきり', 90, 264, 19) + t('ほとんど見えない', 240, 264, 19) + t('はっきり', 390, 264, 19) +
            t('透明度 = どれだけ透けるか（0〜100）', 240, 304, 19) + t('ここまでで点滅が1回', 240, 338, 19, purple)},
    signal: {title: '合図を送って、終わるまで待つ', alt: '台本がjumpの合図を送り、モコが跳んで戻るまで、次の言葉を待つ。',
        draw: ({moko}) => page(18, 90, 214, 178, '台本') + block('モコ、お願い！', 32, 132, 186) + block('jump を送って待つ', 32, 176, 186, orange) + block('もどってきましたね！', 32, 220, 186) +
            arrow(236, 184, 294, 152, orange) + t('jump', 262, 146, 19, orange) + arrow(294, 244, 236, 222, teal) + t('できた！', 268, 268, 17, teal) + card(306, 90, 156, 178) + moko(336, 98, 84, 'celebrate') + `<path d="M384 236v-42M384 236l-9-10m9 10 9-10M384 192l-9 10m9-10 9 10" stroke="${teal}" stroke-width="4" fill="none" stroke-linecap="round"/>` + t('モコ', 440, 258, 17) +
            t('この合図を「メッセージ」と呼ぶ', 240, 304, 19) + t('待っている間、次の言葉は出ない', 240, 338, 19, purple)},
    'signal-relay': {title: '合図だけでつなぐと…', alt: 'プラ、モコ、背景がそれぞれ別のコードを持ち、合図の矢印があちこちに伸びる。',
        draw: ({pura, moko}) => page(18, 86, 136, 158, 'プラのコード', blue) + block('話す', 32, 126, 108) + block('次1 を送る', 32, 164, 108, orange) + block('次3 で話す', 32, 202, 108) +
            page(172, 86, 136, 158, 'モコのコード', teal) + block('次1 で話す', 186, 126, 108) + block('次2 を送る', 186, 202, 108, orange) + page(326, 86, 136, 158, '背景のコード') + block('次2 で夜に', 340, 126, 108, blue) + block('次3 を送る', 340, 202, 108, orange) +
            arrow(142, 181, 184, 143, red) + arrow(296, 219, 338, 143, red) + `<path d="M394 240V262H86" fill="none" stroke="${red}" stroke-width="4"/>` + arrow(86, 262, 86, 240, red) +
            moko(26, 272, 74, 'think') + pura(384, 272, 74, 'think') + t('お話の順番は？', 240, 296, 21, red) + t('3つのコードを行ったり来たり', 240, 328, 18)},
    'signal-script': {title: '台本なら、上から読むだけ', alt: '一つの台本に、プラが話す、モコが話す、夜にする、プラが話すが上から順に並ぶ。',
        draw: ({pura, moko}) => page(30, 86, 240, 224, '台本') + [['プラが話す', teal], ['モコが話す', teal], ['背景を夜にする', blue], ['プラが話す', teal]].map(([s, c], i) => badge(i + 1, 56, 145 + i * 44, c) + block(s, 78, 128 + i * 44, 176, c)).join('') +
            arrow(292, 130, 292, 296) + pura(326, 96, 78, 'celebrate') + moko(366, 178, 78, 'celebrate') + t('順番が', 386, 282, 19, purple) + t('ひと目で分かる', 386, 308, 19, purple) + t('セリフを足すときは、間にはさむだけ', 240, 342, 19)},
    'signal-roles': {title: '台本とメッセージは仲間', alt: '台本はお話の順番を決める監督、モコのコードは跳び方を知る役者で、合図が二つをつなぐ。',
        draw: ({pura, moko}) => card(18, 86, 180, 176, purple, '#f3eefb') + t('台本 = 監督', 108, 114, 20, purple) + pura(52, 122, 92) + t('お話の順番を決める', 108, 244, 17) +
            arrow(204, 160, 276, 160, orange) + t('jump！', 240, 144, 21, orange) + t('合図', 240, 192, 19, orange) + card(282, 86, 180, 176, teal, '#e6f6f0') + t('スプライト = 役者', 372, 114, 19, teal) + moko(320, 122, 92, 'celebrate') + t('跳び方を知っている', 372, 244, 17) +
            t('みんなが同時に動くゲームなら、', 240, 298, 19) + t('合図を中心に作るのも得意だよ', 240, 328, 19, purple)},
    faces: {title: '絵を着替えると、表情が変わる', alt: '驚いたモコの絵が2秒後に笑顔の絵に替わる。右では手前のモコが奥のプラに重なる。',
        draw: ({pura, moko}) => moko(16, 98, 92, 'surprise') + t('Wow', 66, 216, 20, purple) + arrow(120, 144, 152, 144) + t('2秒', 136, 128, 17) + moko(156, 98, 92, 'celebrate') + t('Happy', 206, 216, 20, purple) + t('同じ場所でコスチュームを替える', 142, 252, 17) +
            card(286, 88, 176, 176) + pura(290, 104, 86) + moko(350, 134, 86, 'explain') + t('奥 back', 326, 212, 17, blue) + t('手前 front', 400, 250, 17, teal) + t('重なったら、どちらを手前にするか決める', 240, 304, 18) + t('位置は変えなくていい', 240, 338, 19, purple)},
    ending: {title: '表紙で始まり、カードで終わる', alt: '表紙、お話、おしまいのカードの順に進み、また表紙に戻る。',
        draw: ({moko}) => card(18, 102, 124, 96, purple, '#f3eefb') + t('プラと', 80, 138, 19, purple) + t('星の丘', 80, 162, 19, purple) + `<rect x="50" y="172" width="60" height="16" rx="6" fill="${teal}"/>` + t('表紙', 80, 226, 20) + arrow(148, 150, 172, 150) +
            stage(178, 104, 124, true) + moko(186, 150, 42) + t('お話', 240, 226, 20) + arrow(308, 150, 332, 150) + card(338, 102, 124, 96, orange, '#fff3dc') + t('読んでくれて', 400, 144, 17, orange) + t('ありがとう', 400, 170, 17, orange) + t('終わりのカード', 400, 226, 17) +
            `<path d="M400 238V266H80" fill="none" stroke="#5755c2" stroke-width="4"/>` + arrow(80, 266, 80, 238) + t('もう一度読める', 240, 292, 20) + t('表紙とカードは「紙芝居の設定」で決める', 240, 334, 19, purple)},
    language: {title: '最初に、読む言葉を選ぶ', alt: '日本語とEnglishのボタンから、同じ夜の場面を選んだ言葉で読む。',
        draw: ({pura}) => block('日本語', 24, 136, 110) + block('English', 24, 236, 110, blue) + arrow(140, 153, 186, 153) + arrow(140, 253, 186, 253) +
            stage(194, 88, 142, true) + pura(198, 150, 42, 'celebrate') + say('星を見つけた！', 206, 114, 118, 226, 15) + stage(194, 204, 142, true) + pura(198, 266, 42, 'celebrate') + say('I found a star!', 206, 230, 118, 226, 15) +
            t('絵も場所も', 402, 168, 19) + t('同じ', 402, 194, 19) + t('言葉だけ', 402, 236, 19, purple) + t('書き分ける', 402, 262, 19, purple) + t('選んだほうだけを読む', 240, 342, 19)},
    finale: {title: 'きみの紙芝居の地図', alt: '表紙から昼へ進み、空か丘を選ぶと別の結末になり、終わりのカードから表紙へ戻る。',
        draw: ({pura, moko}) => block('表紙', 18, 156, 66, purple) + arrow(88, 173, 104, 173) + stage(108, 138, 92) + t('昼・読むまで待つ', 154, 230, 17) + arrow(204, 158, 234, 132) + arrow(204, 188, 234, 214) +
            card(238, 88, 128, 78, blue) + pura(242, 98, 56) + t('空', 334, 136, 22, blue) + card(238, 178, 128, 78, teal) + moko(242, 188, 56) + t('丘', 334, 226, 22, teal) + arrow(370, 130, 396, 156) + arrow(370, 216, 396, 190) + block('カード', 392, 156, 74, orange) +
            `<path d="M430 194V278H50" fill="none" stroke="#5755c2" stroke-width="4"/>` + arrow(50, 278, 50, 196) + t('もう一度読んで、違う道へ', 240, 304, 19) + t('題名と言葉は、きみが決めよう', 240, 340, 20, purple)}
};

export async function buildIllustrations(root: string) {
    const images: Record<string, string> = {};
    for (const name of ['pura', 'moko']) for (const mood of ['explain', 'think', 'celebrate', 'surprise']) {
        images[name + mood] = (await readFile(path.join(root, 'story/assets/figure', `${name}-${mood}.svg`), 'utf8')).match(/<svg[^>]*>(.*)<\/svg>/s)![1];
    }
    const actor = (name: string, normal: Mood): Actor => (x, y, h, mood = normal) =>
        `<g transform="translate(${x} ${y})scale(${(h / 300).toFixed(4)})">${images[name + mood]}</g>`;
    const kit = {pura: actor('pura', 'explain'), moko: actor('moko', 'explain')};
    for (const [pictures, source, published] of [[lessonPictures, 'story/lessons/figures', 'docs/talk-lessons/figures'],
        [blockPictures, 'story/blocks/figures', 'docs/blocks/figures']] as const) {
        for (const directory of [source, published]) await mkdir(path.join(root, directory), {recursive: true});
        for (const [id, {title, draw}] of Object.entries(pictures)) {
            const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><g font-family="system-ui,sans-serif">' +
                '<rect width="480" height="360" fill="#edf3fb"/><rect width="480" height="66" fill="#28365d"/>' +
                t(title, 240, 43, 25, '#fff') + draw(kit) + '</g></svg>\n';
            for (const directory of [source, published]) await writeFile(path.join(root, directory, id + '.svg'), svg);
        }
    }
}
