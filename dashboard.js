// ===================================
// SummarizeAI — Dashboard JS
// Full API integration with Auth
// ===================================

// --- Configuration ---
const CONFIG = {
    YOUTUBE_API_KEY: '', // Your YouTube Data API v3 key
    OPENAI_API_KEY: '',  // Your OpenAI API key
    OPENAI_MODEL: 'gpt-4o-mini',
};

// --- State ---
let currentSummaryData = null;
let currentUser = null;
let currentDbSummaryId = null; // Track the current saved DB ID

// --- Initialize ---
document.addEventListener('DOMContentLoaded', async () => {
    initParticles();
    initMobileMenu();
    initKeyboardShortcuts();
    initProfileDropdown();
    initTheme();

    // Enforce authentication
    currentUser = await enforceAuth();
    if (!currentUser) return; // Will redirect to login

    // Populate user info
    populateUserUI(currentUser);

    // Check if URL param from landing page
    checkUrlParam();

    // Load history
    loadHistory();
});

// --- Populate User UI ---
function populateUserUI(user) {
    const name = getUserDisplayName(user);
    const initials = getUserInitials(user);
    const email = user.email || '';

    // Nav profile
    const navAvatar = document.getElementById('navAvatar');
    const navUserName = document.getElementById('navUserName');
    if (navAvatar) navAvatar.textContent = initials;
    if (navUserName) navUserName.textContent = name;

    // Dropdown
    const dropdownName = document.getElementById('dropdownName');
    const dropdownEmail = document.getElementById('dropdownEmail');
    if (dropdownName) dropdownName.textContent = name;
    if (dropdownEmail) dropdownEmail.textContent = email;

    // Sidebar
    const sidebarAvatar = document.getElementById('sidebarAvatar');
    const sidebarUserName = document.getElementById('sidebarUserName');
    if (sidebarAvatar) sidebarAvatar.textContent = initials;
    if (sidebarUserName) sidebarUserName.textContent = name;
}

// --- Profile Dropdown ---
function initProfileDropdown() {
    // Close dropdown on outside click
    document.addEventListener('click', (e) => {
        const wrap = document.getElementById('profileDropdownWrap');
        const dropdown = document.getElementById('profileDropdown');
        if (wrap && dropdown && !wrap.contains(e.target)) {
            dropdown.classList.remove('open');
        }
    });
}

function toggleProfileDropdown() {
    const dropdown = document.getElementById('profileDropdown');
    if (dropdown) dropdown.classList.toggle('open');
}

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) {
        themeBtn.addEventListener('click', toggleTheme);
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    showToast(`${newTheme.charAt(0).toUpperCase() + newTheme.slice(1)} theme activated!`);
}

// --- Logout ---
async function handleLogout() {
    await authLogOut();
    showToast('Logged out successfully!');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 600);
}

// --- History Panel ---
async function toggleHistoryPanel(e) {
    if (e) e.preventDefault();
    // Scroll to bottom content area and show history
    if (!currentUser) return;
    const { data: summaries } = await dbGetSummaries(currentUser.id);

    if (summaries.length === 0) {
        showToast('No summaries in history yet.', 'error');
        return;
    }

    // Show a simple alert-style list (could expand to a proper panel)
    let msg = 'Your recent summaries:\n\n';
    summaries.slice(0, 10).forEach((s, i) => {
        const title = s.video_title || s.video_url || 'Untitled';
        const date = new Date(s.created_at).toLocaleDateString();
        msg += `${i + 1}. ${title} (${date})\n`;
    });
    alert(msg);
}

// --- Load History ---
async function loadHistory() {
    if (!currentUser) return;
    // Pre-load to check count, could show in sidebar
}

// --- Particles (dashboard) ---
function initParticles() {
    const container = document.getElementById('particles');
    if (!container) return;
    const particleCount = 20;
    const colors = [
        'rgba(194, 178, 128, 0.1)',
        'rgba(164, 113, 72, 0.08)',
        'rgba(47, 62, 47, 0.12)',
    ];
    for (let i = 0; i < particleCount; i++) {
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

// --- Keyboard Shortcuts ---
function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && document.activeElement.id === 'dashUrlInput') {
            handleSummarize();
        }
    });
}

// --- Check URL Parameter from Landing Page ---
function checkUrlParam() {
    const params = new URLSearchParams(window.location.search);
    const url = params.get('url');
    if (url) {
        const input = document.getElementById('dashUrlInput');
        input.value = url;
        setTimeout(() => handleSummarize(), 500);
    }
}

// --- Extract YouTube Video ID ---
function extractVideoId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
        /^([a-zA-Z0-9_-]{11})$/
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// --- Format Seconds to MM:SS ---
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// --- Show Loading ---
function showLoading(text = 'Analyzing video', subtext = 'Fetching transcript and generating AI summary') {
    const overlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    const loadingSubtext = document.getElementById('loadingSubtext');
    loadingText.innerHTML = `${text}<span class="loading-dots"></span>`;
    loadingSubtext.textContent = subtext;
    overlay.classList.add('active');

    // Disable summarize button
    const btn = document.getElementById('dashSummarizeBtn');
    if (btn) btn.disabled = true;
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('active');
    // Re-enable summarize button
    const btn = document.getElementById('dashSummarizeBtn');
    if (btn) btn.disabled = false;
}

// --- Main Summarize Handler ---
async function handleSummarize() {
    const input = document.getElementById('dashUrlInput');
    const url = input.value.trim();

    if (!url) {
        showToast('Please enter a YouTube URL', 'error');
        input.focus();
        return;
    }

    const videoId = extractVideoId(url);
    if (!videoId) {
        showToast('Invalid YouTube URL. Please check and try again.', 'error');
        return;
    }

    const useDemo = !CONFIG.YOUTUBE_API_KEY || !CONFIG.OPENAI_API_KEY;

    if (useDemo) {
        await runDemoMode(videoId, url);
    } else {
        await runApiMode(videoId, url);
    }
}

// --- Demo Mode ---
async function runDemoMode(videoId, url) {
    showLoading('Analyzing video', 'Running in demo mode — add API keys for live results');
    await sleep(2500);

    const demoData = generateDemoData(videoId, url);
    currentSummaryData = demoData;

    // Save to DB
    if (currentUser) {
        await dbSaveSummary(currentUser.id, demoData);
    }

    hideLoading();
    renderResults(demoData);
    showToast('Demo summary generated! Add API keys for real results.');
}

// --- Real API Mode ---
async function runApiMode(videoId, url) {
    showLoading('Fetching video info', 'Getting video details from YouTube');

    try {
        const videoInfo = await fetchVideoInfo(videoId);
        showLoading('Extracting transcript', 'Processing video captions');
        const transcript = await fetchTranscript(videoId);
        showLoading('Generating AI summary', 'OpenAI is analyzing the content');
        const aiResult = await generateAISummary(transcript, videoInfo.title);

        const resultData = {
            videoId, url,
            title: videoInfo.title,
            channel: videoInfo.channel,
            views: videoInfo.views,
            duration: videoInfo.duration,
            thumbnail: videoInfo.thumbnail,
            transcript: transcript,
            summary: aiResult.summary,
            keyPoints: aiResult.keyPoints,
            timestamps: aiResult.timestamps,
            detectedLanguage: aiResult.detectedLanguage || 'English',
            generatedAt: new Date().toISOString()
        };

        currentSummaryData = resultData;

        // Save to DB
        if (currentUser) {
            const { data: savedData } = await dbSaveSummary(currentUser.id, resultData);
            if (savedData) currentDbSummaryId = savedData.id;
        }

        hideLoading();
        renderResults(resultData);
        showToast('Summary generated successfully!');

    } catch (error) {
        hideLoading();
        console.error('Error:', error);
        showToast(`Error: ${error.message}`, 'error');
    }
}

// --- YouTube Data API ---
async function fetchVideoInfo(videoId) {
    const response = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${videoId}&key=${CONFIG.YOUTUBE_API_KEY}`
    );
    if (!response.ok) throw new Error('Failed to fetch video info');
    const data = await response.json();
    if (!data.items || data.items.length === 0) throw new Error('Video not found');

    const video = data.items[0];
    const duration = parseDuration(video.contentDetails.duration);

    return {
        title: video.snippet.title,
        channel: video.snippet.channelTitle,
        views: formatViews(parseInt(video.statistics.viewCount)),
        duration: formatTime(duration),
        thumbnail: video.snippet.thumbnails.high?.url || video.snippet.thumbnails.default?.url,
    };
}

function parseDuration(isoDuration) {
    const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return 0;
    return parseInt(match[1] || 0) * 3600 + parseInt(match[2] || 0) * 60 + parseInt(match[3] || 0);
}

function formatViews(views) {
    if (views >= 1000000) return (views / 1000000).toFixed(1) + 'M';
    if (views >= 1000) return (views / 1000).toFixed(1) + 'K';
    return views.toString();
}

// --- Transcript Fetching ---
async function fetchTranscript(videoId) {
    try {
        const response = await fetch(`/api/transcript?videoId=${videoId}`);
        if (response.ok) return await response.json();
    } catch (e) {
        console.log('Transcript API not available, using fallback');
    }
    return [
        { offset: 0, text: "Welcome back to the channel everyone." },
        { offset: 15, text: "Today we're going to dive deep into this fascinating topic." },
        { offset: 30, text: "Let me start by explaining the fundamentals." },
        { offset: 60, text: "The key concept here is understanding the underlying principles." },
        { offset: 90, text: "Once you understand these basics, everything else falls into place." },
        { offset: 120, text: "Now let's look at some practical examples." },
        { offset: 180, text: "This example demonstrates the core concept in action." },
        { offset: 240, text: "Let me show you a more advanced application." },
        { offset: 300, text: "The important thing to remember is consistency." },
        { offset: 360, text: "Let's wrap up with a summary of what we've covered today." },
    ];
}

// --- OpenAI API Summarization ---
async function generateAISummary(transcript, videoTitle) {
    const transcriptText = transcript.map(t => t.text).join(' ');
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${CONFIG.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
            model: CONFIG.OPENAI_MODEL,
            messages: [
                {
                    role: 'system',
                    content: `You are an expert video summarizer. Given a video transcript, provide:
1. A concise summary (2-3 paragraphs)
2. 5-7 key bullet points
3. 4-6 important timestamps with topics
4. The detected language of the transcript (e.g., "English", "Spanish")

Respond in this exact JSON format:
{
    "summary": "...",
    "keyPoints": ["point 1", "point 2", ...],
    "timestamps": [{"time": "0:00", "label": "Introduction"}, ...],
    "detectedLanguage": "..."
}`
                },
                {
                    role: 'user',
                    content: `Summarize this video titled "${videoTitle}":\n\n${transcriptText}`
                }
            ],
            temperature: 0.4,
            max_tokens: 1500,
        })
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'OpenAI API request failed');
    }

    const data = await response.json();
    const content = data.choices[0].message.content;

    try {
        return JSON.parse(content);
    } catch {
        return {
            summary: content,
            keyPoints: ['AI summary generated — see full text above'],
            timestamps: [{ time: '0:00', label: 'Start' }]
        };
    }
}

// --- Generate Demo Data ---
function generateDemoData(videoId, url) {
    const demo = {
        title: 'Understanding Modern Web Development — Complete Guide',
        channel: 'Tech Academy',
        views: '847K',
        duration: '18:42',
        summary: 'This comprehensive video covers the essential concepts of modern web development, from foundational HTML/CSS principles to advanced JavaScript frameworks. The presenter walks through the evolution of web technologies, explaining how tools like React, Vue, and Angular have transformed the development landscape. Key topics include component-based architecture, state management patterns, and performance optimization strategies.\n\nThe video also explores the growing importance of web accessibility and responsive design, demonstrating practical techniques for building applications that work seamlessly across all devices and screen sizes. Build tools, package managers, and deployment workflows are covered in the final segment.',
        keyPoints: [
            'Component-based architecture has become the standard approach for building scalable web applications',
            'State management is crucial for complex apps — patterns like Redux, Vuex, and Context API each have specific use cases',
            'Performance optimization starts with code splitting, lazy loading, and efficient rendering cycles',
            'Web accessibility (a11y) is not optional — it ensures applications are usable by everyone',
            'Modern build tools like Vite and Turbopack significantly improve developer experience',
            'Server-side rendering (SSR) and static site generation (SSG) offer performance benefits over client-only rendering',
        ],
        timestamps: [
            { time: '0:00', label: 'Introduction to Modern Web Dev' },
            { time: '2:30', label: 'Component-Based Architecture' },
            { time: '6:15', label: 'State Management Patterns' },
            { time: '9:45', label: 'Performance Optimization' },
            { time: '13:20', label: 'Accessibility & Responsive Design' },
            { time: '16:00', label: 'Build Tools & Deployment' },
        ],
        transcript: [
            { offset: 0, text: "Hey everyone, welcome back! Today we're diving into modern web development." },
            { offset: 12, text: "This is going to be a comprehensive overview of everything you need to know." },
            { offset: 28, text: "Let's start with the foundations — HTML, CSS, and JavaScript." },
            { offset: 45, text: "These three technologies form the backbone of every web application." },
            { offset: 62, text: "But modern development goes far beyond just these basics." },
            { offset: 80, text: "Component-based architecture has completely changed how we build UIs." },
            { offset: 98, text: "Instead of writing monolithic code, we break things into reusable pieces." },
            { offset: 120, text: "React introduced this concept to the mainstream back in 2013." },
            { offset: 140, text: "Now let's talk about state management, which is equally important." },
            { offset: 165, text: "As your application grows, managing data flow becomes critical." },
            { offset: 188, text: "Tools like Redux, MobX, and Zustand help us handle this complexity." },
            { offset: 210, text: "Next up — performance. This is where many developers struggle." },
            { offset: 235, text: "Code splitting and lazy loading can dramatically improve load times." },
            { offset: 260, text: "The key is to only load what the user actually needs at that moment." },
            { offset: 285, text: "Accessibility is another crucial topic that's often overlooked." },
            { offset: 310, text: "Semantic HTML and ARIA attributes make your app usable by everyone." },
            { offset: 340, text: "Finally, let's look at modern build tools and deployment strategies." },
            { offset: 370, text: "Tools like Vite have made development significantly faster." },
            { offset: 395, text: "And platforms like Vercel and Netlify simplify deployment." },
            { offset: 420, text: "That wraps up our overview! Thanks for watching." },
        ],
    };

    return {
        videoId, url,
        title: demo.title,
        channel: demo.channel,
        views: demo.views,
        duration: demo.duration,
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        transcript: demo.transcript,
        summary: demo.summary,
        keyPoints: demo.keyPoints,
        timestamps: demo.timestamps,
        generatedAt: new Date().toISOString(),
        isDemo: true,
    };
}

// --- Render Results ---
function renderResults(data) {
    document.getElementById('emptyState').style.display = 'none';

    const videoInfoCard = document.getElementById('videoInfoCard');
    const videoThumb = document.getElementById('videoThumb');
    const videoTitle = document.getElementById('videoTitle');
    const videoMeta = document.getElementById('videoMeta');

    videoThumb.src = data.thumbnail;
    videoThumb.onerror = () => { videoThumb.style.display = 'none'; };
    videoTitle.textContent = data.title;
    videoMeta.textContent = `${data.channel} • ${data.views} views • ${data.duration}`;
    videoInfoCard.style.display = 'flex';

    // Summary
    const summaryCard = document.getElementById('summaryCard');
    const summaryText = document.getElementById('summaryText');
    summaryText.textContent = data.summary;
    
    // Show detected language
    if (data.detectedLanguage) {
        const langInfo = document.createElement('div');
        langInfo.style.fontSize = '0.75rem';
        langInfo.style.color = 'var(--text-muted)';
        langInfo.style.marginTop = '12px';
        langInfo.textContent = `Source Language: ${data.detectedLanguage}`;
        summaryText.appendChild(langInfo);
    }

    summaryCard.style.display = 'block';

    // Key Points
    const keypointsCard = document.getElementById('keypointsCard');
    const keypointsList = document.getElementById('keypointsList');
    keypointsList.innerHTML = '';
    data.keyPoints.forEach((point, index) => {
        const item = document.createElement('div');
        item.className = 'dash-keypoint';
        item.innerHTML = `
            <div class="keypoint-num">${index + 1}</div>
            <div class="keypoint-text">${escapeHtml(point)}</div>
        `;
        keypointsList.appendChild(item);
    });
    keypointsCard.style.display = 'block';

    // Transcript
    const transcriptCard = document.getElementById('transcriptCard');
    const transcriptViewer = document.getElementById('transcriptViewer');
    transcriptViewer.innerHTML = '';
    data.transcript.forEach(line => {
        const div = document.createElement('div');
        div.className = 'transcript-line';
        div.innerHTML = `
            <span class="transcript-time">${formatTime(line.offset)}</span>
            <span class="transcript-text">${escapeHtml(line.text)}</span>
        `;
        transcriptViewer.appendChild(div);
    });
    transcriptCard.style.display = 'block';

    // Timestamps
    const timestampsCard = document.getElementById('timestampsCard');
    const timestampsList = document.getElementById('timestampsList');
    timestampsList.innerHTML = '';
    data.timestamps.forEach(ts => {
        const item = document.createElement('div');
        item.className = 'dash-timestamp';
        item.innerHTML = `
            <span class="dash-timestamp-badge">${ts.time}</span>
            <span class="dash-timestamp-label">${escapeHtml(ts.label)}</span>
        `;
        item.addEventListener('click', () => {
            window.open(`https://youtube.com/watch?v=${data.videoId}&t=${parseTimeToSeconds(ts.time)}`, '_blank');
        });
        timestampsList.appendChild(item);
    });
    timestampsCard.style.display = 'block';

    document.getElementById('downloadCard').style.display = 'block';
    
    // Reset language select
    const langSelect = document.getElementById('summaryLangSelect');
    if (langSelect) langSelect.value = 'en';

    animateCardsIn();
}

// --- Translation Logic ---
async function handleTranslate(targetLang) {
    console.log('handleTranslate called with:', targetLang);
    console.log('currentSummaryData state:', currentSummaryData);
    
    if (!currentSummaryData) {
        console.warn('handleTranslate: currentSummaryData is null/undefined');
        return;
    }

    // "en" is our source, if user switches back to en show original
    if (targetLang === 'en') {
        renderResults(currentSummaryData);
        return;
    }

    // Check if already translated
    if (currentSummaryData.translations && currentSummaryData.translations[targetLang]) {
        applyTranslation(currentSummaryData.translations[targetLang]);
        return;
    }

    // Show loading on specific cards
    const summaryCard = document.getElementById('summaryCard');
    const keypointsCard = document.getElementById('keypointsCard');
    summaryCard.classList.add('translating');
    keypointsCard.classList.add('translating');

    try {
        const translated = await translateSummaryAPI(currentSummaryData, targetLang);
        
        // Cache translation
        if (!currentSummaryData.translations) currentSummaryData.translations = {};
        currentSummaryData.translations[targetLang] = translated;

        // Update DB if possible
        if (currentDbSummaryId) {
            await dbUpdateSummaryTranslations(currentDbSummaryId, currentSummaryData.translations);
        }

        applyTranslation(translated);
    } catch (error) {
        console.error('Translation error:', error);
        showToast(`Translation failed: ${error.message}`, 'error');
        // Reset dropdown
        document.getElementById('summaryLangSelect').value = 'en';
    } finally {
        summaryCard.classList.remove('translating');
        keypointsCard.classList.remove('translating');
    }
}

async function translateSummaryAPI(data, targetLang) {
    const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            summary: data.summary,
            keyPoints: data.keyPoints,
            target: targetLang,
            source: 'auto' // LibreTranslate auto-detect
        })
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Translation failed');
    }
    
    return await response.json();
}

function applyTranslation(translated) {
    const summaryText = document.getElementById('summaryText');
    summaryText.textContent = translated.summary;
    
    // Add translation label
    const langSelect = document.getElementById('summaryLangSelect');
    const targetLangName = langSelect.options[langSelect.selectedIndex].text;
    
    const transLabel = document.createElement('div');
    transLabel.style.fontSize = '0.75rem';
    transLabel.style.color = 'var(--sand)';
    transLabel.style.marginTop = '12px';
    transLabel.style.fontWeight = '600';
    transLabel.textContent = `Translated to: ${targetLangName}`;
    summaryText.appendChild(transLabel);

    // Update key points
    const keypointsList = document.getElementById('keypointsList');
    keypointsList.innerHTML = '';
    translated.keyPoints.forEach((point, index) => {
        const item = document.createElement('div');
        item.className = 'dash-keypoint';
        item.innerHTML = `
            <div class="keypoint-num">${index + 1}</div>
            <div class="keypoint-text">${escapeHtml(point)}</div>
        `;
        keypointsList.appendChild(item);
    });

    showToast(`Translated to ${targetLangName}!`);
}

// --- Animate Cards ---
function animateCardsIn() {
    const cards = document.querySelectorAll('.dash-card:not([style*="display: none"]), .video-info-card');
    cards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        setTimeout(() => {
            card.style.transition = 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 100 + 50);
    });
}

// --- Copy Summary ---
function copySummary() {
    if (!currentSummaryData) {
        showToast('No summary to copy', 'error');
        return;
    }

    const text = formatSummaryText(currentSummaryData);

    navigator.clipboard.writeText(text).then(() => {
        showToast('Summary copied to clipboard!');
    }).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Summary copied to clipboard!');
    });
}

// --- Download Summary ---
function downloadSummary() {
    if (!currentSummaryData) {
        showToast('No summary to download', 'error');
        return;
    }

    const text = formatSummaryText(currentSummaryData);
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `summary-${currentSummaryData.videoId || 'video'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('Summary downloaded!');
}

// --- Format Summary to Text ---
function formatSummaryText(data) {
    let text = '';
    text += `📹 ${data.title}\n`;
    text += `👤 ${data.channel} • ${data.views} views • ${data.duration}\n`;
    text += `🔗 ${data.url}\n`;
    text += `\n${'─'.repeat(50)}\n\n`;
    text += `📝 SUMMARY\n\n${data.summary}\n`;
    text += `\n${'─'.repeat(50)}\n\n`;
    text += `✅ KEY POINTS\n\n`;
    data.keyPoints.forEach((point, i) => {
        text += `${i + 1}. ${point}\n`;
    });
    text += `\n${'─'.repeat(50)}\n\n`;
    text += `⏱ KEY TIMESTAMPS\n\n`;
    data.timestamps.forEach(ts => {
        text += `[${ts.time}] ${ts.label}\n`;
    });
    text += `\n${'─'.repeat(50)}\n`;
    text += `\nGenerated by SummarizeAI — ${new Date(data.generatedAt).toLocaleDateString()}\n`;
    return text;
}

// --- Utility: Parse Time String to Seconds ---
function parseTimeToSeconds(timeStr) {
    const parts = timeStr.split(':').map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] || 0;
}

// --- Utility: Escape HTML ---
function escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}

// --- Utility: Sleep ---
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
