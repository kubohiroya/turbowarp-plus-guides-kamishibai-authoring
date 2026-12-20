// SPDX-License-Identifier: MPL-2.0
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {projectRoot} from './app-dependency.ts';

const root = path.join(projectRoot, 'exercises/starter');
const md5 = (bytes: Uint8Array) => createHash('md5').update(bytes).digest('hex');

export async function storyBase(base: Uint8Array, withMoko = false) {
    const files = unzipSync(base);
    const project = JSON.parse(strFromU8(files['project.json']));
    // Seed every exercise with the same authoring build. Older CLIs retain the
    // base runtime for action macros, producing different bytes after wrapping.
    const runtime = await readFile(path.join(projectRoot, 'node_modules/@kubohiroya',
        'turbowarp-kamishibai-app/dist/builder/generated/dsl4-narrative-authoring-runtime-extension.js'));
    project.extensionURLs.kubohiroyakamishibai4 = 'data:text/javascript;base64,' + runtime.toString('base64');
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
    if (withMoko) {
        const image = await readFile(path.join(projectRoot, 'story/assets/moko-think.png'));
        const assetId = md5(image);
        files[assetId + '.png'] = image;
        const sprite = structuredClone(project.targets.at(-1));
        Object.assign(sprite, {name: 'Moko', layerOrder: project.targets.length});
        Object.assign(sprite.costumes[0], {name: 'MokoIdle', assetId, md5ext: assetId + '.png',
            rotationCenterX: image.readUInt32BE(16) / 2, rotationCenterY: image.readUInt32BE(20) / 2});
        project.targets.push(sprite);
    }
    files['project.json'] = strToU8(JSON.stringify(project));
    return zipSync(files, {mtime: new Date(1980, 0, 1)});
}
