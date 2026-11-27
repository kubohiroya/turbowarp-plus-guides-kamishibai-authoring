import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {appBasePath, projectRoot, readAppRelease} from './app-dependency.ts';

const release = await readAppRelease();
const base = await readFile(appBasePath(release.version));
assert.equal(base.length, release.artifact.size);
assert.equal(createHash('sha256').update(base).digest('hex'), release.artifact.sha256);
const source = 'starter.k4.yml';
const root = path.join(projectRoot, 'exercises/starter');
const builder = path.join(projectRoot, 'node_modules/@kubohiroya/turbowarp-kamishibai-app');
const pkg = JSON.parse(await readFile(path.join(builder, 'package.json'), 'utf8'));
assert.equal(pkg.version, release.version);
const schema = JSON.parse(await readFile(path.join(builder, 'schema/dsl-4.schema.json'), 'utf8'));
const {buildDsl4RuntimeComponent, createDsl4ProductionSourceFrontend, dsl4CliDefaultLimits} =
  await import(pathToFileURL(path.join(builder, 'dist/builder/index.js')).href);

const files = unzipSync(base);
const project = JSON.parse(strFromU8(files['project.json']));
const spriteArt = await readFile(path.join(root, 'assets/pura.png'));
const assetId = createHash('md5').update(spriteArt).digest('hex');
const md5ext = assetId + '.png';
files[md5ext] = spriteArt;
const stage = project.targets.find((target: {isStage: boolean}) => target.isStage);
stage.blocks.titleFlagShow.next = 'starterStart';
stage.blocks.starterStart = {
  opcode: 'kubohiroyakamishibai4_kubohiroyakamishibairuntime4__closeTitle',
  next: null, parent: 'titleFlagShow', inputs: {}, fields: {}, shadow: false, topLevel: false
};
delete stage.blocks.titleStageClick;
delete stage.blocks.titleStageClickClose;
project.targets.push({
  isStage: false, name: 'Pura', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
  currentCostume: 0, costumes: [{
    name: 'PuraIdle', assetId, md5ext, dataFormat: 'png', bitmapResolution: 2,
    rotationCenterX: 656, rotationCenterY: 599.5
  }],
  sounds: [], volume: 100, layerOrder: project.targets.length,
  visible: false, x: 0, y: 0, size: 18, direction: 90, draggable: false, rotationStyle: "don't rotate"
});
files['project.json'] = strToU8(JSON.stringify(project));
const {bytes} = await buildDsl4RuntimeComponent({
  baseSb3Bytes: zipSync(files, {mtime: new Date(1980, 0, 1)}),
  projectRoot: root,
  sourceManifest: {formatVersion: 1, mode: 'external', sourceId: source, path: source},
  sourceFrontend: createDsl4ProductionSourceFrontend(schema, {narrativeControlEnabled: true}),
  controlProfile: 'production',
  channel: 'bundled',
  ...dsl4CliDefaultLimits,
  featureFlags: {dsl4Runtime: true, dsl4AppShell: true, dsl4NarrativeControl: true,
    dsl4BroadcastMessageAndWait: true, dsl4TurboWarpActionSurface: true},
  replaceExisting: true,
  embeddedSourceDocuments: true
});
await mkdir(path.join(projectRoot, '.tmp'), {recursive: true});
await writeFile(path.join(projectRoot, '.tmp/starter.sb3'), bytes);
console.log('.tmp/starter.sb3');
