// SPDX-License-Identifier: MPL-2.0
export type ProjectMode = 'play' | 'view' | 'edit';

const labels = {play: '再生専用', view: '閲覧専用', edit: '編集可能'};

export function projectHref(root: string, file: string, mode: ProjectMode, tutorial?: string, lang = 'ja') {
    const url = new URL('https://kubohiroya.github.io/turbowarp-plus-editor/editor.html');
    const set = (key: string, value: string) => url.searchParams.set(key, value);
    set('lang', lang);
    set('mode', mode);
    if (mode === 'edit') set('screen', 'editor');
    if (mode === 'play') {
        set('screen', 'player');
        set('autoplay', '1');
    }
    const absolute = (name: string) => root + '/' + name.split('/').at(-1);
    if (tutorial) {
        if (mode !== 'edit' || absolute(file) === absolute(tutorial)) throw new Error('Expected a separate exercise');
        set('tutorial_url', absolute(tutorial));
    }
    set('project_url', absolute(file));
    return url.href.replaceAll('&', '&amp;');
}

export function projectLink(root: string, file: string, mode: ProjectMode, label: string, tutorial?: string) {
    const pair = tutorial ? ` data-tutorial="${tutorial}"` : '';
    const badge = tutorial ? '' : `<small>${labels[mode]}</small>`;
    return `<a data-project="${file}"${pair} href="${projectHref(root, file, mode, tutorial)}" target="_blank" rel="noopener">${label}${badge}</a>`;
}

export function pairedLink(root: string, exercise: string, tutorial: string, label: string) {
    return `<div class="start-links" data-paired>${projectLink(root, exercise, 'edit', label, tutorial)}</div>
    ${pairedHelp}`;
}

export const pairedHelp = `<p data-paired>会話を聞きながら練習作品を編集できます。練習作品を止めても会話は続きます。「講座を終了」で練習作品の実行も止まり、編集した内容は残ります。閉じる前に保存しましょう。</p>
    <p data-paired>別々のタブで開くときは、下の「会話」と「練習作品」を使います。</p>`;
