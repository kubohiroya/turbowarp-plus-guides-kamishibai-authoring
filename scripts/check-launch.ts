// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium, type Frame} from 'playwright';
import {readLocales} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import {projectRoot} from './app-dependency.ts';
import {blockUnits} from './block-lessons.ts';
import {translatedBlocks} from './block-locale.ts';
import {catalogURL} from './check-runtimes.ts';

const courseURL = 'https://kubohiroya.github.io/turbowarp-plus-guides-kamishibai-authoring/';
const editor = 'https://kubohiroya.github.io/turbowarp-plus-editor/editor.html';
const docs = path.join(projectRoot, 'docs');
const course = JSON.parse(await readFile(path.join(projectRoot, 'story/course.json'), 'utf8'));
type Launch = {locale?: string; unit: string; file: string; exercise: string; talk: string};
const launches: Launch[] = [
    {unit: '1–6', file: 'talk-lessons/index.html', exercise: 'work/first-story.sb3',
        talk: 'work/' + course.legacyName + '-4.0.sb3'},
    ...course.lessons.map(({id}: {id: string}, i: number) => ({
        unit: String(i + 1), file: 'talk-lessons/index.html', exercise: '', talk: 'work/' + id + '-4.0.sb3'
    })),
    ...blockUnits.map((id, i) => ({
        unit: String(i + 7), file: 'blocks/' + id + '.html',
        exercise: 'blocks/' + (id === 'pose' ? 'manual' : id) + '.sb3', talk: 'blocks/' + id + '-talk-4.0.sb3'
    }))
];
const japanese = [...launches];
for (const locale of await readLocales(projectRoot)) {
  const blocks = await translatedBlocks(projectRoot, locale);
  for (const {unit, file, exercise, talk} of japanese) if (talk.startsWith('work/') || blocks.some(id => talk === `blocks/${id}-talk-4.0.sb3`))
    launches.push({locale, unit: locale + ' ' + unit, file: locale + '/' + (talk.startsWith('work/') ? 'index.html' : file), exercise: exercise && locale + '/' + exercise, talk: locale + '/' + talk});
}
assert.equal(course.lessons.length, 6);
assert.equal(blockUnits.length, 19);
assert.equal(new Set(launches.filter(item => !item.locale).map(item => item.talk)).size, 26);
const browser = await chromium.launch({headless: true, args: ['--enable-unsafe-swiftshader']});

async function check({locale, unit, file, exercise, talk}: Launch) {
    const context = await browser.newContext({locale: locale ?? 'ja-JP', serviceWorkers: 'block',
        viewport: {width: 1440, height: 900}});
    try {
        const html = await readFile(path.join(docs, file), 'utf8');
        const link = [...html.matchAll(/<a data-project="[^"]+"(?: data-tutorial="[^"]+")? href="([^"]+)"/g)]
            .map(match => new URL(match[1].replaceAll('&amp;', '&')))
            .find(url => url.searchParams.get('project_url') === courseURL + (exercise || talk) &&
                url.searchParams.get('tutorial_url') === (exercise ? courseURL + talk : null));
        assert.ok(link, 'Missing launch link for ' + unit);
        assert.equal(link.origin + link.pathname, editor);
        assert.equal(link.searchParams.get('lang'), locale ?? 'ja');
        // Only the proposed SB3 files are local. The editor, catalog and pinned JS are live.
        for (const name of [talk, exercise].filter(Boolean)) {
            await context.route(courseURL + name, route => route.fulfill({
                path: path.join(docs, name), contentType: 'application/octet-stream'
            }));
        }
        const page = await context.newPage();
        const requests = new Set<string>();
        page.on('response', response => {
            if (response.ok()) requests.add(response.url());
        });
        const warning = new Promise<never>((_, reject) => {
            page.on('request', request => {
                if (new URL(request.url()).pathname.endsWith('/extension-trust-v1.json')) {
                    reject(new Error('Obsolete trust history requested in lesson ' + unit));
                }
            });
            page.on('dialog', dialog => reject(new Error(dialog.message())));
            const watch = (frame: Frame) => {
                frame.locator('.twextsec-review, .twextsec-row').first().waitFor({state: 'attached', timeout: 0})
                    .then(() => reject(new Error('Extension approval required: ' + frame.url())), () => {});
            };
            watch(page.mainFrame());
            page.on('frameattached', watch);
        });
        const start = async () => {
            await page.goto(link.href, {waitUntil: 'domcontentloaded', timeout: 60000});
            const player = exercise ? page.frameLocator('.plus-tutorial-panel iframe') : page;
            if (exercise) await page.locator('#app[data-tutorial-exercise]').waitFor({state: 'attached', timeout: 45000});
            const first = player.locator(exercise ? '.plus-tutorial-chat article p' :
                '[data-bubble-surface][visibility="visible"] text').first();
            await first.waitFor({state: 'visible', timeout: 45000});
            const speech = (await first.textContent())?.trim();
            assert.ok(speech);
            for (const url of [catalogURL, courseURL + talk, ...(exercise ? [courseURL + exercise] : [])]) {
                assert.ok(requests.has(url), 'Missing response: ' + url);
            }
            console.log(unit, exercise || 'play', talk, speech.slice(0, 26));
        };
        await Promise.race([start(), warning]);
    } finally {
        await context.close();
    }
}

try {
    const pending = launches.values();
    await Promise.all(Array.from({length: 3}, async () => {
        for (const item of pending) await check(item);
    }));
    console.log(`25 lessons passed (20 paired launches and 6 individual talks), and ${launches.length - 26} translated launches`);
} finally {
    await browser.close();
}
