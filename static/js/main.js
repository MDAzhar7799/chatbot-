document.addEventListener('DOMContentLoaded', () => {
    // ===== STATE =====
    let currentUser = null;
    let activeChatUser = null; // 'AI' or {id, name}
    let socket = null;
    let allUsers = [];
    let aiChatHistory = []; // store {text, isMine, timestamp, intent, sentiment}
    let humanChatHistory = []; // store raw human messages

    // ===== DOM REFERENCES =====
    const loginModal = document.getElementById('login-modal');
    const dashboard = document.getElementById('dashboard');
    const loginBtn = document.getElementById('login-btn');
    const loginName = document.getElementById('login-name');
    const loginEmail = document.getElementById('login-email');
    const userListEl = document.getElementById('user-list');
    const userSearchEl = document.getElementById('user-search');
    const chatBox = document.getElementById('chat-box');
    const chatInputArea = document.getElementById('chat-input-area');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const chatTitle = document.getElementById('current-chat-title');
    const chatHeaderAvatar = document.getElementById('chat-header-avatar');
    const chatHeaderStatus = document.getElementById('chat-header-status');
    const chatAiBtn = document.getElementById('chat-ai-btn');
    const chatArea = document.querySelector('.chat-area');
    const chatMenuBtn = document.getElementById('chat-menu-btn');
    const chatMenuDropdown = document.getElementById('chat-menu-dropdown');
    const clearChatBtn = document.getElementById('clear-chat-btn');
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const bgColorPicker = document.getElementById('bg-color-picker');
    const ttsSetting = document.getElementById('tts-setting');
    const saveSettingsBtn = document.getElementById('save-settings-btn');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const currentUserInfoEl = document.getElementById('current-user-info');
    const langSelectEl = document.getElementById('language-select');
    const micBtn = document.getElementById('mic-btn');
    const nlpBar = document.getElementById('nlp-bar');
    const nlpIntent = document.getElementById('nlp-intent');
    const nlpSentiment = document.getElementById('nlp-sentiment');
    const nlpLang = document.getElementById('nlp-lang');
    const colorPresets = document.querySelectorAll('.color-preset');

    // ===== 1. AUTHENTICATION =====
    let authMode = 'login';
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const loginError = document.getElementById('login-error');
    const FULL_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    const showLoginError = (msg) => {
        if (!loginError) return alert(msg);
        loginError.textContent = msg;
        loginError.classList.remove('hidden');
    };

    const clearLoginError = () => {
        if (loginError) {
            loginError.textContent = '';
            loginError.classList.add('hidden');
        }
    };

    const setAuthMode = (mode) => {
        authMode = mode;
        clearLoginError();
        if (tabLogin && tabRegister) {
            tabLogin.classList.toggle('active', mode === 'login');
            tabRegister.classList.toggle('active', mode === 'register');
        }
        loginBtn.textContent = mode === 'register' ? 'Create / Register' : 'Login';
    };

    tabLogin?.addEventListener('click', () => setAuthMode('login'));
    tabRegister?.addEventListener('click', () => setAuthMode('register'));
    [loginName, loginEmail].forEach(el => el?.addEventListener('input', clearLoginError));

    const checkAuth = async () => {
        try {
            const res = await fetch('/api/me');
            if (res.ok) {
                currentUser = await res.json();
                enterDashboard();
            }
        } catch (e) { console.log("Not logged in"); }
    };
    checkAuth();

    loginBtn.addEventListener('click', async () => {
        clearLoginError();
        const name = loginName.value.trim();
        const email = loginEmail.value.trim().toLowerCase();

        if (name.length < 2) {
            return showLoginError('Please enter your full name (at least 2 characters).');
        }
        if (!FULL_EMAIL_REGEX.test(email)) {
            return showLoginError('Please enter a valid full email ID (e.g. azhar@gmail.com).');
        }

        loginBtn.disabled = true;
        const prevLabel = loginBtn.textContent;
        loginBtn.textContent = authMode === 'register' ? 'Creating account...' : 'Logging in...';

        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, mode: authMode })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                currentUser = data;
                enterDashboard();
            } else {
                showLoginError(data.error || 'Login failed. Please try again.');
            }
        } catch (e) {
            showLoginError('Network error. Please check your connection and try again.');
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = prevLabel;
        }
    });

    // Allow pressing Enter on login inputs
    [loginName, loginEmail].forEach(el => el.addEventListener('keypress', e => {
        if (e.key === 'Enter') loginBtn.click();
    }));

    const enterDashboard = () => {
        loginModal.classList.add('hidden');
        dashboard.classList.remove('hidden');
        applySettings();
        renderUserInfo();
        initSocket();
        loadUsers();
        if (chatAiBtn && !activeChatUser) {
            chatAiBtn.click();
        }
    };

    logoutBtn.addEventListener('click', async () => {
        await fetch('/api/logout', { method: 'POST' });
        window.location.reload();
    });

    // ===== 2. USER INFO DISPLAY =====
    const renderUserInfo = () => {
        if (!currentUser) return;
        currentUserInfoEl.innerHTML = `
            <div class="user-avatar">${currentUser.name.charAt(0).toUpperCase()}</div>
            <div class="user-info">
                <span class="user-name">${currentUser.name}</span>
                <span class="user-last-msg">${currentUser.email}</span>
            </div>
        `;
    };

    // ===== 3. LOAD USERS WITH SEARCH =====
    const loadUsers = async () => {
        const res = await fetch('/api/users');
        if (res.ok) {
            allUsers = await res.json();
            renderUserList(allUsers);
        }
    };

    const renderUserList = (users) => {
        userListEl.innerHTML = '';
        if (users.length === 0) {
            userListEl.innerHTML = `<li style="padding:12px;color:var(--text-dim);font-size:0.85rem;text-align:center;">No users found</li>`;
            return;
        }
        users.forEach(u => {
            const li = document.createElement('li');
            li.className = 'user-item';
            li.id = `user-${u.id}`;
            li.innerHTML = `
                <div class="user-avatar">${u.name.charAt(0).toUpperCase()}</div>
                <div class="user-info">
                    <span class="user-name">${u.name}</span>
                    <span class="user-last-msg" id="last-msg-${u.id}">No messages yet</span>
                </div>
                <button class="remove-user-btn" title="Remove ${u.name}" data-uid="${u.id}" data-name="${u.name}">✕</button>
            `;
            li.addEventListener('click', (e) => {
                if (e.target.classList.contains('remove-user-btn')) return; // handled separately
                openChat(u);
            });
            // Remove button handler
            li.querySelector('.remove-user-btn').addEventListener('click', async (e) => {
                e.stopPropagation();
                if (!confirm(`Remove ${u.name} from your contacts? This will delete all messages with them.`)) return;
                try {
                    const res = await fetch(`/api/remove_user/${u.id}`, { method: 'DELETE' });
                    if (res.ok) {
                        li.remove();
                        allUsers = allUsers.filter(x => x.id !== u.id);
                        // If currently chatting with this user, clear the chat area
                        if (activeChatUser && activeChatUser !== 'AI' && activeChatUser.id === u.id) {
                            activeChatUser = null;
                            chatBox.innerHTML = `<div style="text-align:center;color:var(--text-dim);font-size:0.85rem;margin-top:40px;">Select a conversation</div>`;
                            chatInputArea.classList.add('hidden');
                            chatTitle.textContent = 'Select a chat';
                        }
                    } else {
                        alert('Could not remove user. Please try again.');
                    }
                } catch(err) {
                    alert('Network error. Please try again.');
                }
            });
            userListEl.appendChild(li);
        });
    };

    userSearchEl?.addEventListener('input', () => {
        const query = userSearchEl.value.toLowerCase();
        const filtered = allUsers.filter(u => u.name.toLowerCase().includes(query));
        renderUserList(filtered);
    });

    // ===== 4. TRANSLATION UTILITY =====
    const translateBatch = async (texts, targetLang) => {
        if (targetLang === 'en' || texts.length === 0) return texts;
        try {
            const res = await fetch('/api/translate_batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ texts, target_lang: targetLang })
            });
            const data = await res.json();
            return data.translated || texts;
        } catch (e) {
            return texts;
        }
    };

    const renderHumanChatHistory = async () => {
        chatBox.innerHTML = '';
        if (humanChatHistory.length === 0) {
            chatBox.innerHTML = `<div style="text-align:center;color:var(--text-dim);font-size:0.85rem;margin-top:40px;">No messages yet. Say hello! 👋</div>`;
            return;
        }
        
        const lang = langSelectEl.value;
        let translatedTexts = humanChatHistory.map(m => m.text); // default: untranslated

        if (lang !== 'en') {
            const langName = langSelectEl.options[langSelectEl.selectedIndex].text;
            const indicator = document.createElement('div');
            indicator.id = 'translating-indicator';
            indicator.style.cssText = 'text-align:center;color:var(--text-dim);font-size:0.82rem;padding:8px;';
            indicator.textContent = `🌐 Translating to ${langName}...`;
            chatBox.appendChild(indicator);

            try {
                const textsToTranslate = humanChatHistory.map(m => m.text);
                const result = await translateBatch(textsToTranslate, lang);
                // Only use translation if we got back the same number of items
                if (result && result.length === textsToTranslate.length) {
                    translatedTexts = result;
                }
            } catch (e) {
                console.warn('Translation failed, showing original messages', e);
            }
        }
        
        chatBox.innerHTML = '';
        humanChatHistory.forEach((m, idx) => {
            const displayMsg = { ...m, text: translatedTexts[idx] || m.text };
            renderMessage(displayMsg, m.sender_id === currentUser.id);
        });
    };

    // ===== 5. SOCKET.IO =====
    const initSocket = () => {
        socket = io();
        socket.on('connect', () => socket.emit('register', { user_id: currentUser.id }));

        // Message received from another user
        socket.on('receive_message', async (data) => {
            if (activeChatUser && activeChatUser !== 'AI' && activeChatUser.id === data.sender_id) {
                humanChatHistory.push(data);
                const lang = langSelectEl.value;
                const translatedText = (await translateBatch([data.text], lang))[0];
                renderMessage({ ...data, text: translatedText }, false);
                socket.emit('mark_read', { reader_id: currentUser.id, sender_id: data.sender_id });
            } else {
                const userEl = document.getElementById(`user-${data.sender_id}`);
                if (userEl) {
                    userEl.classList.add('unread');
                    const lastMsgEl = document.getElementById(`last-msg-${data.sender_id}`);
                    if (lastMsgEl) lastMsgEl.textContent = data.text.substring(0, 40);
                    if (!userEl.querySelector('.unread-dot')) {
                        const dot = document.createElement('span');
                        dot.className = 'unread-dot';
                        userEl.appendChild(dot);
                    }
                }
            }
        });

        // Confirmation that YOUR sent message was saved — update ⏳ to ✓
        socket.on('message_sent', (data) => {
            // Find the pending bubble using temp_id echoed from server
            const tempEl = document.getElementById(`msg-temp-${data.temp_id}`);
            if (tempEl) {
                tempEl.id = `msg-${data.id}`;
                const ticks = tempEl.querySelector('.msg-ticks');
                if (ticks) ticks.textContent = ' ✓';
            }
            // Update sidebar preview
            const lastMsgEl = document.getElementById(`last-msg-${data.receiver_id}`);
            if (lastMsgEl) lastMsgEl.textContent = data.text.substring(0, 40);
        });

        socket.on('read_receipt', (data) => {
            if (activeChatUser && activeChatUser !== 'AI' && activeChatUser.id === data.reader_id) {
                document.querySelectorAll('.msg-ticks').forEach(el => {
                    if (el.textContent.trim() === '✓') {
                        el.textContent = ' ✓✓';
                        el.classList.add('read');
                    }
                });
            }
        });
    };

    // ===== 5. OPEN CHAT =====
    chatAiBtn?.addEventListener('click', async () => {
        activeChatUser = 'AI';
        chatTitle.textContent = 'Chat with AI';
        chatHeaderAvatar.textContent = '🤖';
        chatHeaderStatus.textContent = 'AI • Online';
        chatInputArea.classList.remove('hidden');
        nlpBar.classList.remove('hidden');
        chatBox.innerHTML = '';
        aiChatHistory = [];
        document.querySelectorAll('.user-item').forEach(el => el.classList.remove('active'));

        const lang = langSelectEl.value;
        const welcomeText = "Hello! I am your AI assistant. I can understand voice input, translate between languages, and analyze the intent and sentiment of your messages. How can I help?";
        let displayWelcome = welcomeText;

        // Translate welcome message if language is not English
        if (lang !== 'en') {
            try {
                const translated = await translateBatch([welcomeText], lang);
                if (translated && translated[0]) displayWelcome = translated[0];
            } catch(e) { /* keep English on failure */ }
        }

        const welcomeMsg = { text: displayWelcome, timestamp: now() };
        aiChatHistory.push({ text: welcomeText, isMine: false, timestamp: welcomeMsg.timestamp }); // store original for re-translation
        renderMessage(welcomeMsg, false);
    });

    const openChat = async (user) => {
        activeChatUser = user;
        chatTitle.textContent = user.name;
        chatHeaderAvatar.textContent = user.name.charAt(0).toUpperCase();
        chatHeaderStatus.textContent = 'Online';
        chatInputArea.classList.remove('hidden');
        nlpBar.classList.add('hidden');
        document.querySelectorAll('.user-item').forEach(el => el.classList.remove('active'));
        const userEl = document.getElementById(`user-${user.id}`);
        if (userEl) {
            userEl.classList.add('active');
            userEl.classList.remove('unread');
            const dot = userEl.querySelector('.unread-dot');
            if (dot) dot.remove();
        }
        chatBox.innerHTML = `<div style="text-align:center;color:var(--text-dim);font-size:0.85rem;">Loading messages...</div>`;
        try {
            const res = await fetch(`/api/messages/${user.id}`);
            if (res.status === 401) {
                // Session expired — force re-login
                chatBox.innerHTML = `<div style="text-align:center;color:#ff6b6b;font-size:0.9rem;margin-top:40px;">⚠️ Session expired. Please <a href="/" style="color:#ff9f43">reload the page</a> and log in again.</div>`;
                return;
            }
            if (!res.ok) {
                chatBox.innerHTML = `<div style="text-align:center;color:#ff6b6b;font-size:0.9rem;margin-top:40px;">⚠️ Could not load messages (error ${res.status}). Please try again.</div>`;
                return;
            }
            humanChatHistory = await res.json();
            await renderHumanChatHistory();
        } catch (e) {
            chatBox.innerHTML = `<div style="text-align:center;color:#ff6b6b;font-size:0.9rem;margin-top:40px;">⚠️ Network error loading messages. Please refresh the page.</div>`;
        }
    };

    // ===== 6. SEND MESSAGE =====
    const sendMessage = async () => {
        const text = userInput.value.trim();
        if (!text || !activeChatUser) return;
        userInput.value = '';

        if (activeChatUser === 'AI') {
            const lang = langSelectEl.value;
            const langName = langSelectEl.options[langSelectEl.selectedIndex].text;

            // Store and render user's message
            aiChatHistory.push({ text, isMine: true, timestamp: now() });
            renderMessage({ id: 'user-' + Date.now(), text, timestamp: now() }, true);

            // Typing indicator
            const typingId = 'typing-' + Date.now();
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message';
            typingDiv.id = typingId;
            typingDiv.innerHTML = `<div class="typing-indicator"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>`;
            chatBox.appendChild(typingDiv);
            chatBox.scrollTop = chatBox.scrollHeight;

            try {
                const res = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: text, language: lang })
                });
                const data = await res.json();
                const typingEl = document.getElementById(typingId);
                if (typingEl) typingEl.remove();

                const botMsg = {
                    text: data.response,
                    timestamp: now(),
                    intent: data.intent,
                    sentiment: data.sentiment
                };
                aiChatHistory.push({ ...botMsg, isMine: false });
                renderMessage(botMsg, false);

                // Update NLP bar
                if (data.intent) nlpIntent.textContent = `Intent: ${data.intent}`;
                if (data.sentiment) {
                    const sentVal = data.sentiment.toLowerCase();
                    nlpSentiment.textContent = `Sentiment: ${data.sentiment}`;
                    nlpSentiment.className = 'nlp-badge sentiment-badge';
                    if (sentVal === 'negative') nlpSentiment.classList.add('negative');
                    else if (sentVal === 'neutral') nlpSentiment.classList.add('neutral');
                }
                nlpLang.textContent = `Lang: ${langName}`;
            } catch (e) {
                const typingEl = document.getElementById(typingId);
                if (typingEl) typingEl.remove();
                renderMessage({ text: '⚠️ Sorry, an error occurred. Please try again.', timestamp: now() }, false);
            }
        } else {
            // Live Chat (WebSocket) — show immediately with ✓ pending tick
            const msgTempId = `msg-temp-${Date.now()}`;
            const pendingDiv = document.createElement('div');
            pendingDiv.className = 'message user-message';
            pendingDiv.id = msgTempId;
            
            // Translate the display text before showing (optimistic)
            const lang = langSelectEl.value;
            const translatedText = (await translateBatch([text], lang))[0];
            
            pendingDiv.innerHTML = `${translatedText}<span class="msg-time">${now()} <span class="msg-ticks">⏳</span></span>`;
            chatBox.appendChild(pendingDiv);
            chatBox.scrollTop = chatBox.scrollHeight;
            
            // Push to local history
            humanChatHistory.push({ id: null, sender_id: currentUser.id, text, timestamp: now(), is_read: false });

            // Store temp numeric suffix so server can match it back
            const tempNum = msgTempId.split('-').pop();

            socket.emit('private_message', {
                sender_id: currentUser.id,
                receiver_id: activeChatUser.id,
                text,
                temp_id: tempNum
            });
        }
    };

    sendBtn.addEventListener('click', sendMessage);
    userInput.addEventListener('keypress', e => { if (e.key === 'Enter') sendMessage(); });

    // ===== 7. RENDER MESSAGES =====
    const renderMessage = (msg, isMine) => {
        chatBox.querySelector('.chat-welcome')?.remove();

        const msgDiv = document.createElement('div');
        msgDiv.id = `msg-${msg.id || Date.now()}`;
        msgDiv.className = `message ${isMine ? 'user-message' : 'bot-message'}`;

        let ticks = '';
        if (isMine && activeChatUser !== 'AI') {
            ticks = `<span class="msg-ticks${msg.is_read ? ' read' : ''}">${msg.is_read ? ' ✓✓' : ' ✓'}</span>`;
        }

        let nlpBadges = '';
        if (!isMine && (msg.intent || msg.sentiment)) {
            nlpBadges = `<div class="msg-nlp-badges">`;
            if (msg.intent) nlpBadges += `<span class="nlp-badge intent-badge">🎯 ${msg.intent}</span>`;
            if (msg.sentiment) nlpBadges += `<span class="nlp-badge sentiment-badge">❤️ ${msg.sentiment}</span>`;
            nlpBadges += `</div>`;
        }

        msgDiv.innerHTML = `${msg.text}<span class="msg-time">${msg.timestamp || ''}${ticks}</span>${nlpBadges}`;
        chatBox.appendChild(msgDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
    };

    // ===== 8. LANGUAGE CHANGE → TRANSLATE CHAT HISTORY =====
    langSelectEl?.addEventListener('change', async () => {
        if (!activeChatUser) return;

        if (activeChatUser !== 'AI') {
            await renderHumanChatHistory();
            return;
        }

        // AI Chat Translation
        if (aiChatHistory.length === 0) return;
        const lang = langSelectEl.value;
        const langName = langSelectEl.options[langSelectEl.selectedIndex].text;

        // Show translating indicator
        const indicator = document.createElement('div');
        indicator.id = 'translating-indicator';
        indicator.style.cssText = 'text-align:center;color:var(--text-dim);font-size:0.82rem;padding:8px;';
        indicator.textContent = `🌐 Translating chat to ${langName}...`;
        chatBox.appendChild(indicator);
        chatBox.scrollTop = chatBox.scrollHeight;

        const textsToTranslate = aiChatHistory.map(entry => entry.text);
        const translatedTexts = await translateBatch(textsToTranslate, lang);

        // Re-render entire AI chat with translated texts
        chatBox.innerHTML = '';
        aiChatHistory.forEach((entry, idx) => {
            const msgDiv = document.createElement('div');
            msgDiv.className = `message ${entry.isMine ? 'user-message' : 'bot-message'}`;
            const displayText = translatedTexts[idx] || entry.text;
            const ticks = (entry.isMine && activeChatUser !== 'AI') ? `<span class="msg-ticks"> ✓</span>` : '';
            msgDiv.innerHTML = `${displayText}<span class="msg-time">${entry.timestamp || ''}${ticks}</span>`;
            chatBox.appendChild(msgDiv);
        });

        nlpLang.textContent = `Lang: ${langName}`;
        chatBox.scrollTop = chatBox.scrollHeight;
    });

    // ===== 9. VOICE INPUT (Speech-to-Text) =====
    let recognition = null;
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => micBtn.classList.add('recording');
        recognition.onend = () => micBtn.classList.remove('recording');
        recognition.onerror = () => micBtn.classList.remove('recording');
        recognition.onresult = (event) => {
            userInput.value = event.results[0][0].transcript;
            sendMessage();
        };

        micBtn.addEventListener('click', () => {
            if (micBtn.classList.contains('recording')) {
                recognition.stop();
            } else {
                recognition.lang = langSelectEl.value;
                recognition.start();
            }
        });
    } else {
        micBtn.title = 'Voice input not supported in this browser';
        micBtn.style.opacity = '0.4';
        micBtn.style.cursor = 'not-allowed';
    }

    // ===== 10. SETTINGS =====
    settingsBtn.addEventListener('click', () => {
        bgColorPicker.value = currentUser?.bg_color || '#090d16';
        settingsModal.classList.remove('hidden');
    });
    closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));

    colorPresets.forEach(preset => {
        preset.addEventListener('click', () => bgColorPicker.value = preset.dataset.color);
    });

    saveSettingsBtn.addEventListener('click', async () => {
        const color = bgColorPicker.value;
        await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bg_color: color })
        });
        currentUser.bg_color = color;
        applySettings();
        settingsModal.classList.add('hidden');
    });

    const applySettings = () => {
        if (currentUser?.bg_color) chatArea.style.backgroundColor = currentUser.bg_color;
    };

    // ===== 11. MENU =====
    chatMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        chatMenuDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', () => chatMenuDropdown.classList.add('hidden'));

    clearChatBtn.addEventListener('click', async () => {
        if (!activeChatUser) return;
        if (activeChatUser !== 'AI') {
            await fetch(`/api/clear_chat/${activeChatUser.id}`, { method: 'POST' });
            chatBox.innerHTML = `<div style="text-align:center;color:var(--text-dim);font-size:0.85rem;margin-top:40px;">Chat cleared. Say hello! 👋</div>`;
            humanChatHistory = [];
        } else if (activeChatUser === 'AI') {
            await fetch(`/api/clear_ai`, { method: 'POST' });
            chatBox.innerHTML = `<div style="text-align:center;color:var(--text-dim);font-size:0.85rem;margin-top:40px;">Chat cleared.</div>`;
            aiChatHistory = [];
        }
        chatMenuDropdown.classList.add('hidden');
    });

    // ===== UTILITY =====
    const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
});
