/**
 * WE-Empower: Women Entrepreneurship System
 * Frontend Application Controller
 */

// Application State
const state = {
    token: localStorage.getItem('we_token') || null,
    user: JSON.parse(localStorage.getItem('we_user') || 'null'),
    currentView: 'dashboard',
    marketplaceCategory: 'All',
    marketplaceSearch: '',
    mentorDomain: 'All',
    products: [],
    insights: {},
    schemes: [],
    mentors: [],
    forumPosts: []
};

const ROLE_DASHBOARDS = {
    founder: '/dashboard/founder',
    entrepreneur: '/dashboard/entrepreneur',
    mentor: '/dashboard/mentor',
    admin: '/dashboard/admin'
};

function getMyDashboardUrl() {
    const role = (state.user && state.token) ? (state.user.role || '').toLowerCase() : '';
    return ROLE_DASHBOARDS[role] || null;
}

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam && ['marketplace', 'schemes', 'mentors', 'forum', 'home'].includes(viewParam)) {
        navigateTo(viewParam);
    } else {
        loadDashboard();
    }
});

// Toast notification helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    const bgClass = type === 'success' ? 'bg-emerald-600' : (type === 'error' ? 'bg-rose-600' : 'bg-slate-800');
    const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-triangle-exclamation' : 'fa-info-circle');

    toast.className = `${bgClass} text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3 text-xs font-semibold modal-enter pointer-events-auto transition-all`;
    toast.innerHTML = `<i class="fa-solid ${icon} text-base"></i><span>${message}</span>`;
    
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// Modal management
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('hidden');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('hidden');
    }
}

// Navigation controller
function navigateTo(viewName) {
    if (viewName === 'dashboard') {
        const roleUrl = getMyDashboardUrl();
        if (roleUrl) {
            window.location.href = roleUrl;
            return;
        }
    }

    const activeView = (viewName === 'home') ? 'dashboard' : viewName;
    state.currentView = activeView;
    const views = ['dashboard', 'marketplace', 'schemes', 'mentors', 'forum'];
    
    views.forEach(v => {
        const viewEl = document.getElementById(`view-${v}`);
        const navBtn = document.getElementById(`nav-${v}`);
        
        if (v === activeView) {
            viewEl?.classList.remove('hidden');
            if (navBtn) {
                navBtn.className = "nav-btn px-4 py-2 rounded-xl text-rose-600 font-semibold bg-rose-50 flex items-center gap-2";
            }
        } else {
            viewEl?.classList.add('hidden');
            if (navBtn) {
                navBtn.className = "nav-btn px-4 py-2 rounded-xl hover:text-rose-600 hover:bg-slate-100 flex items-center gap-2 text-slate-600 font-medium";
            }
        }
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Load view specific data
    if (activeView === 'dashboard') loadDashboard();
    else if (activeView === 'marketplace') loadMarketplace();
    else if (activeView === 'schemes') loadSchemes();
    else if (activeView === 'mentors') loadMentors();
    else if (activeView === 'forum') loadForum();
}

// ==================== AUTHENTICATION ====================
function updateAuthUI() {
    if (typeof WENotifications !== 'undefined') WENotifications.init();
    const label = document.getElementById('role-display-label');
    const authArea = document.getElementById('auth-btn-area');

    if (state.user && state.token) {
        label.innerText = `${state.user.full_name} (${state.user.role})`;
        authArea.innerHTML = `
            <div class="flex items-center gap-3">
                <img src="${state.user.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=' + state.user.full_name}" class="w-9 h-9 rounded-xl border border-rose-200 object-cover shadow-sm">
                <button onclick="logoutUser()" class="text-slate-500 hover:text-rose-600 text-xs font-bold" title="Sign Out">
                    <i class="fa-solid fa-power-off text-base"></i>
                </button>
            </div>
        `;
    } else {
        label.innerText = 'Role: Guest / Visitor';
        authArea.innerHTML = `
            <div class="flex items-center gap-2">
                <button onclick="openModal('register-modal')" class="border border-rose-200 text-rose-700 hover:bg-rose-50 text-sm font-semibold px-4 py-2 rounded-xl transition">
                    Create Account
                </button>
                <button onclick="openModal('login-modal')" class="bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition flex items-center gap-2">
                    <i class="fa-solid fa-right-to-bracket"></i> Sign In
                </button>
            </div>
        `;
    }
}

async function handleRegister(e) {
    e.preventDefault();

    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;
    if (password !== confirmPassword) {
        showToast('Passwords do not match', 'error');
        return;
    }

    const payload = {
        full_name: document.getElementById('register-name').value.trim(),
        email: document.getElementById('register-email').value.trim(),
        phone: document.getElementById('register-phone').value.trim() || null,
        role: document.getElementById('register-role').value,
        password: password
    };

    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Could not create account');

        state.token = data.access_token;
        state.user = data.user;
        localStorage.setItem('we_token', state.token);
        localStorage.setItem('we_user', JSON.stringify(state.user));

        closeModal('register-modal');
        updateAuthUI();
        showToast(`Account created. Welcome, ${state.user.full_name}!`, 'success');
        navigateTo('dashboard');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Login failed');

        state.token = data.access_token;
        state.user = data.user;
        localStorage.setItem('we_token', state.token);
        localStorage.setItem('we_user', JSON.stringify(state.user));

        closeModal('login-modal');
        updateAuthUI();
        showToast(`Welcome back, ${state.user.full_name}!`, 'success');
        navigateTo('dashboard');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function quickLogin(email, password) {
    document.getElementById('login-email').value = email;
    document.getElementById('login-password').value = password;
    await handleLogin({ preventDefault: () => {} });
}

function logoutUser() {
    state.token = null;
    state.user = null;
    localStorage.removeItem('we_token');
    localStorage.removeItem('we_user');
    updateAuthUI();
    showToast('Signed out successfully.');
    if (state.currentView === 'dashboard') {
        loadDashboard();
    }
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

function roleBadgeHtml(role) {
    const r = (role || 'guest').toLowerCase();
    const styles = {
        founder: 'bg-indigo-100 text-indigo-700 border-indigo-200',
        entrepreneur: 'bg-rose-100 text-rose-700 border-rose-200',
        mentor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        admin: 'bg-purple-100 text-purple-700 border-purple-200',
    };
    const cls = styles[r] || 'bg-slate-100 text-slate-700 border-slate-200';
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${cls}">${escapeHtml(r)}</span>`;
}

function statusBadgeHtml(statusVal) {
    const s = (statusVal || '').toLowerCase();
    let cls = 'bg-slate-100 text-slate-700';
    if (['approved', 'confirmed', 'completed', 'verified'].includes(s)) {
        cls = 'bg-emerald-100 text-emerald-700';
    } else if (['submitted', 'under review', 'pending', 'new'].includes(s)) {
        cls = 'bg-amber-100 text-amber-700';
    } else if (['rejected', 'cancelled'].includes(s)) {
        cls = 'bg-rose-100 text-rose-700';
    }
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${cls}">${escapeHtml(statusVal)}</span>`;
}

async function authFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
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

function renderDashboardHero(role, user) {
    const hero = document.getElementById('dashboard-hero');
    const badge = document.getElementById('hero-role-badge');
    const title = document.getElementById('hero-title');
    const subtitle = document.getElementById('hero-subtitle');
    const actions = document.getElementById('hero-actions');
    const bgIcon = document.getElementById('hero-bg-icon');

    const configs = {
        founder: {
            gradient: 'from-indigo-950 via-indigo-900 to-violet-800',
            badge: `<i class="fa-solid fa-rocket text-amber-300"></i> Founder Command Center • Startup & Venture Growth`,
            title: `Welcome, ${escapeHtml(user?.full_name || 'Founder')}. Scale Your Venture.`,
            subtitle: 'Track venture stage, ARR milestones, investor & mentor readiness, and growth-stage capital grants.',
            icon: 'fa-rocket',
            actions: `
                <a href="/dashboard/founder" class="bg-white text-indigo-900 hover:bg-indigo-50 font-bold px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-gauge-high"></i> Open Founder Dashboard &rarr;
                </a>
                <button onclick="navigateTo('mentors')" class="bg-white/15 hover:bg-white/25 text-white font-semibold px-5 py-2.5 rounded-xl border border-white/25 transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-user-graduate"></i> Book Pitch Mentor
                </button>
            `
        },
        entrepreneur: {
            gradient: 'from-rose-900 via-rose-800 to-pink-800',
            badge: `<i class="fa-solid fa-store text-amber-300"></i> Entrepreneur Seller Portal • MSME & Artisan Storefront`,
            title: `Welcome back, ${escapeHtml(user?.full_name || 'Entrepreneur')}. Grow Your Brand.`,
            subtitle: 'Manage your registered enterprise, publish marketplace products, respond to buyer inquiries, and track MSME subsidies.',
            icon: 'fa-shop',
            actions: `
                <a href="/dashboard/entrepreneur" class="bg-white text-rose-800 hover:bg-rose-50 font-bold px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-gauge-high"></i> Open Entrepreneur Dashboard &rarr;
                </a>
                <button onclick="openModal('add-product-modal')" class="bg-white/15 hover:bg-white/25 text-white font-semibold px-5 py-2.5 rounded-xl border border-white/25 transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-plus"></i> List Product
                </button>
            `
        },
        mentor: {
            gradient: 'from-emerald-950 via-emerald-900 to-teal-800',
            badge: `<i class="fa-solid fa-graduation-cap text-amber-300"></i> Mentor Advisory Hub • 1-on-1 Guidance`,
            title: `Mentor Workspace: ${escapeHtml(user?.full_name || 'Mentor')}`,
            subtitle: 'Manage scheduled founder consultations, launch video advisory rooms, and keep your mentor profile up to date.',
            icon: 'fa-chalkboard-user',
            actions: `
                <a href="/dashboard/mentor" class="bg-white text-emerald-900 hover:bg-emerald-50 font-bold px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-gauge-high"></i> Open Mentor Dashboard &rarr;
                </a>
                <button onclick="navigateTo('forum')" class="bg-white/15 hover:bg-white/25 text-white font-semibold px-5 py-2.5 rounded-xl border border-white/25 transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-comments"></i> Answer Community Posts
                </button>
            `
        },
        admin: {
            gradient: 'from-slate-900 via-purple-950 to-purple-900',
            badge: `<i class="fa-solid fa-shield-halved text-amber-300"></i> Admin Governance Console • Platform Operations`,
            title: `Admin Cell Control: ${escapeHtml(user?.full_name || 'Administrator')}`,
            subtitle: 'Review and approve government scheme applications, verify women-owned enterprises, publish new schemes, and oversee registered users.',
            icon: 'fa-shield-halved',
            actions: `
                <a href="/dashboard/admin" class="bg-white text-purple-900 hover:bg-purple-50 font-bold px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-gauge-high"></i> Open Admin Dashboard &rarr;
                </a>
                <a href="/docs" target="_blank" class="bg-white/15 hover:bg-white/25 text-white font-semibold px-5 py-2.5 rounded-xl border border-white/25 transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-code"></i> Swagger API
                </a>
            `
        },
        guest: {
            gradient: 'from-rose-900 via-rose-800 to-pink-800',
            badge: `<i class="fa-solid fa-sparkles text-amber-300"></i> Public Overview • Empowering Women Founders`,
            title: 'Turn Your Passion into a Thriving Enterprise.',
            subtitle: 'Sign in or switch demo accounts in the top bar to see tailored dashboards for Founder, Entrepreneur, Mentor, and Admin.',
            icon: 'fa-award',
            actions: `
                <button onclick="openModal('login-modal')" class="bg-white text-rose-800 hover:bg-rose-50 font-bold px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-right-to-bracket"></i> Sign In to Unlock Role View
                </button>
                <button onclick="navigateTo('schemes')" class="bg-white/15 hover:bg-white/25 text-white font-semibold px-5 py-2.5 rounded-xl border border-white/25 transition flex items-center gap-2 text-sm">
                    <i class="fa-solid fa-calculator"></i> Check Grants Eligibility
                </button>
            `
        }
    };

    const cfg = configs[role] || configs.guest;
    hero.className = `relative overflow-hidden rounded-3xl bg-gradient-to-r ${cfg.gradient} text-white p-8 sm:p-12 shadow-xl transition-all`;
    badge.innerHTML = cfg.badge;
    title.innerText = cfg.title;
    subtitle.innerText = cfg.subtitle;
    actions.innerHTML = cfg.actions;
    bgIcon.className = `fa-solid ${cfg.icon} text-[320px]`;
}

function renderDashboardKPIs(cards) {
    const container = document.getElementById('dashboard-kpis');
    container.innerHTML = cards.map(c => `
        <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm card-hover flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl ${c.bg} ${c.text} flex items-center justify-center text-2xl shrink-0">
                <i class="fa-solid ${c.icon}"></i>
            </div>
            <div class="min-w-0">
                <p class="text-xs font-semibold text-slate-500 uppercase truncate">${escapeHtml(c.label)}</p>
                <p class="text-2xl sm:text-3xl font-extrabold text-slate-900 truncate">${escapeHtml(String(c.value))}</p>
            </div>
        </div>
    `).join('');
}

// ==================== DASHBOARD VIEW ====================
async function loadDashboard() {
    try {
        const res = await fetch('/api/stats/dashboard');
        const data = await res.json();
        const role = (state.user && state.token) ? (state.user.role || 'entrepreneur').toLowerCase() : 'guest';

        renderDashboardHero(role, state.user);

        const workspace = document.getElementById('role-workspace');

        if (role === 'guest') {
            renderDashboardKPIs([
                { label: 'Enterprises', value: data.total_businesses || 0, icon: 'fa-building-wheat', bg: 'bg-rose-50', text: 'text-rose-600' },
                { label: 'Active Schemes', value: data.total_schemes || 0, icon: 'fa-file-invoice-dollar', bg: 'bg-emerald-50', text: 'text-emerald-600' },
                { label: 'Products Listed', value: data.total_products || 0, icon: 'fa-tags', bg: 'bg-blue-50', text: 'text-blue-600' },
                { label: 'Verified Mentors', value: data.total_mentors || 0, icon: 'fa-handshake-angle', bg: 'bg-purple-50', text: 'text-purple-600' }
            ]);
            workspace.innerHTML = `
                <div class="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                        <div>
                            <h2 class="text-xl font-bold font-serif text-slate-900">Compare Role Dashboards</h2>
                            <p class="text-xs text-slate-500">Click any demo role below to switch accounts and preview its dedicated workspace.</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div class="p-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 flex flex-col justify-between">
                            <div>
                                <div class="flex items-center justify-between mb-2">
                                    <span class="text-xs font-extrabold uppercase text-indigo-700">Founder</span>
                                    <i class="fa-solid fa-rocket text-indigo-600"></i>
                                </div>
                                <p class="text-xs text-slate-600 leading-relaxed">Tracks scalable startup stage, ARR, readiness checklist, growth grants, and pitch mentor sessions.</p>
                            </div>
                            <button onclick="quickLogin('kavita@techsol.io', 'secret123')" class="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 rounded-xl transition">Preview Founder View</button>
                        </div>
                        <div class="p-5 rounded-2xl border border-rose-200 bg-rose-50/40 flex flex-col justify-between">
                            <div>
                                <div class="flex items-center justify-between mb-2">
                                    <span class="text-xs font-extrabold uppercase text-rose-700">Entrepreneur</span>
                                    <i class="fa-solid fa-store text-rose-600"></i>
                                </div>
                                <p class="text-xs text-slate-600 leading-relaxed">Manages MSME/artisan business profile, product listings, incoming buyer inquiries, and subsidies.</p>
                            </div>
                            <button onclick="quickLogin('ananya@earthycrafts.com', 'secret123')" class="mt-4 w-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2 rounded-xl transition">Preview Entrepreneur View</button>
                        </div>
                        <div class="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex flex-col justify-between">
                            <div>
                                <div class="flex items-center justify-between mb-2">
                                    <span class="text-xs font-extrabold uppercase text-emerald-700">Mentor</span>
                                    <i class="fa-solid fa-graduation-cap text-emerald-600"></i>
                                </div>
                                <p class="text-xs text-slate-600 leading-relaxed">Views booked mentee sessions with agendas & video links, plus manages advisory profile & availability.</p>
                            </div>
                            <button onclick="quickLogin('sunita@finmentor.com', 'secret123')" class="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 rounded-xl transition">Preview Mentor View</button>
                        </div>
                        <div class="p-5 rounded-2xl border border-purple-200 bg-purple-50/40 flex flex-col justify-between">
                            <div>
                                <div class="flex items-center justify-between mb-2">
                                    <span class="text-xs font-extrabold uppercase text-purple-700">Admin</span>
                                    <i class="fa-solid fa-shield-halved text-purple-600"></i>
                                </div>
                                <p class="text-xs text-slate-600 leading-relaxed">Approves/rejects grant applications, verifies registered enterprises, publishes schemes, and audits users.</p>
                            </div>
                            <button onclick="quickLogin('admin@shakti.org', 'admin123')" class="mt-4 w-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2 rounded-xl transition">Preview Admin View</button>
                        </div>
                    </div>
                </div>
            `;
        } else if (role === 'founder') {
            const [myBusinesses, myApps, mySessions] = await Promise.all([
                authFetch('/api/businesses/my').catch(() => []),
                authFetch('/api/schemes/applications/my').catch(() => []),
                authFetch('/api/mentors/sessions/my').catch(() => [])
            ]);
            const totalRev = myBusinesses.reduce((sum, b) => sum + (b.annual_revenue || 0), 0);
            const primaryStage = myBusinesses[0]?.stage || 'Ideation';
            const verifiedCount = myBusinesses.filter(b => b.is_verified).length;

            renderDashboardKPIs([
                { label: 'My Startup Ventures', value: myBusinesses.length, icon: 'fa-rocket', bg: 'bg-indigo-50', text: 'text-indigo-600' },
                { label: 'Primary Stage', value: primaryStage, icon: 'fa-stairs', bg: 'bg-violet-50', text: 'text-violet-600' },
                { label: 'Reported ARR', value: formatINR(totalRev), icon: 'fa-chart-line', bg: 'bg-emerald-50', text: 'text-emerald-600' },
                { label: 'Advisor Sessions', value: mySessions.length, icon: 'fa-video', bg: 'bg-amber-50', text: 'text-amber-600' }
            ]);

            workspace.innerHTML = `
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div class="lg:col-span-2 bg-white p-6 rounded-3xl border border-indigo-200 shadow-sm space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Founder Portfolio</span>
                                <h3 class="text-xl font-bold font-serif text-slate-900">Ventures & Scale Readiness</h3>
                            </div>
                            <button onclick="openRegisterBusinessModal()" class="text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-2 rounded-xl">+ New Venture</button>
                        </div>
                        ${myBusinesses.length === 0 ? `
                            <div class="p-6 bg-slate-50 rounded-2xl text-center text-xs text-slate-500">
                                No startup ventures registered yet. Click <strong>+ New Venture</strong> to create your venture profile.
                            </div>
                        ` : myBusinesses.map(b => `
                            <div class="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <div class="flex items-center gap-2 flex-wrap">
                                        <h4 class="text-base font-bold text-slate-900">${escapeHtml(b.business_name)}</h4>
                                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">${escapeHtml(b.stage)}</span>
                                        ${b.is_verified ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700"><i class="fa-solid fa-circle-check"></i> Verified</span>' : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Pending Verification</span>'}
                                    </div>
                                    <p class="text-xs text-slate-500 mt-1">${escapeHtml(b.category)} • ${escapeHtml(b.city || 'India')} • Revenue: <strong>${formatINR(b.annual_revenue)}</strong></p>
                                    <p class="text-xs text-slate-600 mt-2 line-clamp-2">${escapeHtml(b.description)}</p>
                                </div>
                            </div>
                        `).join('')}
                        <div class="pt-2 border-t border-slate-100">
                            <p class="text-xs font-bold text-slate-700 mb-2">Venture Readiness Checklist</p>
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                                <div class="p-2.5 rounded-xl ${verifiedCount > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'} font-semibold">
                                    <i class="fa-solid ${verifiedCount > 0 ? 'fa-circle-check' : 'fa-circle'}"></i> Venture Verified
                                </div>
                                <div class="p-2.5 rounded-xl ${myApps.length > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'} font-semibold">
                                    <i class="fa-solid ${myApps.length > 0 ? 'fa-circle-check' : 'fa-circle'}"></i> Grant Pipeline (${myApps.length})
                                </div>
                                <div class="p-2.5 rounded-xl ${mySessions.length > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'} font-semibold">
                                    <i class="fa-solid ${mySessions.length > 0 ? 'fa-circle-check' : 'fa-circle'}"></i> Mentor Aligned (${mySessions.length})
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                        <h3 class="text-lg font-bold font-serif text-slate-900">Funding & Mentor Activity</h3>
                        <div class="space-y-2">
                            <p class="text-xs font-bold text-slate-500 uppercase">Grant Applications (${myApps.length})</p>
                            ${myApps.length === 0 ? '<p class="text-xs text-slate-400">No applications yet. Check scheme eligibility to apply.</p>' : myApps.slice(0, 3).map(a => `
                                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                                    <div class="min-w-0">
                                        <p class="text-xs font-bold text-slate-800 truncate">${escapeHtml(a.scheme_title)}</p>
                                        <p class="text-[11px] text-slate-500">${formatINR(a.requested_amount)}</p>
                                    </div>
                                    ${statusBadgeHtml(a.status)}
                                </div>
                            `).join('')}
                        </div>
                        <div class="space-y-2 pt-2 border-t border-slate-100">
                            <p class="text-xs font-bold text-slate-500 uppercase">Upcoming Pitch / Advisory Calls</p>
                            ${mySessions.length === 0 ? '<p class="text-xs text-slate-400">No mentor calls booked yet.</p>' : mySessions.slice(0, 3).map(s => `
                                <div class="p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 space-y-1">
                                    <div class="flex items-center justify-between">
                                        <span class="text-xs font-bold text-slate-800">${escapeHtml(s.mentor_name)}</span>
                                        ${statusBadgeHtml(s.status)}
                                    </div>
                                    <p class="text-[11px] text-slate-500">${new Date(s.scheduled_at).toLocaleString()}</p>
                                    ${s.meeting_link ? `<a href="${escapeHtml(s.meeting_link)}" target="_blank" class="inline-block text-[11px] font-bold text-indigo-600 hover:underline">Join Video Room &rarr;</a>` : ''}
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `;
        } else if (role === 'entrepreneur') {
            const [myBusinesses, myInquiries, myApps, mySessions] = await Promise.all([
                authFetch('/api/businesses/my').catch(() => []),
                authFetch('/api/my/inquiries').catch(() => []),
                authFetch('/api/schemes/applications/my').catch(() => []),
                authFetch('/api/mentors/sessions/my').catch(() => [])
            ]);

            renderDashboardKPIs([
                { label: 'My Enterprises', value: myBusinesses.length, icon: 'fa-shop', bg: 'bg-rose-50', text: 'text-rose-600' },
                { label: 'Buyer Inquiries', value: myInquiries.length, icon: 'fa-cart-shopping', bg: 'bg-amber-50', text: 'text-amber-600' },
                { label: 'Scheme Applications', value: myApps.length, icon: 'fa-file-signature', bg: 'bg-emerald-50', text: 'text-emerald-600' },
                { label: 'Mentor Sessions', value: mySessions.length, icon: 'fa-calendar-check', bg: 'bg-blue-50', text: 'text-blue-600' }
            ]);

            workspace.innerHTML = `
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div class="bg-white p-6 rounded-3xl border border-rose-200 shadow-sm space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-[11px] font-bold uppercase tracking-wider text-rose-600">MSME Storefront</span>
                                <h3 class="text-xl font-bold font-serif text-slate-900">My Registered Enterprises</h3>
                            </div>
                            <button onclick="openModal('add-product-modal')" class="text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 px-3 py-2 rounded-xl">+ List Product</button>
                        </div>
                        ${myBusinesses.length === 0 ? `
                            <div class="p-6 bg-slate-50 rounded-2xl text-center text-xs text-slate-500">
                                You haven't registered a business yet. <button onclick="openRegisterBusinessModal()" class="text-rose-600 font-bold underline">Register Business</button>
                            </div>
                        ` : myBusinesses.map(b => `
                            <div class="p-4 rounded-2xl border border-slate-200 bg-rose-50/30">
                                <div class="flex items-center justify-between gap-2">
                                    <h4 class="text-base font-bold text-slate-900">${escapeHtml(b.business_name)}</h4>
                                    ${b.is_verified ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Verified Seller</span>' : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Pending Review</span>'}
                                </div>
                                <p class="text-xs text-slate-500 mt-1">${escapeHtml(b.category)} • ${escapeHtml(b.city || 'India')} • Stage: ${escapeHtml(b.stage)}</p>
                                <p class="text-xs text-slate-600 mt-2">${escapeHtml(b.description)}</p>
                            </div>
                        `).join('')}
                        <div class="pt-2 border-t border-slate-100">
                            <p class="text-xs font-bold text-slate-500 uppercase mb-2">My Scheme Applications (${myApps.length})</p>
                            ${myApps.length === 0 ? '<p class="text-xs text-slate-400">No applications submitted yet.</p>' : myApps.slice(0, 3).map(a => `
                                <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs mb-2">
                                    <span class="font-semibold text-slate-800 truncate pr-2">${escapeHtml(a.scheme_title)} (${formatINR(a.requested_amount)})</span>
                                    ${statusBadgeHtml(a.status)}
                                </div>
                            `).join('')}
                        </div>
                    </div>

                    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-[11px] font-bold uppercase tracking-wider text-amber-600">Customer Leads</span>
                                <h3 class="text-xl font-bold font-serif text-slate-900">Incoming Buyer Inquiries</h3>
                            </div>
                            <span class="text-xs font-bold bg-amber-50 text-amber-700 px-2.5 py-1 rounded-lg">${myInquiries.length} Total</span>
                        </div>
                        ${myInquiries.length === 0 ? `
                            <div class="p-6 bg-slate-50 rounded-2xl text-center text-xs text-slate-500">
                                No buyer inquiries yet. Customers clicking "Buy / Inquire" on your marketplace products appear here.
                            </div>
                        ` : `<div class="space-y-3 max-h-80 overflow-y-auto pr-1">` + myInquiries.map(inq => `
                            <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-bold text-slate-900">${escapeHtml(inq.customer_name)} <span class="text-slate-400 font-normal">(${escapeHtml(inq.customer_email)})</span></span>
                                    ${statusBadgeHtml(inq.status)}
                                </div>
                                <p class="text-[11px] text-slate-600">Qty: <strong>${inq.quantity}</strong> • ${escapeHtml(inq.message || 'No note attached')}</p>
                            </div>
                        `).join('') + `</div>`}
                    </div>
                </div>
            `;
        } else if (role === 'mentor') {
            const [myProfile, mySessions] = await Promise.all([
                authFetch('/api/mentors/profile/my').catch(() => null),
                authFetch('/api/mentors/sessions/my').catch(() => [])
            ]);
            const confirmedCount = mySessions.filter(s => s.status === 'Confirmed').length;

            renderDashboardKPIs([
                { label: 'Upcoming Sessions', value: confirmedCount, icon: 'fa-calendar-check', bg: 'bg-emerald-50', text: 'text-emerald-600' },
                { label: 'Total Bookings', value: mySessions.length, icon: 'fa-users', bg: 'bg-teal-50', text: 'text-teal-600' },
                { label: 'Experience', value: myProfile ? `${myProfile.years_experience} Yrs` : 'Setup Needed', icon: 'fa-briefcase', bg: 'bg-blue-50', text: 'text-blue-600' },
                { label: 'Consultation Rate', value: myProfile ? (myProfile.hourly_rate === 0 ? 'Pro-Bono' : formatINR(myProfile.hourly_rate)) : '—', icon: 'fa-hand-holding-heart', bg: 'bg-purple-50', text: 'text-purple-600' }
            ]);

            workspace.innerHTML = `
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div class="lg:col-span-2 bg-white p-6 rounded-3xl border border-emerald-200 shadow-sm space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Advisory Calendar</span>
                                <h3 class="text-xl font-bold font-serif text-slate-900">Scheduled Mentee Sessions</h3>
                            </div>
                            <span class="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-xl">${mySessions.length} Bookings</span>
                        </div>
                        ${mySessions.length === 0 ? `
                            <div class="p-6 bg-slate-50 rounded-2xl text-center text-xs text-slate-500">
                                No mentees have booked a session yet. Ensure your Mentor Profile is published.
                            </div>
                        ` : mySessions.map(s => `
                            <div class="p-4 rounded-2xl border border-slate-200 bg-emerald-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div class="space-y-1">
                                    <div class="flex items-center gap-2">
                                        <h4 class="text-sm font-bold text-slate-900">Mentee: ${escapeHtml(s.entrepreneur_name || 'Entrepreneur')}</h4>
                                        ${statusBadgeHtml(s.status)}
                                    </div>
                                    <p class="text-xs text-slate-500"><i class="fa-solid fa-clock"></i> ${new Date(s.scheduled_at).toLocaleString()}</p>
                                    <p class="text-xs text-slate-700"><strong>Agenda:</strong> ${escapeHtml(s.meeting_agenda)}</p>
                                </div>
                                ${s.meeting_link ? `<a href="${escapeHtml(s.meeting_link)}" target="_blank" class="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition text-center"><i class="fa-solid fa-video"></i> Join Call</a>` : ''}
                            </div>
                        `).join('')}
                    </div>

                    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                        <div class="flex items-center justify-between">
                            <h3 class="text-lg font-bold font-serif text-slate-900">My Mentor Profile</h3>
                            <button onclick="openMentorProfileModal()" class="text-xs font-bold text-emerald-700 hover:underline">Edit</button>
                        </div>
                        ${myProfile ? `
                            <div class="space-y-2 text-xs">
                                <p class="font-bold text-slate-900 text-sm">${escapeHtml(myProfile.title_designation)}</p>
                                <span class="inline-block bg-emerald-100 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full">${escapeHtml(myProfile.expertise_domain)}</span>
                                <p class="text-slate-600 leading-relaxed pt-1">${escapeHtml(myProfile.bio)}</p>
                                <p class="text-slate-500 pt-1"><i class="fa-solid fa-calendar-days"></i> ${escapeHtml(myProfile.availability)}</p>
                            </div>
                        ` : `
                            <div class="p-4 bg-amber-50 rounded-2xl text-xs text-amber-800 space-y-2">
                                <p>You don't have a public mentor listing yet.</p>
                                <button onclick="openMentorProfileModal()" class="bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg">Create Mentor Profile</button>
                            </div>
                        `}
                    </div>
                </div>
            `;
        } else if (role === 'admin') {
            const [allUsers, allApps, allBusinesses] = await Promise.all([
                authFetch('/api/auth/users').catch(() => []),
                authFetch('/api/schemes/applications/all').catch(() => []),
                authFetch('/api/businesses').catch(() => [])
            ]);
            const pendingApps = allApps.filter(a => ['Submitted', 'Under Review'].includes(a.status)).length;
            const unverifiedBiz = allBusinesses.filter(b => !b.is_verified).length;

            renderDashboardKPIs([
                { label: 'Registered Users', value: allUsers.length, icon: 'fa-users-gear', bg: 'bg-purple-50', text: 'text-purple-600' },
                { label: 'Pending Grant Apps', value: pendingApps, icon: 'fa-file-circle-exclamation', bg: 'bg-amber-50', text: 'text-amber-600' },
                { label: 'Unverified Ventures', value: unverifiedBiz, icon: 'fa-building-circle-check', bg: 'bg-rose-50', text: 'text-rose-600' },
                { label: 'Total Bookings', value: data.total_bookings || 0, icon: 'fa-handshake', bg: 'bg-emerald-50', text: 'text-emerald-600' }
            ]);

            workspace.innerHTML = `
                <div class="space-y-6">
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <!-- Scheme Applications Queue -->
                        <div class="bg-white p-6 rounded-3xl border border-purple-200 shadow-sm space-y-4">
                            <div class="flex items-center justify-between">
                                <div>
                                    <span class="text-[11px] font-bold uppercase tracking-wider text-purple-600">Governance Queue</span>
                                    <h3 class="text-xl font-bold font-serif text-slate-900">Scheme Applications (${allApps.length})</h3>
                                </div>
                            </div>
                            ${allApps.length === 0 ? '<p class="text-xs text-slate-500 bg-slate-50 p-4 rounded-2xl">No scheme applications submitted yet.</p>' : `
                                <div class="space-y-3 max-h-80 overflow-y-auto pr-1">
                                    ${allApps.map(a => `
                                        <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                                            <div class="flex items-center justify-between gap-2">
                                                <div class="min-w-0">
                                                    <p class="text-xs font-bold text-slate-900 truncate">${escapeHtml(a.scheme_title)}</p>
                                                    <p class="text-[11px] text-slate-500">Applicant: <strong>${escapeHtml(a.applicant_name)}</strong> • ${formatINR(a.requested_amount)}</p>
                                                </div>
                                                ${statusBadgeHtml(a.status)}
                                            </div>
                                            <div class="flex items-center gap-2 pt-1">
                                                <button onclick="adminUpdateApplicationStatus(${a.id}, 'Approved')" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">Approve</button>
                                                <button onclick="adminUpdateApplicationStatus(${a.id}, 'Under Review')" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold">Review</button>
                                                <button onclick="adminUpdateApplicationStatus(${a.id}, 'Rejected')" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">Reject</button>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            `}
                        </div>

                        <!-- Enterprise Verification Queue -->
                        <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                            <div>
                                <span class="text-[11px] font-bold uppercase tracking-wider text-purple-600">Trust & Safety</span>
                                <h3 class="text-xl font-bold font-serif text-slate-900">Enterprise Verification (${allBusinesses.length})</h3>
                            </div>
                            <div class="space-y-3 max-h-80 overflow-y-auto pr-1">
                                ${allBusinesses.map(b => `
                                    <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                                        <div class="min-w-0">
                                            <p class="text-xs font-bold text-slate-900 truncate">${escapeHtml(b.business_name)}</p>
                                            <p class="text-[11px] text-slate-500">Owner: ${escapeHtml(b.owner_name)} • ${escapeHtml(b.category)} (${escapeHtml(b.stage)})</p>
                                        </div>
                                        <div class="flex items-center gap-2 shrink-0">
                                            ${b.is_verified ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Verified</span>' : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Pending</span>'}
                                            <button onclick="adminToggleVerifyBusiness(${b.id}, ${!b.is_verified})" class="px-2.5 py-1 rounded-lg ${b.is_verified ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-purple-600 text-white hover:bg-purple-700'} text-[11px] font-bold">
                                                ${b.is_verified ? 'Revoke' : 'Verify'}
                                            </button>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>

                    <!-- Platform Users Directory -->
                    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-[11px] font-bold uppercase tracking-wider text-purple-600">Access Control</span>
                                <h3 class="text-xl font-bold font-serif text-slate-900">Registered Accounts Directory</h3>
                            </div>
                            <span class="text-xs font-bold text-slate-500">${allUsers.length} Accounts</span>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs">
                                <thead class="text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th class="py-2 pr-4">Name</th>
                                        <th class="py-2 pr-4">Email</th>
                                        <th class="py-2 pr-4">Role</th>
                                        <th class="py-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-slate-100">
                                    ${allUsers.map(u => `
                                        <tr>
                                            <td class="py-2.5 pr-4 font-bold text-slate-800">${escapeHtml(u.full_name)}</td>
                                            <td class="py-2.5 pr-4 text-slate-500">${escapeHtml(u.email)}</td>
                                            <td class="py-2.5 pr-4">${roleBadgeHtml(u.role)}</td>
                                            <td class="py-2.5">${u.is_active ? '<span class="text-emerald-600 font-bold">Active</span>' : '<span class="text-rose-600 font-bold">Inactive</span>'}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        } else {
            // Investor or other custom roles
            const businesses = await authFetch('/api/businesses').catch(() => []);
            renderDashboardKPIs([
                { label: 'Verified Ventures', value: businesses.filter(b => b.is_verified).length, icon: 'fa-building-circle-check', bg: 'bg-sky-50', text: 'text-sky-600' },
                { label: 'Total Enterprises', value: businesses.length, icon: 'fa-building-wheat', bg: 'bg-indigo-50', text: 'text-indigo-600' },
                { label: 'Products Listed', value: data.total_products || 0, icon: 'fa-tags', bg: 'bg-emerald-50', text: 'text-emerald-600' },
                { label: 'Active Schemes', value: data.total_schemes || 0, icon: 'fa-file-invoice-dollar', bg: 'bg-purple-50', text: 'text-purple-600' }
            ]);
            workspace.innerHTML = `
                <div class="bg-white p-6 rounded-3xl border border-sky-200 shadow-sm space-y-4">
                    <h3 class="text-xl font-bold font-serif text-slate-900">Women-Led Ventures Deal Flow</h3>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        ${businesses.map(b => `
                            <div class="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <span class="text-[10px] font-bold bg-sky-100 text-sky-700 px-2 py-0.5 rounded-full">${escapeHtml(b.stage)}</span>
                                    <span class="text-[11px] font-bold text-emerald-600">${formatINR(b.annual_revenue)} ARR</span>
                                </div>
                                <h4 class="text-sm font-bold text-slate-900">${escapeHtml(b.business_name)}</h4>
                                <p class="text-[11px] text-slate-500">Founder: ${escapeHtml(b.owner_name)} • ${escapeHtml(b.city || 'India')}</p>
                                <p class="text-xs text-slate-600 line-clamp-2">${escapeHtml(b.description)}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        // Render Featured Schemes
        const schemesContainer = document.getElementById('dashboard-schemes-container');
        schemesContainer.innerHTML = (data.featured_schemes || []).map(s => `
            <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm card-hover flex flex-col justify-between">
                <div>
                    <span class="inline-block text-[11px] font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full mb-2">${escapeHtml(s.category)}</span>
                    <h3 class="text-base font-bold text-slate-900 mb-1">${escapeHtml(s.title)}</h3>
                    <p class="text-xs text-slate-500 font-medium mb-3">${escapeHtml(s.ministry_or_body)}</p>
                    <p class="text-xs text-slate-600 line-clamp-3">${escapeHtml(s.description)}</p>
                </div>
                <div class="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                        <span class="block text-[10px] text-slate-400 uppercase font-bold">Max Assistance</span>
                        <span class="text-sm font-extrabold text-emerald-600">${formatINR(s.max_grant_amount)}</span>
                    </div>
                    <button onclick="navigateTo('schemes')" class="text-xs font-bold text-rose-600 hover:text-rose-700">Apply & Check &rarr;</button>
                </div>
            </div>
        `).join('');

        // Render Trending Products
        const productsContainer = document.getElementById('dashboard-products-container');
        productsContainer.innerHTML = (data.recent_products || []).map(p => `
            <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm card-hover flex flex-col justify-between">
                <div class="relative h-44 bg-slate-100 overflow-hidden">
                    <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.title)}" class="w-full h-full object-cover">
                    <span class="absolute top-2 right-2 bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                        ${formatINR(p.price)}
                    </span>
                </div>
                <div class="p-4 flex-1 flex flex-col justify-between">
                    <div>
                        <p class="text-[11px] font-semibold text-rose-600 uppercase mb-1">${escapeHtml(p.business_name || 'Handcrafted')}</p>
                        <h4 class="text-sm font-bold text-slate-900 line-clamp-1">${escapeHtml(p.title)}</h4>
                        <p class="text-xs text-slate-500 line-clamp-2 mt-1">${escapeHtml(p.description)}</p>
                    </div>
                    <button onclick="openInquiryModal(${p.id}, '${escapeHtml(p.title)}')" class="mt-4 w-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs py-2 rounded-xl transition flex items-center justify-center gap-1.5">
                        <i class="fa-solid fa-cart-shopping"></i> Purchase / Inquire
                    </button>
                </div>
            </div>
        `).join('');

    } catch (err) {
        console.error("Dashboard error:", err);
    }
}

async function adminUpdateApplicationStatus(appId, newStatus) {
    try {
        await authFetch(`/api/schemes/applications/${appId}/status?new_status=${encodeURIComponent(newStatus)}`, {
            method: 'PUT'
        });
        showToast(`Application #${appId} updated to ${newStatus}`, 'success');
        loadDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function adminToggleVerifyBusiness(businessId, verified) {
    try {
        await authFetch(`/api/businesses/${businessId}/verify?verified=${verified}`, {
            method: 'PUT'
        });
        showToast(`Enterprise verification ${verified ? 'approved' : 'revoked'}`, 'success');
        loadDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function openMentorProfileModal() {
    if (!state.token) {
        showToast('Please sign in first', 'error');
        openModal('login-modal');
        return;
    }
    if ((state.user?.role || '').toLowerCase() !== 'mentor') {
        showToast('Mentor profile access is available only for mentor accounts', 'error');
        return;
    }
    try {
        const profile = await authFetch('/api/mentors/profile/my');
        if (profile) {
            document.getElementById('mentor-title').value = profile.title_designation || '';
            document.getElementById('mentor-exp').value = profile.years_experience || 5;
            document.getElementById('mentor-rate').value = profile.hourly_rate || 0;
            document.getElementById('mentor-avail').value = profile.availability || 'Weekends & Evenings';
            document.getElementById('mentor-bio').value = profile.bio || '';
        }
    } catch (_) {}
    openModal('become-mentor-modal');
}

async function handleMentorProfileSubmit(e) {
    e.preventDefault();
    if (!state.token) {
        showToast('Please sign in first', 'error');
        openModal('login-modal');
        return;
    }
    const body = {
        title_designation: document.getElementById('mentor-title').value,
        expertise_domain: document.getElementById('mentor-domain').value,
        years_experience: parseInt(document.getElementById('mentor-exp').value),
        hourly_rate: parseFloat(document.getElementById('mentor-rate').value),
        availability: document.getElementById('mentor-avail').value,
        bio: document.getElementById('mentor-bio').value
    };
    try {
        await authFetch('/api/mentors/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        closeModal('become-mentor-modal');
        showToast('Mentor profile saved!', 'success');
        if (state.currentView === 'dashboard') loadDashboard();
        else if (state.currentView === 'mentors') loadMentors();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleCreateSchemeSubmit(e) {
    e.preventDefault();
    const body = {
        title: document.getElementById('scheme-title').value,
        ministry_or_body: document.getElementById('scheme-ministry').value,
        category: document.getElementById('scheme-category').value,
        max_grant_amount: parseFloat(document.getElementById('scheme-max').value),
        min_business_age_months: parseInt(document.getElementById('scheme-age').value),
        target_sector: document.getElementById('scheme-sector').value,
        eligibility_criteria: document.getElementById('scheme-eligibility').value,
        description: document.getElementById('scheme-desc').value
    };
    try {
        await authFetch('/api/schemes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        closeModal('create-scheme-modal');
        showToast('New government scheme published!', 'success');
        loadDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== MARKETPLACE VIEW ====================
async function loadMarketplace() {
    try {
        const res = await fetch('/api/products');
        state.products = await res.json();
        try {
            const ir = await fetch('/api/marketplace/insights');
            state.insights = ir.ok ? await ir.json() : {};
        } catch (_) { state.insights = {}; }
        renderMarketplaceProducts();
    } catch (err) {
        showToast("Failed to load products", "error");
    }
}

function setMarketplaceCategory(category) {
    state.marketplaceCategory = category;
    document.querySelectorAll('.market-pill').forEach(btn => {
        if (btn.innerText.includes(category) || (category === 'All' && btn.innerText === 'All')) {
            btn.className = "market-pill px-3 py-2 rounded-xl bg-rose-600 text-white font-semibold";
        } else {
            btn.className = "market-pill px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold";
        }
    });
    renderMarketplaceProducts();
}

function filterMarketplace() {
    state.marketplaceSearch = document.getElementById('marketplace-search').value.toLowerCase();
    renderMarketplaceProducts();
}

function renderMarketplaceProducts() {
    const grid = document.getElementById('marketplace-products-grid');
    let list = state.products;

    if (state.marketplaceCategory !== 'All') {
        list = list.filter(p => p.category?.toLowerCase().includes(state.marketplaceCategory.toLowerCase()));
    }
    if (state.marketplaceSearch) {
        list = list.filter(p => 
            p.title.toLowerCase().includes(state.marketplaceSearch) || 
            p.description.toLowerCase().includes(state.marketplaceSearch)
        );
    }

    if (list.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full py-16 text-center text-slate-400">
                <i class="fa-solid fa-basket-shopping text-4xl mb-2"></i>
                <p class="text-sm font-semibold">No products found matching criteria.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = list.map(p => `
        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm card-hover flex flex-col justify-between">
            <div class="relative h-48 bg-slate-100 overflow-hidden">
                <img src="${p.image_url}" alt="${p.title}" class="w-full h-full object-cover">
                <span class="absolute top-2.5 right-2.5 bg-slate-900/85 backdrop-blur-sm text-white text-xs font-extrabold px-3 py-1 rounded-xl shadow-md">
                    ₹${p.price.toLocaleString('en-IN')}
                </span>
                <span class="absolute bottom-2.5 left-2.5 bg-white/90 backdrop-blur-sm text-slate-800 text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                    ${p.category || 'Artisan Goods'}
                </span>
            </div>
            <div class="p-5 flex-1 flex flex-col justify-between">
                <div>
                    <p class="text-xs font-bold text-rose-600 mb-1 flex items-center gap-1.5">
                        <i class="fa-solid fa-store text-[11px]"></i> ${p.business_name || 'Independent Artisan'}
                    </p>
                    <h3 class="text-base font-bold text-slate-900 leading-snug">${p.title}</h3>
                    <p class="text-xs text-slate-500 line-clamp-3 mt-2">${p.description}</p>
                    ${priceBadgeHtml(state.insights[p.id])}
                </div>
                <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span class="text-[11px] text-slate-400 font-semibold"><i class="fa-solid fa-cubes"></i> ${p.inventory_count}</span>
                    <div class="flex items-center gap-2">
                    <button onclick="openCompareModal(${p.id})" class="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5">
                        <i class="fa-solid fa-scale-balanced text-amber-500"></i> Compare
                    </button>
                    <a href="/shop?q=${encodeURIComponent(p.title)}" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition shadow-sm flex items-center gap-1.5">
                        <i class="fa-solid fa-qrcode"></i> Buy &amp; Pay
                    </a>
                    <button onclick="openInquiryModal(${p.id}, '${p.title.replace(/'/g, "\\'")}')" class="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition shadow-sm flex items-center gap-1.5">
                        <i class="fa-solid fa-paper-plane"></i> Inquire
                    </button>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

// ==================== PRICE COMPARISON ====================
const LEVEL_STYLE = {
    best: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    fair: 'bg-slate-100 text-slate-600 border-slate-200',
    high: 'bg-amber-100 text-amber-700 border-amber-200',
    none: 'bg-slate-50 text-slate-400 border-slate-200'
};

function priceBadgeHtml(ins) {
    if (!ins || ins.level === 'none') return '';
    const label = { best: 'Best price', good: 'Below market', fair: 'Market price', high: 'Above market' }[ins.level];
    return `<span class="inline-flex items-center gap-1 mt-3 text-[10px] font-bold px-2 py-0.5 rounded-full border ${LEVEL_STYLE[ins.level]}" title="${escapeHtml(ins.verdict)}">
        <i class="fa-solid fa-scale-balanced"></i> ${label} · vs ${ins.platform_count} platforms</span>`;
}

async function openCompareModal(productId) {
    const body = document.getElementById('compare-body');
    body.innerHTML = '<div class="py-16 text-center text-slate-400 text-sm"><i class="fa-solid fa-spinner fa-spin text-2xl mb-2 block"></i>Comparing prices…</div>';
    openModal('compare-modal');
    try {
        const res = await fetch(`/api/products/${productId}/compare`);
        if (!res.ok) throw new Error('Could not load comparison');
        renderCompare(await res.json());
    } catch (err) {
        body.innerHTML = `<p class="py-10 text-center text-rose-600 text-sm font-semibold">${escapeHtml(err.message)}</p>`;
    }
}

function renderCompare(c) {
    const body = document.getElementById('compare-body');
    const canEdit = state.user && ['entrepreneur', 'founder', 'admin'].includes((state.user.role || '').toLowerCase());
    const maxTotal = Math.max(c.our_price, ...c.listings.map(l => l.total), 1);
    const bar = (v, cls) => `<div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full ${cls}" style="width:${Math.max(4, v / maxTotal * 100)}%"></div></div>`;

    const rows = c.listings.map(l => {
        const diff = l.diff_pct;
        const diffCls = diff > 0 ? 'text-emerald-600' : (diff < 0 ? 'text-rose-600' : 'text-slate-500');
        const diffTxt = diff === 0 ? 'Same' : (diff > 0 ? `${diff}% dearer` : `${Math.abs(diff)}% cheaper`);
        const link = l.url ? `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="text-rose-600 hover:underline" title="Open on ${escapeHtml(l.platform)}"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : '';
        const del = canEdit ? `<button onclick="deleteListing(${l.id}, ${c.product_id})" class="text-slate-300 hover:text-rose-500" title="Remove"><i class="fa-solid fa-trash-can"></i></button>` : '';
        return `
        <tr class="border-t border-slate-100 align-middle">
            <td class="py-3 pr-3">
                <p class="text-xs font-bold text-slate-800">${escapeHtml(l.platform)} ${link}</p>
                <p class="text-[10px] text-slate-400">${l.rating ? '★ ' + l.rating : 'No rating'} · ${l.in_stock ? 'In stock' : 'Out of stock'}${l.is_sample ? ' · <span class="text-amber-600 font-semibold">estimate</span>' : ' · <span class="text-emerald-600 font-semibold">verified</span>'}</p>
            </td>
            <td class="py-3 pr-3 w-1/3">${bar(l.total, 'bg-slate-400')}</td>
            <td class="py-3 pr-3 text-right"><p class="text-xs font-extrabold text-slate-900">${formatINR(l.total)}</p><p class="text-[10px] text-slate-400">${formatINR(l.price)} + ${l.shipping_fee ? formatINR(l.shipping_fee) : 'free'} ship</p></td>
            <td class="py-3 text-right text-[11px] font-bold ${diffCls} whitespace-nowrap">${diffTxt}</td>
            <td class="py-3 pl-2 text-right">${del}</td>
        </tr>`;
    }).join('');

    body.innerHTML = `
        <span class="text-[11px] font-bold uppercase tracking-wider text-rose-600">Price comparison</span>
        <h3 class="text-xl font-bold font-serif text-slate-900 pr-8">${escapeHtml(c.title)}</h3>
        <div class="mt-4 rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${LEVEL_STYLE[c.level]}">
            <div>
                <p class="text-sm font-bold">${escapeHtml(c.verdict)}</p>
                ${c.platform_count ? `<p class="text-[11px] mt-0.5 opacity-80">Rank ${c.our_rank} of ${c.platform_count + 1} · market average ${formatINR(c.average_market_price)} · lowest elsewhere ${formatINR(c.lowest_platform_price)} on ${escapeHtml(c.lowest_platform)}</p>` : ''}
            </div>
            <div class="text-right"><p class="text-[10px] uppercase font-bold opacity-70">WE-Empower price</p><p class="text-2xl font-extrabold">${formatINR(c.our_price)}</p></div>
        </div>
        ${c.listings.length ? `
        <div class="mt-4 overflow-x-auto">
            <table class="w-full text-left">
                <thead><tr class="text-[10px] uppercase tracking-wider text-slate-400"><th class="pb-2">Platform</th><th></th><th class="pb-2 text-right">Landed cost</th><th class="pb-2 text-right">vs. us</th><th></th></tr></thead>
                <tbody>
                    <tr class="border-t border-rose-100 bg-rose-50/60 align-middle">
                        <td class="py-3 pr-3 pl-2"><p class="text-xs font-bold text-rose-700">WE-Empower (this listing)</p></td>
                        <td class="py-3 pr-3 w-1/3">${bar(c.our_price, 'bg-rose-500')}</td>
                        <td class="py-3 pr-3 text-right text-xs font-extrabold text-rose-700">${formatINR(c.our_price)}</td><td></td><td></td>
                    </tr>
                    ${rows}
                </tbody>
            </table>
        </div>` : ''}
        <p class="mt-4 text-[11px] text-slate-400 leading-relaxed">Landed cost = item price + shipping. ${c.has_sample_data ? 'Rows marked <b class="text-amber-600">estimate</b> are indicative benchmarks, not live prices. Sellers can replace them with real prices.' : ''}</p>
        ${canEdit ? `
        <form onsubmit="submitPlatformPrice(event, ${c.product_id})" class="mt-5 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
            <p class="col-span-full text-xs font-bold text-slate-700">Record a real price from another platform <span class="font-normal text-slate-400">(sellers &amp; admins)</span></p>
            <input id="cmp-platform" required placeholder="Platform" class="col-span-2 border border-slate-300 rounded-xl px-3 py-2 text-xs">
            <input id="cmp-price" required type="number" min="1" step="0.01" placeholder="Price ₹" class="border border-slate-300 rounded-xl px-3 py-2 text-xs">
            <input id="cmp-ship" type="number" min="0" step="0.01" placeholder="Shipping ₹" class="border border-slate-300 rounded-xl px-3 py-2 text-xs">
            <input id="cmp-url" type="url" placeholder="Link (optional)" class="border border-slate-300 rounded-xl px-3 py-2 text-xs">
            <button class="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl px-3 py-2">Save</button>
        </form>` : ''}`;
}

async function submitPlatformPrice(e, productId) {
    e.preventDefault();
    try {
        const res = await fetch(`/api/products/${productId}/compare/listings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.token}` },
            body: JSON.stringify({
                platform: document.getElementById('cmp-platform').value,
                price: parseFloat(document.getElementById('cmp-price').value),
                shipping_fee: parseFloat(document.getElementById('cmp-ship').value || '0'),
                url: document.getElementById('cmp-url').value || null
            })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Could not save price');
        showToast('Platform price saved');
        renderCompare(data);
        loadMarketplace();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteListing(listingId, productId) {
    try {
        const res = await fetch(`/api/compare/listings/${listingId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${state.token}` } });
        if (!res.ok) throw new Error((await res.json()).detail || 'Could not remove');
        openCompareModal(productId);
        loadMarketplace();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openInquiryModal(productId, productTitle) {
    document.getElementById('inquiry-product-id').value = productId;
    document.getElementById('inquiry-product-title').innerText = productTitle;
    if (state.user) {
        document.getElementById('inq-name').value = state.user.full_name;
        document.getElementById('inq-email').value = state.user.email;
        if (state.user.phone) document.getElementById('inq-phone').value = state.user.phone;
    }
    openModal('inquiry-modal');
}

async function handleInquirySubmit(e) {
    e.preventDefault();
    const productId = document.getElementById('inquiry-product-id').value;
    const body = {
        product_id: parseInt(productId),
        customer_name: document.getElementById('inq-name').value,
        customer_email: document.getElementById('inq-email').value,
        customer_phone: document.getElementById('inq-phone').value,
        quantity: parseInt(document.getElementById('inq-qty').value),
        message: document.getElementById('inq-message').value
    };

    try {
        const res = await fetch(`/api/products/${productId}/inquire`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error('Failed to send order inquiry');
        closeModal('inquiry-modal');
        showToast("Your order inquiry has been forwarded directly to the founder!", "success");
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== SCHEMES & GRANTS VIEW ====================
async function loadSchemes() {
    try {
        const res = await fetch('/api/schemes');
        state.schemes = await res.json();
        renderSchemes();
    } catch (err) {
        showToast("Failed to load schemes", "error");
    }
}

function renderSchemes() {
    const container = document.getElementById('schemes-list-container');
    container.innerHTML = state.schemes.map(s => `
        <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm card-hover flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="space-y-2 flex-1">
                <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full">${s.category}</span>
                    <span class="text-xs font-medium text-slate-400">• ${s.ministry_or_body}</span>
                </div>
                <h3 class="text-lg font-bold text-slate-900">${s.title}</h3>
                <p class="text-xs text-slate-600 leading-relaxed">${s.description}</p>
                <div class="pt-2 flex flex-wrap gap-4 text-xs font-semibold text-slate-500">
                    <div><span class="text-slate-400">Target Sector:</span> ${s.target_sector}</div>
                    <div><span class="text-slate-400">Min. Business Age:</span> ${s.min_business_age_months} months</div>
                </div>
            </div>
            <div class="flex md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6 min-w-[180px] gap-2">
                <div class="text-left md:text-right">
                    <span class="block text-[10px] text-slate-400 uppercase font-bold">Max Funding Ceiling</span>
                    <span class="text-xl font-extrabold text-emerald-600">₹${s.max_grant_amount.toLocaleString('en-IN')}</span>
                </div>
                <button onclick="openApplySchemeModal(${s.id}, '${s.title.replace(/'/g, "\\'")}')" class="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow flex items-center gap-1.5">
                    <i class="fa-solid fa-file-circle-check"></i> Apply Now
                </button>
            </div>
        </div>
    `).join('');
}

async function calculateEligibility(e) {
    e.preventDefault();
    const payload = {
        category: document.getElementById('el-category').value,
        business_age_months: parseInt(document.getElementById('el-tenure').value),
        annual_revenue: parseFloat(document.getElementById('el-revenue').value),
        funding_needed: parseFloat(document.getElementById('el-funding').value)
    };

    try {
        const res = await fetch('/api/schemes/check-eligibility', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const results = await res.json();
        
        const resultsContainer = document.getElementById('eligibility-results');
        const cardsList = document.getElementById('eligibility-cards-list');
        resultsContainer.classList.remove('hidden');

        cardsList.innerHTML = results.map(r => `
            <div class="bg-white p-5 rounded-2xl border ${r.is_eligible ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200'} shadow-sm">
                <div class="flex items-center justify-between mb-2">
                    <h5 class="text-sm font-bold text-slate-900">${r.scheme.title}</h5>
                    <span class="text-xs font-extrabold px-2 py-0.5 rounded-lg ${r.is_eligible ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">
                        ${r.match_percentage}% Match
                    </span>
                </div>
                <div class="w-full bg-slate-100 rounded-full h-1.5 mb-3 overflow-hidden">
                    <div class="${r.is_eligible ? 'bg-emerald-500' : 'bg-slate-400'} h-1.5 rounded-full" style="width: ${r.match_percentage}%"></div>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed mb-3">${r.reason}</p>
                <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span class="font-extrabold text-slate-700">Max ₹${r.scheme.max_grant_amount.toLocaleString('en-IN')}</span>
                    <button onclick="openApplySchemeModal(${r.scheme.id}, '${r.scheme.title.replace(/'/g, "\\'")}')" class="text-rose-600 font-bold hover:underline">Apply &rarr;</button>
                </div>
            </div>
        `).join('');

        showToast("Eligibility evaluated against national schemes!", "success");
    } catch (err) {
        showToast("Failed to calculate eligibility", "error");
    }
}

function openApplySchemeModal(schemeId, schemeTitle) {
    if (!state.token) {
        showToast("Please sign in as an entrepreneur to submit an application", "error");
        openModal('login-modal');
        return;
    }
    document.getElementById('apply-scheme-id').value = schemeId;
    document.getElementById('apply-scheme-title').innerText = schemeTitle;
    openModal('apply-scheme-modal');
}

async function handleSchemeApplicationSubmit(e) {
    e.preventDefault();
    const schemeId = document.getElementById('apply-scheme-id').value;
    const body = {
        scheme_id: parseInt(schemeId),
        requested_amount: parseFloat(document.getElementById('apply-amount').value),
        notes: document.getElementById('apply-notes').value
    };

    try {
        const res = await fetch('/api/schemes/apply', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Application failed');

        closeModal('apply-scheme-modal');
        showToast("Application submitted successfully for verification!", "success");
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function loadUserApplications() {
    if (!state.token) {
        showToast("Please sign in to view your applications", "error");
        openModal('login-modal');
        return;
    }
    try {
        const res = await fetch('/api/schemes/applications/my', {
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        const apps = await res.json();
        if (apps.length === 0) {
            showToast("No active applications found. Use 'Apply Now' on any scheme!", "info");
            return;
        }
        alert("Your Applications:\n" + apps.map(a => `• ${a.scheme_title}: Status - ${a.status} (Requested: ₹${a.requested_amount.toLocaleString('en-IN')})`).join('\n'));
    } catch (err) {
        showToast("Could not retrieve applications", "error");
    }
}

// ==================== MENTORSHIP VIEW ====================
async function loadMentors() {
    try {
        const res = await fetch('/api/mentors');
        state.mentors = await res.json();
        renderMentors();
    } catch (err) {
        showToast("Failed to load mentors", "error");
    }
}

function filterMentors(domain) {
    state.mentorDomain = domain;
    document.querySelectorAll('.mentor-pill').forEach(btn => {
        if (btn.innerText.includes(domain) || (domain === 'All' && btn.innerText === 'All Domains')) {
            btn.className = "mentor-pill px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold text-xs";
        } else {
            btn.className = "mentor-pill px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold text-xs";
        }
    });
    renderMentors();
}

function renderMentors() {
    const grid = document.getElementById('mentors-grid-container');
    let list = state.mentors;
    if (state.mentorDomain !== 'All') {
        list = list.filter(m => m.expertise_domain.toLowerCase().includes(state.mentorDomain.toLowerCase()));
    }

    grid.innerHTML = list.map(m => `
        <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm card-hover flex flex-col justify-between">
            <div>
                <div class="flex items-center gap-4 mb-4">
                    <img src="${m.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=' + m.mentor_name}" class="w-14 h-14 rounded-2xl object-cover border border-slate-200 shadow-sm">
                    <div>
                        <h4 class="text-base font-bold text-slate-900">${m.mentor_name}</h4>
                        <p class="text-xs text-rose-600 font-semibold">${m.title_designation}</p>
                        <span class="inline-block mt-1 text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">${m.expertise_domain}</span>
                    </div>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed mb-4">${m.bio}</p>
                <div class="space-y-1 text-xs text-slate-500">
                    <p><i class="fa-solid fa-briefcase text-slate-400"></i> ${m.years_experience} Years Experience</p>
                    <p><i class="fa-solid fa-calendar-days text-slate-400"></i> ${m.availability}</p>
                </div>
            </div>
            <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span class="text-xs font-bold text-emerald-600">${m.hourly_rate === 0 ? 'Free (Pro-Bono)' : '₹' + m.hourly_rate + '/hr'}</span>
                <button onclick="openBookMentorModal(${m.id}, '${m.mentor_name.replace(/'/g, "\\'")}')" class="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow flex items-center gap-1.5">
                    <i class="fa-solid fa-calendar-plus"></i> Book Session
                </button>
            </div>
        </div>
    `).join('');
}

function openBookMentorModal(mentorId, mentorName) {
    if (!state.token) {
        showToast("Please sign in to schedule a consultation", "error");
        openModal('login-modal');
        return;
    }
    document.getElementById('book-mentor-id').value = mentorId;
    document.getElementById('book-mentor-name').innerText = `Consultation with ${mentorName}`;
    
    // Set default datetime to tomorrow at 17:00
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(17, 0, 0, 0);
    document.getElementById('book-datetime').value = tomorrow.toISOString().slice(0, 16);

    openModal('book-mentor-modal');
}

async function handleBookingSubmit(e) {
    e.preventDefault();
    const mentorId = document.getElementById('book-mentor-id').value;
    const body = {
        mentor_profile_id: parseInt(mentorId),
        scheduled_at: new Date(document.getElementById('book-datetime').value).toISOString(),
        meeting_agenda: document.getElementById('book-agenda').value
    };

    try {
        const res = await fetch('/api/mentors/book', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Booking failed');

        closeModal('book-mentor-modal');
        showToast("Mentorship session confirmed! Video room link generated.", "success");
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function loadMySessions() {
    if (!state.token) {
        showToast("Please sign in to view sessions", "error");
        openModal('login-modal');
        return;
    }
    try {
        const res = await fetch('/api/mentors/sessions/my', {
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        const sessions = await res.json();
        if (sessions.length === 0) {
            showToast("No upcoming sessions found. Click 'Book Session' on any mentor!", "info");
            return;
        }
        const msg = sessions.map(s => `• With ${s.mentor_name} at ${new Date(s.scheduled_at).toLocaleString()}: ${s.status}\nLink: ${s.meeting_link}`).join('\n\n');
        alert("Your Mentorship Sessions:\n\n" + msg);
    } catch (err) {
        showToast("Could not load sessions", "error");
    }
}

// ==================== COMMUNITY FORUM VIEW ====================
async function loadForum() {
    try {
        const res = await fetch('/api/forum/posts');
        state.forumPosts = await res.json();
        renderForumPosts();
    } catch (err) {
        showToast("Failed to load forum posts", "error");
    }
}

function renderForumPosts() {
    const container = document.getElementById('forum-posts-container');
    container.innerHTML = state.forumPosts.map(p => `
        <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm card-hover">
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-sm">
                        ${p.author_name ? p.author_name.charAt(0) : 'U'}
                    </div>
                    <div>
                        <p class="text-sm font-bold text-slate-900">${p.author_name || 'Community Member'}</p>
                        <span class="text-[11px] font-semibold text-rose-600 uppercase tracking-wide">${p.author_role || 'Founder'}</span>
                    </div>
                </div>
                <span class="text-xs font-bold text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded-full">${p.tag}</span>
            </div>
            <h4 class="text-base font-bold text-slate-900 mb-2">${p.title}</h4>
            <p class="text-xs text-slate-600 leading-relaxed mb-4">${p.content}</p>
            <div class="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-400">
                <span>${new Date(p.created_at).toLocaleDateString()}</span>
                <button onclick="likePost(${p.id})" class="flex items-center gap-1.5 text-rose-600 font-bold hover:bg-rose-50 px-3 py-1 rounded-lg transition">
                    <i class="fa-solid fa-heart"></i> <span>${p.likes_count}</span>
                </button>
            </div>
        </div>
    `).join('');
}

async function likePost(postId) {
    try {
        const res = await fetch(`/api/forum/posts/${postId}/like`, { method: 'POST' });
        const updated = await res.json();
        const post = state.forumPosts.find(p => p.id === postId);
        if (post) post.likes_count = updated.likes_count;
        renderForumPosts();
    } catch (err) {
        showToast("Could not like post", "error");
    }
}

async function handleCreatePostSubmit(e) {
    e.preventDefault();
    if (!state.token) {
        showToast("Please sign in to post", "error");
        openModal('login-modal');
        return;
    }
    const body = {
        title: document.getElementById('post-title').value,
        tag: document.getElementById('post-tag').value,
        content: document.getElementById('post-content').value
    };

    try {
        const res = await fetch('/api/forum/posts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error('Failed to create post');
        closeModal('new-post-modal');
        showToast("Post shared to the community!", "success");
        loadForum();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==================== PRODUCT & BUSINESS REGISTRATION ====================
function openRegisterBusinessModal() {
    if (!state.token) {
        showToast("Please sign in to register an enterprise", "error");
        openModal('login-modal');
        return;
    }
    openModal('register-business-modal');
}

async function handleRegisterBusinessSubmit(e) {
    e.preventDefault();
    const body = {
        business_name: document.getElementById('biz-name').value,
        category: document.getElementById('biz-category').value,
        stage: document.getElementById('biz-stage').value,
        city: document.getElementById('biz-city').value,
        annual_revenue: parseFloat(document.getElementById('biz-revenue').value),
        description: document.getElementById('biz-desc').value
    };

    try {
        const res = await fetch('/api/businesses', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Registration failed');

        closeModal('register-business-modal');
        showToast(`Enterprise '${data.business_name}' registered successfully!`, "success");
        loadDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleAddProductSubmit(e) {
    e.preventDefault();
    if (!state.token) {
        showToast("Please sign in as an entrepreneur or founder first", "error");
        openModal('login-modal');
        return;
    }

    let businessId = null;
    try {
        const myBusinesses = await authFetch('/api/businesses/my');
        if (!myBusinesses || myBusinesses.length === 0) {
            showToast("Please register an enterprise first before listing products", "error");
            closeModal('add-product-modal');
            openRegisterBusinessModal();
            return;
        }
        businessId = myBusinesses[0].id;
    } catch (err) {
        showToast(err.message, 'error');
        return;
    }

    const body = {
        business_id: businessId,
        title: document.getElementById('prod-title').value,
        price: parseFloat(document.getElementById('prod-price').value),
        category: document.getElementById('prod-category').value,
        image_url: document.getElementById('prod-image').value,
        description: document.getElementById('prod-desc').value,
        inventory_count: 20
    };

    try {
        const res = await fetch('/api/products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Product creation failed');

        closeModal('add-product-modal');
        showToast(`Product '${data.title}' listed on the marketplace!`, "success");
        loadMarketplace();
    } catch (err) {
        showToast(err.message, 'error');
    }
}
