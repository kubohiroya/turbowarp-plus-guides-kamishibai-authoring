// SPDX-License-Identifier: MPL-2.0
import {storyBase} from './story-base.ts';
import assert from 'node:assert/strict';
import {bindRuntime, runtimeReference} from './kamishibai-loader.ts';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {editorWorkspace} from './editor-workspace.ts';
import {settingsFirst} from './settings-layout.ts';
import {appBasePath, projectRoot, readAppRelease} from './app-dependency.ts';

/**
 * Build the starter as a block script SB3 that learners open and edit in TurboWarp Plus Editor.
 *
 * The backdrops and Pura's costume go into Scratch's own costume slots, and the script names them
 * with the compact asset forms (`backdrop`, `costume:Pura`). Learners then change a picture in the
 * Backdrops tab and a line in the speech block, with no YAML or build step on their side.
 */
const release = await readAppRelease();
const base = await readFile(appBasePath(release.version));
assert.equal(base.length, release.artifact.size);
assert.equal(createHash('sha256').update(base).digest('hex'), release.artifact.sha256);
const builder = path.join(projectRoot, 'node_modules/@kubohiroya/turbowarp-kamishibai-app');
const pkg = JSON.parse(await readFile(path.join(builder, 'package.json'), 'utf8'));
assert.equal(pkg.version, release.version);

const root = path.join(projectRoot, 'exercises/starter');
const temporary = await mkdtemp(path.join(tmpdir(), 'kamishibai-starter-'));
try {
  const actorBase = path.join(temporary, 'actor-base.sb3');
  const authored = path.join(temporary, 'starter-blocks.sb3');
  await writeFile(actorBase, await storyBase(base));
  execFileSync(process.execPath, [
    path.join(builder, 'bin/turbowarp-kamishibai.mjs'), 'author-block-dsl',
    '--input', path.join(root, 'starter.k4.yml'), '--base', actorBase, '--output', authored,
  ], {stdio: ['ignore', 'ignore', 'inherit']});

  // The Stage's code area opens on the settings with the story below. The title scripts stand aside.
  const output = unzipSync(await readFile(authored));
  const authoredProject = JSON.parse(strFromU8(output['project.json']));
  const authoredStage = authoredProject.targets.find((target: {isStage: boolean}) => target.isStage);
  const hat = authoredStage.blocks.dsl4SourceHat;
  assert.ok(hat?.topLevel, 'author-block-dsl must emit the story hat as dsl4SourceHat');
  Object.assign(hat, {x: 0, y: settingsFirst(authoredStage.blocks)});
  authoredStage.blocks.titleFlag.x = authoredStage.blocks.titleStageClick.x = 1200;
  const official = await readFile(path.join(builder, 'dist/extensions/kubohiroyakamishibai4/authored.js'));
  const digest = createHash('sha256').update(official).digest('hex');
  assert.equal(createHash('sha256').update(Buffer.from(authoredProject.extensionURLs.kubohiroyakamishibai4.split(',')[1], 'base64')).digest('hex'), digest);
  bindRuntime(authoredProject, runtimeReference(release.version, 'authoring', digest));
  output['project.json'] = strToU8(JSON.stringify(authoredProject));
  output['tw-plus/workspace.json'] = strToU8(JSON.stringify(editorWorkspace(authoredProject, {
    'lesson-practice': {kind: 'sprite', name: 'Stage', stage: true, section: 0,
      pane: {code: {scale: 0.65, x: 0, y: 80}}},
  }, 'drawer')));
  const bytes = zipSync(output, {mtime: new Date(1980, 0, 1)});

  const filename = 'starter-4.0.sb3';
  await mkdir(path.join(projectRoot, 'docs/work'), {recursive: true});
  await writeFile(path.join(projectRoot, 'docs/work', filename), bytes);
  console.log(JSON.stringify({
    filename: `docs/work/${filename}`,
    app: release.version,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }, null, 2));
} finally {
  await rm(temporary, {recursive: true, force: true});
}
