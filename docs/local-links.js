// SPDX-License-Identifier: MPL-2.0
// Local previews must use the files beside this page, including unpublished lessons.
(() => {
    const local = url => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (location.protocol !== 'file:' && !local(location)) return;
    const editor = new URL(location.href).searchParams.get('editor');
    const base = editor && new URL(editor, location.href);
    const preview = local(location) && base && local(base) && ['http:', 'https:'].includes(base.protocol);
    const opening = document.querySelector('[data-opening]');
    if (!preview && opening) {
        opening.textContent = '①と②のSB3を保存し、下の「SB3ファイルを自分で開くには」を見て、別々のタブで開きます。';
        for (const item of document.querySelectorAll('[data-manual], [data-download]')) item.hidden = true;
    }
    for (const link of document.querySelectorAll('[data-project], [data-lesson]')) {
        const project = link.dataset.project;
        const file = project || link.dataset.lesson;
        if (!preview) {
            if (project) {
                link.href = file;
                link.download = '';
                link.removeAttribute('target');
                link.textContent = link.textContent.replace(/を開く$|を開いて始める$|を開いて再生(・編集する)?$/, 'を保存（SB3）');
            }
            continue;
        }
        const url = new URL(base);
        url.searchParams.set('lang', 'ja');
        if (project) {
            url.searchParams.set('autoplay', '1');
            url.searchParams.set('screen', 'editor');
        }
        url.searchParams.set(project ? 'project_url' : 'twPlusLesson', new URL(file, location.href).href);
        link.href = url.href;
    }
    if (preview) for (const link of document.querySelectorAll('[data-catalog]')) {
        const url = new URL(link.href);
        url.searchParams.set('editor', base.href);
        link.href = url.href;
    }
})();
