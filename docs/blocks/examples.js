// SPDX-License-Identifier: MPL-2.0
for (const example of document.querySelectorAll('.example')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '例をコピー';
    button.setAttribute('aria-label', example.querySelector('h3').textContent + 'をコピー');
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    example.append(button, status);
    button.addEventListener('click', async () => {
        const code = example.querySelector('code');
        try {
            await navigator.clipboard.writeText(code.textContent);
            status.textContent = 'コピーしました。白い欄の中身を全部選んで貼り付けます。';
        } catch {
            window.getSelection().selectAllChildren(code);
            status.textContent = '例を選びました。端末の「コピー」を使ってください。';
        }
    });
}
