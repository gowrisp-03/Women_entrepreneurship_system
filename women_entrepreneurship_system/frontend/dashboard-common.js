/**
 * Shared authentication, navigation, UI shell, and formatting helpers
 * for dedicated role dashboard pages (/dashboard/founder, /dashboard/entrepreneur, /dashboard/mentor, /dashboard/admin).
 */

const ROLE_ROUTES = {
    founder: '/dashboard/founder',
    entrepreneur: '/dashboard/entrepreneur',
    mentor: '/dashboard/mentor',
    admin: '/dashboard/admin'
};

const DEMO_ACCOUNTS = [
    {
        role: 'founder',
        label: 'Founder',
        name: 'Kavita Reddy',
        subtitle: 'Startup Venture (AuraTech AI)',
        email: 'kavita@techsol.io',
        password: 'secret123',
        emoji: '🚀',
        badgeCls: 'bg-indigo-100 text-indigo-700',
        hoverCls: 'hover:bg-indigo-50'
    },
    {
        role: 'entrepreneur',
        label: 'Entrepreneur',
        name: 'Ananya Sharma',
        subtitle: 'MSME Seller (Earthy Crafts)',
        email: 'ananya@earthycrafts.com',
        password: 'secret123',
        emoji: '👩‍💼',
        badgeCls: 'bg-rose-100 text-rose-700',
        hoverCls: 'hover:bg-rose-50'
    },
    {
        role: 'mentor',
        label: 'Mentor',
        name: 'Sunita Singhania',
        subtitle: 'VC & Finance Mentor',
        email: 'sunita@finmentor.com',
        password: 'secret123',
        emoji: '🎓',
        badgeCls: 'bg-emerald-100 text-emerald-700',
        hoverCls: 'hover:bg-emerald-50'
    },
    {
        role: 'admin',
        label: 'Admin',
        name: 'Admin Director',
        subtitle: 'National Mission Cell',
        email: 'admin@shakti.org',
        password: 'admin123',
        emoji: '🛡️',
        badgeCls: 'bg-purple-100 text-purple-700',
        hoverCls: 'hover:bg-purple-50'
    }
];

function getToken() {
    return localStorage.getItem('we_token');
}

function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('we_user') || 'null');
    } catch (_) {
        return null;
    }
}

function saveAuth(token, user) {
    localStorage.setItem('we_token', token);
    localStorage.setItem('we_user', JSON.stringify(user));
}

function clearAuth() {
    localStorage.removeItem('we_token');
    localStorage.removeItem('we_user');
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatINR(amount) {
    return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const bgClass = type === 'success' ? 'bg-emerald-600' : (type === 'error' ? 'bg-rose-600' : 'bg-slate-800');
    const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-triangle-exclamation' : 'fa-info-circle');

    toast.className = `${bgClass} text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3 text-xs font-semibold modal-enter pointer-events-auto transition-all`;
    toast.innerHTML = `<i class="fa-solid ${icon} text-base"></i><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

function openModal(modalId) {
    document.getElementById(modalId)?.classList.remove('hidden');
}

function closeModal(modalId) {
    document.getElementById(modalId)?.classList.add('hidden');
}

function roleBadgeHtml(role) {
    const r = (role || 'guest').toLowerCase();
    const styles = {
        founder: 'bg-indigo-100 text-indigo-700 border-indigo-200',
        entrepreneur: 'bg-rose-100 text-rose-700 border-rose-200',
        mentor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        admin: 'bg-purple-100 text-purple-700 border-purple-200'
    };
    const cls = styles[r] || 'bg-slate-100 text-slate-700 border-slate-200';
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${cls}">${escapeHtml(r)}</span>`;
}

function statusBadgeHtml(statusVal) {
    const s = (statusVal || '').toLowerCase();
    let cls = 'bg-slate-100 text-slate-700';
    if (['approved', 'confirmed', 'completed', 'verified'].includes(s)) {
        cls = 'bg-emerald-100 text-emerald-700';
    } else if (['submitted', 'under review', 'pending', 'new', 'contacted'].includes(s)) {
        cls = 'bg-amber-100 text-amber-700';
    } else if (['rejected', 'cancelled'].includes(s)) {
        cls = 'bg-rose-100 text-rose-700';
    }
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${cls}">${escapeHtml(statusVal)}</span>`;
}

async function authFetch(url, options = {}) {
    const token = getToken();
    const headers = { ...(options.headers || {}) };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
        let detail = `Request failed (${res.status})`;
        try {
            const errData = await res.json();
            if (errData.detail) detail = errData.detail;
        } catch (_) {}
        throw new Error(detail);
    }
    return res.json();
}

async function switchDemoAndRedirect(email, password, targetRole) {
    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Demo login failed');
        saveAuth(data.access_token, data.user);
        const dest = ROLE_ROUTES[(data.user.role || targetRole || '').toLowerCase()] || '/?view=home';
        window.location.href = dest;
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function signOutAndGoHome() {
    clearAuth();
    window.location.href = '/?view=home';
}

function renderRoleHeader(expectedRole, user) {
    const headerEl = document.getElementById('role-navbar');
    if (!headerEl) return;

    const activeAccent = {
        founder: 'text-indigo-700 bg-indigo-50',
        entrepreneur: 'text-rose-600 bg-rose-50',
        mentor: 'text-emerald-700 bg-emerald-50',
        admin: 'text-purple-700 bg-purple-50'
    }[expectedRole] || 'text-rose-600 bg-rose-50';

    const roleLabel = user ? `${user.full_name} (${user.role})` : 'Guest / Not Signed In';

    headerEl.innerHTML = `
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex items-center justify-between h-20">
                <a href="/?view=home" class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-2xl bg-gradient-to-tr from-rose-600 to-pink-500 flex items-center justify-center text-white shadow-md shadow-rose-200">
                        <i class="fa-solid fa-venus text-2xl"></i>
                    </div>
                    <div>
                        <span class="text-2xl font-extrabold tracking-tight text-slate-900 font-serif">WE-Empower</span>
                        <span class="block text-xs font-semibold text-rose-600 tracking-wider uppercase">${escapeHtml(expectedRole)} Workspace</span>
                    </div>
                </a>

                <nav class="hidden md:flex items-center gap-1 font-medium text-slate-600 text-sm">
                    <a href="${ROLE_ROUTES[expectedRole] || '/'}" class="px-4 py-2 rounded-xl font-semibold flex items-center gap-2 ${activeAccent}">
                        <i class="fa-solid fa-gauge-high"></i> ${escapeHtml(expectedRole.charAt(0).toUpperCase() + expectedRole.slice(1))} Dashboard
                    </a>
                    <a href="/?view=marketplace" class="px-4 py-2 rounded-xl hover:text-rose-600 hover:bg-slate-100 flex items-center gap-2">
                        <i class="fa-solid fa-store"></i> Marketplace
                    </a>
                    <a href="/?view=schemes" class="px-4 py-2 rounded-xl hover:text-rose-600 hover:bg-slate-100 flex items-center gap-2">
                        <i class="fa-solid fa-hand-holding-dollar"></i> Schemes
                    </a>
                    <a href="/?view=mentors" class="px-4 py-2 rounded-xl hover:text-rose-600 hover:bg-slate-100 flex items-center gap-2">
                        <i class="fa-solid fa-user-graduate"></i> Mentorship
                    </a>
                    <a href="/?view=forum" class="px-4 py-2 rounded-xl hover:text-rose-600 hover:bg-slate-100 flex items-center gap-2">
                        <i class="fa-solid fa-comments"></i> Community
                    </a>
                </nav>

                <div class="flex items-center gap-3">
                    <div id="notif-bell-mount"></div>
                    <div class="relative group">
                        <button class="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition border border-slate-200">
                            <i class="fa-solid fa-user-gear text-rose-500"></i>
                            <span>${escapeHtml(roleLabel)}</span>
                            <i class="fa-solid fa-chevron-down text-[10px]"></i>
                        </button>
                        <div class="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-xl py-2 hidden group-hover:block z-50">
                            <div class="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Switch Role Dashboard</div>
                            ${DEMO_ACCOUNTS.map(acc => `
                                <button onclick="switchDemoAndRedirect('${acc.email}', '${acc.password}', '${acc.role}')" class="w-full text-left px-3 py-2 text-xs ${acc.hoverCls} flex items-center justify-between">
                                    <div>
                                        <p class="font-bold text-slate-800">${acc.emoji} ${escapeHtml(acc.name)}</p>
                                        <p class="text-slate-500 text-[11px]">${escapeHtml(acc.subtitle)}</p>
                                    </div>
                                    <span class="${acc.badgeCls} text-[10px] px-2 py-0.5 rounded font-bold">${acc.label}</span>
                                </button>
                            `).join('')}
                            <div class="border-t border-slate-100 my-1"></div>
                            <a href="/?view=home" class="block px-3 py-1.5 text-xs text-slate-600 font-semibold hover:bg-slate-50">
                                <i class="fa-solid fa-house mr-1"></i> Public Portal Home
                            </a>
                            <button onclick="signOutAndGoHome()" class="w-full text-left px-3 py-1.5 text-xs text-rose-600 font-semibold hover:bg-rose-50 flex items-center gap-2">
                                <i class="fa-solid fa-arrow-right-from-bracket"></i> Sign Out
                            </button>
                        </div>
                    </div>
                    ${user ? `
                        <img src="${escapeHtml(user.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=' + user.full_name)}" class="w-9 h-9 rounded-xl border border-slate-200 object-cover shadow-sm">
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}

async function initRolePage(expectedRole, onAuthorized) {
    const token = getToken();
    let user = getStoredUser();

    if (token) {
        try {
            user = await authFetch('/api/auth/me');
            saveAuth(token, user);
        } catch (_) {
            clearAuth();
            user = null;
        }
    } else {
        user = null;
    }

    renderRoleHeader(expectedRole, user);
    if (typeof WENotifications !== 'undefined' && user) WENotifications.init();

    const guardEl = document.getElementById('role-guard');
    const contentEl = document.getElementById('role-content');
    const demoAcc = DEMO_ACCOUNTS.find(a => a.role === expectedRole);

    if (!user) {
        if (contentEl) contentEl.classList.add('hidden');
        if (guardEl) {
            guardEl.classList.remove('hidden');
            guardEl.innerHTML = `
                <div class="max-w-xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center space-y-4 my-10">
                    <div class="w-14 h-14 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center text-2xl mx-auto">
                        <i class="fa-solid fa-lock"></i>
                    </div>
                    <h2 class="text-2xl font-bold font-serif text-slate-900">Sign In Required for ${escapeHtml(expectedRole.toUpperCase())} Dashboard</h2>
                    <p class="text-sm text-slate-600">This dedicated page is restricted to accounts with the <strong>${escapeHtml(expectedRole)}</strong> role.</p>
                    <div class="flex flex-wrap justify-center gap-3 pt-2">
                        ${demoAcc ? `
                            <button onclick="switchDemoAndRedirect('${demoAcc.email}', '${demoAcc.password}', '${demoAcc.role}')" class="bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow transition">
                                ${demoAcc.emoji} Sign In as Demo ${demoAcc.label} (${escapeHtml(demoAcc.name)})
                            </button>
                        ` : ''}
                        <a href="/?view=home" class="border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm px-5 py-2.5 rounded-xl transition">
                            Back to Public Portal
                        </a>
                    </div>
                </div>
            `;
        }
        return;
    }

    const actualRole = (user.role || '').toLowerCase();
    if (actualRole !== expectedRole) {
        const actualRoute = ROLE_ROUTES[actualRole] || '/?view=home';
        if (contentEl) contentEl.classList.add('hidden');
        if (guardEl) {
            guardEl.classList.remove('hidden');
            guardEl.innerHTML = `
                <div class="max-w-xl mx-auto bg-white rounded-3xl border border-amber-200 shadow-lg p-8 text-center space-y-4 my-10">
                    <div class="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl mx-auto">
                        <i class="fa-solid fa-shield-halved"></i>
                    </div>
                    <h2 class="text-2xl font-bold font-serif text-slate-900">Different Role Signed In</h2>
                    <p class="text-sm text-slate-600">
                        You are signed in as <strong>${escapeHtml(user.full_name)}</strong> (${roleBadgeHtml(actualRole)}),
                        but this page is the dedicated <strong>${escapeHtml(expectedRole)}</strong> dashboard.
                    </p>
                    <div class="flex flex-wrap justify-center gap-3 pt-2">
                        <a href="${actualRoute}" class="bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow transition">
                            Open My ${escapeHtml(actualRole.toUpperCase())} Dashboard &rarr;
                        </a>
                        ${demoAcc ? `
                            <button onclick="switchDemoAndRedirect('${demoAcc.email}', '${demoAcc.password}', '${demoAcc.role}')" class="border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-sm px-5 py-2.5 rounded-xl transition">
                                Switch to Demo ${demoAcc.label}
                            </button>
                        ` : ''}
                    </div>
                </div>
            `;
        }
        return;
    }

    if (guardEl) guardEl.classList.add('hidden');
    if (contentEl) contentEl.classList.remove('hidden');
    await onAuthorized(user);
}
