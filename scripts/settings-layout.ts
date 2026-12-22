// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';

/** Put the settings hat at the top of the code area and return the y where the story can start below it. */
export function settingsFirst(blocks: Record<string, any>) {
    const hats = Object.values(blocks).filter(b => b.opcode.endsWith('__kamishibaiConfig'));
    assert.equal(hats.length, 1);
    Object.assign(hats[0], {x: 0, y: 0});
    let y = 130;
    for (let id = hats[0].next; id; id = blocks[id].next) y += 57;
    return y;
}

/** Move the last scene of the second script under a new hat and include it by name, as the learner does in unit 7. */
export function splitLastScene(blocks: Record<string, any>, name: string) {
    const day = blocks.dsl4SourceHat, night = blocks.dsl4SourceHat1;
    let scene = night.next;
    while (blocks[scene].next) scene = blocks[scene].next;
    assert.notEqual(scene, night.next, 'The night script keeps its first scene');
    blocks[blocks[scene].parent].next = null;
    blocks[scene].parent = 'splitHat';
    const label = [1, [10, name]];
    blocks.splitHat = {...structuredClone(night), next: scene, inputs: {...structuredClone(night.inputs), LABEL: label}, y: night.y + 57 + 460};
    night.y += 57;
    const first = blocks[day.next];
    assert.ok(first.opcode.endsWith('__includeBlocks'));
    blocks.splitInclude = {...structuredClone(first), parent: day.next, inputs: {LABEL: structuredClone(label)}};
    blocks[first.next].parent = 'splitInclude';
    first.next = 'splitInclude';
}
