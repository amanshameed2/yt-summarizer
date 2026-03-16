// ===================================
// SummarizeAI — Supabase Auth Module
// Shared authentication logic
// ===================================

// --- Supabase Configuration ---
// Replace these with your actual Supabase project credentials
const SUPABASE_URL = 'https://dhookgtclnfhfolxafni.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRob29rZ3RjbG5maGZvbHhhZm5pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM0MDE3NTIsImV4cCI6MjA4ODk3Nzc1Mn0.xLGbMl8vxIsFZox7aV07_tU_tJwCgaEZNC0lFmx2Y58';

// --- Supabase Client Singleton ---
let _supabaseClient = null;

function getSupabase() {
    if (_supabaseClient) return _supabaseClient;

    if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
        _supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        return _supabaseClient;
    }

    console.warn('Supabase SDK not loaded. Running in demo mode.');
    return null;
}

// --- Demo Mode Check ---
function isConfigured() {
    return SUPABASE_URL !== 'https://YOUR_PROJECT_ID.supabase.co' && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY';
}

// --- Demo User for Offline Mode ---
const DEMO_USER = {
    id: 'demo-user-001',
    email: 'demo@summarizeai.com',
    user_metadata: { name: 'Demo User' },
};

// --- Session Storage Keys ---
const SESSION_KEY = 'summarizeai_session';
const USER_KEY = 'summarizeai_user';

// ===================================
// Auth Functions
// ===================================

// --- Sign Up ---
async function authSignUp(email, password, name) {
    if (!isConfigured()) {
        // Demo mode: simulate signup
        await sleep(800);
        const user = { ...DEMO_USER, email, user_metadata: { name: name || email.split('@')[0] } };
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        localStorage.setItem(SESSION_KEY, JSON.stringify({ access_token: 'demo-token', user }));
        return { user, error: null };
    }

    const sb = getSupabase();
    if (!sb) return { user: null, error: { message: 'Supabase not initialized' } };

    const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
            data: { name: name || email.split('@')[0] },
        },
    });

    if (error) return { user: null, error };

    // Insert into custom users table
    if (data.user) {
        await sb.from('users').upsert({
            id: data.user.id,
            email: data.user.email,
            name: name || email.split('@')[0],
            created_at: new Date().toISOString(),
        });
    }

    return { user: data.user, error: null };
}

// --- Log In ---
async function authLogIn(email, password) {
    if (!isConfigured()) {
        // Demo mode: simulate login
        await sleep(800);
        const user = { ...DEMO_USER, email, user_metadata: { name: email.split('@')[0] } };
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        localStorage.setItem(SESSION_KEY, JSON.stringify({ access_token: 'demo-token', user }));
        return { user, error: null };
    }

    const sb = getSupabase();
    if (!sb) return { user: null, error: { message: 'Supabase not initialized' } };

    const { data, error } = await sb.auth.signInWithPassword({ email, password });

    if (error) return { user: null, error };
    return { user: data.user, error: null };
}

// --- Log In with Google ---
async function authLogInWithGoogle() {
    if (!isConfigured()) {
        return { error: { message: 'Google login requires Supabase to be configured with real credentials.' } };
    }

    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase not initialized' } };

    const { data, error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: window.location.origin + '/dashboard.html'
        }
    });

    return { data, error };
}

// --- Log Out ---
async function authLogOut() {
    if (!isConfigured()) {
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(SESSION_KEY);
        return { error: null };
    }

    const sb = getSupabase();
    if (!sb) return { error: null };

    const { error } = await sb.auth.signOut();
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(SESSION_KEY);
    return { error };
}

// --- Get Current User ---
async function authGetUser() {
    if (!isConfigured()) {
        const stored = localStorage.getItem(USER_KEY);
        if (stored) return { user: JSON.parse(stored), error: null };
        return { user: null, error: null };
    }

    const sb = getSupabase();
    if (!sb) return { user: null, error: null };

    const { data, error } = await sb.auth.getUser();
    return { user: data?.user || null, error };
}

// --- Get Session ---
async function authGetSession() {
    if (!isConfigured()) {
        const stored = localStorage.getItem(SESSION_KEY);
        if (stored) return { session: JSON.parse(stored), error: null };
        return { session: null, error: null };
    }

    const sb = getSupabase();
    if (!sb) return { session: null, error: null };

    const { data, error } = await sb.auth.getSession();
    return { session: data?.session || null, error };
}

// --- Update User Profile ---
async function authUpdateProfile(updates) {
    if (!isConfigured()) {
        await sleep(600);
        const stored = localStorage.getItem(USER_KEY);
        if (stored) {
            const user = JSON.parse(stored);
            if (updates.name) user.user_metadata.name = updates.name;
            if (updates.email) user.email = updates.email;
            localStorage.setItem(USER_KEY, JSON.stringify(user));
        }
        return { error: null };
    }

    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase not initialized' } };

    const updateData = {};
    if (updates.email) updateData.email = updates.email;
    if (updates.name) updateData.data = { name: updates.name };

    const { error } = await sb.auth.updateUser(updateData);

    if (!error && updates.name) {
        const { data: userData } = await sb.auth.getUser();
        if (userData?.user) {
            await sb.from('users').upsert({
                id: userData.user.id,
                name: updates.name,
            });
        }
    }

    return { error };
}

// --- Update Password ---
async function authUpdatePassword(newPassword) {
    if (!isConfigured()) {
        await sleep(600);
        return { error: null };
    }

    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase not initialized' } };

    const { error } = await sb.auth.updateUser({ password: newPassword });
    return { error };
}

// ===================================
// Database Functions
// ===================================

// --- Save Summary to Database ---
async function dbSaveSummary(userId, summaryData) {
    if (!isConfigured()) {
        // Demo mode: save to localStorage
        const summaries = JSON.parse(localStorage.getItem('summarizeai_summaries') || '[]');
        const entry = {
            id: 'summary-' + Date.now(),
            user_id: userId,
            video_url: summaryData.url,
            video_id: summaryData.videoId,
            video_title: summaryData.title,
            video_thumbnail: summaryData.thumbnail,
            transcript: JSON.stringify(summaryData.transcript),
            summary: summaryData.summary,
            key_points: JSON.stringify(summaryData.keyPoints),
            timestamps: JSON.stringify(summaryData.timestamps),
            created_at: new Date().toISOString(),
        };
        summaries.unshift(entry);
        localStorage.setItem('summarizeai_summaries', JSON.stringify(summaries.slice(0, 50)));
        return { data: entry, error: null };
    }

    const sb = getSupabase();
    if (!sb) return { data: null, error: { message: 'Supabase not initialized' } };

    const { data, error } = await sb.from('summaries').insert({
        user_id: userId,
        video_url: summaryData.url,
        video_id: summaryData.videoId,
        video_title: summaryData.title,
        video_thumbnail: summaryData.thumbnail,
        transcript: JSON.stringify(summaryData.transcript),
        summary: summaryData.summary,
        key_points: JSON.stringify(summaryData.keyPoints),
        timestamps: JSON.stringify(summaryData.timestamps),
    }).select().single();

    return { data, error };
}

// --- Update Summary Translations ---
async function dbUpdateSummaryTranslations(summaryId, translations) {
    if (!isConfigured()) {
        const summaries = JSON.parse(localStorage.getItem('summarizeai_summaries') || '[]');
        const index = summaries.findIndex(s => s.id === summaryId);
        if (index !== -1) {
            summaries[index].translations = JSON.stringify(translations);
            localStorage.setItem('summarizeai_summaries', JSON.stringify(summaries));
        }
        return { error: null };
    }

    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase not initialized' } };

    const { error } = await sb
        .from('summaries')
        .update({ translations: JSON.stringify(translations) })
        .eq('id', summaryId);

    return { error };
}

// --- Get User's Summary History ---
async function dbGetSummaries(userId) {
    if (!isConfigured()) {
        const summaries = JSON.parse(localStorage.getItem('summarizeai_summaries') || '[]');
        return { data: summaries.filter(s => s.user_id === userId), error: null };
    }

    const sb = getSupabase();
    if (!sb) return { data: [], error: null };

    const { data, error } = await sb.from('summaries')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

    return { data: data || [], error };
}

// --- Delete Summary ---
async function dbDeleteSummary(summaryId) {
    if (!isConfigured()) {
        const summaries = JSON.parse(localStorage.getItem('summarizeai_summaries') || '[]');
        const filtered = summaries.filter(s => s.id !== summaryId);
        localStorage.setItem('summarizeai_summaries', JSON.stringify(filtered));
        return { error: null };
    }

    const sb = getSupabase();
    if (!sb) return { error: { message: 'Supabase not initialized' } };

    const { error } = await sb.from('summaries').delete().eq('id', summaryId);
    return { error };
}

// ===================================
// Route Protection
// ===================================

// Pages that require authentication
const PROTECTED_PAGES = ['dashboard.html', 'settings.html'];
// Pages that should redirect to dashboard if already logged in
const AUTH_PAGES = ['login.html', 'signup.html'];

async function enforceAuth() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const { user } = await authGetUser();

    if (PROTECTED_PAGES.includes(currentPage) && !user) {
        window.location.href = 'login.html';
        return null;
    }

    if (AUTH_PAGES.includes(currentPage) && user) {
        window.location.href = 'dashboard.html';
        return user;
    }

    return user;
}

// ===================================
// Utilities
// ===================================

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getUserInitials(user) {
    if (!user) return '??';
    const name = user.user_metadata?.name || user.email || '';
    if (name.includes('@')) return name.substring(0, 2).toUpperCase();
    const parts = name.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
}

function getUserDisplayName(user) {
    if (!user) return 'User';
    return user.user_metadata?.name || user.email?.split('@')[0] || 'User';
}

// --- Shared Toast ---
function showToast(message, type = 'success') {
    let toast = document.getElementById('toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast';
        toast.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${type === 'success' ? '#4CAF50' : '#f44336'}" stroke-width="2">
                ${type === 'success'
                ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'
                : '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'}
            </svg>
            <span id="toastText"></span>
        `;
        document.body.appendChild(toast);
    }
    const toastText = document.getElementById('toastText');
    if (toastText) toastText.textContent = message;
    toast.className = `toast toast-${type} show`;
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// --- Shared Particles ---
function initParticles(count = 20) {
    const container = document.getElementById('particles');
    if (!container) return;
    const colors = [
        'rgba(194, 178, 128, 0.1)',
        'rgba(164, 113, 72, 0.08)',
        'rgba(47, 62, 47, 0.12)',
    ];
    for (let i = 0; i < count; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        const size = Math.random() * 5 + 2;
        const color = colors[Math.floor(Math.random() * colors.length)];
        const duration = Math.random() * 25 + 15;
        const delay = Math.random() * 20;
        const left = Math.random() * 100;
        particle.style.cssText = `
            width: ${size}px; height: ${size}px;
            background: ${color}; left: ${left}%;
            animation-duration: ${duration}s; animation-delay: -${delay}s;
        `;
        container.appendChild(particle);
    }
}

// --- Shared Mobile Menu ---
function initMobileMenu() {
    const btn = document.getElementById('mobileMenuBtn');
    const menu = document.getElementById('mobileMenu');
    if (!btn || !menu) return;
    btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        menu.classList.toggle('active');
    });
    menu.querySelectorAll('.mobile-link').forEach(link => {
        link.addEventListener('click', () => {
            btn.classList.remove('active');
            menu.classList.remove('active');
        });
    });
}
