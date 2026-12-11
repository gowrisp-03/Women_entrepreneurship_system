document.addEventListener('DOMContentLoaded', () => {
    const panel = document.getElementById('help-chat-panel');
    const toggle = document.getElementById('help-chat-toggle');
    const close = document.getElementById('help-chat-close');
    const form = document.getElementById('help-chat-form');
    const input = document.getElementById('help-chat-input');
    const messages = document.getElementById('help-chat-messages');
    const status = document.getElementById('help-chat-status');
    const mic = document.getElementById('help-chat-mic');
    const speechButton = document.getElementById('help-chat-speech');
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let speakReplies = false;

    if (!panel || !toggle || !close || !form || !input || !messages || !status || !mic || !speechButton) {
        return;
    }

    toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
        if (!panel.hidden) input.focus();
    });

    close.addEventListener('click', () => {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (recognition) recognition.stop();
        toggle.focus();
    });

    form.addEventListener('submit', event => {
        event.preventDefault();
        const question = input.value.trim();
        if (!question) return;

        addHelpChatMessage(messages, question, 'customer');
        input.value = '';
        const answer = getHelpChatAnswer(question);
        addHelpChatMessage(messages, answer, 'assistant');
        if (speakReplies && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
        }
    });

    document.querySelectorAll('[data-chat-question]').forEach(button => {
        button.addEventListener('click', () => {
            input.value = button.dataset.chatQuestion || '';
            form.requestSubmit();
        });
    });

    speechButton.addEventListener('click', () => {
        speakReplies = !speakReplies;
        speechButton.setAttribute('aria-pressed', String(speakReplies));
        speechButton.setAttribute('aria-label', speakReplies ? 'Turn spoken replies off' : 'Turn spoken replies on');
        speechButton.title = speakReplies ? 'Turn spoken replies off' : 'Turn spoken replies on';
        status.textContent = speakReplies ? 'Spoken replies are on.' : 'Spoken replies are off.';
        if (!speakReplies && 'speechSynthesis' in window) window.speechSynthesis.cancel();
        if (speakReplies && !('speechSynthesis' in window)) {
            speakReplies = false;
            speechButton.setAttribute('aria-pressed', 'false');
            status.textContent = 'Spoken replies are not supported in this browser.';
        }
    });

    if (!Recognition) {
        mic.disabled = true;
        mic.title = 'Voice input is not supported in this browser';
        status.textContent = 'Voice input is not supported in this browser. You can still type your question.';
    } else {
        recognition = new Recognition();
        recognition.lang = 'en-IN';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        mic.addEventListener('click', () => {
            try {
                status.textContent = 'Listening... please speak now.';
                mic.setAttribute('aria-pressed', 'true');
                recognition.start();
            } catch (error) {
                mic.setAttribute('aria-pressed', 'false');
                status.textContent = 'Could not start voice input. Please try again or type your question.';
            }
        });
        recognition.onresult = event => {
            const transcript = event.results[0][0].transcript.trim();
            if (!transcript) return;
            input.value = transcript;
            form.requestSubmit();
            status.textContent = 'Voice question received.';
        };
        recognition.onerror = event => {
            status.textContent = event.error === 'not-allowed'
                ? 'Microphone access was blocked. Allow access in your browser or type your question.'
                : 'Voice input did not work. Please try again or type your question.';
        };
        recognition.onend = () => {
            mic.setAttribute('aria-pressed', 'false');
            if (status.textContent === 'Listening... please speak now.') {
                status.textContent = 'Voice input works in supported browsers.';
            }
        };
    }
});

function addHelpChatMessage(container, text, sender) {
    const message = document.createElement('div');
    message.className = `help-chat-message ${sender}`;
    message.textContent = text;
    container.appendChild(message);
    container.scrollTop = container.scrollHeight;
}

function getHelpChatAnswer(question) {
    const text = question.toLowerCase();

    if (/\b(hi|hello|hey|good morning|good afternoon)\b/.test(text)) {
        return 'Hello! I can help with marketplace orders, funding schemes, accounts, and mentorship. What would you like to know?';
    }
    if (/\b(order|buy|purchase|shipping|delivery|payment|product|marketplace|seller)\b/.test(text)) {
        return 'Browse the Marketplace and select a product to send an inquiry to its seller. This site supports buyer-seller inquiries; payment and delivery details should be confirmed directly with the seller.';
    }
    if (/\b(scheme|grant|loan|funding|eligib|mudra|stand.?up|tread|pmegp|subsidy)\b/.test(text)) {
        return 'Open “Schemes & Grants” to browse available support and use the eligibility checker. Results depend on the details you enter, so review each scheme’s official requirements before applying.';
    }
    if (/\b(mentor|mentorship|advice|advisory|book|session|consult)\b/.test(text)) {
        return 'Visit Mentorship, filter mentors by domain, and choose a profile to request a session. The platform shows available mentor details and booking information.';
    }
    if (/\b(account|sign.?up|register|create account|login|log in|sign in|password)\b/.test(text)) {
        return 'Use “Create Account” to register, or “Sign In” if you already have an account. New accounts are signed in after registration.';
    }
    if (/\b(forum|community|discussion|post|question)\b/.test(text)) {
        return 'Visit the Community section to read discussions and share questions with other members.';
    }
    if (/\b(sell|list|add product|my business|entrepreneur)\b/.test(text)) {
        return 'Create an account and sign in to access your entrepreneur dashboard. From there you can manage your business profile and list products on the marketplace.';
    }

    return 'I can help with marketplace inquiries, schemes and eligibility, mentor sessions, accounts, and the community forum. Try asking about one of those, or open the matching section from the navigation.';
}
