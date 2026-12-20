// SPDX-License-Identifier: MPL-2.0
// Local previews must use the files beside this page, including unpublished lessons.
(() => {
    const local = url => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (location.protocol !== 'file:' && !local(location)) return;
    const editor = new URL(location.href).searchParams.get('editor');
    const base = editor && new URL(editor, location.href);
    const preview = local(location) && base && local(base) && ['http:', 'https:'].includes(base.protocol);
    const opening = document.querySelector('[data-opening]');
    if (preview) for (const template of document.querySelectorAll('template[data-paired]')) {
        template.replaceWith(template.content);
    }
    if (!preview && opening) {
        opening.textContent = '使うSB3を保存し、下の「SB3ファイルを自分で開くには」を見て、別々のタブで開きます。';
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
                const label = link.querySelector('small');
                if (label) label.textContent += '・SB3を保存';
            }
            continue;
        }
        const url = new URL(base);
        const request = link.dataset.tutorial ? new URLSearchParams({mode: 'edit', screen: 'editor'}) :
            new URL(link.href).searchParams;
        // Preserve preview feature flags, but never inherit a previous lesson or its mode.
        for (const key of ['mode', 'readonly', 'autoplay', 'screen', 'tutorial_url', 'project_url', 'twPlusLesson', 'twPlusTutorialPanel']) {
            url.searchParams.delete(key);
        }
        url.searchParams.set('lang', 'ja');
        if (project) {
            for (const key of ['mode', 'screen', 'autoplay']) {
                if (request.has(key)) url.searchParams.set(key, request.get(key));
            }
            if (link.dataset.tutorial) {
                url.searchParams.set('tutorial_url', new URL(link.dataset.tutorial, location.href).href);
            }
        }
        url.searchParams.set(project ? 'project_url' : 'twPlusLesson', new URL(file, location.href).href);
        link.href = url.href;
    }
    if (preview) for (const link of document.querySelectorAll('[data-catalog], a.di-unit')) {
        const url = new URL(link.href);
        if (url.pathname === location.pathname) continue;
        url.searchParams.set('editor', base.href);
        link.href = url.href;
    }
})();
