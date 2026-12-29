// SPDX-License-Identifier: MPL-2.0
import {editorWorkspace} from './editor-workspace.ts';
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';

/** Leave only the daytime backdrop connected. Loose stacks are the learner's building blocks. */
export async function buildFirstStory(root: string) {
    const work = path.join(root, 'docs/work');
    const files = unzipSync(await readFile(path.join(work, 'starter-4.0.sb3')));
    const project = JSON.parse(strFromU8(files['project.json']));
    const blocks = project.targets.find((t: any) => t.isStage).blocks;
    const top = blocks.dsl4SourceHat.y;
    files['tw-plus/workspace.json'] = strToU8(JSON.stringify(editorWorkspace(project, {
        'lesson-practice': {kind: 'sprite', name: 'Stage', stage: true, section: 0,
            pane: {code: {scale: 0.65, x: 0, y: 80}}}
    }, 'drawer')));
    const titleScreen = Object.values(blocks).find((b: any) => b.opcode.endsWith('__titleScreen')) as any;
    const info = JSON.parse(titleScreen.inputs.VALUE[1][1]);
    titleScreen.inputs.VALUE[1][1] = JSON.stringify({...info, title: '練習作品'});
    const greet = Object.values(blocks).find((b: any) =>
        b.opcode.endsWith('__scene') && b.inputs.SCENE[1][1] === 'greet') as any;
    const detach = (parent: any, command: string, y: number) => {
        const block = blocks[parent.next];
        assert.ok(block?.opcode.endsWith('__' + command), 'Expected ' + command);
        parent.next = null;
        Object.assign(block, {parent: null, topLevel: true, x: 0, y});
        return block;
    };
    // The editor shows the arguments of `show` on lines of their own. Each loose stack stays clear of the greet
    // frame while it grows with the stacks above.
    const show = detach(blocks[greet.inputs.SUBSTACK[1]], 'show', top + 241);
    const say = detach(show, 'sayText', top + 611);
    say.inputs.TEXT[1][1] = 'ここにセリフを書く';
    detach(greet, 'scene', top + 766);
    detach(say, 'goto', top + 686);
    files['project.json'] = strToU8(JSON.stringify(project));
    await writeFile(path.join(work, 'first-story.sb3'), zipSync(files, {mtime: new Date(1980, 0, 1)}));
}
