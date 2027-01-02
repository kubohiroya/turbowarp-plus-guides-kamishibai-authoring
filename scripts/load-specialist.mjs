// SPDX-License-Identifier: MPL-2.0
// 用語索引は、共通の単元に続けて、ブロック図鑑の会話（docs/blocks）も対象にする。
import {fileURLToPath} from 'node:url';
import {buildGlossary} from '@kubohiroya/turbowarp-plus-guides-template/src/specialist-glossary.mjs';
import {readCourse} from './lesson-dsl.ts';
import {readBlockLessons} from './block-lessons.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const {course, lessons} = await readCourse(root);
for (const l of await readBlockLessons(root)) lessons.push({...l, entry: {id: 'block-' + l.id}});
export const glossaryFiles = buildGlossary(root, course, lessons, process.argv.includes('--check'));
