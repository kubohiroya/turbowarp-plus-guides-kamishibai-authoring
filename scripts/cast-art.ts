// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {drawingSize} from '@kubohiroya/turbowarp-plus-guides-template/src/cast-art.mjs';

export {drawingSize};

/**
 * The practice scripts place Pura at 18% and Moko at 72%, because their first pictures had different sizes.
 * Those numbers are visible to learners, so the drawings are resized instead of the scripts.
 */
export const puraScale = 2, mokoScale = 0.5;

/** The same shapes at another costume size. */
export function practiceDrawing(svg: Uint8Array, scale: number) {
    const [width, height] = drawingSize(svg), source = Buffer.from(svg).toString('utf8');
    const size = `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g transform="scale(.25)">`;
    assert.ok(source.includes(size), 'The character drawing must start with its size and one scaled group');
    const [w, h] = [width * scale, height * scale];
    return Buffer.from(source.replace(size, `width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g transform="scale(${0.25 * scale})">`));
}
