// SPDX-License-Identifier: MPL-2.0
import {speechFigures} from './lesson-dsl.ts';
import {addGuideNavigation} from './guide-navigation.mjs';
import {mkdir, readFile, writeFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {pairedHelp, projectHref, projectLink} from './project-links.ts';
import {readBlockLessons, runViewHelp} from './block-lessons.ts';
import {buildBlockPages} from './build-block-pages.ts';
import {prepareDiagrams} from './diagram-index.mjs';
import {createHash} from 'node:crypto';
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// Colors are variables so the same pages follow the reader's light or dark setting.
const theme = ':root{color-scheme:light dark;--page:#f3f5fa;--ink:#263044;--card:#fff;--line:#d8dce7;--link:#584087;--soft:#eee8ff}@media (prefers-color-scheme:dark){:root{--page:#172037;--ink:#edf2ff;--card:#222e47;--line:#435371;--link:#cabaff;--soft:#3e386b}}';
const style = theme + 'body{font:16px/1.8 system-ui,sans-serif;background:var(--page);color:var(--ink);margin:0}main{max-width:1760px;margin:auto;padding:clamp(12px,4vw,24px);overflow-wrap:anywhere}article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin:18px 0}h1{font-size:26px;text-wrap:balance}h2{font-size:20px}a{color:var(--link)}a:focus-visible,summary:focus-visible{outline:3px solid #7051b5;outline-offset:3px}article:target{outline:2px solid #7956d8;scroll-margin-top:12px}.unit-flow{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center}.unit-flow a{display:inline;margin:0}dl dt{font-weight:700}dl dd{margin:0 0 .7rem}summary{cursor:pointer;font-weight:650}nav,a[data-project]{display:block;margin:12px 0}a[data-project]{padding:8px 12px;background:var(--soft);border-radius:6px}details{margin-top:12px}li{margin:6px 0}';
const localLinks = '<script src="../local-links.js"></script>';
const page = (title: string, body: string) => `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title><style>${style}</style><link rel="stylesheet" href="../start.css"><main>${body}</main>${localLinks}</html>\n`;
// 操作した後の画面の図（figures/results）。大きさは図ごとに違い、狭い画面では図を押すと元の大きさで開ける。
const sizes = new Map<string, [string, string]>();
const picture = (item?: {file: string; alt: string}) => {
    if (!item) return '';
    const size = sizes.get(item.file), [width, height] = size ?? ['480', '360'];
    const image = `<img src="${item.file}" width="${width}" height="${height}"${size ? ` style="width:min(100%,${width}px);max-width:100%;height:auto"` : ''} loading="lazy" alt="${escape(item.alt)}">`;
    return `<figure class="picture">${size ? `<a href="${item.file}" target="_blank" rel="noopener">${image}</a>` : image}</figure>`;
};
const transcript = (sections: any[], withLinks = true, pictures?: ReturnType<typeof speechFigures>) => sections.map(s => `<h3>${escape(s.title)}</h3><ol>${s.steps.map((step: any) => `<li><strong>${step.actor === 'pura' ? 'プラ' : 'モコ'}</strong>：${escape(step.text).replaceAll('\n', '<br>')}${withLinks && step.links?.length ? '<p>' + step.links.map((link: any) => `<a href="${escape(link.url)}">${escape(link.label)}</a>`).join(' · ') + '</p>' : ''}${picture(pictures?.get(step.id))}</li>`).join('')}</ol>`).join('');

export async function buildLessonPages(root: string, course: any, lessons: any[]) {
    const output = path.join(root, 'docs/talk-lessons');
    const publicRoot = 'https://kubohiroya.github.io/turbowarp-plus-guides-' + course.id;
    const blocks = await readBlockLessons(root);
    const blockIndex = blocks.map(({id, manifest}, i) => ({
        id, number: i + 7, title: manifest.title.split('　').slice(1).join('　'),
        summary: manifest.summary, page: '../blocks/' + id + '.html', topic: 'ブロック台本編'
    }));
    const folder = publicRoot + '/work';
    const combined = course.legacyName + '-4.0.sb3';
    const guide = (work: string) => projectLink(folder, work + 'guide-example.sb3', 'view', '検索の見本を開く');
    const sample = (work: string) => projectLink(folder, work + 'starter-4.0.sb3', 'view', '完成見本を開く');
    const fullTalk = (work: string) => projectLink(folder, work + combined, 'play', '第1〜6単元の会話を続けて聞く');
    const index = lessons.map(({entry, manifest}: any) => ({...entry, title: manifest.title, summary: manifest.summary,
        project: '../work/' + entry.id + '-4.0.sb3', script: '../work/' + entry.id + '.k4.yml'}));
    await writeFile(path.join(output, 'index.json'), JSON.stringify({version: 1, course: course.id, title: course.title, lessons: index}, null, 2) + '\n');
    const diagrams = await prepareDiagrams(root, [
        ...index.map(item => ({...item, topic: '紙芝居の基本', launchHref: projectHref(folder, item.project, 'play')})),
        ...blockIndex
    ]);
    await buildBlockPages(root, publicRoot, blocks, blockIndex, diagrams.byId);
    for (const {entry, manifest} of lessons) await writeFile(path.join(output, entry.file),
        JSON.stringify({...manifest, diagrams: diagrams.byId.get(entry.id)}, null, 2) + '\n');
    const instructions = '<p>会話をクリックして次のセリフへ進みます。ステージにポインターを置いて Space キーで一時停止と再生、左右の矢印キーで説明、上下で場面を移動できます。</p>';
    const start = (work: string) => course.id !== 'kamishibai-authoring' ? '' : `<article class="start" id="start">
        <p>作りかけの作品は先に保存しましょう。<span data-opening>初めての人は会話と練習作品を一緒に開けます。</span></p>
        <div class="start-links" data-paired>${projectLink(folder, work + 'first-story.sb3', 'edit', '第1〜6単元をプラとモコと一緒に始める', work + combined)}</div>
        <details><summary>練習の進め方・再開方法・完成見本</summary>
        ${pairedHelp}
        <div class="start-links">
            ${projectLink(folder, work + index[0].id + '-4.0.sb3', 'play', 'プラとモコの第1単元を開く')}
            ${projectLink(folder, work + 'first-story.sb3', 'edit', '練習作品を開く')}
        </div>
        <p><strong>途中からの人へ</strong>　第6単元までは同じ練習作品の「ステージ」で作ります。練習作品を開き直すと最初の状態になります。続きは単元ごとの会話だけを開き、作りかけの練習作品か保存したSB3を使いましょう。</p>
        ${runViewHelp}
        <div class="start-links examples">${guide(work)}${sample(work)}</div>
        <p>第5単元の検索の見本や完成見本は、コードを見ながら動かせます。書き替える場合は「コピーを作って編集」を選びます。</p>
        <details><summary>SB3ファイルを自分で開くには</summary><p><span data-manual><a download href="${work}${index[0].id}-4.0.sb3">第1単元</a> と <a download href="${work}first-story.sb3">練習作品</a> を保存します。</span>会話は<a href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja&amp;mode=play" target="_blank" rel="noopener">再生専用</a>、見本は<a href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja&amp;mode=view" target="_blank" rel="noopener">閲覧専用</a>で開きます。練習作品は<a href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja" target="_blank" rel="noopener">Plus Editor</a> の「ファイル」→「SB3ファイルを開く」で選びます。拡張は内容と製作者を確認し、信頼できる場合だけ有効にします。</p></details>
        </details>
        <p><a data-catalog href="${work === 'work/' ? '' : '../'}blocks/index.html">第7〜25単元　ブロック台本編へ</a></p>
        <p>セリフを変えて上演できたら、<a href="https://kubohiroya.github.io/turbowarp-plus-guides-git/talk-lessons/applied.html#chapter-16">Git教室の応用編（第16単元）</a>で、別の紙芝居「玉手箱の約束」をみんなで作る流れを見てみましょう。会話はログインせずに読めます。共同制作を始める前に、<a href="https://kubohiroya.github.io/turbowarp-plus-guides-git/practice-guide.html#applied">練習用の作品とGitHubの準備</a>を確認しましょう。</p></article>`;
    const native = (item: any) => projectLink(folder, item.project, 'play', escape(item.title) + 'の会話を開く');
    const chapterHref = (i: number) => '#chapter-' + String(i + 1).padStart(2, '0');
    const flow = (i: number) => '<nav class="unit-flow" aria-label="単元間の移動">' +
        (i > 0 ? '<a href="' + chapterHref(i - 1) + '">← 前の単元</a>' : '') +
        '<a href="#diagram-index">図解目次に戻る</a>' +
        (i + 1 < index.length ? '<a href="' + chapterHref(i + 1) + '">次の単元 →</a>' : '<a href="../index.html">講座トップへ →</a>') + '</nav>';
    const assessments: Record<string, string> = JSON.parse(await readFile(path.join(root, 'story/assessment-checks.json'), 'utf8'));
    if (Object.keys(assessments).length !== index.length || index.some(item => !assessments[item.id]?.trim())) throw new Error('Each unit must have a specific assessment check');
    const conditions = (item: any, manifest: any) => '<dl><dt>開始条件</dt><dd>会話作品を開き、練習作品は第1単元で開いたものを使って続ける。途中の状態を保存してから次の単元へ進む。</dd><dt>終了条件</dt><dd>' + escape(item.summary) + ' 会話だけでなく、実行結果や説明を自分で確かめる。</dd><dt>実習の確認ポイント（会話より）</dt><dd>' + escape(manifest.sections.find((section: any) => section.id === 'practice').steps.at(-1).text) + '</dd><dt>自分で確かめる課題</dt><dd>' + escape(assessments[item.id]) + '</dd></dl>';
    for (const {document} of lessons) for (const {file} of speechFigures(document).values()) {
        if (!file.startsWith('figures/results/')) continue;
        const svg = await readFile(path.join(root, 'story/lessons', file), 'utf8');
        const [, width, height] = svg.match(/^<svg[^>]* width="(\d+)" height="(\d+)"/)!;
        sizes.set(file, [width!, height!]);
        await mkdir(path.join(output, 'figures/results'), {recursive: true});
        await writeFile(path.join(output, file), svg);
    }
    const cards = index.map((item: any, i: number) => `<article id="chapter-${String(i + 1).padStart(2, '0')}"><h2>${i + 1}　${escape(item.title)}</h2><p>${escape(item.summary)}</p>${native(item)}${conditions(item, lessons[i].manifest)}
${item.unit === 'plan' ? '<a href="#start">練習作品の入口へ</a>' : item.unit === 'guide' ? guide('../work/') : '<p>第1単元で開いた練習作品に戻りましょう。</p>'}
<details><summary>会話と操作手順を読む</summary>${transcript(lessons[i].manifest.sections, true, speechFigures(lessons[i].document))}</details>
<details><summary>教材のファイルとガイド</summary><a href="${escape(item.script)}">DSL台本</a><span data-download> · <a href="${escape(item.project)}" download>会話のSB3を保存</a></span> · <a data-lesson="${escape(item.file)}" href="https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja&amp;twPlusLesson=${encodeURIComponent(publicRoot + '/talk-lessons/' + item.file)}">今の作品で会話ガイドを開く</a></details>${flow(i)}</article>`).join('\n');
    const nav = course.id === 'intro' ? '<nav><a data-catalog href="specialists.html">専門11講座・66単元</a> · <a href="../features/">機能ガイド</a></nav>' : '<nav><a data-catalog href="../index.html">図で見る手順と完成見本</a></nav>';
    await writeFile(path.join(output, 'index.html'), page(course.title, `<header><h1>${escape(course.title)}</h1><p>${escape(course.summary)}</p></header>${start('../work/')}${diagrams.html()}${instructions}<p>通し版ではそのまま次の単元へ進みます。会話を一つずつ開いた人は、この一覧で次の単元を選びます。第5単元は発展編です。先に作品を保存するには、第4単元から第6単元へ進みます。「会話と操作手順を読む」でも手順を確認できます。</p>${nav}${cards}<nav><a data-catalog href="../blocks/index.html">第7〜25単元のブロック台本編に進む</a></nav>`));
    const workLinks = index.map(item => `<li>${native({...item, project: item.id + '-4.0.sb3'})}</li>`).join('');
    await writeFile(path.join(root, 'docs/work', course.legacyName + '-index.html'), page(course.title,
        `<h1>${escape(course.title)}</h1>${start('')}${instructions}<a data-catalog href="../talk-lessons/index.html">単元ごとの会話と操作手順</a>${fullTalk('')}<ol>${workLinks}</ol>`));
    if (course.id === 'intro') {
        const courses = JSON.parse(await readFile(path.join(root, 'story/specialist-courses.json'), 'utf8'));
        await writeFile(path.join(output, 'specialists.html'), page('プラとモコの専門講座', '<h1>専門11講座・66単元</h1><p>すべての単元を編集可能な紙芝居DSLで用意しています。</p><a data-catalog href="index.html">入門56単元へ</a>' + courses.map((c: any) => `<article><h2>${escape(c.title)}</h2><p>${escape(c.summary)}</p><a data-course="${escape(c.id)}" href="https://kubohiroya.github.io/turbowarp-plus-guides-${c.id}/talk-lessons/">6単元の台本を選ぶ</a></article>`).join('')));
    } else {
        const file = path.join(root, 'docs/index.html');
        let doc = (await readFile(file, 'utf8')).replace(/<!-- talk-lessons:start -->[\s\S]*?<!-- talk-lessons:end -->/g, '');
        const detail = `<!-- talk-lessons:start -->${start('work/')}${diagrams.html('talk-lessons/')}<section id="talk-lessons"><p><a data-catalog href="talk-lessons/index.html">第2単元以降を選ぶ・会話を読み返す</a></p>${instructions}${lessons.map(({entry, manifest}: any) => `<details id="talk-${entry.unit}"><summary>${escape(manifest.title)}</summary><p>${escape(manifest.summary)}</p>${transcript(manifest.sections.filter((s: any) => ['practice', 'more'].includes(s.id)), false)}</details>`).join('')}</section><!-- talk-lessons:end -->`;
        doc = doc.replace(/<!-- full-talk:start -->[\s\S]*?<!-- full-talk:end -->/, `<!-- full-talk:start -->${fullTalk('work/')}<!-- full-talk:end -->`)
            .replace(/<!-- sample:start -->[\s\S]*?<!-- sample:end -->/, `<!-- sample:start -->${sample('work/')}<!-- sample:end -->`);
        doc = doc.replace('</header>', '</header>' + detail);
        if (!doc.includes('<!-- talk-lessons:start -->')) doc = doc.replace(/(<body\b[^>]*>)/, '$1' + detail);
        await writeFile(file, doc);
    }
}

export async function recordTalkBuild(root: string, course: any, lessons: any[]) {
    await import('./sync-glossary.mjs');
    const {glossaryFiles} = await import('./load-specialist.mjs');
    await addGuideNavigation(root, course.id);
    const output = path.join(root, 'docs/talk-lessons');
    const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
    const sources = ['glossary.lock.json', 'story/terms.tsv', 'scripts/glossary.ts', 'scripts/load-specialist.mjs', 'scripts/specialist-glossary.mjs', 'scripts/sync-glossary.mjs', 'story/assessment-checks.json', 'story/blocks/assessment-checks.json', 'scripts/project-links.ts', 'scripts/editor-workspace.ts', 'scripts/guide-navigation.mjs', 'scripts/build-block-pages.ts', 'scripts/block-lessons.ts', 'scripts/illustrations.ts', 'story/blocks/practice.yml',
        ...(await readdir(path.join(root, 'story/blocks'))).filter(f => f.endsWith('.k4.yml')).sort().map(f => 'story/blocks/' + f),
        'story/diagrams.tsv', 'story/diagram-frames.json', 'scripts/diagram-index.mjs', 'scripts/diagram-index-view.mjs',
        'story/course.json', ...lessons.flatMap(({entry}: any) => ['story/' + entry.source, 'story/' + entry.presentation]),
        ...['build-talk-lessons.ts', 'build-talk-assets.ts', 'cast-art.ts', 'build-lesson-pages.ts', 'lesson-dsl.ts'].map(s => 'scripts/' + s),
        ...['pura-explain.svg', 'moko-think.svg', 'moko-celebrate.svg'].map(s => 'story/assets/' + s),
        ...(course.id === 'intro' ? ['story/specialist-courses.json', 'exercises/talk/functions-practice.sprite3', 'exercises/talk/keyword-search.sprite3'] :
            ['scripts/talk-sprite-builder.ts', 'scripts/talk-star-practice.ts', 'exercises/talk/practice.ts', ...course.extraSources])];
    const files = [...glossaryFiles,
        ...(await readdir(path.join(root, 'docs/blocks'))).filter(f => /\.(png|html|css|js)$/.test(f)).sort().map(f => '../blocks/' + f),
        'diagram-index.js', 'diagram-index.css', 'index.json', 'index.html', '../local-links.js', '../start.css',
        '../images/first-story.png', '../images/night-dialog.png', '../images/open-run-view.png', '../work/first-story.sb3', '../work/guide-example.sb3', '../work/' + course.legacyName + '-index.html',
        ...(course.id === 'intro' ? ['specialists.html'] : ['../index.html', 'practice-checks.json']),
        ...lessons.map(({entry}: any) => entry.file), ...(await readdir(path.join(output, 'assets'))).map(file => 'assets/' + file)];
    await writeFile(path.join(output, 'build-manifest.json'), JSON.stringify({version: 1, issue: 'kubohiroya/turbowarp-plus-guides-editor#5',
        course: course.id, lessons: lessons.length,
        sources: Object.fromEntries(await Promise.all(sources.map(async file => [file, sha(await readFile(path.join(root, file)))]))),
        files: Object.fromEntries(await Promise.all(files.map(async file => [file, sha(await readFile(path.join(output, file)))])))}, null, 2) + '\n');
}
