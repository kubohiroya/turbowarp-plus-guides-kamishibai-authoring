// SPDX-License-Identifier: MPL-2.0
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import {lessonManifest} from './lesson-dsl.ts';

export const blockUnits = ['include', 'macro', 'variable', 'repeat', 'click', 'pose', 'condition', 'choice', 'memory', 'list', 'reader', 'move', 'sound', 'sparkle', 'signal', 'faces', 'ending', 'language', 'finale'];

export async function readBlockLessons(root: string) {
    return Promise.all(blockUnits.map(async id => {
        const sourcePath = 'blocks/' + id + '.k4.yml';
        const source = await readFile(path.join(root, 'story', sourcePath), 'utf8');
        const document = YAML.parse(source);
        const manifest = lessonManifest(document, {annotations: {}, operationWaits: {}});
        return {id, name: id + '-talk', sourcePath, source, document, manifest};
    }));
}

// Keep the fallback visible beside both launch buttons, including on local previews.
export const runViewHelp = `<p class="run-help"><strong>会話を進める</strong><br>会話をクリックします。始まらないときは会話の緑の旗を押しましょう。</p>
<p class="title-help"><strong>練習作品を始めるとき</strong><br>緑の旗が見えないときは、画面上部の「実行画面を開く」の右端の「▾」を押し、「引出しで表示」を選びます。実行画面の左上の緑の旗を押します。表紙が出たら、緑色の「紙芝居を始める」を押します。ブロックに重なるときは、実行画面の上の余白をドラッグして動かします。</p>`;
