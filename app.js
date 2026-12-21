/**
 * Green Life LTD — Main Application Logic, AI Chat & Bundle Estimator Prefill
 * Shaq: (647) 966-1894 | shaq@greenlifeltd.com
 */

const AI_BACKEND_URL = "https://greenlife-ai-chat.arj416.workers.dev";
const MAX_CHAT_MESSAGES_PER_SESSION = 12;
const CHAT_COOLDOWN_MS = 2000;
const MAX_CHAT_INPUT_CHARS = 300;
let chatHistory = [];
let chatMessageCount = 0;
let lastChatSentAt = 0;
let isChatOpen = false;
let formLoadedAt = Date.now();

document.addEventListener('DOMContentLoaded', () => {
    // ========================
    // 1. Mobile Menu Navigation
    // ========================
    const mobileToggle = document.getElementById('mobile-toggle');
    const mobileNav = document.getElementById('mobile-nav');

    if (mobileToggle && mobileNav) {
        mobileToggle.addEventListener('click', () => {
            mobileNav.classList.toggle('open');
            mobileToggle.setAttribute('aria-expanded', mobileNav.classList.contains('open'));
        });
        mobileNav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => mobileNav.classList.remove('open'));
        });
    }

    // ========================
    // 2. Before & After Slider
    // ========================
    const compSlider = document.getElementById('beforeAfterSlider');
    const compOverlay = document.getElementById('comparisonOverlay');
    const sliderHandle = document.getElementById('sliderHandle');

    if (compSlider && compOverlay && sliderHandle) {
        const updateSlider = (val) => {
            compOverlay.style.width = `${val}%`;
            sliderHandle.style.left = `${val}%`;
        };
        compSlider.addEventListener('input', (e) => updateSlider(e.target.value));
        const wrapper = compSlider.closest('.comparison-wrapper');
        if (wrapper) {
            wrapper.addEventListener('touchmove', (e) => {
                const rect = wrapper.getBoundingClientRect();
                const pct = Math.max(0, Math.min(100, ((e.touches[0].clientX - rect.left) / rect.width) * 100));
                compSlider.value = pct;
                updateSlider(pct);
            }, { passive: true });
        }
    }

    // ========================
    // 3. Instagram Reel Cards — link to profile
    // ========================
    const reelCards = document.querySelectorAll('.reel-card');
    reelCards.forEach(card => {
        card.addEventListener('click', () => {
            window.open('https://www.instagram.com/green.life_contractingltd', '_blank', 'noopener,noreferrer');
        });
    });

    // ========================
    // 4. AI Chat Widget
    // ========================
    const avatarWrapper = document.getElementById('avatar-wrapper');
    const chatBubble = document.getElementById('chat-bubble');
    const chatClose = document.getElementById('chat-close');
    const chatInput = document.getElementById('chat-input');
    const chatSend = document.getElementById('chat-send');
    const chatText = document.getElementById('chat-text');

    const toggleChat = (forceState) => {
        if (!chatBubble) return;
        isChatOpen = forceState !== undefined ? forceState : !isChatOpen;
        if (isChatOpen) {
            chatBubble.classList.add('active');
            if (chatInput) chatInput.focus();
        } else {
            chatBubble.classList.remove('active');
        }
    };

    if (avatarWrapper) {
        avatarWrapper.addEventListener('click', () => toggleChat());
        avatarWrapper.addEventListener('keypress', (e) => { if (e.key === 'Enter' || e.key === ' ') toggleChat(); });
    }
    if (chatClose) {
        chatClose.addEventListener('click', (e) => { e.stopPropagation(); toggleChat(false); });
    }

    // Auto-open only on desktop screens, never on mobile
    setTimeout(() => {
        if (window.innerWidth > 800 && !isChatOpen && chatBubble) toggleChat(true);
    }, 6000);

    if (chatInput) {
        chatInput.maxLength = MAX_CHAT_INPUT_CHARS;
    }

    const handleChatSubmit = async () => {
        if (!chatInput) return;
        const query = chatInput.value.trim().slice(0, MAX_CHAT_INPUT_CHARS);
        if (!query) return;

        if (chatMessageCount >= MAX_CHAT_MESSAGES_PER_SESSION) {
            chatText.innerHTML += `<div style="margin-bottom: 0.5rem; text-align: left;"><span style="background: var(--green-pale); color: var(--text-main); padding: 0.45rem 0.75rem; border-radius: 12px; display: inline-block; font-size: 0.85rem; border: 1px solid rgba(26,92,42,0.12);">You've reached the quick-chat limit for this session. Call Shaq directly at <strong>(647) 966-1894</strong> or submit our quote form for a free estimate!</span></div>`;
            chatText.scrollTop = chatText.scrollHeight;
            return;
        }

        const now = Date.now();
        if (now - lastChatSentAt < CHAT_COOLDOWN_MS) return;
        lastChatSentAt = now;
        chatMessageCount += 1;

        chatInput.value = '';
        chatInput.disabled = true;
        if (chatSend) chatSend.disabled = true;

        const userMsgHtml = `<div style="margin-bottom: 0.5rem; text-align: right;"><span style="background: var(--primary-forest); color: #fff; padding: 0.35rem 0.75rem; border-radius: 12px; display: inline-block; font-size: 0.85rem;">${escapeHtml(query)}</span></div>`;
        const thinkingHtml = `<div id="chat-thinking" style="color: var(--text-muted); font-style: italic; font-size: 0.85rem; margin-bottom: 0.5rem;">Shaq is typing...</div>`;

        chatText.innerHTML += userMsgHtml + thinkingHtml;
        chatText.scrollTop = chatText.scrollHeight;

        try {
            const response = await fetch(AI_BACKEND_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: query, history: chatHistory })
            });

            const data = await response.json().catch(() => ({}));
            const thinkingEl = document.getElementById('chat-thinking');
            if (thinkingEl) thinkingEl.remove();

            if (response.status === 429) {
                const limitMsg = data.answer || "Too many messages right now. Please call Shaq at (647) 966-1894 for a fast free quote!";
                chatText.innerHTML += `<div style="margin-bottom: 0.5rem; text-align: left;"><span style="background: var(--green-pale); color: var(--text-main); padding: 0.45rem 0.75rem; border-radius: 12px; display: inline-block; font-size: 0.85rem; border: 1px solid rgba(26,92,42,0.12);">${escapeHtml(limitMsg)}</span></div>`;
                return;
            }

            if (data.answer) {
                chatHistory.push({ role: "user", content: query });
                chatHistory.push({ role: "assistant", content: data.answer });
                if (chatHistory.length > 14) {
                    chatHistory = chatHistory.slice(-14);
                }

                const replyHtml = `<div style="margin-bottom: 0.5rem; text-align: left;"><span style="background: var(--green-pale); color: var(--text-main); padding: 0.45rem 0.75rem; border-radius: 12px; display: inline-block; font-size: 0.85rem; border: 1px solid rgba(26,92,42,0.12);">${escapeHtml(data.answer)}</span></div>`;
                chatText.innerHTML += replyHtml;
            } else {
                throw new Error("No answer");
            }
        } catch (err) {
            console.error("AI Error:", err);
            const thinkingEl = document.getElementById('chat-thinking');
            if (thinkingEl) thinkingEl.remove();
            chatText.innerHTML += `<div style="margin-bottom: 0.5rem; color: #DC2626; font-size: 0.85rem;">Direct line: Call Shaq at <strong>(647) 966-1894</strong> or submit the quote form for a free estimate!</div>`;
        } finally {
            chatInput.disabled = false;
            if (chatSend) chatSend.disabled = false;
            chatInput.focus();
            chatText.scrollTop = chatText.scrollHeight;
        }
    };

    if (chatSend) chatSend.addEventListener('click', handleChatSubmit);
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); handleChatSubmit(); }
        });
    }

    // ========================
    // 5. Quote Form Submissions (with anti-spam honeypot & timing guards)
    // ========================
    formLoadedAt = Date.now();
    const setupFormSubmission = (formId, isDarkTheme) => {
        const formEl = document.getElementById(formId);
        if (!formEl) return;

        formEl.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = formEl.querySelector('button[type="submit"]');
            const origText = submitBtn ? submitBtn.innerHTML : 'Send Request';

            const formData = new FormData(formEl);
            const data = Object.fromEntries(formData.entries());
            const honeypot = String(data.website_url || '').trim();
            const elapsedMs = Date.now() - formLoadedAt;

            const titleColor = isDarkTheme ? "#FFFFFF" : "var(--primary-dark)";
            const textColor = isDarkTheme ? "rgba(255,255,255,0.8)" : "var(--text-muted)";

            if (honeypot !== '' || elapsedMs < 1800) {
                formEl.innerHTML = `
                    <div style="text-align: center; padding: 1.75rem 1rem;">
                        <h3 style="font-size: 1.4rem; margin-bottom: 0.5rem; color: ${titleColor};">Thank You!</h3>
                        <p style="color: ${textColor}; font-size: 0.95rem;">Your request has been received.</p>
                    </div>
                `;
                return;
            }

            const phoneDigits = String(data.phone || '').replace(/\D/g, '');
            const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(data.email || '').trim());
            if (phoneDigits.length < 10 && !validEmail) {
                alert('Please enter a valid 10-digit phone number or email address so Shaq can reach you.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = 'Sending Request...';
            }

            try {
                await fetch(`${AI_BACKEND_URL}/submit-lead`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        business: "Green Life LTD",
                        contact: "Shaq (647-966-1894)",
                        toEmail: "shaq@greenlifeltd.com",
                        website_url: honeypot,
                        elapsedMs,
                        lead: data
                    })
                });
            } catch (err) {
                console.error("Lead notification failed:", err);
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = origText;
                }
            }

            formEl.innerHTML = `
                <div style="text-align: center; padding: 1.75rem 1rem;">
                    <div style="width: 58px; height: 58px; background: rgba(92,184,92,0.18); color: #5CB85C; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 1rem;">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </div>
                    <h3 style="font-size: 1.5rem; margin-bottom: 0.5rem; color: ${titleColor};">Thank You, ${escapeHtml(data.name || 'Valued Client')}!</h3>
                    <p style="color: ${textColor}; max-width: 480px; margin: 0 auto 1.25rem; font-size: 0.95rem; line-height: 1.5;">
                        Shaq has received your request for <strong>${escapeHtml(data.service || 'Landscaping')}</strong>. We'll contact you at <strong>${escapeHtml(data.phone || '(647) 966-1894')}</strong> within 2 hours.
                    </p>
                    <a href="tel:6479661894" class="btn-primary" style="display: inline-flex; font-size: 0.95rem; padding: 0.65rem 1.25rem;">Call Shaq Direct: (647) 966-1894</a>
                </div>
            `;
        });
    };

    setupFormSubmission('quoteForm', false);
    setupFormSubmission('heroQuoteForm', true);

    // ========================
    // 6. Scroll Header Shadow
    // ========================
    const header = document.querySelector('header');
    if (header) {
        window.addEventListener('scroll', () => {
            header.style.boxShadow = window.scrollY > 20 ? '0 6px 22px rgba(15, 34, 24, 0.12)' : '0 2px 14px rgba(15, 34, 24, 0.06)';
        }, { passive: true });
    }

    // ========================
    // 7. Portfolio Category Filter
    // ========================
    const filterBtns = document.querySelectorAll('.filter-btn');
    const portfolioItems = document.querySelectorAll('.portfolio-item');
    if (filterBtns.length && portfolioItems.length) {
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const cat = (btn.dataset.filter || btn.textContent.trim()).toLowerCase();
                portfolioItems.forEach(item => {
                    const itemCats = (item.dataset.category || item.textContent).toLowerCase();
                    if (cat === 'all' || cat === 'all projects' || itemCats.includes(cat)) {
                        item.style.display = '';
                    } else {
                        item.style.display = 'none';
                    }
                });
            });
        });
    }

    // ========================
    // 8. Pre-fill Quote Form from URL Params or Bundle Builder
    // ========================
    const urlParams = new URLSearchParams(window.location.search);
    const serviceParam = urlParams.get('service');
    const sqftParam = urlParams.get('sqft');
    const cityParam = urlParams.get('city');
    const notesParam = urlParams.get('notes');
    const fromEstimator = urlParams.get('from') === 'estimator';

    let storedSpec = null;
    try {
        const raw = sessionStorage.getItem('greenlife_bundle_estimate');
        if (raw) storedSpec = JSON.parse(raw);
    } catch (_e) {
        storedSpec = null;
    }

    const serviceSelect = document.getElementById('service');
    const sqftInput = document.getElementById('sqft');
    const cityInput = document.getElementById('city');
    const notesInput = document.getElementById('notes');
    const quoteForm = document.getElementById('quoteForm');

    const applyServiceValue = (termValue) => {
        if (!serviceSelect || !termValue) return;
        const term = termValue.toLowerCase();
        for (let i = 0; i < serviceSelect.options.length; i++) {
            const optVal = serviceSelect.options[i].value.toLowerCase();
            if (optVal.includes(term)) {
                serviceSelect.selectedIndex = i;
                break;
            }
        }
    };

    if (serviceParam) {
        applyServiceValue(serviceParam);
    } else if (fromEstimator && storedSpec && storedSpec.service) {
        applyServiceValue(storedSpec.service);
    }

    if (sqftInput && (sqftParam || (fromEstimator && storedSpec && storedSpec.sqft))) {
        sqftInput.value = sqftParam || storedSpec.sqft;
    }

    if (cityInput && cityParam) {
        cityInput.value = cityParam;
    }

    const resolvedNotes = notesParam || (fromEstimator && storedSpec && storedSpec.notes ? storedSpec.notes : '');
    if (notesInput && resolvedNotes) {
        notesInput.value = resolvedNotes;
    }

    if (quoteForm && (fromEstimator || notesParam)) {
        const existingBanner = document.getElementById('bundle-prefill-banner');
        if (!existingBanner) {
            const banner = document.createElement('div');
            banner.id = 'bundle-prefill-banner';
            banner.className = 'bundle-prefill-banner';
            banner.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span><strong>Bundle Estimate Loaded:</strong> Your seasonal lawn &amp; snow package details are pre-filled below. Add your name and phone so Shaq can confirm your exact property rate within 2 hours.</span>
            `;
            quoteForm.prepend(banner);
        }
    }
});

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[m]));
}
