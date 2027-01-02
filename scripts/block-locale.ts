// SPDX-License-Identifier: MPL-2.0
// Units 7-25 in another language. A unit is translated when story/locales/<locale>/blocks/<id>.yml exists.
// The rest stay in Japanese, and the translated pages link to their Japanese pages.
import {Catalog, hasJapanese, localizeDocument, localizeSprite, localizeSvg, readUnit} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {copyFile, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import YAML from 'yaml';
import {blockUnits, readBlockLessons} from './block-lessons.ts';
import {editorWorkspace} from './editor-workspace.ts';
import {escape, lineAnchor} from '@kubohiroya/turbowarp-plus-guides-template/src/glossary.mjs';
import {lessonManifest, speechFigures} from './lesson-dsl.ts';
import {unitWords} from './locale-words.mjs';
import {projectHref} from './project-links.ts';

/** The practice projects of a unit. Unit 12 has one without a camera; unit 7 has a finished example. */
export const practiceFiles = (id: string) => id === 'pose' ? ['pose', 'manual'] : id === 'include' ? ['include', 'split'] : [id];
export const translatedBlocks = async (root: string, locale: string) => {
    const folder = path.join(root, 'story/locales', locale, 'blocks');
    const files = existsSync(folder) ? (await readdir(folder)).filter(f => f.endsWith('.yml')).map(f => f.slice(0, -4)) : [];
    assert.deepEqual(files.filter(id => !blockUnits.includes(id)), [], `${locale}: unknown block units`);
    return blockUnits.filter(id => files.includes(id));
};

/** Translate a practice project. Block IDs and positions stay; the pose runtime's own variable names are not wording. */
export function localizeProject(bytes: Uint8Array, words: {text(value: string): string}, {variables = false} = {}) {
    const files = unzipSync(bytes), project = JSON.parse(strFromU8(files['project.json']!));
    project.targets = project.targets.map((target: any) => {
        const {variables: own, lists, ...rest} = target;
        return variables ? localizeSprite(target, words) : {...target, ...localizeSprite(rest, words)};
    });
    const panel = JSON.parse(strFromU8(files['tw-plus/workspace.json']!)).slices.workspace.panels['lesson-practice'];
    if (!panel.stage) panel.name = words.text(panel.name);
    files['project.json'] = strToU8(JSON.stringify(project));
    files['tw-plus/workspace.json'] = strToU8(JSON.stringify(editorWorkspace(project, {'lesson-practice': panel}, 'drawer')));
    return zipSync(files, {mtime: new Date(1980, 0, 1)});
}

/** A label may set a smaller font size (`size`) when its translation is too long for the box. */
const resizeLabels = (svg: string, labels: any[]) => labels.filter(l => l.size).reduce((text, {en, size}) =>
    text.replace(new RegExp(`(<text\\b[^>]*font-size=")[^"]+("[^>]*>)(?=${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</text>)`, 'g'), `$1${size}$2`), svg);

/** Read the translated units, write their practice projects, and lay out scripts and figures under storyRoot for the App builder. */
export async function readBlockLocale(root: string, locale: string, storyRoot: string, draft: boolean) {
    const folder = path.join(root, 'story/locales', locale), out = path.join(root, 'docs', locale, 'blocks');
    const guides = YAML.parse(await readFile(path.join(root, 'story/blocks/practice.yml'), 'utf8'));
    const assessments = JSON.parse(await readFile(path.join(root, 'story/blocks/assessment-checks.json'), 'utf8'));
    const ids = await translatedBlocks(root, locale), units: any[] = [];
    await mkdir(out, {recursive: true});
    for (const unit of (await readBlockLessons(root)).filter(l => ids.includes(l.id))) {
        const id = unit.id, where = `${locale}/${id}`;
        const {kept, wording, catalog, words} = unitWords(Catalog, where, await readUnit(folder, 'blocks/' + id));
        const document = kept.restore(localizeDocument(unit.document, wording, catalog, id));
        for (const file of practiceFiles(id)) await writeFile(path.join(out, file + '.sb3'),
            localizeProject(await readFile(path.join(root, 'docs/blocks', file + '.sb3')), words));
        const drawn = new Set<string>();
        const files = [...new Set([...Object.values<any>(document.assets).filter(a => a.kind === 'image').map(a => a.file), `figures/blocks/page-${id}.svg`])];
        for (const file of files) {
            const original = path.join(root, 'story/blocks', file), redrawn = path.join(folder, 'blocks', file), target = path.join(storyRoot, 'blocks', file);
            await mkdir(path.dirname(target), {recursive: true});
            if (wording.figures?.[file]) {
                drawn.add(file);
                await writeFile(target, kept.restore(resizeLabels(localizeSvg(await readFile(original, 'utf8'), wording.figures[file], `${where}: ${file}`), wording.figures[file])));
            } else if (existsSync(redrawn)) {
                assert.ok(!hasJapanese(kept.strip(await readFile(redrawn, 'utf8'))), `${where}: ${file} still has Japanese text`);
                await copyFile(redrawn, target);
            } else {
                assert.ok(draft, `${where}: ${file} is missing; run figures:blocks or figures:screens with -- --locale=${locale} ${id}`);
                await copyFile(original, target);
            }
        }
        assert.deepEqual(Object.keys(wording.figures ?? {}).filter(file => !drawn.has(file)), [], `${where}: translations for removed figures`);
        const source = `# ${document.variables.title}\n# Generated from the Japanese source story/blocks/${id}.k4.yml and story/locales/${locale}/blocks/${id}.yml.\n` +
            YAML.stringify(document, {lineWidth: 0, aliasDuplicateObjects: false});
        await writeFile(path.join(storyRoot, unit.sourcePath), source);
        units.push({...unit, source, document, manifest: lessonManifest(document, {annotations: {}, operationWaits: {}}),
            guide: words.visit(guides[id]), assessment: words.text(assessments[id])});
        assert.deepEqual(catalog.unused(wording.strings), [], `${where}: unused translations`);
    }
    return units;
}

type Page = {id: string; number: number; title: string; href: string; translated: boolean};
type Helpers = {course: any; pages: Page[]; terms(anchor: string): any[]; shell(name: string, heading: string, other: string, body: string): Promise<void>};

/** What to know before opening a practice project. The Japanese pages say the same. */
const notices: Record<string, string> = {
    sound: 'The practice project makes sounds. Start with the volume low.',
    sparkle: "In the practice project, a star blinks slowly. If you don't like blinking lights, the pictures and the steps are enough."
};
const reopening = `<p>To open it, choose "File", then "Open SB3 File…". If a new tab opens, go to that tab. If you can't see the green flag, click the ▾ at the right end of "Open run view" and choose "Show in the drawer".</p>`;

/** One page for each translated unit: the conversation, the steps, the examples to paste and the check. */
export async function writeBlockPages(root: string, locale: string, storyRoot: string, units: any[], {course, pages, terms, shell}: Helpers) {
    const out = path.join(root, 'docs', locale, 'blocks'), site = `https://kubohiroya.github.io/turbowarp-plus-guides-${course.id}/${locale}/blocks`;
    const figures = path.join(out, 'figures'), picture = new Map<string, string>();
    await rm(figures, {recursive: true, force: true});
    await mkdir(figures, {recursive: true});
    const draw = async (file: string, alt: string, caption: string) => {
        // Block and result figures can share a name: keep their folders apart.
        const name = file.replace(/^figures\//, '').replaceAll('/', '-'), source = path.join(storyRoot, 'blocks', file);
        const [, width, height] = (await readFile(source, 'utf8')).match(/^<svg[^>]* viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
        await copyFile(source, path.join(figures, name));
        return `<figure><a href="figures/${name}"><img src="figures/${name}" width="${width}" height="${height}" loading="lazy" alt="${escape(alt)}"></a><figcaption>${escape(caption)}</figcaption></figure>`;
    };
    const link = (page: Page) => `<a href="${page.translated ? page.id.slice(6) + '.html' : '../../blocks/' + page.id.slice(6) + '.html'}"${page.translated ? '' : ' hreflang="ja"'}>${page.number}. ${escape(page.title)}</a>${page.translated ? '' : ' (Japanese)'}`;
    const open = (file: string, mode: 'play' | 'view' | 'edit', label: string, tutorial?: string) =>
        `<a data-project="${locale}/blocks/${file}"${tutorial ? ` data-tutorial="${locale}/blocks/${tutorial}"` : ''} href="${projectHref(site, file, mode, tutorial, locale)}">${label}</a>${tutorial ? '' : ` <small>(${{play: 'play only', view: 'view only', edit: 'editable'}[mode]})</small>`}`;
    const editor = (mode = '') => `https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=${locale}${mode && '&amp;mode=' + mode}`;
    for (const unit of units) {
        const {id, manifest, document, guide: g} = unit, camera = id === 'pose', finale = id === 'finale', key = 'block-' + id, seen = new Set<string>();
        for (const [anchor, {file, alt, caption}] of speechFigures(document)) picture.set(id + '/' + anchor, await draw(file, alt, caption ?? ''));
        const script = await draw(`figures/blocks/page-${id}.svg`, g.caption, g.caption + ' Click the picture to enlarge it.');
        const line = (step: any) => {
            const anchor = lineAnchor(key, step.id), fresh = terms(anchor).filter(t => !seen.has(t.id));
            fresh.forEach(t => seen.add(t.id));
            const notes = fresh.length ? `<small class="terms">Glossary: ${fresh.map(t => `<a href="../glossary.html#term-${t.id}">${escape(t.name)}</a>`).join(', ')}</small>` : '';
            return `<div class="line ${step.actor}" id="${anchor}"><img width="54" height="50" alt="${step.actor === 'pura' ? 'Pura' : 'Moko'}" src="../../talk-lessons/assets/${step.actor === 'pura' ? 'pura-explain' : 'moko-think'}.svg"><p>${escape(step.text)}${notes}</p></div>${picture.get(id + '/' + step.id) ?? ''}`;
        };
        const talk = (steps: any[]) => steps.map(line).join('\n');
        const [why, how, change, more] = manifest.sections;
        const samples = (g.samples ?? []).map(({label, value, field}: any, i: number) => {
            if (field !== 'plain') JSON.parse(value);
            const input = field ? `<label hidden>Your words<input data-field="${escape(field)}" aria-labelledby="sample-${i}" maxlength="48" required></label>What to paste into the practice project` : '';
            return `<div class="example"><h3 id="sample-${i}">${escape(label)}</h3>${input}<pre><code>${escape(value)}</code></pre></div>`;
        }).join('\n');
        // Unit 21 talks about the comparison between its quiz and its last line. Elsewhere the comparison comes before the quiz.
        const aside = more.steps.filter((s: any) => s.id.startsWith('why-')), from = more.steps.indexOf(aside[0]);
        const quiz = aside.length ? more.steps.slice(0, from) : more.steps, last = aside.length ? more.steps.slice(from + aside.length) : [];
        const c = g.compare, comparison = c ? `<section id="compare"><h2>${escape(c.title)}</h2><p>${escape(c.intro)}</p>
${talk(aside)}
<div class="compare"><table><thead><tr>${c.columns.map((x: string) => x ? `<th scope="col">${escape(x)}</th>` : '<td></td>').join('')}</tr></thead>
<tbody>${c.rows.map(([head, ...cells]: string[]) => `<tr><th scope="row">${escape(head!)}</th>${cells.map(x => `<td>${escape(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p>${escape(c.good)}</p><p>${escape(c.summary)}</p></section>` : '';
        const steps: string[] = g.steps ?? change.steps.filter((s: any) => s.actor === 'pura').map((s: any) => s.text);
        const index = pages.findIndex(p => p.id === key), before = pages[index - 1]!, after = pages[index + 1];
        const exercise = (camera ? 'manual' : id) + '.sb3', conversation = id + '-talk-4.0.sb3';
        await shell(`blocks/${id}.html`, manifest.title, `../../blocks/${id}.html`, `<header><h1>${escape(manifest.title)}</h1><p>${escape(manifest.summary)}</p></header>
<article class="start"><p>Save any project you're working on first.${notices[id] ? ' ' + notices[id] : ''}</p>
<p><strong>${open(exercise, 'edit', 'Start practicing with Pura and Moko', conversation)}</strong></p>
<p>This opens the conversation beside the practice project. To open them separately: ${open(conversation, 'play', 'the conversation')}, ${open(exercise, 'edit', camera ? 'the practice project (no camera)' : 'the practice project')}.</p>
<p><strong>To go through the conversation</strong>, click it. If it doesn't start, click its green flag.</p>
<p><strong>To play the practice project</strong>, click the green flag at the top left of the run view, then the green "Start Kamishibai". If you can't see the flag, click the ▾ at the right end of "Open run view" and choose "Show in the drawer". If the run view covers your blocks, drag it by the space at its top. The red button stops it.</p>
<p>Keep this page open for the steps and examples. The practice project is only for this unit. Choose the "Stage" at the bottom left and edit its "Code". Check what each extension is and who made it, and turn it on only if you trust it.</p>
<details><summary>Open SB3 files yourself</summary><p>Download <a href="${conversation}" download>the conversation</a> and <a href="${exercise}" download>the practice project</a>. Open the conversation in <a href="${editor('play')}">play-only mode</a>. For the practice project, use "File", then "Open SB3 File…" in <a href="${editor()}">Plus Editor</a>. If a new tab opens, go to that tab.</p></details>
<p><a href="#try">Steps for the practice project</a> · ${finale ? '<a href="#draft">My script</a> · <a href="#complete">Final check</a>' : '<a href="#check">Answers and hints</a>'}</p></article>
<section><h2>How does it work?</h2><p>${escape(g.intro)}</p>
${finale ? `<p>To go over it again: ${['reader', 'choice', 'ending'].map(name => link(pages.find(p => p.id === 'block-' + name)!)).join(', ')}.</p>` : ''}
${talk(why.steps)}
${script}
${talk(how.steps)}</section>
<section id="try"><h2>${escape(change.title)}</h2><p class="route">${escape(g.path)}</p>
<p>Look at the practice project. If it doesn't look like the picture, choose "Code" on the "Stage" and drag an empty spot to look around. Click the red stop button before you edit.</p>
<p>Select everything in a white slot, type the new text, and press Enter. If "Edit text" opens, click <a href="../index.html#${lineAnchor('kamishibai-authoring-navigate', 'night-line')}">"Save" at the bottom right</a>. Always play again from the green flag.</p>
${samples ? '<p>JSON is a way to write names paired with what they contain. In <code>{"title":"Star hill"}</code>, title is the name and Star hill is what it contains. When you use an example, copy the brackets and the straight double quotes too.</p>' : ''}
${camera ? `<article class="start"><h3>The camera version is optional</h3><p>It uses your camera as soon as it starts playing. Allow the camera only where it won't show other people, and only if you may use it. Without it, go on with the practice project and the pictures.</p><p>${open('pose.sb3', 'view', 'Open the camera version')}</p>
<figure class="poses"><div><img alt="One elbow bent with the fist raised, and the other hand at the hip" src="../../blocks/dance1.png">First: dance1</div><div><img alt="One arm raised high, and the other stretched out to the side" src="../../blocks/dance2.png">Second: dance2</div><figcaption>Look at the shape of the arms, and only do what is comfortable. The pictures and the model come from <a href="https://github.com/kubohiroya/turbowarp-kamishibai-samples/tree/main/stories/urashima" hreflang="ja">the Urashima Taro sample (Japanese)</a>.</figcaption></figure></article>` : ''}
<ol>${steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
${id === 'signal' ? '<p>Even when you open the code of Moko, the run view stays at the top right. To edit the script, choose the "Stage" at the bottom left.</p>' : ''}
${finale ? `<h3 id="draft">My script</h3><p>Keep each one to a short sentence. If you leave "Click the sky when you're ready" in the first words, readers will know what to do.</p>
<p>This is a place for drafts. When you type, what to paste appears below. Copy them one at a time from the top, and paste each into the slot of the same name in the practice project. Your draft is gone when you close the page, so put it into the practice project and save that.</p>
<noscript>If you can't use the boxes and the copy buttons, select and copy the examples below, and change only the words in the practice project.</noscript>` : ''}
${samples}
${finale || id === 'ending' ? '<p><strong>After you change the title</strong>, click the green flag and check that the new title is above "Start Kamishibai" on the cover. If it is still the old one, click the red stop button and check titleScreen in kamishibaiConfig.</p>' : ''}
${id === 'include' ? `<p>If you can't join them, compare your blocks with the finished example: ${open('split.sb3', 'view', 'open the split script')}</p>` : ''}
<h3>What Pura and Moko do</h3>
${talk(change.steps)}
<h3>Hints for building your own</h3><p>${escape(g.tip)}</p></section>
${aside.length ? '' : comparison}
<section id="check"><h2>${escape(more.title)}</h2><h3>Try this yourself</h3><p>${escape(unit.assessment)}</p><p>Compare what you expected with what happened. Note which parts you ran, which you only saw in the pictures, and which you didn't try.</p>
${talk(quiz.slice(0, 1))}
<details><summary>The answer, and hints if it doesn't work</summary>${talk(quiz.slice(1))}</details>
<p>To compare with the original practice project, save yours under another name first, and open the practice project again from the top of this page.</p>
${finale ? `</section>
<section class="checklist" id="complete"><h2>Final check</h2>
<p>In the practice project, choose "File", then "Save Project" and "SB3 file", and save it under a new name that uses your title. <a href="../index.html#chapter-06">See the pictures for saving and opening again</a>.</p>
${reopening}
<p>Click the green flag, and check these four things.</p>
<label><input type="checkbox">Your title is on the cover. After "Start Kamishibai", the first words stay until you click the sky.</label>
<label><input type="checkbox">With "Look up at the sky", only Pura speaks, with the sky ending.</label>
<label><input type="checkbox">Start again from the cover. With "Climb the hill", only Moko speaks, with the hill ending.</label>
<label><input type="checkbox">Both end with your card and go back to the cover.</label>
<p>If all four are right, it's finished. Tell your readers: "First click the sky once, then choose where you want to go."</p></section>` : `<p>When you're done, choose "File", then "Save Project" and "SB3 file", and give it a name of your own. Then <a href="../index.html#chapter-06">open the saved project again</a>, and check what you changed from the green flag and "Start Kamishibai".</p></section>`}
${aside.length ? comparison + (last.length ? `<section>${talk(last)}</section>` : '') : ''}
<footer>${before.id.startsWith('block-') ? link(before) : `<a href="../index.html#chapter-06">${before.number}. ${escape(before.title)}</a>`}<span>${after ? 'Next: ' + link(after) : '<a href="../index.html">All units</a>'}</span></footer>
<script src="../../blocks/examples.js"></script>
<script>const line=document.getElementById(decodeURIComponent(location.hash.slice(1)));for(let e=line?.parentElement;e;e=e.parentElement)if(e.tagName==="DETAILS")e.open=true;line?.scrollIntoView({block:"center"});</script>`);
    }
}
