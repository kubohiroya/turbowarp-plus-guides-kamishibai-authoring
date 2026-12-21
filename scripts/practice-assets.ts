// SPDX-License-Identifier: MPL-2.0
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {projectRoot} from './app-dependency.ts';
import {drawingSize, mokoScale, practiceDrawing} from './cast-art.ts';

// Short original cues, rendered as mono 16-bit PCM at build time.
function melody(notes: number[], duration: number) {
    const rate = 22050, length = Math.round(duration * rate), count = length * notes.length;
    const wav = Buffer.alloc(44 + count * 2);
    wav.write('RIFF');
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(2 * rate, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(count * 2, 40);
    for (let i = 0; i < count; i++) {
        const t = (i % length) / rate;
        const envelope = Math.min(1, t * 100) * (1 - (i % length) / length) ** 2;
        const frequency = notes[Math.floor(i / length)];
        wav.writeInt16LE(Math.round(10500 * envelope * Math.sin(2 * Math.PI * frequency * t)), 44 + i * 2);
    }
    return wav;
}

export async function practiceAssets(base: Uint8Array, id: string) {
    const files = unzipSync(base);
    const project = JSON.parse(strFromU8(files['project.json']));
    const [stage, , moko] = project.targets;
    function asset(name: string, dataFormat: string, bytes: Buffer) {
        const assetId = createHash('md5').update(bytes).digest('hex');
        const md5ext = assetId + '.' + dataFormat;
        files[md5ext] = bytes;
        return {name, assetId, md5ext, dataFormat};
    }
    if (id === 'sound') {
        for (const [name, wav] of [['Walk', melody([262, 330, 392, 330, 294, 349, 392, 294], .45)],
            ['Bell', melody([784, 1047, 1568], .15)]] as const) {
            stage.sounds.push({...asset(name, 'wav', wav), rate: 22050, sampleCount: (wav.length - 44) / 2, format: ''});
        }
    }
    if (id === 'sparkle') {
        const star = await readFile(projectRoot + '/exercises/blocks/gold.svg');
        project.targets.push({...structuredClone(moko), name: 'Star', layerOrder: project.targets.length,
            costumes: [{...asset('Gold', 'svg', star), rotationCenterX: 32, rotationCenterY: 32}]});
    }
    if (id === 'faces') {
        for (const [name, expression] of [['Wow', 'surprise'], ['Happy', 'celebrate']]) {
            const image = practiceDrawing(await readFile(projectRoot + '/story/assets/moko-' + expression + '.svg'), mokoScale);
            const [width, height] = drawingSize(image);
            moko.costumes.push({...asset(name, 'svg', image), rotationCenterX: width / 2, rotationCenterY: height / 2});
        }
    }
    if (id === 'signal') {
        for (const [name, offset, axis] of [['jump', 90, 'y'], ['step', -80, 'x']] as const) {
            stage.broadcasts[name] = name;
            const receive = name + 'Hat', start = name + 'Start', end = name + 'End';
            moko.blocks[receive] = {opcode: 'event_whenbroadcastreceived', next: start, parent: null, inputs: {},
                fields: {BROADCAST_OPTION: [name, name]}, shadow: false, topLevel: true, x: 10, y: axis === 'y' ? 25 : 240};
            for (const [block, parent, next, x, y] of [
                [start, receive, end, axis === 'x' ? 110 + offset : 110, axis === 'y' ? -65 + offset : -65],
                [end, start, null, 110, -65]
            ] as const) {
                moko.blocks[block] = {opcode: 'motion_glidesecstoxy', next, parent, fields: {}, shadow: false,
                    topLevel: false, inputs: {SECS: [1,[4,'0.7']], X: [1,[4,String(x)]], Y: [1,[4,String(y)]]}};
            }
        }
    }
    files['project.json'] = strToU8(JSON.stringify(project));
    return zipSync(files, {mtime: new Date(1980, 0, 1)});
}
