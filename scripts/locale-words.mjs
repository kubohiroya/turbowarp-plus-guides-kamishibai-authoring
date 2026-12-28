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
