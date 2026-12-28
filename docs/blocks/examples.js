// SPDX-License-Identifier: MPL-2.0
const en = document.documentElement.lang === 'en';
for (const example of document.querySelectorAll('.example')) {
    const code = example.querySelector('code');
    const input = example.querySelector('input[data-field]');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = en ? 'Copy' : input ? '練習作品に貼る内容をコピー' : '例をコピー';
    button.setAttribute('aria-label', en ? 'Copy: ' + example.querySelector('h3').textContent : example.querySelector('h3').textContent + 'をコピー');
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    example.append(button, status);
    if (input) {
        const field = input.dataset.field;
        const spec = field === 'plain' ? null : JSON.parse(code.textContent);
        const target = field === 'card.title' ? spec.card : spec;
        const key = field === 'text' ? 'text' : 'title';
        input.value = target ? target[key] : code.textContent;
        input.closest('label').hidden = false;
        const update = () => {
            const value = input.value.trim();
            button.disabled = !value;
            input.setAttribute('aria-invalid', String(!value));
            status.textContent = value ? '' : en ? 'Write something first, then copy.' : '言葉を入れてからコピーしましょう。';
            if (target) target[key] = value;
            code.textContent = value && spec ? JSON.stringify(spec) : value;
        };
        input.addEventListener('input', update);
        update();
    }
    button.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(code.textContent);
            status.textContent = en ? 'Copied. Select everything in the white slot and paste.' : 'コピーしました。白い欄の中身を全部選んで貼り付けます。';
        } catch {
            window.getSelection().selectAllChildren(code);
            status.textContent = en ? "The text is selected. Use your device's Copy command." : '貼る内容を選びました。端末の「コピー」を使ってください。';
        }
    });
}
