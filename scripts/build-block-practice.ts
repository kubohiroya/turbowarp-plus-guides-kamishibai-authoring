// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {bindRuntime, runtimeReference} from './kamishibai-loader.ts';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {projectRoot as root, appBasePath, readAppRelease} from './app-dependency.ts';
import {editorWorkspace} from './editor-workspace.ts';
import {storyBase} from './story-base.ts';
import {settingsFirst, splitLastScene} from './settings-layout.ts';
import {practiceAssets} from './practice-assets.ts';

const app = path.join(root, 'node_modules/@kubohiroya/turbowarp-kamishibai-app');
const source = path.join(root, 'exercises/blocks');
const output = path.join(root, 'docs/blocks');
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const component = (project: any) => project.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
const readProject = (files: Record<string, Uint8Array>) => JSON.parse(strFromU8(files['project.json']));

export async function buildBlockPractice(units: string[]) {
    const release = await readAppRelease(root);
    const base = await readFile(appBasePath(release.version));
    assert.equal(hash(base), release.artifact.sha256);
    assert.equal(JSON.parse(await readFile(path.join(app, 'package.json'), 'utf8')).version, release.version);
    const temp = await mkdtemp(path.join(tmpdir(), 'block-practice-'));
    const results = [];
    try {
        await mkdir(output, {recursive: true});
        const solo = path.join(temp, 'solo.sb3'), pair = path.join(temp, 'pair.sb3');
        await writeFile(solo, await storyBase(base));
        await writeFile(pair, await storyBase(base, true));
        for (const id of units) {
            let actorBase = ['include', 'macro', 'variable', 'repeat', 'manual', 'split'].includes(id) ? solo : pair;
            if (['sound', 'sparkle', 'signal', 'faces'].includes(id)) {
                actorBase = path.join(temp, 'extras.sb3');
                await writeFile(actorBase, await practiceAssets(await readFile(pair), id));
            }
            // The finished sample of unit 7 is its practice work after the learner's own split.
            const filename = (id === 'split' ? 'include' : id) + '.k4.yml';
            async function build(command: string, ...args: string[]) {
                const target = path.join(temp, command + '.sb3');
                execFileSync(process.execPath, [path.join(app, 'bin/turbowarp-kamishibai.mjs'),
                    command, '--base', actorBase, '--output', target, ...args], {stdio: ['ignore', 'ignore', 'inherit']});
                return unzipSync(await readFile(target));
            }
            const files = await build('author-block-dsl', '--input', path.join(source, filename));
            const project = readProject(files);
            if (id === 'pose') {
                // The editable authoring command keeps references. The distribution builder embeds the model.
                const bundle = await build('build-dsl4', '--project-root', source, '--source', filename,
                    '--control-profile', 'production', '--channel', 'bundled', '--replace-existing');
                component(project).assets = component(readProject(bundle)).assets;
            }
            const blocks = project.targets[0].blocks;
            const y = settingsFirst(blocks);
            Object.assign(blocks.dsl4SourceHat, {x: 0, y});
            if (id === 'include' || id === 'split') Object.assign(blocks.dsl4SourceHat1, {x: 0, y: y + 490});
            if (id === 'split') splitLastScene(blocks, 'end.k4.yml');
            blocks.titleFlag.x = blocks.titleStageClick.x = 2400;
            const official = await readFile(path.join(app, 'dist/extensions/kubohiroyakamishibai4/authored.js'));
            const digest = createHash('sha256').update(official).digest('hex');
            assert.equal(createHash('sha256').update(Buffer.from(project.extensionURLs.kubohiroyakamishibai4.split(',')[1], 'base64')).digest('hex'), digest);
            bindRuntime(project, runtimeReference(release.version, 'authoring', digest));
            files['project.json'] = strToU8(JSON.stringify(project));
            files['tw-plus/workspace.json'] = strToU8(JSON.stringify(editorWorkspace(project, {
                'lesson-practice': {kind: 'sprite', name: 'Stage', stage: true, section: 0,
                    pane: {code: {scale: 0.65, x: 0, y: 80}}}
            }, 'drawer')));
            const bytes = zipSync(files, {mtime: new Date(1980, 0, 1)});
            await writeFile(path.join(output, id + '.sb3'), bytes);
            results.push({id, sha256: hash(bytes), bytes: bytes.length});
            console.log('block practice', id, bytes.length);
        }
        return results;
    } finally {
        await rm(temp, {recursive: true, force: true});
    }
}
