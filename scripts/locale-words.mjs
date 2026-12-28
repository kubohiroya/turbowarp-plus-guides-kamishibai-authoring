// SPDX-License-Identifier: MPL-2.0
import {hasJapanese} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';

/** Exact-match wording that also reaches the text inside JSON fields, such as titleScreen and macro arguments. */
export const localeWords = catalog => {
    const visit = value => typeof value === 'string' ? text(value) : Array.isArray(value) ? value.map(visit) :
        value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, visit(child)])) : value;
    const text = value => {
        if (!hasJapanese(value)) return value;
        // Argument IDs are named after the Japanese block and are never shown.
        if (/^(\[")?kamishibai-authoring-[\w-]+-argument-/.test(value)) return value;
        return /^(\[?\{")/.test(value) ? JSON.stringify(visit(JSON.parse(value))) : catalog.text(value);
    };
    return {text, visit};
};

/**
 * Words that stay in Japanese because they are what the unit teaches (`keep` in its wording file).
 * The template refuses Japanese in a translation, so they travel through it as marks: mask first, restore after.
 */
export const keptWords = (keep = []) => {
    const words = [...keep].sort((a, b) => b.length - a.length), mark = i => '\ue000' + i + '\ue001';
    const deep = (value, change) => typeof value === 'string' ? change(value) : Array.isArray(value) ? value.map(child => deep(child, change)) :
        value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, deep(child, change)])) : value;
    const hide = text => words.reduce((result, word, i) => result.replaceAll(word, mark(i)), text);
    const mask = value => Array.isArray(value) ? value.map(mask) : value && typeof value === 'object' ?
        Object.fromEntries(Object.entries(value).map(([key, child]) => [key, key === 'en' ? deep(child, hide) : mask(child)])) : value;
    return {mask, restore: value => deep(value, text => text.replace(/\ue000(\d+)\ue001/g, (_, i) => words[Number(i)])),
        strip: text => words.reduce((result, word) => result.replaceAll(word, ''), text)};
};

/** Everything a unit from 7 on needs to look up its wording. The unit's own wording wins over the shared wording. */
export const unitWords = (Catalog, where, source) => {
    const kept = keptWords(source.keep), wording = kept.mask(source);
    const own = new Set([...wording.strings ?? [], ...wording.resultLabels ?? []].map(entry => entry.ja));
    const catalog = new Catalog(where, wording.common.filter(entry => !own.has(entry.ja)), wording.strings, wording.resultLabels);
    const masked = localeWords(catalog);
    return {kept, wording, catalog, words: {text: value => kept.restore(masked.text(value)), visit: value => kept.restore(masked.visit(value))}};
};
