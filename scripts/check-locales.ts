// SPDX-License-Identifier: MPL-2.0
// Translated projects have the Japanese blocks, IDs and layout; no Japanese is left; page links resolve.
// The template's check:locales expects a practice sprite in each conversation. Here the practice is a separate project.
import {hasJapanese, readLocales} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {strFromU8, unzipSync} from 'fflate';
import YAML from 'yaml';
import {practiceFiles, translatedBlocks} from './block-locale.ts';
import {localeProjects} from './build-locale.ts';
import {keptWords} from './locale-words.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const groups = ['variables', 'lists', 'broadcasts', 'blocks', 'comments'];
const strings = (value: any): string[] => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
const shape = (project: any) => project.targets.map((t: any) => ({
    blocks: Object.fromEntries(Object.entries<any>(t.blocks).map(([id, b]) => [id, Array.isArray(b) ? b[0] :
        {opcode: b.opcode, next: b.next, parent: b.parent, x: b.x, y: b.y, inputs: Object.keys(b.inputs), fields: Object.keys(b.fields)}])),
    ids: groups.map(group => Object.keys(t[group] ?? {})), x: t.x, y: t.y, layer: t.layerOrder, costumes: t.costumes.length}));

/** Variables of the pinned runtime ("ポーズ認識", "チャージ") are the same in every language. */
export function compareLocaleProject(japanese: Uint8Array, translated: Uint8Array, name: string, runtimeNames: Set<string>, keep: string[] = []) {
    const strip = keptWords(keep).strip, hasJapaneseLeft = (text: string) => hasJapanese(strip(text));
    const read = (bytes: Uint8Array) => { const files = unzipSync(bytes); return {files, project: JSON.parse(strFromU8(files['project.json']!))}; };
    const ja = read(japanese), en = read(translated);
    assert.deepEqual(shape(en.project), shape(ja.project), `${name}: blocks differ from the Japanese project`);
    for (const target of en.project.targets) {
        const ids = new Set(groups.flatMap(group => Object.keys(target[group] ?? {})));
        // Argument IDs are named after the Japanese block; learners never see them.
        const left = strings(target).filter(text => hasJapaneseLeft(text) && !ids.has(text) && !runtimeNames.has(text) && !/^\["[\w-]+-argument-/.test(text));
        assert.deepEqual(left, [], `${name}: Japanese left in ${target.name}`);
    }
    const source = en.project.extensionStorage?.kubohiroyakamishibai4?.components?.kubohiroyakamishibairuntime4?.source;
    if (source) assert.deepEqual(strings(YAML.parse(source.text)).filter(hasJapaneseLeft), [], `${name}: Japanese left in the script`);
    for (const [file, bytes] of Object.entries(en.files)) if (file.endsWith('.svg'))
        assert.deepEqual([...strFromU8(bytes).matchAll(/<text[^>]*>([^<]*)/g)].map(m => m[1]!).filter(hasJapaneseLeft), [], `${name}: Japanese left in ${file}`);
}

export async function checkLocales() {
    const course = JSON.parse(await readFile(path.join(root, 'story/course.json'), 'utf8'));
    const names = [...course.lessons.map((l: any) => l.id + '-4.0.sb3'), course.legacyName + '-4.0.sb3', ...localeProjects];
    const locales = await readLocales(root);
    assert.ok(locales.length, 'No locales');
    for (const locale of locales) {
        for (const name of names) compareLocaleProject(await readFile(path.join(root, 'docs/work', name)),
            await readFile(path.join(root, 'docs', locale, 'work', name)), `${locale}/${name}`, new Set(['ポーズ認識', 'チャージ']));
        const blocks = await translatedBlocks(root, locale);
        // Unit 24 teaches a bilingual story: the Japanese words in its `keep` list stay.
        const kept = new Map(await Promise.all(blocks.map(async id => [id, YAML.parse(await readFile(
            path.join(root, 'story/locales', locale, 'blocks', id + '.yml'), 'utf8')).keep ?? []] as const)));
        const blockFiles = blocks.flatMap(id => [id + '-talk-4.0.sb3', ...practiceFiles(id).map(file => file + '.sb3')].map(name => ({id, name})));
        for (const {id, name} of blockFiles) compareLocaleProject(await readFile(path.join(root, 'docs/blocks', name)),
            await readFile(path.join(root, 'docs', locale, 'blocks', name)), `${locale}/blocks/${name}`, new Set(['ポーズ認識', 'チャージ']), kept.get(id));
        const pages = ['index.html', 'glossary.html', ...blocks.map(id => `blocks/${id}.html`)];
        for (const page of pages) {
            const from = path.join(root, 'docs', locale, page), html = await readFile(from, 'utf8');
            const prose = html.replace(/<(a|small)\b[^>]* lang="ja"[^>]*>[^<]*<\/\1>/g, '');
            const unit = page.startsWith('blocks/') ? kept.get(path.basename(page, '.html'))! : [...kept.values()].flat();
            assert.deepEqual(keptWords(unit).strip(prose).split('\n').filter(hasJapanese), [], `${locale}/${page}: Japanese left`);
            for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
                const own = `https://kubohiroya.github.io/turbowarp-plus-guides-${course.id}/`;
                const address = link!.replaceAll('&amp;', '&'), opened = /^https?:/.test(address) ? new URL(address).searchParams : new URLSearchParams();
                for (const key of ['project_url', 'tutorial_url']) {
                    const url = opened.get(key);
                    if (url?.startsWith(own)) await readFile(path.join(root, 'docs', url.slice(own.length)));
                }
                if (/^https?:/.test(address)) continue;
                const [file, hash] = address.split('#');
                const bytes = await readFile(file ? path.resolve(path.dirname(from), file) : from);
                if (hash) assert.equal(bytes.toString('utf8').split(`id="${hash}"`).length, 2, `${locale}/${page}: ${link}`);
            }
        }
        console.log(`${locale}: ${names.length + blockFiles.length} projects and ${pages.length} pages checked`);
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await checkLocales();
