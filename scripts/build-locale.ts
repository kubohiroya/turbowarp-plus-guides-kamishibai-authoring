// SPDX-License-Identifier: MPL-2.0
// The translated side of units 1-6: the practice projects, the course page and the glossary.
// Units 7-25 are still in Japanese, so the English pages link to them as Japanese pages.
import {Catalog, current, localizeSprite} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import assert from 'node:assert/strict';
import {copyFile, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import YAML from 'yaml';
import {readBlockLessons} from './block-lessons.ts';
import {editorWorkspace} from './editor-workspace.ts';
import {escape, findTerms, lineAnchor, places, targetStyle} from './glossary.ts';
import {speechFigures} from './lesson-dsl.ts';
import {projectHref} from './project-links.ts';

const JAPANESE = 'hreflang="ja" lang="ja"';
const read = async (file: string) => YAML.parse(await readFile(file, 'utf8'), {uniqueKeys: true});

/** Projects the learner opens. Block IDs and positions stay those of the Japanese project. */
export const localeProjects = ['starter-4.0.sb3', 'first-story.sb3', 'guide-example.sb3'];

async function buildProjects(root: string, locale: string, folder: string) {
    const common = (await read(path.join(folder, 'common.yml'))).strings;
    const example = (await read(path.join(folder, 'practice/guide-example.yml'))).strings;
    const catalog: any = new Catalog(locale + '/projects', common, example);
    // Fields such as the title screen hold JSON; translate the text inside it.
    // Argument IDs are named after the Japanese block and are never shown.
    const words = {text: (value: string) => {
        if (/^(\[")?kamishibai-authoring-[\w-]+-argument-/.test(value)) return value;
        if (!value.startsWith('{"')) return catalog.text(value);
        const inside = (v: any): any => typeof v === 'string' ? catalog.text(v) :
            Object.fromEntries(Object.entries(v).map(([key, child]) => [key, inside(child)]));
        return JSON.stringify(inside(JSON.parse(value)));
    }};
    for (const name of localeProjects) {
        const files = unzipSync(await readFile(path.join(root, 'docs/work', name)));
        const project = JSON.parse(strFromU8(files['project.json']!));
        // The pose category's own names are data of the pinned runtime, not wording of this course.
        project.targets = project.targets.map((target: any) => {
            const {variables, lists, ...rest} = target;
            return name === 'guide-example.sb3' ? localizeSprite(target, words) : {...target, ...localizeSprite(rest, words)};
        });
        const saved = JSON.parse(strFromU8(files['tw-plus/workspace.json']!)).slices.workspace;
        const panel = saved.panels['lesson-practice'];
        if (!panel.stage) panel.name = words.text(panel.name);
        files['project.json'] = strToU8(JSON.stringify(project));
        files['tw-plus/workspace.json'] = strToU8(JSON.stringify(editorWorkspace(project, {'lesson-practice': panel}, 'drawer')));
        await writeFile(path.join(root, 'docs', locale, 'work', name), zipSync(files, {mtime: new Date(1980, 0, 1)}));
    }
    assert.deepEqual(catalog.unused(example), [], `${locale}: unused translations`);
}

export async function buildLocale(root: string, translation: any, original: any[], course: any) {
    const {locale, lessons, storyRoot} = translation;
    const folder = path.join(root, 'story/locales', locale), docs = path.join(root, 'docs', locale);
    await buildProjects(root, locale, folder);

    const words = await read(path.join(folder, 'course.yml'));
    const blocks = (await readBlockLessons(root)).map(l => ({...l, entry: {id: 'block-' + l.id}}));
    const all: any[] = [...original, ...blocks];
    const same = (where: string, actual: object, expected: string[]) =>
        assert.deepEqual(Object.keys(actual).sort(), [...expected].sort(), `${locale}: ${where}: missing or extra translations`);
    same('units', words.units, all.map(l => l.entry.id));
    const units = all.map(({entry, manifest}, i) => ({id: entry.id as string, number: i + 1, lesson: lessons[i],
        chapter: 'chapter-' + String(i + 1).padStart(2, '0'),
        title: current(entry.id + ': title', words.units[entry.id].title, manifest.title).replace(/^.*?: /, '') as string,
        summary: current(entry.id + ': summary', words.units[entry.id].summary, manifest.summary) as string}));

    // The same rule as the Japanese glossary: the first line that uses a term explains it.
    const terms: any[] = (await readFile(path.join(root, 'story/terms.tsv'), 'utf8')).trimEnd().split(/\r?\n/).map(row => {
        const [id, term, reading, definition] = row.split('\t') as [string, string, string, string], w = words.terms[id];
        assert.ok(w, `${locale}: missing term ${id}`);
        const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {id, term, reading, definition, explained: [], uses: [],
            match: [/^[A-Za-z0-9]+$/.test(term) ? `(?<![a-zA-Z0-9])${literal}(?![a-zA-Z0-9])` : literal],
            name: current(id + ': term', w.term, term), text: current(id + ': definition', w.definition, definition)};
    });
    same('terms', words.terms, terms.map(t => t.id));
    const termsAt = new Map<string, any[]>();
    for (const place of places(all)) {
        const found = [...new Set(findTerms(place.text, terms).map(hit => hit.term as any))];
        termsAt.set(lineAnchor(place.unit, place.line), found);
        for (const term of found) term.uses.push(place);
    }

    const work = `https://kubohiroya.github.io/turbowarp-plus-guides-${course.id}/${locale}/work`;
    const badge = {play: 'play only', view: 'view only', edit: 'editable'};
    const project = (file: string, mode: 'play' | 'view' | 'edit', label: string, tutorial?: string) =>
        `<a data-project="${locale}/work/${file}"${tutorial ? ` data-tutorial="${locale}/work/${tutorial}"` : ''} href="${projectHref(work, file, mode, tutorial, locale)}">${label}</a>${tutorial ? '' : ` <small>(${badge[mode]})</small>`}`;
    const page = (name: string, heading: string, other: string, body: string) => writeFile(path.join(docs, name), `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(heading)}</title>
<link rel="stylesheet" href="../guide.css">
<style>${targetStyle}nav ol{columns:1}article{padding:clamp(15px,3vw,28px);margin:0 0 18px;background:var(--card);border:1px solid var(--line);border-radius:14px;scroll-margin:16px}li:target{color:#242e49}.terms{color:var(--muted);display:block}h3{margin-bottom:.2em}figure img{max-width:100%;height:auto}</style>
</head>
<body><main>
<p><a href="https://kubohiroya.github.io/turbowarp-plus-packages/courses.html" hreflang="ja">All courses (Japanese)</a> · <a href="${other}" ${JAPANESE}>日本語</a></p>
${body}
</main></body>
</html>
`);

    // Figures come from the translated scripts.
    await rm(path.join(docs, 'figures'), {recursive: true, force: true});
    await mkdir(path.join(docs, 'figures'), {recursive: true});
    const pictures = new Map<string, string>();
    for (const {entry, document} of lessons) for (const [anchor, {file, alt, caption}] of speechFigures(document)) {
        const source = path.join(storyRoot, path.dirname(entry.source), file), name = path.basename(file);
        const [, width, height] = (await readFile(source, 'utf8')).match(/^<svg[^>]* viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
        await copyFile(source, path.join(docs, 'figures', name));
        pictures.set(lineAnchor(entry.id, anchor), `<figure><img src="figures/${name}" width="${width}" height="${height}" loading="lazy" alt="${escape(alt)}"><figcaption>${escape(caption ?? '')}</figcaption></figure>`);
    }
    // Links in the conversation name places on the Japanese page; these have an English counterpart here.
    const here: Record<string, string> = {'../index.html#start': '#start', '../index.html#sample': '#sample', '../work/first-story.sb3': 'work/first-story.sb3',
        '../index.html#night-dialog': '#' + lineAnchor('kamishibai-authoring-navigate', 'night-line'),
        '../index.html#open-run-view': '#' + lineAnchor('kamishibai-authoring-finish', 'open-run-view')};

    const articles = units.slice(0, lessons.length).map(({id, chapter, number, title, summary, lesson}) => {
        const links = new Map<string, string>(lesson.manifest.sections.flatMap((s: any) => s.steps).flatMap((s: any) => s.links ?? []).map((l: any) => [l.label, here[l.url] ?? l.url]));
        const conversation = lesson.manifest.sections.map((section: any) => {
            const seen = new Set<string>();
            return `<h3>${escape(section.title)}</h3>\n<ol>${section.steps.map((step: any) => {
                const anchor = lineAnchor(id, step.id), fresh = termsAt.get(anchor)!.filter(t => !seen.has(t.id));
                fresh.forEach(t => seen.add(t.id));
                const notes = fresh.length ? `<small class="terms">Glossary: ${fresh.map(t => `<a href="glossary.html#term-${t.id}">${escape(t.name)}</a>`).join(', ')}</small>` : '';
                return `<li id="${anchor}"><strong>${escape(lesson.manifest.actors[step.actor].name)}</strong>: ${escape(step.text).replaceAll('\n', '<br>')}${notes}${pictures.get(anchor) ?? ''}</li>`;
            }).join('\n')}</ol>`;
        }).join('\n');
        return `<article id="${chapter}"><h2>${number}. ${escape(title)}</h2><p>${escape(summary)}</p>
<p>${project(id + '-4.0.sb3', 'play', 'Listen to this conversation')} · <a href="work/${id}-4.0.sb3" download>Download the conversation (SB3)</a> · <a href="work/${id}.k4.yml">Lesson script</a> · <a href="../talk-lessons/index.html#${chapter}" ${JAPANESE}>日本語</a></p>
${conversation}
<h3>Links</h3>
<ul>${[...links].map(([label, url]) => `<li><a href="${escape(url)}">${escape(label)}</a></li>`).join('')}</ul></article>`;
    });
    const editor = (mode = '') => `https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=${locale}${mode && '&amp;mode=' + mode}`;
    const combined = course.legacyName + '-4.0.sb3';
    const later = units.slice(lessons.length);
    await page('index.html', course.title, '../index.html', `<header><h1>${escape(course.title)}</h1><p>${escape(course.summary)}</p>
<p>A kamishibai is a Japanese picture story: a storyteller shows pictures one at a time and speaks for the characters.</p>
<p><a href="glossary.html">Glossary (${terms.length} terms)</a></p></header>
<article id="start"><h2>Start here</h2>
<p>Save any project you're working on first.</p>
<p><strong>${project('first-story.sb3', 'edit', 'Start units 1–6 with Pura and Moko', combined)}</strong></p>
<p>This opens the conversation beside the practice project, so you can listen while you build. The conversation goes on even if you stop the practice project. "End lesson" also stops the practice project, and keeps your edits. Save before you close it.</p>
<details><summary>Open them separately, or come back later</summary>
<ul><li>${project(units[0]!.id + '-4.0.sb3', 'play', 'Open unit 1 with Pura and Moko')}</li><li>${project('first-story.sb3', 'edit', 'Open the practice project')}</li><li>${project(combined, 'play', 'Listen to units 1–6 in a row')}</li></ul>
<p>You use the same practice project, on its "Stage", up to unit 6. Opening it again from here puts it back to the start. To carry on, open only the conversation for your unit, and use the practice project you were working on or the SB3 file you saved.</p>
<p><strong>To go through a conversation</strong>, click it. If it doesn't start, click its green flag.</p>
<p><strong>To play the practice project</strong>, click the green flag at the top left of the run view, then the green "Start Kamishibai". If you can't see the flag, click the ▾ at the right end of "Open run view" and choose "Show in the drawer". If the run view covers your blocks, drag it by the space at its top.</p></details>
<h3>Examples</h3>
<ul><li>${project('guide-example.sb3', 'view', 'Open the search example')}, used in unit 5</li><li>${project('starter-4.0.sb3', 'view', 'Open the finished example')}</li></ul>
<p>You can run these while looking at the code. To change one, choose "Edit a copy".</p>
<details><summary>Open SB3 files yourself</summary><p>Download <a href="work/${units[0]!.id}-4.0.sb3" download>unit 1</a> and <a href="work/first-story.sb3" download>the practice project</a>. Open conversations in <a href="${editor('play')}">play-only mode</a> and examples in <a href="${editor('view')}">view-only mode</a>. For the practice project, use "File", then "Open SB3 File…" in <a href="${editor()}">Plus Editor</a>. Check what each extension is and who made it, and turn it on only if you trust it.</p></details></article>
<nav aria-label="Units"><ol>${units.slice(0, lessons.length).map(u => `<li><a href="#${u.chapter}">${escape(u.title)}</a></li>`).join('')}</ol><p><a href="#later">Units ${later[0]!.number}–${later.at(-1)!.number} (Japanese only)</a></p></nav>
<p>Unit 5 is an extra. To save your story first, go from unit 4 to unit 6.</p>
${articles.join('\n')}
<article id="sample"><h2>The finished example</h2>
<p>${project('starter-4.0.sb3', 'view', 'Open the finished example')} · <a href="work/starter-4.0.sb3" download>Download it (SB3)</a></p>
<p>Pura appears by day, and you find the star at night. Look at the order: backdrop, actor, then line. These are the script blocks in the Stage's code:</p>
<ul><li><code>kamishibaiConfig</code>: the pictures, the cover, the title and Pura</li><li><code>scene greet</code>: the Day backdrop, Pura's entrance, the hint, and <code>go to scene find</code></li><li><code>scene find</code>: the Night backdrop, Pura's entrance, and the answer</li></ul>
<figure><img src="../images/starter-day.png" width="360" height="270" loading="lazy" alt="The day scene. Pura draws attention to the sky at the right."><figcaption>greet: the day scene</figcaption></figure>
<figure><img src="../images/starter-night.png" width="360" height="270" loading="lazy" alt="The night scene. A star appears at the top right."><figcaption>find: the night scene</figcaption></figure></article>
<article id="later"><h2>Units ${later[0]!.number}–${later.at(-1)!.number}: More with script blocks</h2><p>These units aren't translated yet. The links open the Japanese pages.</p>
<ol start="${later[0]!.number}">${later.map(u => `<li><a href="../blocks/${u.id.slice(6)}.html" hreflang="ja">${escape(u.title)}</a>: ${escape(u.summary)}</li>`).join('')}</ol></article>`);

    const sorted = [...terms].sort((a, b) => a.name.localeCompare(b.name, locale));
    const entries = sorted.map(term => {
        assert.ok(term.uses.length, `Unused term: ${term.id}`);
        const rows = units.flatMap(unit => {
            const uses = term.uses.filter((p: any) => p.unit === unit.id);
            if (!uses.length) return [];
            const file = unit.lesson ? 'index.html' : `../blocks/${unit.id.slice(6)}.html`;
            const names: Record<string, string> = {motivation: 'Motivation', feature: 'What it does', practice: 'Try it', more: 'More'};
            const links = uses.map((p: any) => {
                const quote = unit.lesson?.manifest.sections.find((s: any) => s.id === p.scene).steps.find((s: any) => s.id === p.line).text;
                return `<a href="${file}#${lineAnchor(p.unit, p.line)}"${quote ? ` title="${escape(quote)}"` : ' hreflang="ja"'}>${names[p.scene]} ${p.step}${p === term.uses[0] ? ' (explained here)' : ''}</a>`;
            });
            return [`<li>Unit ${unit.number}, "${escape(unit.title)}"${unit.lesson ? '' : ' (in Japanese)'}: ${links.join(', ')}</li>`];
        });
        return `<article id="term-${term.id}"><h2>${escape(term.name)} <small lang="ja">${escape(term.term)}</small></h2><p>${escape(term.text)}</p>
<p>Where it appears (${term.uses.length}):</p><ul>${rows.join('\n')}</ul></article>`;
    });
    await page('glossary.html', `Glossary — ${course.title}`, '../glossary.html', `<header><h1>Glossary</h1><p><a href="index.html">${escape(course.title)}</a></p>
<p>The ${terms.length} terms used in this course, in alphabetical order, each with the Japanese term beside it. The links open the line of the conversation where the term appears. Units ${later[0]!.number}–${later.at(-1)!.number} aren't translated yet, so those links open in Japanese.</p></header>
<nav aria-label="Terms">${sorted.map(t => `<a href="#term-${t.id}">${escape(t.name)}</a>`).join(' · ')}</nav>
${entries.join('\n')}`);
}
