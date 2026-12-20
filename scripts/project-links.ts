// SPDX-License-Identifier: MPL-2.0
export type ProjectMode = 'play' | 'view' | 'edit';

const labels = {play: '再生専用', view: '閲覧専用', edit: '編集可能'};

export function projectLink(root: string, file: string, mode: ProjectMode, label: string) {
    const url = new URL('https://kubohiroya.github.io/turbowarp-plus-editor/editor.html');
    const set = (key: string, value: string) => url.searchParams.set(key, value);
    set('lang', 'ja');
    set('mode', mode);
    if (mode === 'edit') set('screen', 'editor');
    if (mode === 'play') {
        set('screen', 'player');
        set('autoplay', '1');
    }
    set('project_url', root + '/' + file.split('/').at(-1));
    return `<a data-project="${file}" href="${url.href.replaceAll('&', '&amp;')}" target="_blank" rel="noopener">${label}<small>${labels[mode]}</small></a>`;
}

// Only a compatible local preview can open the two projects together.
export function pairedPreview(exercise: string, tutorial: string, label: string) {
    if (exercise === tutorial) throw new Error('Expected a separate editable exercise');
    return `<template data-paired><div class="start-links">
        <a data-project="${exercise}" data-tutorial="${tutorial}" target="_blank" rel="noopener">${label}</a>
    </div><p>同時起動のプレビューでは、②を止めても①の会話は続きます。「講座を終了」で②の実行も止まります。閉じる前に作品を保存しましょう。</p></template>`;
}
