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
