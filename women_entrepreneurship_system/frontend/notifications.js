/**
 * WE-Empower: in-app notification bell.
 * Works on the public portal (index.html) and every role dashboard.
 * Mount point: any element with id="notif-bell-mount". Call WENotifications.init() after sign-in state is known.
 */
const WENotifications = (() => {
    const POLL_MS = 30000;
    let timer = null;
    let lastUnread = null;
    let items = [];
    let open = false;

    const TYPE_STYLE = {
        info:      { icon: 'fa-circle-info',        cls: 'bg-slate-100 text-slate-600' },
        success:   { icon: 'fa-circle-check',       cls: 'bg-emerald-100 text-emerald-600' },
        warning:   { icon: 'fa-triangle-exclamation', cls: 'bg-amber-100 text-amber-600' },
        order:     { icon: 'fa-bag-shopping',       cls: 'bg-rose-100 text-rose-600' },
        scheme:    { icon: 'fa-hand-holding-dollar', cls: 'bg-indigo-100 text-indigo-600' },
        mentor:    { icon: 'fa-user-graduate',      cls: 'bg-emerald-100 text-emerald-600' },
        community: { icon: 'fa-comments',           cls: 'bg-sky-100 text-sky-600' },
        price:     { icon: 'fa-tags',               cls: 'bg-amber-100 text-amber-600' }
    };

    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const token = () => localStorage.getItem('we_token');

    async function api(path, opts = {}) {
        const res = await fetch(`/api/notifications${path}`, {
            ...opts,
            headers: { ...(opts.headers || {}), Authorization: `Bearer ${token()}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }

    function timeAgo(iso) {
        // server stores naive UTC timestamps
        const t = new Date(/Z|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z').getTime();
        const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
        if (s < 60) return 'just now';
        if (s < 3600) return `${Math.floor(s / 60)}m ago`;
        if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
        return `${Math.floor(s / 86400)}d ago`;
    }

    function mountEl() { return document.getElementById('notif-bell-mount'); }

    function renderShell() {
        const m = mountEl();
        if (!m) return;
        m.innerHTML = `
            <div class="relative">
                <button id="notif-bell-btn" type="button" aria-label="Notifications" aria-haspopup="true"
                        class="relative w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-600 flex items-center justify-center transition">
                    <i class="fa-solid fa-bell"></i>
                    <span id="notif-badge" class="hidden absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">0</span>
                </button>
                <div id="notif-panel" class="hidden absolute right-0 mt-2 w-[22rem] max-w-[92vw] bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden">
                    <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                        <h4 class="text-sm font-bold text-slate-900">Notifications</h4>
                        <div class="flex items-center gap-3 text-[11px] font-bold">
                            <button type="button" id="notif-readall" class="text-rose-600 hover:underline">Mark all read</button>
                            <button type="button" id="notif-clear" class="text-slate-400 hover:text-slate-600 hover:underline">Clear read</button>
                            <button type="button" id="notif-settings-btn" class="text-slate-500 hover:text-rose-600" title="Email & SMS settings" aria-label="Notification settings"><i class="fa-solid fa-gear"></i></button>
                        </div>
                    </div>
                    <div id="notif-settings" class="hidden max-h-96 overflow-y-auto p-4 space-y-3"></div>
                    <div id="notif-list" class="max-h-96 overflow-y-auto divide-y divide-slate-100"></div>
                </div>
            </div>`;
        document.getElementById('notif-bell-btn').addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
        document.getElementById('notif-panel').addEventListener('click', (e) => e.stopPropagation());
        document.getElementById('notif-readall').addEventListener('click', markAll);
        document.getElementById('notif-clear').addEventListener('click', clearRead);
        document.getElementById('notif-settings-btn').addEventListener('click', toggleSettings);
    }

    function renderList() {
        const list = document.getElementById('notif-list');
        if (!list) return;
        if (!items.length) {
            list.innerHTML = `<div class="py-10 text-center text-slate-400 text-xs"><i class="fa-regular fa-bell-slash text-2xl mb-2 block"></i>You're all caught up</div>`;
            return;
        }
        list.innerHTML = items.map(n => {
            const st = TYPE_STYLE[n.type] || TYPE_STYLE.info;
            return `
            <div class="notif-item group flex gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 ${n.is_read ? '' : 'bg-rose-50/50'}" data-id="${n.id}" data-link="${esc(n.link || '')}">
                <div class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${st.cls}"><i class="fa-solid ${st.icon} text-sm"></i></div>
                <div class="flex-1 min-w-0">
                    <p class="text-xs ${n.is_read ? 'font-semibold text-slate-700' : 'font-extrabold text-slate-900'} leading-snug">${esc(n.title)}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5 leading-snug">${esc(n.message)}</p>
                    <p class="text-[10px] text-slate-400 mt-1">${timeAgo(n.created_at)}</p>
                </div>
                <div class="flex flex-col items-end justify-between">
                    ${n.is_read ? '' : '<span class="w-2 h-2 rounded-full bg-rose-500"></span>'}
                    <button type="button" class="notif-del text-slate-300 hover:text-rose-500 text-xs opacity-0 group-hover:opacity-100 transition" title="Dismiss" data-id="${n.id}"><i class="fa-solid fa-xmark"></i></button>
                </div>
            </div>`;
        }).join('');

        list.querySelectorAll('.notif-item').forEach(el => {
            el.addEventListener('click', () => openItem(Number(el.dataset.id), el.dataset.link));
        });
        list.querySelectorAll('.notif-del').forEach(b => {
            b.addEventListener('click', (e) => { e.stopPropagation(); remove(Number(b.dataset.id)); });
        });
    }

    function setBadge(n) {
        const b = document.getElementById('notif-badge');
        if (!b) return;
        if (n > 0) { b.textContent = n > 99 ? '99+' : n; b.classList.remove('hidden'); }
        else b.classList.add('hidden');
    }

    async function refresh({ announce = false } = {}) {
        if (!token()) return;
        try {
            const [count, list] = await Promise.all([api('/unread-count'), api('?limit=30')]);
            items = list;
            if (announce && lastUnread !== null && count.unread > lastUnread && typeof showToast === 'function') {
                const newest = items.find(i => !i.is_read);
                if (newest) showToast(`🔔 ${newest.title}`, 'info');
            }
            lastUnread = count.unread;
            setBadge(count.unread);
            if (open) renderList();
        } catch (_) { /* network blip or expired token: stay quiet */ }
    }

    async function openItem(id, link) {
        const n = items.find(i => i.id === id);
        if (n && !n.is_read) {
            try { await api(`/${id}/read`, { method: 'PUT' }); n.is_read = true; } catch (_) {}
            lastUnread = Math.max(0, (lastUnread || 1) - 1);
            setBadge(lastUnread);
            renderList();
        }
        if (link) {
            hide();
            const here = location.pathname + location.search;
            if (link === here) return;
            const m = link.match(/^\/\?view=(\w+)$/);
            if (m && typeof navigateTo === 'function' && document.getElementById('view-' + (m[1] === 'home' ? 'dashboard' : m[1]))) {
                navigateTo(m[1]);
            } else {
                location.href = link;
            }
        }
    }

    async function markAll() { try { await api('/read-all', { method: 'PUT' }); } catch (_) {} await refresh(); }
    async function clearRead() { try { await api('', { method: 'DELETE' }); } catch (_) {} await refresh(); }
    async function remove(id) { try { await api(`/${id}`, { method: 'DELETE' }); } catch (_) {} await refresh(); }

    // ---------- email & SMS settings ----------
    async function toggleSettings() {
        const box = document.getElementById('notif-settings');
        const list = document.getElementById('notif-list');
        if (!box.classList.contains('hidden')) { box.classList.add('hidden'); list.classList.remove('hidden'); return; }
        list.classList.add('hidden'); box.classList.remove('hidden');
        box.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Loading…</p>';
        try { renderSettings(await api('/preferences')); }
        catch (_) { box.innerHTML = '<p class="text-xs text-rose-600 text-center py-6">Could not load settings</p>'; }
    }

    function renderSettings(p) {
        const box = document.getElementById('notif-settings');
        const note = (ok, txt) => ok ? '' : `<p class="text-[10px] text-amber-600 mt-1"><i class="fa-solid fa-circle-info"></i> ${txt}</p>`;
        box.innerHTML = `
            <p class="text-xs font-bold text-slate-900">Also send my alerts to…</p>
            <label class="flex items-start gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="checkbox" id="pref-email" class="mt-0.5 accent-rose-600" ${p.email_enabled ? 'checked' : ''}>
                <span class="flex-1"><span class="block text-xs font-bold text-slate-800"><i class="fa-solid fa-envelope text-rose-500"></i> Email</span>
                <span class="block text-[11px] text-slate-500 break-all">${esc(p.email)}</span>
                ${note(p.email_configured, 'Email sending is not set up on this server yet (admin: see .env.example).')}</span>
            </label>
            <label class="flex items-start gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="checkbox" id="pref-sms" class="mt-0.5 accent-rose-600" ${p.sms_enabled ? 'checked' : ''}>
                <span class="flex-1"><span class="block text-xs font-bold text-slate-800"><i class="fa-solid fa-mobile-screen text-rose-500"></i> SMS to mobile</span>
                <input id="pref-phone" type="tel" value="${esc(p.phone || '')}" placeholder="Mobile number e.g. 98765 43210" class="mt-1 w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs">
                <span class="block text-[10px] text-slate-400 mt-1">Only important alerts (orders, schemes, sessions, price changes) are sent by SMS.</span>
                ${note(p.sms_configured, 'SMS sending is not set up on this server yet (admin: see .env.example).')}</span>
            </label>
            <div class="flex gap-2 pt-1">
                <button type="button" id="pref-save" class="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl py-2">Save</button>
                <button type="button" id="pref-test" class="border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl px-3 py-2">Send test</button>
            </div>
            <p id="pref-msg" class="text-[11px] text-center min-h-[1em]"></p>`;
        const msg = (t, ok) => { const m = document.getElementById('pref-msg'); m.textContent = t; m.className = `text-[11px] text-center ${ok ? 'text-emerald-600' : 'text-rose-600'}`; };
        const save = async () => {
            const body = {
                email_enabled: document.getElementById('pref-email').checked,
                sms_enabled: document.getElementById('pref-sms').checked,
                phone: document.getElementById('pref-phone').value
            };
            const res = await fetch('/api/notifications/preferences', {
                method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || 'Could not save');
            return data;
        };
        document.getElementById('pref-save').addEventListener('click', async () => {
            try { renderSettings(await save()); document.getElementById('pref-msg').textContent = 'Saved'; document.getElementById('pref-msg').className = 'text-[11px] text-center text-emerald-600'; }
            catch (e) { msg(e.message, false); }
        });
        document.getElementById('pref-test').addEventListener('click', async () => {
            try {
                await save();
                const res = await fetch('/api/notifications/test', { method: 'POST', headers: { Authorization: `Bearer ${token()}` } });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || 'Test failed');
                msg('Test alert sent', true); refresh();
            } catch (e) { msg(e.message, false); }
        });
    }

    function show() { open = true; document.getElementById('notif-panel')?.classList.remove('hidden'); renderList(); refresh(); }
    function hide() { open = false; document.getElementById('notif-settings')?.classList.add('hidden'); document.getElementById('notif-list')?.classList.remove('hidden'); document.getElementById('notif-panel')?.classList.add('hidden'); }
    function toggle() { open ? hide() : show(); }

    document.addEventListener('click', () => { if (open) hide(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) hide(); });

    document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) refresh({ announce: true }); });

    function stop() { if (timer) clearInterval(timer); timer = null; lastUnread = null; items = []; open = false; }

    function init() {
        stop();
        const m = mountEl();
        if (!m) return;
        if (!token()) { m.innerHTML = ''; return; }
        renderShell();
        refresh();
        timer = setInterval(() => refresh({ announce: true }), POLL_MS);
    }

    return { init, refresh, stop };
})();
