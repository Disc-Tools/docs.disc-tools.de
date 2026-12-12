'use strict';
{
    const base = 'https://developers.disc-tools.de';
    const endpoints = {
        'link-cleaner': { method: 'POST', path: '/api/v1/link-cleaner', auth: true,
            body: { url: 'https://example.com/watch?v=42&utm_source=discord' } },
        batch: { method: 'POST', path: '/api/v1/link-cleaner/batch', auth: true,
            body: { urls: ['https://example.com/?utm_source=discord', 'https://example.org/'] } },
        timestamp: { method: 'POST', path: '/api/v1/discord/timestamp', auth: true,
            body: { datetime: '2026-12-01T18:00:00Z', style: 'R' } },
        status: { method: 'GET', path: '/api/v1/status', auth: false }
    };

    function snippets(ep) {
        const json = ep.body ? JSON.stringify(ep.body) : null;
        const pretty = ep.body ? JSON.stringify(ep.body, null, 2) : null;
        const curl = ['curl -sS ' + base + ep.path + ' \\',
            "  -A 'MyDiscordBot/1.0'" + (ep.method === 'POST' ? ' \\' : '')];
        if (ep.auth) curl.push('  -H "Authorization: Bearer $DISC_TOOLS_API_KEY" \\');
        if (ep.method === 'POST') {
            curl.push("  -H 'Content-Type: application/json' \\",
                "  -d '" + json.replaceAll("'", "'\\''") + "'");
        }
        const jsHeaders = ep.auth
            ? "{\n    Authorization: `Bearer ${process.env.DISC_TOOLS_API_KEY}`,\n    'Content-Type': 'application/json',\n    'User-Agent': 'MyDiscordBot/1.0'\n  }"
            : "{ 'User-Agent': 'MyDiscordBot/1.0' }";
        const js = "const response = await fetch('" + base + ep.path + "', {\n" +
            (ep.method === 'POST' ? "  method: 'POST',\n" : '') +
            '  headers: ' + jsHeaders + (ep.body ? ",\n  body: JSON.stringify(" + pretty.replaceAll('\n', '\n  ') + ')' : '') +
            '\n});\nconsole.log(response.status, await response.json());';
        const pyHeaders = ep.auth
            ? '{\n        "Authorization": f"Bearer {os.environ[\'DISC_TOOLS_API_KEY\']}",\n        "User-Agent": "MyDiscordBot/1.0",\n    }'
            : '{"User-Agent": "MyDiscordBot/1.0"}';
        const pyBody = ep.body
            ? ',\n    json=' + pretty.replaceAll('\n', '\n    ').replaceAll('true', 'True').replaceAll('false', 'False')
            : '';
        const python = (ep.auth ? 'import os\n' : '') + 'import requests\n\n' +
            'response = requests.' + ep.method.toLowerCase() + '(\n    "' + base + ep.path + '",\n    headers=' +
            pyHeaders.replaceAll('\n', '\n    ') + pyBody + ',\n    timeout=10,\n)\n' +
            'print(response.status_code, response.json())';
        return { curl: curl.join('\n'), javascript: js, python };
    }

    async function copyText(text, button, status) {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            const area = document.createElement('textarea');
            area.value = text;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.append(area);
            area.select();
            document.execCommand('copy');
            area.remove();
        }
        button.textContent = 'Copied';
        status.textContent = 'Example copied.';
        setTimeout(() => { button.textContent = 'Copy'; }, 1600);
    }

    function render(container) {
        const key = container.dataset.example;
        let ep = endpoints[key];
        if (key === 'playground') {
            const url = document.getElementById('playground-url')?.value || endpoints['link-cleaner'].body.url;
            ep = { ...endpoints['link-cleaner'], body: { url } };
        }
        if (!ep) return;
        const examples = snippets(ep);
        const langs = [['curl', 'curl'], ['javascript', 'JavaScript'], ['python', 'Python']];
        const selected = container.dataset.lang || 'curl';
        const tabs = document.createElement('div');
        tabs.className = 'code-example-tabs';
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', ep.method + ' ' + ep.path + ' examples');
        const pre = document.createElement('pre');
        pre.tabIndex = 0;
        const code = document.createElement('code');
        code.textContent = examples[selected];
        pre.append(code);
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'token-action code-example-copy';
        copy.textContent = 'Copy';
        const status = document.createElement('span');
        status.className = 'code-example-status';
        status.setAttribute('role', 'status');
        copy.addEventListener('click', () => copyText(examples[container.dataset.lang || 'curl'], copy, status));
        for (const [lang, label] of langs) {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'code-example-tab';
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-selected', String(lang === selected));
            tab.textContent = label;
            tab.addEventListener('click', () => {
                container.dataset.lang = lang;
                render(container);
            });
            tabs.append(tab);
        }
        const bar = document.createElement('div');
        bar.className = 'code-example-bar';
        bar.append(tabs, copy);
        container.replaceChildren(bar, pre, status);
    }

    for (const container of document.querySelectorAll('[data-example]')) render(container);
    document.getElementById('playground-url')?.addEventListener('input', () => {
        const container = document.querySelector('[data-example="playground"]');
        if (container) render(container);
    });
}
