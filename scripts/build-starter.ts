import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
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
const md5 = (bytes: Uint8Array) => createHash('md5').update(bytes).digest('hex');
const files = unzipSync(base);
const project = JSON.parse(strFromU8(files['project.json']));
const stage = project.targets.find((target: {isStage: boolean}) => target.isStage);
for (const name of ['Day', 'Night']) {
  const svg = await readFile(path.join(root, `assets/${name.toLowerCase()}.svg`));
  const assetId = md5(svg);
  files[`${assetId}.svg`] = svg;
  stage.costumes.push({
    name, assetId, md5ext: `${assetId}.svg`, dataFormat: 'svg', rotationCenterX: 240, rotationCenterY: 180,
  });
}
const spriteArt = await readFile(path.join(root, 'assets/pura.png'));
const spriteId = md5(spriteArt);
files[`${spriteId}.png`] = spriteArt;
project.targets.push({
  isStage: false, name: 'Pura', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
  currentCostume: 0, costumes: [{
    name: 'PuraIdle', assetId: spriteId, md5ext: `${spriteId}.png`, dataFormat: 'png', bitmapResolution: 2,
    rotationCenterX: 656, rotationCenterY: 599.5,
  }],
  sounds: [], volume: 100, layerOrder: project.targets.length,
  visible: false, x: 0, y: 0, size: 18, direction: 90, draggable: false, rotationStyle: "don't rotate",
});
files['project.json'] = strToU8(JSON.stringify(project));

const temporary = await mkdtemp(path.join(tmpdir(), 'kamishibai-starter-'));
try {
  const actorBase = path.join(temporary, 'actor-base.sb3');
  const authored = path.join(temporary, 'starter-blocks.sb3');
  await writeFile(actorBase, zipSync(files, {mtime: new Date(1980, 0, 1)}));
  execFileSync(process.execPath, [
    path.join(builder, 'bin/turbowarp-kamishibai.mjs'), 'author-block-dsl',
    '--input', path.join(root, 'starter.k4.yml'), '--base', actorBase, '--output', authored,
  ], {stdio: ['ignore', 'ignore', 'inherit']});

  // Put the story's script next to the title scripts, where the Stage's code area opens.
  const output = unzipSync(await readFile(authored));
  const authoredProject = JSON.parse(strFromU8(output['project.json']));
  const authoredStage = authoredProject.targets.find((target: {isStage: boolean}) => target.isStage);
  const hat = authoredStage.blocks.dsl4SourceHat;
  assert.ok(hat?.topLevel, 'author-block-dsl must emit the story hat as dsl4SourceHat');
  Object.assign(hat, {x: 0, y: 260});
  output['project.json'] = strToU8(JSON.stringify(authoredProject));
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
