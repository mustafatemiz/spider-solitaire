const endpoint = 'https://ai.temiz.dk/api/feedback.aspx';
export function mountFeedback(host, options) {
    const namespace = `temiz.feedback.${options.app}`;
    const queueKey = `${namespace}.queue`;
    const keyKey = 'temiz.feedback.key';
    const id = `feedback-${crypto.randomUUID()}`;
    host.dataset.temizFeedback = '';
    host.innerHTML = `<style>
[data-temiz-feedback] { display:block; font:inherit; color:inherit; margin-block:24px; text-align:start; }
[data-temiz-feedback] * { box-sizing:border-box; }
[data-temiz-feedback] h2 { font-size:1.1em; margin:0 0 12px; }
[data-temiz-feedback] p { line-height:1.5; margin:8px 0; }
[data-temiz-feedback] label { display:block; margin-block:12px 6px; }
[data-temiz-feedback] input,[data-temiz-feedback] textarea,[data-temiz-feedback] select,[data-temiz-feedback] button { font:inherit; color:inherit; background:transparent; border:1px solid currentColor; border-radius:12px; min-height:48px; padding:12px; max-width:100%; }
[data-temiz-feedback] input,[data-temiz-feedback] textarea,[data-temiz-feedback] select { display:block; width:100%; }
[data-temiz-feedback] textarea { resize:vertical; border-radius:12px; }
[data-temiz-feedback] button { cursor:pointer; border-radius:999px; margin:8px 8px 0 0; }
[data-temiz-feedback] button:hover { background:color-mix(in srgb,currentColor 8%,transparent); color:inherit; }
[data-temiz-feedback] button:disabled { cursor:default; opacity:.6; }
[data-temiz-feedback] :focus-visible { outline:3px solid currentColor; outline-offset:3px; }
[data-temiz-feedback] option { color:CanvasText; background:Canvas; }
[data-temiz-feedback] summary { cursor:pointer; padding-block:14px; }
[data-temiz-feedback] [hidden] { display:none; }
</style>
<h2>Feedback</h2>
<p data-context></p>
<p>Choose what works for you. Your app version, selected variant, choice, comment and time are sent to the private AI Manager inbox. Waiting feedback stays on this device until sent.</p>
<details><summary>Feedback key</summary>
<label for="${id}-key">Device feedback key</label><input id="${id}-key" type="password" autocomplete="off" spellcheck="false" maxlength="256">
<p>Get your key from AI Manager. Save it once in each app on this device.</p>
<button type="button" data-save>Save key</button><button type="button" data-forget>Forget key</button>
</details>
<label for="${id}-choice">Your choice</label><select id="${id}-choice"><option value="pick">Pick this</option><option value="needs changes">Needs changes</option></select>
<label for="${id}-comment">Comment (optional)</label><textarea id="${id}-comment" rows="3" maxlength="2000"></textarea>
<button type="button" data-send>Send feedback</button><button type="button" data-retry>Retry waiting feedback</button>
<p role="status" aria-live="polite" data-status></p>`;
    const get = (selector) => host.querySelector(selector);
    const keyInput = get('input');
    const choice = get('select');
    const comment = get('textarea');
    const status = get('[data-status]');
    const send = get('[data-send]');
    const retry = get('[data-retry]');
    let disposed = false;
    let flushing = false;
    let key = '';
    let controller;
    const variant = () => (options.variant || new URL(location.href).searchParams.get('variant') || 'default').slice(0, 160);
    get('[data-context]').textContent = `${options.app} · ${options.version} · ${variant()}`;
    function readQueue() {
        const raw = localStorage.getItem(queueKey);
        if (raw === null)
            return [];
        const value = JSON.parse(raw);
        if (!Array.isArray(value) || value.some(row => !row || typeof row !== 'object' ||
            ['id', 'app', 'version', 'variant', 'choice', 'time', 'comment'].some(field => typeof row[field] !== 'string') ||
            row.app !== options.app || !['pick', 'needs changes'].includes(row.choice)))
            throw new Error('Unreadable waiting feedback');
        return value;
    }
    function show(message) { if (!disposed)
        status.textContent = message; }
    function count() { return readQueue().length; }
    function waiting(message = '') { const n = count(); show(`${message}${message ? ' ' : ''}${n} waiting on this device.${!key ? ' Save a feedback key to send.' : ''}`); }
    async function flush() {
        if (flushing || disposed)
            return;
        if (!key) {
            waiting();
            return;
        }
        if (!navigator.onLine) {
            waiting('Offline. Feedback will retry when you reconnect.');
            return;
        }
        flushing = true;
        retry.disabled = true;
        try {
            // Re-read after every response, preserving feedback appended by another tab.
            while (!disposed) {
                const row = readQueue()[0];
                if (!row) {
                    waiting();
                    break;
                }
                controller = new AbortController();
                const timeout = setTimeout(() => controller?.abort(), 10000);
                let response;
                try {
                    response = await fetch(options.endpoint || endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Feedback-Key': key }, body: JSON.stringify(row), signal: controller.signal, credentials: 'omit' });
                }
                finally {
                    clearTimeout(timeout);
                }
                if (!response.ok) {
                    waiting(response.status === 401 ? 'Key not accepted. Save the correct key and retry.' : `Could not send (HTTP ${response.status}). Retry when ready.`);
                    break;
                }
                localStorage.setItem(queueKey, JSON.stringify(readQueue().filter(item => item.id !== row.id)));
                waiting('Feedback sent.');
                if (!count())
                    break;
            }
        }
        catch {
            if (!disposed)
                show('Could not send feedback. Waiting feedback is preserved; retry when connected.');
        }
        finally {
            flushing = false;
            retry.disabled = false;
        }
    }
    const onSend = () => {
        send.disabled = true;
        try {
            if (!key) {
                waiting('Save a feedback key before submitting.');
                return;
            }
            const rows = readQueue();
            if (rows.length >= 100) {
                waiting('Waiting feedback is full. Retry sending before adding more.');
                return;
            }
            rows.push({ id: crypto.randomUUID(), app: options.app, version: options.version, variant: variant(), choice: choice.value, time: new Date().toISOString(), comment: comment.value.trim() });
            localStorage.setItem(queueKey, JSON.stringify(rows));
            comment.value = '';
            waiting('Feedback saved.');
            void flush();
        }
        catch {
            show('Feedback could not be saved. Existing data is preserved. Keep your comment and try again after enabling browser storage.');
        }
        finally {
            send.disabled = false;
        }
    };
    const onSave = () => {
        const value = keyInput.value.trim();
        if (value.length < 32) {
            show('Enter the feedback key from AI Manager (at least 32 characters).');
            return;
        }
        try {
            localStorage.setItem(keyKey, value);
            key = value;
            keyInput.value = '';
            waiting('Key saved on this device.');
            void flush();
        }
        catch {
            show('Key could not be saved. Enable browser storage and try again.');
        }
    };
    const onForget = () => {
        try {
            localStorage.removeItem(keyKey);
            key = '';
            keyInput.value = '';
            waiting('Key removed.');
        }
        catch {
            show('Key could not be removed. Check browser storage and try again.');
        }
    };
    const onRetry = () => { void flush().catch(() => show('Feedback storage is unavailable or unreadable. Existing data is preserved.')); };
    const onKey = (event) => {
        // A static app may place Settings inside a method=dialog form.
        if (event.key === 'Enter' && event.target === keyInput) {
            event.preventDefault();
            onSave();
        }
    };
    host.addEventListener('keydown', onKey);
    get('[data-save]').addEventListener('click', onSave);
    get('[data-forget]').addEventListener('click', onForget);
    send.addEventListener('click', onSend);
    retry.addEventListener('click', onRetry);
    window.addEventListener('online', onRetry);
    try {
        key = localStorage.getItem(keyKey) || '';
        waiting();
        void flush();
    }
    catch {
        show('Feedback storage is unavailable or unreadable. Existing data is preserved.');
    }
    return () => { disposed = true; controller?.abort(); window.removeEventListener('online', onRetry); host.replaceChildren(); };
}
