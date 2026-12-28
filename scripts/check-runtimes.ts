// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {strFromU8, unzipSync} from 'fflate';
import {readLocales} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import {projectRoot, readAppRelease} from './app-dependency.ts';
import {blockUnits} from './block-lessons.ts';
import {practiceFiles, translatedBlocks} from './block-locale.ts';
import {runtimeReference} from './kamishibai-loader.ts';

export const catalogURL = 'https://kubohiroya.github.io/turbowarp-plus-packages/extensions-v1.json';
const app = '@kubohiroya/turbowarp-kamishibai-app';
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
type Runtime = ReturnType<typeof runtimeReference>;
type Build = {url: string; sha256: string};
type Catalog = {
    schemaVersion: number;
    revoked: string[];
    extensions: (Build & {id: string; package: string; version: string; unsandboxed: string; variants?: Build[]})[];
};

export function checkProject(project: any, expected: Runtime | null) {
    assert.deepEqual(project.extensionURLs ?? {}, {}, 'Unexpected second code source');
    if (!expected) {
        assert.deepEqual(project.extensions, ['kubohiroyaeditorguide']);
        assert.deepEqual(project.turboWarpPlus?.extensions ?? [], []);
        return;
    }
    assert.deepEqual(project.extensions, [expected.id]);
    assert.equal(project.turboWarpPlus?.schemaVersion, 1);
    assert.deepEqual(project.turboWarpPlus.extensions, [expected]);
}

const options = () => ({cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000)} as const);

export async function checkDistribution(catalog: Catalog, spec: Runtime, get = fetch) {
    assert.equal(catalog.schemaVersion, 1);
    assert.ok(Array.isArray(catalog.revoked) && catalog.revoked.every(hash => /^[a-f0-9]{64}$/.test(hash)));
    assert.ok(!catalog.revoked.includes(spec.sha256), 'Revoked runtime');
    const matches = catalog.extensions.filter(entry => entry.id === spec.id);
    assert.equal(matches.length, 1, 'Missing or ambiguous runtime');
    const [entry] = matches;
    assert.equal(entry.package, app);
    assert.equal(entry.unsandboxed, 'required');
    assert.match(entry.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    // Compare entry points across versions, then verify the bytes at the project's exact URL.
    const url = spec.source.url;
    const current = url.replace(/@\d+\.\d+\.\d+\//, '@' + entry.version + '/');
    const builds = [entry, ...(entry.variants ?? [])].filter(build => build.url === current);
    assert.equal(builds.length, 1, 'Missing or ambiguous official route: ' + current);
    assert.match(builds[0].sha256, /^[a-f0-9]{64}$/);
    assert.ok(!catalog.revoked.includes(builds[0].sha256), 'Revoked catalog build');
    if (url === current) assert.equal(builds[0].sha256, spec.sha256, url);
    const response = await get(url, options());
    assert.ok(response.ok, url + ' HTTP ' + response.status);
    assert.equal(sha(new Uint8Array(await response.arrayBuffer())), spec.sha256, url);
}

async function verifyCourse() {
    const {version} = await readAppRelease();
    const root = path.join(projectRoot, 'node_modules', app);
    assert.equal(JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).version, version);
    const playback = runtimeReference(version, 'playback',
        sha(await readFile(path.join(root, 'dist/builder/generated/dsl4-playback-runtime-extension.js'))));
    const authoring = runtimeReference(version, 'authoring',
        sha(await readFile(path.join(root, 'dist/extensions/kubohiroyakamishibai4/authored.js'))));
    const course = JSON.parse(await readFile(path.join(projectRoot, 'story/course.json'), 'utf8'));
    const expected = new Map<string, Runtime | null>([
        ['work/guide-example.sb3', null],
        ['work/first-story.sb3', authoring],
        ['work/starter-4.0.sb3', authoring],
        ['blocks/manual.sb3', authoring],
        ['blocks/split.sb3', authoring],
        ['work/' + course.legacyName + '-4.0.sb3', playback]
    ]);
    for (const {id} of course.lessons) expected.set('work/' + id + '-4.0.sb3', playback);
    for (const id of blockUnits) {
        expected.set('blocks/' + id + '.sb3', authoring);
        expected.set('blocks/' + id + '-talk-4.0.sb3', playback);
    }
    // Units 1-6 are always translated. Later units are added one by one.
    const japanese = [...expected];
    for (const locale of await readLocales(projectRoot)) {
        const blocks = (await translatedBlocks(projectRoot, locale)).flatMap(id => [id + '-talk-4.0', ...practiceFiles(id)]).map(file => `blocks/${file}.sb3`);
        for (const [name, spec] of japanese) if (name.startsWith('work/') || blocks.includes(name)) expected.set(locale + '/' + name, spec);
    }
    const docs = path.join(projectRoot, 'docs');
    const files = (await readdir(docs, {recursive: true})).filter(name => /\.sb3$/i.test(name));
    assert.deepEqual(files.map(name => name.split(path.sep).join('/')).sort(), [...expected.keys()].sort());
    for (const [name, spec] of expected) {
        try {
            const archive = unzipSync(await readFile(path.join(docs, name)), {
                filter: entry => entry.name === 'project.json'
            });
            checkProject(JSON.parse(strFromU8(archive['project.json'])), spec);
        } catch (cause) {
            throw new Error('Invalid runtime in ' + name, {cause});
        }
    }
    const response = await fetch(catalogURL, options());
    assert.ok(response.ok, 'Catalog HTTP ' + response.status);
    const catalog = await response.json();
    await Promise.all([playback, authoring].map(spec => checkDistribution(catalog, spec)));
    console.log({version, projects: expected.size, playback: playback.sha256, authoring: authoring.sha256});
}

if (fileURLToPath(import.meta.url) === process.argv[1]) await verifyCourse();
