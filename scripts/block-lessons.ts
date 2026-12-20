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
export const runViewHelp = `<p class="run-help"><strong>会話や緑の旗が見えないとき</strong><br>プラのコードが空でも大丈夫。右側に「実行画面」タブがあれば押します。なければエディター上部の赤い「実行画面を開く」を押し、開いた別のウィンドウを見ましょう。①の会話が始まらなければ緑の旗を押します。</p>
<p class="title-help"><strong>②で作品を始めるとき</strong><br>緑の旗を押します。表紙が出たら、緑色の「紙芝居を始める」を押します。読み終わって表紙に戻ったら、同じボタンでもう一度読めます。</p>`;
