// ===================================
// SummarizeAI — Landing Page JS
// ===================================

document.addEventListener('DOMContentLoaded', () => {
    initParticles();
    initNavbar();
    initMobileMenu();
    initRevealAnimations();
    initSmoothScroll();
    initAuthAwareNav();
});

// --- Auth-Aware Nav ---
async function initAuthAwareNav() {
    // Check if user is logged in, swap Login/Signup for Dashboard link
    try {
        const { user } = await authGetUser();
        if (user) {
            // Desktop nav
            const loginLink = document.getElementById('navLoginLink');
            const signupLink = document.getElementById('navSignupLink');
            if (loginLink) loginLink.style.display = 'none';
            if (signupLink) {
                signupLink.href = 'dashboard.html';
                signupLink.textContent = 'Dashboard';
            }
            // Mobile nav
            const mobileLogin = document.getElementById('mobileLoginLink');
            const mobileSignup = document.getElementById('mobileSignupLink');
            if (mobileLogin) mobileLogin.style.display = 'none';
            if (mobileSignup) {
                mobileSignup.href = 'dashboard.html';
                mobileSignup.textContent = 'Dashboard';
            }
        }
    } catch (e) {
        // Auth module not loaded or not configured, show default nav
    }
}

// --- Generate Floating Particles ---
function initParticles() {
    const container = document.getElementById('particles');
    if (!container) return;

    const particleCount = 30;
    const colors = [
        'rgba(194, 178, 128, 0.15)',
        'rgba(164, 113, 72, 0.12)',
        'rgba(47, 62, 47, 0.2)',
        'rgba(194, 178, 128, 0.08)',
    ];

    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        const size = Math.random() * 6 + 2;
        const color = colors[Math.floor(Math.random() * colors.length)];
        const duration = Math.random() * 20 + 15;
        const delay = Math.random() * 20;
        const left = Math.random() * 100;

        particle.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            background: ${color};
            left: ${left}%;
            animation-duration: ${duration}s;
            animation-delay: -${delay}s;
        `;

        container.appendChild(particle);
    }
}

// --- Navbar Scroll Effect ---
function initNavbar() {
    const navbar = document.getElementById('navbar');
    if (!navbar) return;

    let lastScroll = 0;

    window.addEventListener('scroll', () => {
        const currentScroll = window.scrollY;
        if (currentScroll > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
        lastScroll = currentScroll;
    }, { passive: true });
}

// --- Mobile Menu ---
function initMobileMenu() {
    const btn = document.getElementById('mobileMenuBtn');
    const menu = document.getElementById('mobileMenu');
    if (!btn || !menu) return;

    btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        menu.classList.toggle('active');
    });

    // Close menu on link click
    menu.querySelectorAll('.mobile-link').forEach(link => {
        link.addEventListener('click', () => {
            btn.classList.remove('active');
            menu.classList.remove('active');
        });
    });
}

// --- Reveal on Scroll (Intersection Observer) ---
function initRevealAnimations() {
    const animatables = document.querySelectorAll(
        '.step-card, .feature-card, .pricing-card, .example-summary-card, .example-keypoints-card, .example-timestamps-card, .example-video-info, .section-header, .cta-content'
    );

    animatables.forEach(el => el.classList.add('reveal'));

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                setTimeout(() => {
                    entry.target.classList.add('visible');
                }, index * 80);
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    animatables.forEach(el => observer.observe(el));
}

// --- Smooth Scroll ---
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

// --- Navigate to Dashboard ---
function navigateToDashboard() {
    const urlInput = document.getElementById('heroUrlInput');
    const url = urlInput ? urlInput.value.trim() : '';

    if (url) {
        window.location.href = `dashboard.html?url=${encodeURIComponent(url)}`;
    } else {
        window.location.href = 'dashboard.html';
    }
}

