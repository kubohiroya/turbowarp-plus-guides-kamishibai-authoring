// SPDX-License-Identifier: MPL-2.0
import {speechFigures} from './lesson-dsl.ts';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {diagramIndex} from './diagram-index-view.mjs';
import YAML from 'yaml';
import {pairedLink, projectLink} from './project-links.ts';
import {readBlockLessons, runViewHelp} from './block-lessons.ts';

const reopenHelp = '<p>保存したSB3を開き直して緑の旗が見えないときは、画面上部の<a href="../index.html#open-run-view">「実行画面を開く」の右端の「▾」</a>を押し、<strong>「引出しで表示」</strong>を選びます。右側に実行画面が開きます。</p>';
const html = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const page = (title: string, body: string) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(title)}｜プラとモコの紙芝居</title>
<link rel="stylesheet" href="../guide.css"><link rel="stylesheet" href="../start.css"><link rel="stylesheet" href="blocks.css"></head>
<body id="top"><main><div class="trail"><a href="../talk-lessons/index.html" data-catalog>第1〜6単元の会話を読む</a></div>
${body}</main><script src="../local-links.js"></script><script src="examples.js"></script></body></html>
`;
const talkWith = (pictures: ReturnType<typeof speechFigures>) => (steps: any[]) => steps.map(({id, actor, text}) => `<div class="line ${actor}">
<img width="54" height="50" alt="${actor === 'pura' ? 'プラ' : 'モコ'}" src="../talk-lessons/assets/${actor === 'pura' ? 'pura-explain' : 'moko-think'}.svg"><p>${html(text)}</p></div>${picture(pictures.get(id))}`).join('\n');
// Block figures keep the size of the scripts they show; idea pictures are 480 x 360.
const sizes = new Map<string, [number, number]>();
const picture = (item?: {file: string; alt: string}) => {
    if (!item) return '';
    const [width, height] = sizes.get(item.file) ?? [480, 360];
    return `
<figure class="picture${sizes.has(item.file) ? ' blocks' : ''}"><img src="${item.file}" width="${width}" height="${height}" loading="lazy" alt="${html(item.alt)}"></figure>`;
};
const poses = `<figure class="poses">
<div><img alt="片方のひじを曲げて拳を上げ、反対の手を腰に寄せる" src="dance1.png">一つ目　dance1</div>
<div><img alt="片腕を高く、もう片方を横に広げる" src="dance2.png">二つ目　dance2</div>
<figcaption>腕の形に注目して、無理のない姿勢で試しましょう。絵とモデルは<a href="https://github.com/kubohiroya/turbowarp-kamishibai-samples/tree/main/stories/urashima">浦島太郎の教材</a>から。</figcaption></figure>`;

export async function buildBlockPages(root: string, publicRoot: string,
    units: Awaited<ReturnType<typeof readBlockLessons>>,
    index: {id: string; number: number; page: string; title: string; summary: string; topic: string}[],
    diagrams: Map<string, unknown[]>) {
    const out = path.join(root, 'docs/blocks');
    await mkdir(out, {recursive: true});
    const figures = (items: typeof index) => diagramIndex(
        items.map(({topic, ...item}) => ({...item, title: topic + '：' + item.title})),
        diagrams, '../talk-lessons/');
    const guides = YAML.parse(await readFile(path.join(root, 'story/blocks/practice.yml'), 'utf8'));
    const assessments: Record<string, string> = JSON.parse(await readFile(path.join(root, 'story/blocks/assessment-checks.json'), 'utf8'));
    if (Object.keys(assessments).length !== units.length || units.some(unit => !assessments[unit.id]?.trim())) throw Error('Missing block unit assessment');
    const folder = publicRoot + '/blocks';
    const link = ({id, manifest}: typeof units[number]) => `<a data-catalog href="${id}.html">${html(manifest.title)}</a>`;
    const title = 'ブロック台本編';
    const chapters = [
        ['basic', '第7〜12単元　台本の基本', '点数を数えるなら第9→10単元、読み手の動きで進めるなら第11→12単元の順に試しましょう。'],
        ['story', '第13〜18単元　物語を設計する', 'まず星の数でセリフを変えます。第14→15単元はボタンで選んだ道を覚えて、結末を分ける練習です。'],
        ['finish', '第19〜24単元　作品を仕上げる', '音や動きで見せ方を工夫し、最後に表紙と、読む言葉を選べる作品を作ります。'],
        ['finale', '第25単元　総合演習', '第14・17・23単元の仕掛けを一つの作品で使います。二つの結末を書き、保存後に両方とも読めることが目標です。']
    ];
    await writeFile(path.join(out, 'index.html'), page(title, `<header><h1>${title}</h1>
<p>「星を見つけよう」を使って、台本を整理したり、読む人が参加できる仕掛けを作ったりします。各単元に練習用の作品があるので、気になるところから始められます。</p>
<p>紙芝居が初めての人は<a data-catalog href="../talk-lessons/index.html#start">第1単元</a>から。会話は再生専用です。書き替えるのは練習作品です。見本は閲覧専用で開きます。</p>
<div class="jump">${chapters.map(([anchor, label]) => `<a href="#${anchor}">${label}</a>`).join('')}</div></header>
${figures(index)}
${chapters.map(([anchor, label, intro], i) => `<h2 id="${anchor}">${label}</h2><p>${intro}</p>
<div class="cards">${units.slice(i * 6, i * 6 + 6).map(unit => `<article><h3>${link(unit)}</h3><p>${html(unit.manifest.summary)}</p><b>${html(guides[unit.id].path)}</b></article>`).join('\n')}</div>`).join('\n')}`));
    // The block figures come from npm run figures:blocks and are published beside the pages.
    // The pictures of the screen after each step come from npm run figures:screens.
    for (const kind of ['blocks', 'results']) await mkdir(path.join(root, 'docs/blocks/figures', kind), {recursive: true});
    for (const {document} of units) for (const {file} of speechFigures(document).values()) {
        if (!/^figures\/(blocks|results)\//.test(file)) continue;
        const svg = await readFile(path.join(root, 'story/blocks', file), 'utf8');
        const [, width, height] = svg.match(/^<svg[^>]* width="(\d+)" height="(\d+)"/)!;
        sizes.set(file, [Number(width), Number(height)]);
        await writeFile(path.join(root, 'docs/blocks', file), svg);
    }
    for (const [i, {id, manifest, document}] of units.entries()) {
        const talk = talkWith(speechFigures(document));
        const g = guides[id], camera = id === 'pose';
        // The whole exercise script, drawn as SVG by npm run figures:blocks.
        const scriptFile = `figures/blocks/page-${id}.svg`;
        const scriptSvg = await readFile(path.join(root, 'story/blocks', scriptFile), 'utf8');
        await writeFile(path.join(root, 'docs/blocks', scriptFile), scriptSvg);
        const [, width, height] = scriptSvg.match(/^<svg[^>]* width="(\d+)" height="(\d+)"/)!;
        const script = {file: scriptFile, width, height};
        const finale = id === 'finale';
        const [why, how, change, more] = manifest.sections;
        // A comparison without dialogue precedes the quiz. Otherwise keep it at its script position.
        const isComparison = (step: typeof more.steps[number]) => step.id.startsWith('why-');
        const firstComparison = g.compare ? more.steps.findIndex(isComparison) : -1;
        const inlineComparison = firstComparison >= 0;
        const afterComparison = inlineComparison ? more.steps.findLastIndex(isComparison) + 1 : 0;
        const checkSteps = inlineComparison ? more.steps.slice(0, firstComparison) : more.steps;
        const comparisonSteps = inlineComparison ? more.steps.slice(firstComparison, afterComparison) : [];
        const titleTag = inlineComparison ? 'h3' : 'h2';
        const tableTag = inlineComparison ? 'h4' : 'h3';
        const comparison = g.compare ? `<section id="compare"><${titleTag}>${html(g.compare.title)}</${titleTag}><p>${html(g.compare.intro)}</p>
${talk(comparisonSteps)}
<${tableTag}>くらべてみよう</${tableTag}>
<div class="compare"><table><thead><tr>${g.compare.columns.map(c => c ? `<th scope="col">${html(c)}</th>` : '<td></td>').join('')}</tr></thead>
<tbody>${g.compare.rows.map(([head, ...cells]) => `<tr><th scope="row">${html(head)}</th>${cells.map(c => `<td>${html(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p>${html(g.compare.good)}</p><p>${html(g.compare.summary)}</p></section>
` : '';
        const talkFile = id + '-talk-4.0.sb3';
        const exercise = (camera ? 'manual' : id) + '.sb3';
        const together = pairedLink(folder, exercise, talkFile, 'プラとモコと一緒に練習を始める');
        const steps = g.steps ?? change.steps.filter(step => step.actor === 'pura').map(step => step.text);
        const samples = (g.samples ?? []).map(({label, value, field}, index) => {
            if (field !== 'plain') JSON.parse(value);
            const input = field ? `<label hidden>自分の言葉<input data-field="${html(field)}" aria-labelledby="sample-${index}" maxlength="48" required></label>練習作品に貼る内容` : '';
            return `<div class="example"><h3 id="sample-${index}">${html(label)}</h3>${input}<pre><code>${html(value)}</code></pre></div>`;
        }).join('');
        await writeFile(path.join(out, id + '.html'), page(manifest.title, `<header>
<h1>${html(manifest.title).replace(/^(第\d+単元)　/, '<span>$1</span> ')}</h1><p>${html(manifest.summary)}</p>
<div class="start"><p>作りかけの作品は先に保存しましょう。<span data-opening>初めての人は会話と練習作品を一緒に開きましょう。</span> ${id === 'sound' ? '練習作品は音が出ます。小さな音量で始めましょう。' : id === 'sparkle' ? '練習作品では星がゆっくり点滅します。苦手な人は図と手順だけでも進められます。' : ''}</p>
${together}<div class="start-links">${projectLink(folder, talkFile, 'play', 'プラとモコの会話')}${projectLink(folder, exercise, 'edit', camera ? '練習作品（カメラなし）' : '練習作品')}</div>
${runViewHelp}
<p>入力例と手順を見るためにこのページも残しておきましょう。練習作品はこの単元専用です。左下の「ステージ」を選び、「コード」を編集します。緑の旗→「紙芝居を始める」で再生し、赤い停止ボタンで止めます。拡張は内容と製作者を確認し、信頼できる場合だけ有効にしてください。</p>
<details><summary>SB3ファイルを自分で開くには</summary><p>会話は<a href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja&amp;mode=play" target="_blank" rel="noopener">再生専用</a>、見本は<a href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja&amp;mode=view" target="_blank" rel="noopener">閲覧専用</a>で開きます。練習作品は<a href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja" target="_blank" rel="noopener">Plus Editor</a> の「ファイル」→「SB3ファイルを開く」から選びます。新しいタブが開いたら、そちらに移ります。</p></details></div>
<a href="#try">練習作品の操作手順へ</a>　${finale ? '<a href="#draft">わたしの台本へ</a>　<a href="#complete">完成チェックへ</a>' : '<a href="#check">答えとヒントへ</a>'}
</header>
${figures([{...index[i], page: '#try'}])}
<section><h2>どんな仕組み？</h2><p>${html(g.intro)}</p>
${finale ? '<p>もう一度試すなら <a data-catalog href="reader.html">第17単元のクリック待ち</a>、<a data-catalog href="choice.html">第14単元のボタン</a>、<a data-catalog href="ending.html">第23単元の表紙とカード</a>へ。</p>' : ''}${talk(why.steps)}
<figure><a href="${script.file}" target="_blank" rel="noopener"><img src="${script.file}" width="${script.width}" height="${script.height}" alt="${html(g.caption)}"></a><figcaption>${html(g.caption)}　図を押すと拡大できます。</figcaption></figure>
${talk(how.steps)}</section>
<section id="try"><h2>${html(change.title)}</h2><p class="route">${html(g.path)}</p>
<p>練習作品を見ましょう。図と違って見えたら「ステージ」の「コード」を選び、何もない所をドラッグして探します。編集前には赤い停止ボタンを押します。</p>
${finale || id === 'ending' ? '<p><strong>題名を書き替えたら</strong>　緑の旗を押して、表紙の「紙芝居を始める」の上に新しい題名が出るか見ましょう。元の題名のままなら、赤い停止ボタンを押して「紙芝居の設定」の「表紙に出す題名と作者」を確認します。</p>' : ''}
<p>白い欄の中身を全部選び、書き替えたら Enter キーで確定します。「テキストを編集」が開いた場合は<a href="../index.html#night-dialog">右下の「保存」</a>を押します。再生は緑の旗から始め直します。</p>
${samples ? '<p>名前と中身を組にして書く方法を JSON といいます。例えば <code>{"title":"星の丘"}</code> の title は項目名、星の丘はその中身です。例を使うときは、かっこや半角の二重引用符も含めてコピーしましょう。</p>' : ''}
${camera ? `<div class="start"><strong>カメラ版は使いたい人だけ</strong><p>再生開始時にカメラを使います。周りの人が映らない場所で、使用してよいときだけ許可します。使わない場合は練習作品と図で進めましょう。</p>${projectLink(folder, 'pose.sb3', 'view', 'カメラ版')}${poses}</div>` : ''}
<ol>${steps.map(step => '<li>' + html(step) + '</li>').join('')}</ol>
${id === 'signal' ? '<figure><img src="signal-tabs.png" alt="Moko のコードの右上に、緑の旗がある実行画面が重なっている"><figcaption>Moko のコードを開いても、実行画面は右上に残ります。台本を直すときは左下の「ステージ」を選びます。</figcaption></figure>' : ''}
${finale ? `<h3 id="draft">わたしの台本</h3><a href="#try">練習作品の操作手順に戻る</a><p>それぞれ短い一文にしましょう。最初の言葉には「読めたら空を押してくださいね」を残すと、読む人が迷いません。</p>
<p>ここは下書き用です。入力すると、その下に貼り付ける内容が出ます。上から一つずつコピーし、練習作品の同じ名前の欄に貼って確定してください。ページを閉じると下書きは消えます。練習作品に移して作品を保存しましょう。</p>
<noscript>入力欄とコピーボタンが使えない場合は、下の例を選択してコピーし、練習作品で日本語の部分だけ書き替えてください。</noscript>` : ''}
${samples}
${id === 'include' ? `<p>うまくつながらないときは、分け終わった見本と見比べましょう。${projectLink(folder, 'split.sb3', 'view', '分け終わった見本')}</p>` : ''}<details><summary>プラとモコの操作手順を読み返す</summary>${talk(change.steps)}</details>
<h3>自分で組むときのヒント</h3><p>${html(g.tip)}</p></section>
${inlineComparison ? '' : comparison}<section id="check"><h2>確かめよう</h2><h3>自分で確かめる課題</h3><p>${html(assessments[id])}</p><p>予想と実際の結果を比べ、図解のみ・実行済み・未実施を区別しましょう。</p>${talk(checkSteps.slice(0, 1))}<details><summary>答えと、うまくいかないときのヒント</summary>${talk(checkSteps.slice(1))}</details>${inlineComparison ? comparison + talk(more.steps.slice(afterComparison)) : ''}
<p>変更前の練習作品と比べたいときは、今の作品を別名で保存してから、<a href="#top">ページ上部</a>の練習作品をもう一度開きます。</p>
${finale ? '' : `<p>できたら、練習作品の「ファイル」→「プロジェクトを保存」で「SB3 ファイル」を選び、自分で名前を付けて保存します。<a href="../index.html#finish">保存した作品を開き直します</a>。</p>
${reopenHelp}
<p>緑の旗を押し、表紙の「紙芝居を始める」を押して、変えたところを確かめましょう。</p>`}
${finale ? `<div class="checklist" id="complete"><h3>完成チェック</h3>
<p>練習作品の「ファイル」→「プロジェクトを保存」で「SB3 ファイル」を選び、題名を使って別名で保存します。<a href="../index.html#finish">保存と開き直しの図を見る</a></p>
<p>保存したファイルを「ファイル」→「SB3ファイルを開く」で選び、新しいタブが開いたらそちらに移ります。</p>
${reopenHelp}
<p>緑の旗を押して、次の四つを確かめてください。</p>
<label><input type="checkbox">表紙に自分の題名が出る。「紙芝居を始める」を押すと、最初の言葉が空を押すまで残る。</label>
<label><input type="checkbox">「空を見上げる」でプラが空の結末だけを話す。</label>
<label><input type="checkbox">表紙からもう一度始め、「丘に登る」でモコが丘の結末だけを話す。</label>
<label><input type="checkbox">どちらも自分のカードが出て、表紙に戻る。</label>
<p>四つともできたら完成です。読む人に「最初は空を1回押して、行きたい方を選んでね」と伝えましょう。</p></div>` : ''}</section>
<footer>${i ? link(units[i-1]) : '<a href="../index.html#finish">第6単元へ</a>'}<span>次へ　${units[i+1] ? link(units[i+1]) : '<a href="index.html" data-catalog>単元一覧</a>'}</span></footer>`));
    }
}
