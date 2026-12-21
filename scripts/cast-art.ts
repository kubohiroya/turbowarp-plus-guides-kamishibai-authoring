// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';

/** Size of a character drawing. The SVG must carry its own shapes, because costumes cannot load anything else. */
export function drawingSize(svg: Uint8Array): [number, number] {
    const source = Buffer.from(svg).toString('utf8');
    assert.doesNotMatch(source, /<image|<script|<style|href=|url\(/, 'Draw the character with paths only');
    const size = source.match(/^<svg [^>]*?width="(\d+)" height="(\d+)"/);
    assert.ok(size, 'The character drawing needs a width and a height');
    // The App centres a costume by its viewBox, and the talk builder by its size.
    assert.ok(source.includes(`viewBox="0 0 ${size[1]} ${size[2]}"`), 'The viewBox must match the size');
    return [Number(size[1]), Number(size[2])];
}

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
