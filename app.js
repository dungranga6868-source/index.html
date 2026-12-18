(() => {
  "use strict";

  const LEGACY_STORAGE_KEY = "vocabflow_words_v1";
  const LEGACY_SETTINGS_KEY = "vocabflow_settings_v1";
  const USERS_KEY = "vocabflow_users_v1";
  const SESSION_KEY = "vocabflow_session_v1";
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  const DEFAULT_TOPICS = [
    { id: "Environment", label: "Environment (Môi trường)" },
    { id: "Character", label: "Character & Personality (Tính cách)" },
    { id: "Work & Business", label: "Work & Business (Công việc)" },
    { id: "Technology", label: "Technology (Công nghệ)" },
    { id: "Education", label: "Education (Giáo dục)" },
    { id: "Health", label: "Health & Lifestyle (Sức khỏe)" },
    { id: "Travel", label: "Travel & Culture (Du lịch)" },
    { id: "General", label: "General (Tổng quát)" }
  ];

  const SAMPLE_WORDS = [
    { id: "sample-1", word: "achieve", meaning: "đạt được, hoàn thành", phonetic: "/əˈtʃiːv/", pos: "verb", topic: "Work & Business", example: "She worked hard to achieve her goals.", isNew: false, mastered: false, createdAt: 1700000001000 },
    { id: "sample-2", word: "biodiversity", meaning: "đa dạng sinh học", phonetic: "/ˌbaɪəʊdaɪˈvɜːrsəti/", pos: "noun", topic: "Environment", example: "Protecting rainforests is vital for biodiversity.", isNew: false, mastered: false, createdAt: 1700000002000 },
    { id: "sample-3", word: "brilliant", meaning: "xuất sắc, thông minh, rực rỡ", phonetic: "/ˈbrɪliənt/", pos: "adj", topic: "Character", example: "That was a brilliant idea!", isNew: false, mastered: false, createdAt: 1700000003000 },
    { id: "sample-4", word: "compassionate", meaning: "giàu lòng trắc ẩn, nhân hậu", phonetic: "/kəmˈpæʃənət/", pos: "adj", topic: "Character", example: "She is a compassionate mentor to new students.", isNew: false, mastered: false, createdAt: 1700000004000 },
    { id: "sample-5", word: "conservation", meaning: "sự bảo tồn (thiên nhiên)", phonetic: "/ˌkɒnsəˈveɪʃn/", pos: "noun", topic: "Environment", example: "Wildlife conservation needs global cooperation.", isNew: false, mastered: false, createdAt: 1700000005000 },
    { id: "sample-6", word: "curious", meaning: "tò mò, ham học hỏi", phonetic: "/ˈkjʊəriəs/", pos: "adj", topic: "Education", example: "Children are naturally curious about the world.", isNew: false, mastered: false, createdAt: 1700000006000 },
    { id: "sample-7", word: "determine", meaning: "xác định, quyết tâm", phonetic: "/dɪˈtɜːrmɪn/", pos: "verb", topic: "Education", example: "We need to determine the root cause.", isNew: false, mastered: false, createdAt: 1700000007000 },
    { id: "sample-8", word: "efficient", meaning: "hiệu quả, năng suất cao", phonetic: "/ɪˈfɪʃnt/", pos: "adj", topic: "Work & Business", example: "This tool makes sorting vocabulary very efficient.", isNew: false, mastered: true, createdAt: 1700000008000 },
    { id: "sample-9", word: "flexible", meaning: "linh hoạt, dẻo dai", phonetic: "/ˈfleksəbl/", pos: "adj", topic: "Character", example: "Our study schedule is completely flexible.", isNew: false, mastered: false, createdAt: 1700000009000 },
    { id: "sample-10", word: "grateful", meaning: "biết ơn", phonetic: "/ˈɡreɪtfl/", pos: "adj", topic: "Character", example: "I am grateful for your help today.", isNew: false, mastered: false, createdAt: 1700000010000 },
    { id: "sample-11", word: "habit", meaning: "thói quen", phonetic: "/ˈhæbɪt/", pos: "noun", topic: "Health", example: "Reading daily is a great habit.", isNew: false, mastered: true, createdAt: 1700000011000 },
    { id: "sample-12", word: "sustainable", meaning: "bền vững, thân thiện môi trường", phonetic: "/səˈsteɪnəbl/", pos: "adj", topic: "Environment", example: "Solar power is a sustainable energy source.", isNew: false, mastered: false, createdAt: 1700000012000 }
  ];

  // State
  let currentUser = null; // null = Guest, or { username, displayName, createdAt }
  let words = [];
  let customTopics = [];
  let dailyProgress = {};
  let reviewedCardsToday = new Set();
  let settings = {
    autoSort: true,
    darkMode: false,
    sfxEnabled: true,
    dailyGoal: 10
  };

  let audioCtx = null;

  let activeTab = "flashcards";
  let fcState = {
    filter: "all",
    topic: "all",
    order: "az",
    deck: [],
    index: 0,
    flipped: false
  };

  let vocabState = {
    search: "",
    topic: "all",
    scope: "all",
    sort: "az",
    letter: ""
  };

  let sorterState = {
    scope: "new",
    topic: "all",
    direction: "az",
    letter: ""
  };

  let progressState = {
    chartDays: 7
  };

  let quizState = {
    active: false,
    questions: [],
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    answered: false,
    mode: "en-vi",
    missed: []
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function compareAlpha(a, b, dir = "az") {
    const cmp = a.word.trim().localeCompare(b.word.trim(), "en", { sensitivity: "base" });
    if (cmp !== 0) return dir === "az" ? cmp : -cmp;
    return a.createdAt - b.createdAt;
  }

  function compareWords(list, mode) {
    const copy = [...list];
    if (mode === "az") {
      copy.sort((a, b) => compareAlpha(a, b, "az"));
    } else if (mode === "za") {
      copy.sort((a, b) => compareAlpha(a, b, "za"));
    } else if (mode === "newest") {
      copy.sort((a, b) => b.createdAt - a.createdAt);
    } else if (mode === "shuffle") {
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
    }
    return copy;
  }

  function generateId() {
    return "w-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function showToast(message) {
    const container = $("toastContainer");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2800);
  }

  function playQuizSfx(type) {
    if (!settings.sfxEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;

      const playTone = (freq, startOffset, duration, wave = "sine", gainVal = 0.08) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      if (type === "streak") {
        // Uplifting 4-note arpeggio (C5 - E5 - G5 - C6)
        playTone(523.25, 0, 0.14, "triangle", 0.09);
        playTone(659.25, 0.07, 0.15, "triangle", 0.09);
        playTone(783.99, 0.14, 0.16, "triangle", 0.09);
        playTone(1046.5, 0.21, 0.26, "sine", 0.1);
      } else if (type === "correct") {
        // Crisp 2-note chime (C5 - E5)
        playTone(523.25, 0, 0.12, "sine", 0.08);
        playTone(659.25, 0.07, 0.18, "sine", 0.08);
      } else if (type === "wrong") {
        playTone(220, 0, 0.16, "sine", 0.06);
        playTone(185, 0.08, 0.18, "sine", 0.05);
      }
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }

  function spawnFloatScore(anchorEl, text, isStreak = false) {
    const fxLayer = $("fxLayer");
    if (!fxLayer || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const pill = document.createElement("div");
    pill.className = `fx-float-score${isStreak ? " is-streak" : ""}`;
    pill.textContent = text;
    pill.style.left = `${rect.left + rect.width / 2}px`;
    pill.style.top = `${Math.max(24, rect.top - 8)}px`;
    fxLayer.appendChild(pill);
    setTimeout(() => pill.remove(), 1000);
  }

  function spawnSparkles(anchorEl, count = 14) {
    const fxLayer = $("fxLayer");
    if (!fxLayer || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ["#10b981", "#4f46e5", "#f59e0b", "#ec4899", "#38bdf8"];

    for (let i = 0; i < count; i++) {
      const dot = document.createElement("span");
      dot.className = "fx-sparkle";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 42 + Math.random() * 58;
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      dot.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
      fxLayer.appendChild(dot);
      setTimeout(() => dot.remove(), 750);
    }
  }

  function spawnConfetti(count = 36) {
    const fxLayer = $("fxLayer");
    if (!fxLayer) return;
    const colors = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#06b6d4"];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "fx-confetti";
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--drift", `${(Math.random() - 0.5) * 180}px`);
      piece.style.setProperty("--rot", `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 360)}deg`);
      piece.style.setProperty("--dur", `${1.35 + Math.random() * 0.9}s`);
      piece.style.animationDelay = `${Math.random() * 0.25}s`;
      fxLayer.appendChild(piece);
      setTimeout(() => piece.remove(), 2600);
    }
  }

  function updateStreakBadge(streak, animate = false) {
    const badge = $("quizStreakBadge");
    badge.className = "badge";
    if (streak >= 10) {
      badge.classList.add("streak-legend");
      badge.textContent = `👑 Huyền thoại x${streak}!`;
    } else if (streak >= 5) {
      badge.classList.add("streak-super");
      badge.textContent = `⚡ Combo x${streak}!`;
    } else if (streak >= 3) {
      badge.classList.add("streak-hot");
      badge.textContent = `🔥 Chuỗi x${streak}!`;
    } else {
      badge.classList.add("badge-new");
      badge.textContent = `🔥 Chuỗi đúng: ${streak}`;
    }

    if (animate) {
      badge.classList.remove("streak-pulse");
      void badge.offsetWidth;
      badge.classList.add("streak-pulse");
    }
  }

  function showStreakBanner(streak) {
    const banner = $("quizStreakBanner");
    if (streak < 3) {
      banner.className = "quiz-streak-banner hidden";
      banner.textContent = "";
      return;
    }

    let tierClass = "";
    let msg = `🔥 Tuyệt vời! Chuỗi ${streak} câu đúng liên tiếp!`;
    if (streak >= 10) {
      tierClass = "legend";
      msg = `👑 HUYỀN THOẠI! ${streak} câu đúng liên tiếp — trí nhớ siêu đỉnh!`;
    } else if (streak >= 5) {
      tierClass = "super";
      msg = `⚡ COMBO x${streak}! Bạn đang bứt tốc cực nhanh!`;
    }

    banner.className = `quiz-streak-banner${tierClass ? " " + tierClass : ""}`;
    banner.textContent = msg;
  }

  function speakWord(text) {
    if (!text || !("speechSynthesis" in window)) {
      showToast("Trình duyệt không hỗ trợ đọc phát âm.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.95;
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en-us"))
      || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
    if (enVoice) utter.voice = enVoice;
    window.speechSynthesis.speak(utter);
  }

  function getAccountId() {
    return currentUser ? `user_${currentUser.username}` : "guest";
  }

  function accountKey(suffix) {
    return `vocabflow_data_${getAccountId()}_${suffix}_v1`;
  }

  function getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function ensureDayEntry(dateKey) {
    if (!dailyProgress[dateKey]) {
      dailyProgress[dateKey] = {
        wordsAdded: 0,
        cardsReviewed: 0,
        masteredMarked: 0,
        quizAnswered: 0,
        quizCorrect: 0,
        bestStreak: 0
      };
    }
    return dailyProgress[dateKey];
  }

  function getDayTotalActions(entry) {
    if (!entry) return 0;
    return (entry.wordsAdded || 0) + (entry.cardsReviewed || 0) + (entry.quizAnswered || 0);
  }

  function recordDailyProgress(updater) {
    const todayKey = getLocalDateKey();
    const entry = ensureDayEntry(todayKey);
    updater(entry, todayKey);
    saveState();
    if (activeTab === "progress") {
      renderProgressView();
    }
  }

  function getAllTopics() {
    const seen = new Set();
    const list = [];
    DEFAULT_TOPICS.forEach((t) => {
      seen.add(t.id.toLowerCase());
      list.push(t);
    });
    customTopics.forEach((name) => {
      const clean = String(name || "").trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push({ id: clean, label: clean });
      }
    });
    words.forEach((w) => {
      const t = String(w.topic || "").trim();
      if (t && !seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        list.push({ id: t, label: t });
      }
    });
    return list;
  }

  function resolveTopicId(rawTopic) {
    const clean = String(rawTopic || "").trim();
    if (!clean) return "General";
    const found = getAllTopics().find((t) => t.id.toLowerCase() === clean.toLowerCase());
    if (found) return found.id;
    customTopics.push(clean);
    return clean;
  }

  function getTopicLabel(topicId) {
    const found = getAllTopics().find((t) => t.id === topicId);
    return found ? found.label : (topicId || "General");
  }

  function populateTopicSelects() {
    const topics = getAllTopics();
    const filterIds = ["fcTopicSelect", "quizTopicSelect", "vocabTopicSelect", "sorterTopicSelect"];
    const assignIds = ["inputTopic", "bulkTopicSelect", "ocrTopicSelect", "scratchTopicSelect", "editTopic"];

    filterIds.forEach((id) => {
      const el = $(id);
      if (!el) return;
      const prev = el.value || "all";
      el.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "all";
      allOpt.textContent = "Tất cả chủ đề";
      el.appendChild(allOpt);
      topics.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.label;
        el.appendChild(opt);
      });
      el.value = topics.some((t) => t.id === prev) ? prev : "all";
    });

    assignIds.forEach((id) => {
      const el = $(id);
      if (!el) return;
      const prev = el.value || "Environment";
      el.innerHTML = "";
      topics.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.label;
        el.appendChild(opt);
      });
      el.value = topics.some((t) => t.id === prev) ? prev : topics[0].id;
    });
  }

  function normalizeWordRecord(w) {
    return {
      id: w.id || generateId(),
      word: String(w.word || "").trim(),
      meaning: String(w.meaning || "").trim(),
      phonetic: String(w.phonetic || "").trim(),
      pos: String(w.pos || "noun").trim(),
      topic: String(w.topic || "General").trim() || "General",
      example: String(w.example || "").trim(),
      imageData: String(w.imageData || ""),
      isNew: Boolean(w.isNew),
      mastered: Boolean(w.mastered),
      createdAt: Number(w.createdAt) || Date.now()
    };
  }

  function saveState() {
    if (settings.autoSort) {
      words.sort((a, b) => compareAlpha(a, b, "az"));
    }
    try {
      localStorage.setItem(accountKey("words"), JSON.stringify(words));
      localStorage.setItem(accountKey("settings"), JSON.stringify(settings));
      localStorage.setItem(accountKey("topics"), JSON.stringify(customTopics));
      localStorage.setItem(accountKey("progress"), JSON.stringify(dailyProgress));
    } catch (e) {
      console.error("Storage error:", e);
    }
  }

  function loadAccountData() {
    reviewedCardsToday = new Set();
    words = [];
    customTopics = [];
    dailyProgress = {};
    settings = {
      autoSort: true,
      darkMode: settings.darkMode,
      sfxEnabled: true,
      dailyGoal: 10
    };

    try {
      // One-time migration from legacy v1 keys for guest
      if (!currentUser && !localStorage.getItem(accountKey("words")) && localStorage.getItem(LEGACY_STORAGE_KEY)) {
        localStorage.setItem(accountKey("words"), localStorage.getItem(LEGACY_STORAGE_KEY));
        if (localStorage.getItem(LEGACY_SETTINGS_KEY)) {
          localStorage.setItem(accountKey("settings"), localStorage.getItem(LEGACY_SETTINGS_KEY));
        }
      }

      const savedSettings = localStorage.getItem(accountKey("settings"));
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        settings.autoSort = typeof parsed.autoSort === "boolean" ? parsed.autoSort : true;
        settings.darkMode = Boolean(parsed.darkMode);
        settings.sfxEnabled = typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : true;
        settings.dailyGoal = Number(parsed.dailyGoal) || 10;
      }

      const savedTopics = localStorage.getItem(accountKey("topics"));
      if (savedTopics) {
        const parsedTopics = JSON.parse(savedTopics);
        if (Array.isArray(parsedTopics)) {
          customTopics = parsedTopics.map((t) => String(t).trim()).filter(Boolean);
        }
      }

      const savedProgress = localStorage.getItem(accountKey("progress"));
      if (savedProgress) {
        const parsedProg = JSON.parse(savedProgress);
        if (parsedProg && typeof parsedProg === "object") {
          dailyProgress = parsedProg;
        }
      }

      const savedWords = localStorage.getItem(accountKey("words"));
      if (savedWords) {
        const parsedWords = JSON.parse(savedWords);
        if (Array.isArray(parsedWords)) {
          words = parsedWords.map(normalizeWordRecord).filter((w) => w.word && w.meaning);
        }
      } else {
        words = SAMPLE_WORDS.map((w) => ({ ...w }));
      }
    } catch (e) {
      console.error("Load state error:", e);
      words = SAMPLE_WORDS.map((w) => ({ ...w }));
    }

    if (settings.autoSort) {
      words.sort((a, b) => compareAlpha(a, b, "az"));
    }
  }

  function loadSession() {
    try {
      const rawSession = localStorage.getItem(SESSION_KEY);
      if (!rawSession) {
        currentUser = null;
        return;
      }
      const session = JSON.parse(rawSession);
      const users = getRegisteredUsers();
      const found = users.find((u) => u.username === session.username);
      currentUser = found ? { username: found.username, displayName: found.displayName, createdAt: found.createdAt } : null;
    } catch {
      currentUser = null;
    }
  }

  function saveSession(username) {
    try {
      if (username) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ username }));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore
    }
  }

  function getRegisteredUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveRegisteredUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  async function hashPassword(password) {
    const text = `vocabflow:${password}`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
      } catch {
        // Fallback below
      }
    }
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv_${(h >>> 0).toString(16)}`;
  }

  function syncAuthUI() {
    const name = currentUser ? currentUser.displayName : "Khách";
    const initial = (name.trim()[0] || "K").toUpperCase();
    $("authAvatar").textContent = initial;
    $("authDisplayName").textContent = currentUser ? name : "Đăng nhập";
    $("authStatusBtn").title = currentUser
      ? `Đang đăng nhập: ${name} (@${currentUser.username})`
      : "Đăng nhập hoặc tạo tài khoản học tập";
  }

  function syncAllUIAfterAccountChange() {
    quizState.active = false;
    showQuizView("setup");
    applyTheme();
    syncAutoSortUI();
    syncSfxUI();
    syncAuthUI();
    populateTopicSelects();
    updateHeaderStats();
    fcState.topic = "all";
    vocabState.topic = "all";
    sorterState.topic = "all";
    $("dailyGoalSelect").value = String(settings.dailyGoal || 10);
    rebuildFlashcardDeck(false);
    renderVocabularyList();
    renderSorterView();
    renderProgressView();
  }

  function loadState() {
    loadSession();
    loadAccountData();
  }

  const ICONS = {
    sun: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
    moon: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>`,
    bellOn: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span>Âm thanh</span>`,
    bellOff: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></svg><span>Đã tắt tiếng</span>`,
    speak: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`,
    check: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    undo: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`,
    edit: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    trash: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`
  };

  // Theme & Auto-sort sync
  function applyTheme() {
    document.body.classList.toggle("dark", settings.darkMode);
    $("themeToggleBtn").innerHTML = settings.darkMode ? ICONS.sun : ICONS.moon;
  }

  function syncAutoSortUI() {
    $("autoSortToggle").checked = settings.autoSort;
    $("autoSortMirrorToggle").checked = settings.autoSort;
    $("sortModeNotice").textContent = settings.autoSort
      ? "Đang bật tự động sắp xếp từ mới theo thứ tự a, b, c, d, e, f..."
      : "Tự động sắp xếp A→Z đang tắt (bạn vẫn có thể bấm nút xếp thủ công).";
  }

  function syncSfxUI() {
    const btn = $("quizSfxToggleBtn");
    if (!btn) return;
    btn.innerHTML = settings.sfxEnabled ? ICONS.bellOn : ICONS.bellOff;
  }

  function updateHeaderStats() {
    const total = words.length;
    const newCount = words.filter((w) => w.isNew).length;
    const masteredCount = words.filter((w) => w.mastered).length;
    $("statTotal").textContent = String(total);
    $("statNew").textContent = String(newCount);
    $("statMastered").textContent = String(masteredCount);
  }

  // Navigation
  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    if (tabName === "flashcards") {
      rebuildFlashcardDeck(true);
    } else if (tabName === "vocabulary") {
      renderVocabularyList();
    } else if (tabName === "sorter") {
      renderSorterView();
    } else if (tabName === "progress") {
      renderProgressView();
    }
  }

  // Filter helper
  function filterWordsByScope(list, scope, topic = "all") {
    let result = list;
    if (scope === "new") result = result.filter((w) => w.isNew);
    else if (scope === "learning") result = result.filter((w) => !w.mastered);
    else if (scope === "mastered") result = result.filter((w) => w.mastered);

    if (topic && topic !== "all") {
      result = result.filter((w) => (w.topic || "General") === topic);
    }
    return result;
  }

  // ========================
  // TAB 1: FLASHCARDS
  // ========================
  function rebuildFlashcardDeck(keepCurrentId = false) {
    const currentId = keepCurrentId && fcState.deck[fcState.index] ? fcState.deck[fcState.index].id : null;
    const filtered = filterWordsByScope(words, fcState.filter, fcState.topic);
    fcState.deck = compareWords(filtered, fcState.order);

    if (currentId) {
      const foundIdx = fcState.deck.findIndex((w) => w.id === currentId);
      fcState.index = foundIdx >= 0 ? foundIdx : 0;
    } else {
      fcState.index = 0;
    }
    fcState.flipped = false;
    renderFlashcard();
  }

  function renderFlashcard() {
    const cardEl = $("flashcard");
    const stageEl = $("fcStage");
    const emptyEl = $("fcEmptyState");
    const counterEl = $("fcCounter");

    if (fcState.deck.length === 0) {
      stageEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      counterEl.textContent = "0 / 0";
      return;
    }

    emptyEl.classList.add("hidden");
    stageEl.classList.remove("hidden");

    if (fcState.index >= fcState.deck.length) fcState.index = 0;
    if (fcState.index < 0) fcState.index = fcState.deck.length - 1;

    const item = fcState.deck[fcState.index];
    counterEl.textContent = `${fcState.index + 1} / ${fcState.deck.length}`;

    cardEl.classList.toggle("is-flipped", fcState.flipped);

    $("fcTopicBadge").textContent = item.topic || "General";
    $("fcPosBadge").textContent = item.pos || "word";
    $("fcNewBadge").classList.toggle("hidden", !item.isNew);
    const statusBadge = $("fcStatusBadge");
    statusBadge.textContent = item.mastered ? "Đã thuộc" : "Đang học";
    statusBadge.className = `badge ${item.mastered ? "badge-mastered" : "badge-learning"}`;

    const imgEl = $("fcImage");
    if (item.imageData) {
      imgEl.src = item.imageData;
      imgEl.classList.remove("hidden");
    } else {
      imgEl.removeAttribute("src");
      imgEl.classList.add("hidden");
    }

    $("fcWord").textContent = item.word;
    $("fcPhonetic").textContent = item.phonetic || "";
    $("fcPhonetic").classList.toggle("hidden", !item.phonetic);

    $("fcBackWord").textContent = item.word;
    $("fcMeaning").textContent = item.meaning;
    const exEl = $("fcExample");
    if (item.example) {
      exEl.textContent = `"${item.example}"`;
      exEl.classList.remove("hidden");
    } else {
      exEl.textContent = "";
      exEl.classList.add("hidden");
    }

    $("fcPrevBtn").disabled = fcState.deck.length <= 1;
    $("fcNextBtn").disabled = fcState.deck.length <= 1;
  }

  function markCardReviewedOnce(cardId) {
    if (!cardId) return;
    const reviewKey = `${getLocalDateKey()}:${cardId}`;
    if (reviewedCardsToday.has(reviewKey)) return;
    reviewedCardsToday.add(reviewKey);
    recordDailyProgress((entry) => {
      entry.cardsReviewed += 1;
    });
  }

  function flipFlashcard() {
    if (fcState.deck.length === 0) return;
    fcState.flipped = !fcState.flipped;
    $("flashcard").classList.toggle("is-flipped", fcState.flipped);
    if (fcState.flipped && fcState.deck[fcState.index]) {
      markCardReviewedOnce(fcState.deck[fcState.index].id);
    }
  }

  function moveFlashcard(delta) {
    if (fcState.deck.length <= 1) return;
    fcState.index = (fcState.index + delta + fcState.deck.length) % fcState.deck.length;
    fcState.flipped = false;
    renderFlashcard();
  }

  function setCardMastery(isMastered) {
    if (fcState.deck.length === 0) return;
    const current = fcState.deck[fcState.index];
    const target = words.find((w) => w.id === current.id);
    if (!target) return;
    const wasMastered = target.mastered;
    target.mastered = isMastered;
    markCardReviewedOnce(target.id);
    if (isMastered && !wasMastered) {
      recordDailyProgress((entry) => {
        entry.masteredMarked += 1;
      });
    } else {
      saveState();
    }
    updateHeaderStats();
    showToast(isMastered ? `Đã đánh dấu thuộc: "${target.word}"` : `Đưa "${target.word}" vào mục cần ôn lại`);

    if (fcState.filter === "learning" || fcState.filter === "mastered") {
      rebuildFlashcardDeck(false);
    } else {
      renderFlashcard();
      if (fcState.deck.length > 1) {
        moveFlashcard(1);
      }
    }
  }

  // ========================
  // TAB 2: QUIZ
  // ========================
  function showQuizView(view) {
    $("quizSetupCard").classList.toggle("hidden", view !== "setup");
    $("quizActiveCard").classList.toggle("hidden", view !== "active");
    $("quizResultCard").classList.toggle("hidden", view !== "result");
  }

  function startQuiz(customPool = null) {
    const source = $("quizSourceSelect").value;
    const topic = $("quizTopicSelect").value;
    const mode = $("quizModeSelect").value;
    const countVal = $("quizCountSelect").value;
    const order = $("quizOrderSelect").value;
    const warnEl = $("quizWarning");
    warnEl.classList.add("hidden");

    const pool = customPool ? [...customPool] : filterWordsByScope(words, source, topic);
    if (pool.length === 0) {
      warnEl.textContent = "Không có từ nào trong nguồn bạn chọn. Hãy thêm từ mới hoặc chọn nguồn khác.";
      warnEl.classList.remove("hidden");
      return;
    }

    if (mode !== "typing" && words.length < 2) {
      warnEl.textContent = "Cần ít nhất 2 từ vựng trong kho để tạo câu hỏi trắc nghiệm (hoặc chuyển sang chế độ Gõ từ).";
      warnEl.classList.remove("hidden");
      return;
    }

    const ordered = compareWords(pool, order === "az" ? "az" : "shuffle");
    const limit = countVal === "all" || customPool ? ordered.length : Math.min(Number(countVal), ordered.length);

    quizState = {
      active: true,
      questions: ordered.slice(0, limit),
      index: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      answered: false,
      mode,
      missed: [],
      history: []
    };

    showQuizView("active");
    renderQuizQuestion();
  }

  function buildChoices(targetItem, mode) {
    const otherWords = compareWords(
      words.filter((w) => w.id !== targetItem.id),
      "shuffle"
    );
    const distractors = [];
    const seenValues = new Set([mode === "en-vi" ? targetItem.meaning.toLowerCase() : targetItem.word.toLowerCase()]);

    for (const candidate of otherWords) {
      const val = (mode === "en-vi" ? candidate.meaning : candidate.word).toLowerCase();
      if (!seenValues.has(val)) {
        seenValues.add(val);
        distractors.push(candidate);
      }
      if (distractors.length >= 3) break;
    }

    return compareWords([targetItem, ...distractors], "shuffle");
  }

  function renderQuizQuestion() {
    const q = quizState.questions[quizState.index];
    const total = quizState.questions.length;

    quizState.answered = false;
    $("quizTopicBadge").textContent = q.topic || "General";
    $("quizProgressText").textContent = `Câu ${quizState.index + 1} / ${total}`;
    updateStreakBadge(quizState.streak, false);
    $("quizScoreBadge").textContent = `Điểm: ${quizState.score}`;
    $("quizProgressBar").style.width = `${(quizState.index / total) * 100}%`;

    const activeCard = $("quizActiveCard");
    activeCard.classList.remove("glow-correct", "glow-streak");
    if (quizState.streak < 3) {
      showStreakBanner(0);
    }

    const feedbackEl = $("quizFeedback");
    feedbackEl.className = "quiz-feedback hidden";
    feedbackEl.textContent = "";
    $("quizNextBtn").classList.add("hidden");

    const choicesGrid = $("quizChoicesGrid");
    const typingForm = $("quizTypingForm");
    const typingInput = $("quizTypingInput");
    typingInput.classList.remove("correct", "wrong");

    if (quizState.mode === "en-vi") {
      $("quizDirectionHint").textContent = "Chọn nghĩa tiếng Việt đúng của từ:";
      $("quizQuestionWord").textContent = q.word;
      $("quizQuestionSub").textContent = q.phonetic ? `${q.phonetic} (${q.pos})` : `(${q.pos})`;
      $("quizSpeakBtn").classList.remove("hidden");
    } else if (quizState.mode === "vi-en") {
      $("quizDirectionHint").textContent = "Chọn từ tiếng Anh tương ứng với nghĩa:";
      $("quizQuestionWord").textContent = q.meaning;
      $("quizQuestionSub").textContent = `Loại từ: ${q.pos}`;
      $("quizSpeakBtn").classList.add("hidden");
    } else {
      $("quizDirectionHint").textContent = "Gõ từ tiếng Anh tương ứng với nghĩa:";
      $("quizQuestionWord").textContent = q.meaning;
      $("quizQuestionSub").textContent = q.phonetic ? `Gợi ý: ${q.pos} • ${q.phonetic}` : `Loại từ: ${q.pos}`;
      $("quizSpeakBtn").classList.add("hidden");
    }

    if (quizState.mode === "typing") {
      choicesGrid.classList.add("hidden");
      typingForm.classList.remove("hidden");
      typingInput.value = "";
      typingInput.disabled = false;
      setTimeout(() => typingInput.focus(), 40);
    } else {
      typingForm.classList.add("hidden");
      choicesGrid.classList.remove("hidden");
      choicesGrid.innerHTML = "";
      const choices = buildChoices(q, quizState.mode);
      choices.forEach((choice, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quiz-choice-btn";
        btn.dataset.choiceId = choice.id;

        const keyBadge = document.createElement("span");
        keyBadge.className = "choice-key";
        keyBadge.textContent = String(idx + 1);

        const labelSpan = document.createElement("span");
        labelSpan.textContent = quizState.mode === "en-vi" ? choice.meaning : choice.word;

        btn.appendChild(keyBadge);
        btn.appendChild(labelSpan);
        btn.addEventListener("click", () => handleChoiceAnswer(choice.id, btn));
        choicesGrid.appendChild(btn);
      });
    }
  }

  function handleChoiceAnswer(selectedId, clickedBtn) {
    if (quizState.answered) return;
    quizState.answered = true;
    const q = quizState.questions[quizState.index];
    const isCorrect = selectedId === q.id;

    const buttons = $("quizChoicesGrid").querySelectorAll(".quiz-choice-btn");
    buttons.forEach((btn) => {
      btn.disabled = true;
      if (btn.dataset.choiceId === q.id) {
        btn.classList.add("correct");
      } else if (btn === clickedBtn && !isCorrect) {
        btn.classList.add("wrong");
      }
    });

    const selectedChoice = Array.from(buttons).find((b) => b === clickedBtn);
    const userLabel = selectedChoice ? selectedChoice.textContent.replace(/^\d+/, "").trim() : "";
    finalizeQuizAnswer(isCorrect, q, clickedBtn, userLabel);
  }

  function handleTypingAnswer(e) {
    e.preventDefault();
    if (quizState.answered) return;
    const input = $("quizTypingInput");
    const typed = input.value.trim();
    if (!typed) return;

    quizState.answered = true;
    input.disabled = true;
    const q = quizState.questions[quizState.index];
    const isCorrect = typed.toLowerCase() === q.word.trim().toLowerCase();
    input.classList.add(isCorrect ? "correct" : "wrong");
    finalizeQuizAnswer(isCorrect, q, input, typed);
  }

  function finalizeQuizAnswer(isCorrect, q, anchorEl = null, userAnswer = "") {
    const feedbackEl = $("quizFeedback");
    const activeCard = $("quizActiveCard");
    activeCard.classList.remove("glow-correct", "glow-streak");

    const correctAnswer = quizState.mode === "en-vi" ? q.meaning : q.word;
    quizState.history.push({
      item: q,
      userAnswer: userAnswer || correctAnswer,
      correctAnswer,
      isCorrect
    });

    if (isCorrect) {
      quizState.score += 1;
      quizState.streak += 1;
      quizState.bestStreak = Math.max(quizState.bestStreak, quizState.streak);
      const isStreakHit = quizState.streak >= 3;

      feedbackEl.className = "quiz-feedback ok";
      feedbackEl.textContent = isStreakHit
        ? `🎉 Chuỗi x${quizState.streak}! Chính xác: "${q.word}" = ${q.meaning}`
        : `✅ Chính xác! "${q.word}" = ${q.meaning}`;

      activeCard.classList.add(isStreakHit ? "glow-streak" : "glow-correct");
      updateStreakBadge(quizState.streak, true);
      showStreakBanner(quizState.streak);

      const targetEl = anchorEl || $("quizQuestionWord");
      spawnSparkles(targetEl, isStreakHit ? 22 : 12);
      spawnFloatScore(targetEl, isStreakHit ? `+1 🔥 Combo x${quizState.streak}` : "+1 Chính xác!", isStreakHit);

      if (quizState.streak === 3 || quizState.streak === 5 || (quizState.streak >= 10 && quizState.streak % 5 === 0)) {
        spawnConfetti(quizState.streak >= 5 ? 42 : 28);
      }
      playQuizSfx(isStreakHit ? "streak" : "correct");
    } else {
      quizState.streak = 0;
      quizState.missed.push(q);
      feedbackEl.className = "quiz-feedback err";
      feedbackEl.textContent = `❌ Chưa đúng. Đáp án: "${q.word}" — ${q.meaning}`;
      updateStreakBadge(0, false);
      showStreakBanner(0);
      playQuizSfx("wrong");
    }

    $("quizScoreBadge").textContent = `Điểm: ${quizState.score}`;
    $("quizSpeakBtn").classList.remove("hidden");

    recordDailyProgress((entry) => {
      entry.quizAnswered += 1;
      if (isCorrect) entry.quizCorrect += 1;
      entry.bestStreak = Math.max(entry.bestStreak || 0, quizState.streak);
    });

    const nextBtn = $("quizNextBtn");
    nextBtn.textContent = quizState.index + 1 >= quizState.questions.length ? "Xem kết quả →" : "Câu tiếp theo →";
    nextBtn.classList.remove("hidden");
  }

  function advanceQuiz() {
    if (!quizState.answered) return;
    quizState.index += 1;
    if (quizState.index >= quizState.questions.length) {
      finishQuiz();
    } else {
      renderQuizQuestion();
    }
  }

  function finishQuiz() {
    quizState.active = false;
    const total = quizState.questions.length;
    const correct = quizState.score;
    const wrong = total - correct;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    $("quizProgressBar").style.width = "100%";
    $("quizResultEmoji").textContent = accuracy >= 80 ? "🎉" : accuracy >= 50 ? "👍" : "💪";
    $("quizResultSubtitle").textContent = `Bạn trả lời đúng ${correct} / ${total} câu (${accuracy}%)`;
    $("resCorrect").textContent = String(correct);
    $("resWrong").textContent = String(wrong);
    $("resAccuracy").textContent = `${accuracy}%`;
    $("resBestStreak").textContent = String(quizState.bestStreak);

    const missedSection = $("quizMissedSection");
    const missedList = $("quizMissedList");
    const retryBtn = $("retryMissedBtn");
    const reviewSection = $("quizReviewSection");
    const reviewList = $("quizReviewList");
    const reviewBtn = $("toggleReviewQuizBtn");

    missedList.innerHTML = "";
    reviewList.innerHTML = "";
    reviewSection.classList.add("hidden");
    reviewBtn.innerHTML = `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg><span>Xem lại Quiz (${quizState.history.length})</span>`;

    quizState.history.forEach((h, idx) => {
      const li = document.createElement("li");
      li.className = `quiz-review-item ${h.isCorrect ? "is-correct" : "is-wrong"}`;

      const meta = document.createElement("div");
      meta.className = "quiz-review-meta";

      const title = document.createElement("strong");
      title.textContent = `${idx + 1}. ${h.item.word} — ${h.item.meaning}`;
      meta.appendChild(title);

      const ansLine = document.createElement("span");
      ansLine.className = "quiz-review-answer";
      ansLine.textContent = h.isCorrect
        ? `✅ Bạn trả lời đúng: ${h.userAnswer}`
        : `❌ Bạn chọn/gõ: "${h.userAnswer}" • Đáp án đúng: "${h.correctAnswer}"`;
      meta.appendChild(ansLine);

      const spBtn = document.createElement("button");
      spBtn.type = "button";
      spBtn.className = "btn btn-ghost btn-sm";
      spBtn.title = "Nghe phát âm";
      spBtn.innerHTML = ICONS.speak;
      spBtn.addEventListener("click", () => speakWord(h.item.word));

      li.append(meta, spBtn);
      reviewList.appendChild(li);
    });

    if (quizState.missed.length > 0) {
      missedSection.classList.remove("hidden");
      retryBtn.classList.remove("hidden");
      quizState.missed.forEach((m) => {
        const li = document.createElement("li");
        const left = document.createElement("strong");
        left.textContent = m.word;
        const right = document.createElement("span");
        right.textContent = m.meaning;
        li.appendChild(left);
        li.appendChild(right);
        missedList.appendChild(li);
      });
    } else {
      missedSection.classList.add("hidden");
      retryBtn.classList.add("hidden");
    }

    showQuizView("result");
    if (accuracy >= 80) {
      spawnConfetti(48);
      playQuizSfx("streak");
    }
  }

  // ========================
  // TAB 3: ADD & MANAGE VOCAB + IMAGE OCR
  // ========================
  let pendingAddImageData = "";
  let pendingEditImageData = "";
  let ocrCurrentDataUrl = "";
  let tesseractLoadPromise = null;

  function compressImageDataUrl(dataUrl, maxDim = 480, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = dataUrl;
    });
  }

  function compressImageFile(file, maxDim = 480, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        compressImageDataUrl(String(reader.result), maxDim, quality).then(resolve, reject);
      };
      reader.onerror = () => reject(new Error("Read error"));
      reader.readAsDataURL(file);
    });
  }

  function setInputCardImage(dataUrl) {
    pendingAddImageData = dataUrl || "";
    if (pendingAddImageData) {
      $("inputImgPreview").src = pendingAddImageData;
      $("inputImgPreviewWrap").classList.remove("hidden");
    } else {
      $("inputImgPreview").removeAttribute("src");
      $("inputImgPreviewWrap").classList.add("hidden");
      $("inputWordImage").value = "";
    }
  }

  function setEditCardImage(dataUrl) {
    pendingEditImageData = dataUrl || "";
    if (pendingEditImageData) {
      $("editImgPreview").src = pendingEditImageData;
      $("editImgPreviewWrap").classList.remove("hidden");
    } else {
      $("editImgPreview").removeAttribute("src");
      $("editImgPreviewWrap").classList.add("hidden");
      $("editWordImage").value = "";
    }
  }

  function setOcrPreviewImage(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Vui lòng chọn tệp hình ảnh hợp lệ.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      ocrCurrentDataUrl = String(reader.result);
      $("ocrPreviewImg").src = ocrCurrentDataUrl;
      $("ocrEmptyPrompt").classList.add("hidden");
      $("ocrPreviewWrap").classList.remove("hidden");
      $("ocrActionsRow").classList.remove("hidden");
      $("ocrResultWrap").classList.remove("hidden");
    };
    reader.readAsDataURL(file);
  }

  function clearOcrImage() {
    ocrCurrentDataUrl = "";
    $("ocrPreviewImg").removeAttribute("src");
    $("ocrPreviewWrap").classList.add("hidden");
    $("ocrEmptyPrompt").classList.remove("hidden");
    $("ocrActionsRow").classList.add("hidden");
    $("ocrProgressWrap").classList.add("hidden");
    $("ocrImageInput").value = "";
  }

  function loadTesseractScript() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractLoadPromise) return tesseractLoadPromise;
    tesseractLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      script.async = true;
      script.onload = () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error("Tesseract unavailable"));
      };
      script.onerror = () => {
        tesseractLoadPromise = null;
        reject(new Error("Network error loading OCR"));
      };
      document.head.appendChild(script);
    });
    return tesseractLoadPromise;
  }

  function cleanOcrTextToLines(rawText) {
    const rawLines = String(rawText || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const cleaned = [];
    const seen = new Set();

    rawLines.forEach((line) => {
      // Keep "word - meaning" if present, otherwise extract clean English words/phrases
      if (/\s+-\s+|\s+–\s+|\||:/.test(line)) {
        const cleanLine = line.replace(/^[\d.)•*-]+\s*/, "").trim();
        if (cleanLine.length >= 2 && !seen.has(cleanLine.toLowerCase())) {
          seen.add(cleanLine.toLowerCase());
          cleaned.push(cleanLine);
        }
        return;
      }
      const tokens = line.match(/[A-Za-z][A-Za-z'-]{1,}/g) || [];
      tokens.forEach((tok) => {
        const low = tok.toLowerCase();
        if (!seen.has(low)) {
          seen.add(low);
          cleaned.push(tok);
        }
      });
    });
    return cleaned;
  }

  async function runImageOcr() {
    if (!ocrCurrentDataUrl) {
      showToast("Hãy chọn hoặc dán một bức ảnh trước.");
      return;
    }
    const progressWrap = $("ocrProgressWrap");
    const progressBar = $("ocrProgressBar");
    const statusText = $("ocrStatusText");
    const runBtn = $("runOcrBtn");

    progressWrap.classList.remove("hidden");
    progressBar.style.width = "10%";
    statusText.textContent = "Đang tải bộ nhận diện chữ tiếng Anh (OCR)...";
    runBtn.disabled = true;

    try {
      const Tesseract = await loadTesseractScript();
      const result = await Tesseract.recognize(ocrCurrentDataUrl, "eng", {
        logger: (m) => {
          if (m && typeof m.progress === "number") {
            const pct = Math.max(12, Math.round(m.progress * 100));
            progressBar.style.width = `${pct}%`;
            statusText.textContent = `Đang quét chữ trong ảnh... ${pct}%`;
          }
        }
      });

      const lines = cleanOcrTextToLines(result && result.data ? result.data.text : "");
      $("ocrResultWrap").classList.remove("hidden");
      if (lines.length === 0) {
        statusText.textContent = "Không nhận diện được chữ tiếng Anh rõ ràng. Bạn có thể tự gõ từ theo ảnh vào ô bên dưới.";
        showToast("Chưa tìm thấy chữ tiếng Anh rõ ràng trong ảnh.");
      } else {
        $("ocrExtractedText").value = lines.join("\n");
        progressBar.style.width = "100%";
        statusText.textContent = `Hoàn tất! Đã nhận diện ${lines.length} mục (bạn có thể bổ sung " - nghĩa" trước khi lưu).`;
        showToast(`Đã quét được ${lines.length} từ tiếng Anh từ ảnh!`);
      }
    } catch (err) {
      progressBar.style.width = "0%";
      statusText.textContent = "Không kết nối được bộ OCR trực tuyến (cần mạng cho lần quét đầu). Bạn vẫn có thể nhìn ảnh xem trước và gõ từ vào khung bên dưới!";
      $("ocrResultWrap").classList.remove("hidden");
      showToast("Chế độ offline: hãy nhập từ nhìn từ ảnh vào khung bên dưới.");
    } finally {
      runBtn.disabled = false;
    }
  }

  function handleOcrSave() {
    const raw = $("ocrExtractedText").value;
    const topic = $("ocrTopicSelect").value || "General";
    const entries = parseWordLines(raw);
    if (entries.length === 0) {
      showToast("Chưa có từ nào trong khung kết quả.");
      return;
    }

    let added = 0;
    let skipped = 0;
    entries.forEach((entry) => {
      const res = addWordRecord({
        word: entry.word,
        meaning: entry.meaning,
        topic: entry.topic || topic,
        isNew: true
      });
      if (res.added) added += 1;
      else skipped += 1;
    });

    if (added > 0) {
      recordDailyProgress((entry) => {
        entry.wordsAdded += added;
      });
    } else {
      saveState();
    }
    populateTopicSelects();
    updateHeaderStats();
    $("ocrExtractedText").value = "";
    renderVocabularyList();
    renderSorterView();
    showToast(`Đã thêm ${added} từ từ ảnh${skipped ? ` (bỏ qua ${skipped} từ trùng)` : ""} và tự động xếp A→Z!`);
  }

  function addWordRecord({ word, meaning, phonetic = "", pos = "noun", topic = "General", example = "", imageData = "", isNew = true }) {
    const cleanWord = word.trim();
    const cleanMeaning = meaning.trim();
    if (!cleanWord || !cleanMeaning) return { added: false, reason: "empty" };

    const existing = words.find((w) => w.word.toLowerCase() === cleanWord.toLowerCase());
    if (existing) {
      return { added: false, reason: "duplicate", existing };
    }

    const record = {
      id: generateId(),
      word: cleanWord,
      meaning: cleanMeaning,
      phonetic: phonetic.trim(),
      pos: pos || "noun",
      topic: resolveTopicId(topic),
      example: example.trim(),
      imageData: String(imageData || ""),
      isNew,
      mastered: false,
      createdAt: Date.now()
    };

    words.push(record);
    if (settings.autoSort) {
      words.sort((a, b) => compareAlpha(a, b, "az"));
    }
    return { added: true, record };
  }

  function handleAddSingleWord(e) {
    e.preventDefault();
    const wordVal = $("inputWord").value.trim();
    const meaningVal = $("inputMeaning").value.trim();
    const phoneticVal = $("inputPhonetic").value.trim();
    const posVal = $("inputPos").value;
    const topicVal = $("inputTopic").value;
    const exampleVal = $("inputExample").value.trim();

    if (!wordVal || !meaningVal) {
      showToast("Vui lòng nhập đầy đủ từ tiếng Anh và nghĩa tiếng Việt.");
      return;
    }

    const result = addWordRecord({
      word: wordVal,
      meaning: meaningVal,
      phonetic: phoneticVal,
      pos: posVal,
      topic: topicVal,
      example: exampleVal,
      imageData: pendingAddImageData,
      isNew: true
    });

    if (!result.added && result.reason === "duplicate") {
      showToast(`Từ "${wordVal}" đã có trong danh sách!`);
      return;
    }

    recordDailyProgress((entry) => {
      entry.wordsAdded += 1;
    });
    populateTopicSelects();
    updateHeaderStats();
    $("addWordForm").reset();
    setInputCardImage("");
    $("inputTopic").value = result.record.topic;
    $("inputWord").focus();
    renderVocabularyList();
    renderSorterView();

    showToast(
      settings.autoSort
        ? `Đã thêm "${result.record.word}" (${result.record.topic}) và tự động xếp A→Z!`
        : `Đã thêm "${result.record.word}" vào chủ đề ${result.record.topic}!`
    );
  }

  function parseWordLine(line) {
    let word = "";
    let meaning = "";
    let topic = "";
    let working = line.trim();

    // Support optional trailing "| Topic" when paired with "word - meaning | Topic" or "word | meaning | Topic"
    const parts = working.split("|").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3) {
      word = parts[0];
      meaning = parts[1];
      topic = parts[2];
      return { word, meaning, topic };
    }
    if (parts.length === 2 && /\s+-\s+|\s+–\s+|:\s+/.test(parts[0])) {
      working = parts[0];
      topic = parts[1];
    } else if (parts.length === 2) {
      return { word: parts[0], meaning: parts[1], topic: "" };
    }

    const dashMatch = working.match(/\s+-\s+|\s+–\s+|:\s+/);
    if (dashMatch) {
      word = working.slice(0, dashMatch.index).trim();
      meaning = working.slice(dashMatch.index + dashMatch[0].length).trim();
    } else {
      const simpleDash = working.indexOf("-");
      if (simpleDash > 0) {
        word = working.slice(0, simpleDash).trim();
        meaning = working.slice(simpleDash + 1).trim();
      } else {
        word = working.trim();
      }
    }
    return { word, meaning, topic };
  }

  function parseWordLines(rawText) {
    const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const parsed = [];
    for (const line of lines) {
      const { word, meaning, topic } = parseWordLine(line);
      if (word) {
        parsed.push({
          word,
          meaning: meaning || "(Chưa có nghĩa — nhấn Sửa để bổ sung)",
          topic
        });
      }
    }
    return parsed;
  }

  function handleBulkAdd() {
    const raw = $("bulkAddTextarea").value;
    const defaultTopic = $("bulkTopicSelect").value || "General";
    const entries = parseWordLines(raw);
    if (entries.length === 0) {
      showToast("Hãy nhập ít nhất 1 dòng từ vựng.");
      return;
    }

    let addedCount = 0;
    let skippedCount = 0;

    for (const entry of entries) {
      const res = addWordRecord({
        word: entry.word,
        meaning: entry.meaning,
        topic: entry.topic || defaultTopic,
        isNew: true
      });
      if (res.added) addedCount += 1;
      else skippedCount += 1;
    }

    if (addedCount > 0) {
      recordDailyProgress((entry) => {
        entry.wordsAdded += addedCount;
      });
    } else {
      saveState();
    }
    populateTopicSelects();
    updateHeaderStats();
    $("bulkAddTextarea").value = "";
    renderVocabularyList();
    renderSorterView();

    showToast(`Đã thêm ${addedCount} từ mới${skippedCount ? `, bỏ qua ${skippedCount} từ trùng` : ""} (tự động xếp A→Z)!`);
  }

  function renderAlphaBar(containerEl, list, selectedLetter, onSelect) {
    const presentLetters = new Set(
      list.map((w) => (w.word[0] || "").toUpperCase()).filter((ch) => /[A-Z]/.test(ch))
    );
    containerEl.innerHTML = "";

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `alpha-chip ${selectedLetter === "" ? "active" : ""}`;
    allBtn.textContent = "Tất cả";
    allBtn.addEventListener("click", () => onSelect(""));
    containerEl.appendChild(allBtn);

    ALPHABET.forEach((letter) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `alpha-chip ${selectedLetter === letter ? "active" : ""}`;
      btn.textContent = letter;
      btn.disabled = !presentLetters.has(letter);
      btn.addEventListener("click", () => onSelect(selectedLetter === letter ? "" : letter));
      containerEl.appendChild(btn);
    });
  }

  function renderVocabularyList() {
    const scoped = filterWordsByScope(words, vocabState.scope, vocabState.topic);
    const searchLower = vocabState.search.trim().toLowerCase();
    const searched = searchLower
      ? scoped.filter(
          (w) =>
            w.word.toLowerCase().includes(searchLower) ||
            w.meaning.toLowerCase().includes(searchLower) ||
            (w.topic || "").toLowerCase().includes(searchLower)
        )
      : scoped;

    renderAlphaBar($("vocabAlphaBar"), searched, vocabState.letter, (letter) => {
      vocabState.letter = letter;
      renderVocabularyList();
    });

    const letterFiltered = vocabState.letter
      ? searched.filter((w) => (w.word[0] || "").toUpperCase() === vocabState.letter)
      : searched;

    const sorted = compareWords(letterFiltered, vocabState.sort);
    $("vocabVisibleCount").textContent = String(sorted.length);

    const container = $("vocabListContainer");
    container.innerHTML = "";

    if (sorted.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = `<p>Không tìm thấy từ vựng phù hợp.</p>`;
      container.appendChild(empty);
      return;
    }

    sorted.forEach((item) => {
      const row = document.createElement("div");
      row.className = "vocab-item";

      if (item.imageData) {
        const thumb = document.createElement("img");
        thumb.className = "vocab-thumb";
        thumb.src = item.imageData;
        thumb.alt = item.word;
        row.appendChild(thumb);
      }

      const main = document.createElement("div");
      main.className = "vocab-item-main";
      main.style.flex = "1";

      const titleRow = document.createElement("div");
      titleRow.className = "vocab-item-title-row";

      const wordEl = document.createElement("span");
      wordEl.className = "vocab-word";
      wordEl.textContent = item.word;
      titleRow.appendChild(wordEl);

      if (item.phonetic) {
        const phEl = document.createElement("span");
        phEl.className = "vocab-phonetic";
        phEl.textContent = item.phonetic;
        titleRow.appendChild(phEl);
      }

      const posBadge = document.createElement("span");
      posBadge.className = "badge badge-pos";
      posBadge.textContent = item.pos;
      titleRow.appendChild(posBadge);

      const topicBadge = document.createElement("span");
      topicBadge.className = "badge badge-topic";
      topicBadge.textContent = item.topic || "General";
      titleRow.appendChild(topicBadge);

      if (item.isNew) {
        const newBadge = document.createElement("span");
        newBadge.className = "badge badge-new";
        newBadge.textContent = "Mới thêm";
        titleRow.appendChild(newBadge);
      }

      const masterBadge = document.createElement("span");
      masterBadge.className = `badge ${item.mastered ? "badge-mastered" : "badge-learning"}`;
      masterBadge.textContent = item.mastered ? "Đã thuộc" : "Đang học";
      titleRow.appendChild(masterBadge);

      const meaningEl = document.createElement("div");
      meaningEl.className = "vocab-meaning";
      meaningEl.textContent = item.meaning;

      main.appendChild(titleRow);
      main.appendChild(meaningEl);

      if (item.example) {
        const exEl = document.createElement("div");
        exEl.className = "vocab-example";
        exEl.textContent = item.example;
        main.appendChild(exEl);
      }

      const actions = document.createElement("div");
      actions.className = "vocab-item-actions";

      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "btn btn-ghost btn-sm";
      speakBtn.title = "Nghe phát âm";
      speakBtn.innerHTML = ICONS.speak;
      speakBtn.addEventListener("click", () => speakWord(item.word));

      const toggleMasterBtn = document.createElement("button");
      toggleMasterBtn.type = "button";
      toggleMasterBtn.className = "btn btn-ghost btn-sm";
      toggleMasterBtn.title = item.mastered ? "Đánh dấu chưa thuộc" : "Đánh dấu đã thuộc";
      toggleMasterBtn.innerHTML = item.mastered ? ICONS.undo : ICONS.check;
      toggleMasterBtn.addEventListener("click", () => {
        item.mastered = !item.mastered;
        if (item.mastered) {
          recordDailyProgress((entry) => {
            entry.masteredMarked += 1;
          });
        } else {
          saveState();
        }
        updateHeaderStats();
        renderVocabularyList();
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-ghost btn-sm";
      editBtn.title = "Sửa từ";
      editBtn.innerHTML = ICONS.edit;
      editBtn.addEventListener("click", () => openEditModal(item));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger-ghost btn-sm";
      delBtn.title = "Xóa từ";
      delBtn.innerHTML = ICONS.trash;
      delBtn.addEventListener("click", () => deleteWord(item.id));

      actions.append(speakBtn, toggleMasterBtn, editBtn, delBtn);
      row.append(main, actions);
      container.appendChild(row);
    });
  }

  function deleteWord(id) {
    const idx = words.findIndex((w) => w.id === id);
    if (idx < 0) return;
    const removed = words[idx];
    words.splice(idx, 1);
    saveState();
    updateHeaderStats();
    renderVocabularyList();
    renderSorterView();
    showToast(`Đã xóa từ "${removed.word}".`);
  }

  // Edit Modal
  function openEditModal(item) {
    populateTopicSelects();
    $("editId").value = item.id;
    $("editWord").value = item.word;
    $("editMeaning").value = item.meaning;
    $("editPhonetic").value = item.phonetic || "";
    $("editPos").value = item.pos || "noun";
    $("editTopic").value = item.topic || "General";
    $("editExample").value = item.example || "";
    setEditCardImage(item.imageData || "");
    $("editModal").classList.remove("hidden");
  }

  function closeEditModal() {
    $("editModal").classList.add("hidden");
  }

  function handleSaveEdit(e) {
    e.preventDefault();
    const id = $("editId").value;
    const target = words.find((w) => w.id === id);
    if (!target) return;

    const newWord = $("editWord").value.trim();
    const newMeaning = $("editMeaning").value.trim();
    if (!newWord || !newMeaning) return;

    target.word = newWord;
    target.meaning = newMeaning;
    target.phonetic = $("editPhonetic").value.trim();
    target.pos = $("editPos").value;
    target.topic = resolveTopicId($("editTopic").value);
    target.example = $("editExample").value.trim();
    target.imageData = pendingEditImageData;

    saveState();
    populateTopicSelects();
    updateHeaderStats();
    closeEditModal();
    renderVocabularyList();
    renderSorterView();
    showToast(`Đã cập nhật "${target.word}"!`);
  }

  // Export / Import / Reset
  function exportWordsJson() {
    const blob = new Blob([JSON.stringify(words, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "e-flash-flashcards.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Đã xuất file JSON thành công!");
  }

  function importWordsJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error("Invalid format");
        let added = 0;
        parsed.forEach((item) => {
          if (item && item.word && item.meaning) {
            const res = addWordRecord({
              word: String(item.word),
              meaning: String(item.meaning),
              phonetic: String(item.phonetic || ""),
              pos: String(item.pos || "noun"),
              topic: String(item.topic || "General"),
              example: String(item.example || ""),
              imageData: String(item.imageData || ""),
              isNew: true
            });
            if (res.added) added += 1;
          }
        });
        if (added > 0) {
          recordDailyProgress((entry) => {
            entry.wordsAdded += added;
          });
        } else {
          saveState();
        }
        populateTopicSelects();
        updateHeaderStats();
        renderVocabularyList();
        renderSorterView();
        showToast(`Đã nhập thêm ${added} từ từ file JSON!`);
      } catch (err) {
        showToast("File JSON không hợp lệ.");
      }
    };
    reader.readAsText(file);
  }

  // ========================
  // TAB 4: A-Z SORTER UTILITY
  // ========================
  function getSorterFilteredWords() {
    const scope = sorterState.scope === "new" ? "new" : "all";
    const scoped = filterWordsByScope(words, scope, sorterState.topic);
    return compareWords(scoped, sorterState.direction);
  }

  function renderSorterView() {
    $("sorterShowNewBtn").className = `btn btn-sm ${sorterState.scope === "new" ? "btn-primary" : "btn-secondary"}`;
    $("sorterShowAllBtn").className = `btn btn-sm ${sorterState.scope === "all" ? "btn-primary" : "btn-secondary"}`;
    $("sorterDirAzBtn").classList.toggle("active-pill", sorterState.direction === "az");
    $("sorterDirZaBtn").classList.toggle("active-pill", sorterState.direction === "za");

    const sortedAll = getSorterFilteredWords();
    renderAlphaBar($("sorterAlphaJump"), sortedAll, sorterState.letter, (letter) => {
      sorterState.letter = letter;
      renderSorterView();
    });

    const filtered = sorterState.letter
      ? sortedAll.filter((w) => (w.word[0] || "").toUpperCase() === sorterState.letter)
      : sortedAll;

    const container = $("sorterGroupedList");
    container.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML =
        sorterState.scope === "new"
          ? `<div class="empty-icon">🔤</div><h3>Chưa có từ mới tự thêm</h3><p>Hãy thêm từ ở tab <strong>Thêm & Quản lý từ</strong> hoặc dùng khung <strong>Sắp xếp nhanh</strong> bên cạnh — mọi từ mới sẽ tự động xếp A→Z tại đây.</p>`
          : `<p>Không có từ vựng nào.</p>`;
      container.appendChild(empty);
      return;
    }

    const groups = new Map();
    filtered.forEach((item) => {
      const first = (item.word[0] || "#").toUpperCase();
      const groupKey = /[A-Z]/.test(first) ? first : "#";
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(item);
    });

    groups.forEach((groupItems, letter) => {
      const groupBox = document.createElement("div");
      groupBox.className = "letter-group";

      const header = document.createElement("div");
      header.className = "letter-group-header";
      const hLeft = document.createElement("span");
      hLeft.textContent = `Nhóm ${letter}`;
      const hRight = document.createElement("span");
      hRight.textContent = `${groupItems.length} từ`;
      header.append(hLeft, hRight);

      const itemsWrap = document.createElement("div");
      itemsWrap.className = "letter-group-items";

      groupItems.forEach((item, idx) => {
        const row = document.createElement("div");
        row.className = "letter-row";

        const left = document.createElement("div");
        left.className = "letter-row-left";

        const wStrong = document.createElement("strong");
        wStrong.textContent = item.word;

        const mSpan = document.createElement("span");
        mSpan.className = "muted-text";
        mSpan.textContent = `— ${item.meaning}`;

        left.append(wStrong, mSpan);
        const tb = document.createElement("span");
        tb.className = "badge badge-topic";
        tb.textContent = item.topic || "General";
        left.appendChild(tb);
        if (item.isNew) {
          const b = document.createElement("span");
          b.className = "badge badge-new";
          b.textContent = "Mới";
          left.appendChild(b);
        }

        const spBtn = document.createElement("button");
        spBtn.type = "button";
        spBtn.className = "btn btn-ghost btn-sm";
        spBtn.innerHTML = ICONS.speak;
        spBtn.title = "Nghe phát âm";
        spBtn.addEventListener("click", () => speakWord(item.word));

        row.append(left, spBtn);
        itemsWrap.appendChild(row);
      });

      groupBox.append(header, itemsWrap);
      container.appendChild(groupBox);
    });
  }

  // Scratchpad Quick Sorter
  let scratchDirection = "az";

  function runScratchSort(direction = scratchDirection) {
    scratchDirection = direction;
    const raw = $("scratchInput").value;
    const dedup = $("scratchDedupCheck").checked;
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    const parsed = lines.map((line) => {
      const { word, meaning } = parseWordLine(line);
      return {
        raw: line,
        key: word || line,
        meaning
      };
    });

    let items = parsed;
    if (dedup) {
      const seen = new Set();
      items = parsed.filter((it) => {
        const low = it.key.toLowerCase();
        if (seen.has(low)) return false;
        seen.add(low);
        return true;
      });
    }

    items.sort((a, b) => {
      const cmp = a.key.localeCompare(b.key, "en", { sensitivity: "base" });
      return direction === "az" ? cmp : -cmp;
    });

    $("scratchOutput").value = items.map((i) => i.raw).join("\n");
    $("scratchCount").textContent = String(items.length);
  }

  function saveScratchToDeck() {
    const out = $("scratchOutput").value.trim() || $("scratchInput").value.trim();
    if (!out) {
      showToast("Chưa có từ nào để lưu vào Flashcard.");
      return;
    }
    const defaultTopic = $("scratchTopicSelect").value || "General";
    const entries = parseWordLines(out);
    let added = 0;
    let skipped = 0;
    entries.forEach((entry) => {
      const res = addWordRecord({
        word: entry.word,
        meaning: entry.meaning,
        topic: entry.topic || defaultTopic,
        isNew: true
      });
      if (res.added) added += 1;
      else skipped += 1;
    });
    if (added > 0) {
      recordDailyProgress((entry) => {
        entry.wordsAdded += added;
      });
    } else {
      saveState();
    }
    populateTopicSelects();
    updateHeaderStats();
    renderSorterView();
    renderVocabularyList();
    showToast(`Đã lưu ${added} từ vào Flashcard${skipped ? ` (bỏ qua ${skipped} từ đã có)` : ""} và xếp A→Z!`);
  }

  // ========================
  // TAB 5: DAILY PROGRESS & TOPICS
  // ========================
  function calculateDayStreak() {
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (getDayTotalActions(dailyProgress[todayKey]) === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }

    let streak = 0;
    while (true) {
      const key = getLocalDateKey(cursor);
      if (getDayTotalActions(dailyProgress[key]) > 0) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function formatShortDate(dateKey) {
    const parts = dateKey.split("-");
    if (parts.length !== 3) return dateKey;
    return `${parts[2]}/${parts[1]}`;
  }

  function formatFullDate(dateKey) {
    const parts = dateKey.split("-");
    if (parts.length !== 3) return dateKey;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function renderProgressView() {
    const todayKey = getLocalDateKey();
    const todayEntry = dailyProgress[todayKey] || {
      wordsAdded: 0,
      cardsReviewed: 0,
      masteredMarked: 0,
      quizAnswered: 0,
      quizCorrect: 0,
      bestStreak: 0
    };
    const goal = Number(settings.dailyGoal) || 10;
    const todayTotal = getDayTotalActions(todayEntry);
    const goalPct = Math.min(100, Math.round((todayTotal / goal) * 100));

    $("kpiTodayActions").textContent = String(todayTotal);
    $("kpiGoalTarget").textContent = `/ ${goal} mục tiêu`;
    $("kpiGoalBar").style.width = `${goalPct}%`;
    $("kpiGoalStatus").textContent =
      todayTotal >= goal
        ? "🎉 Bạn đã hoàn thành mục tiêu học tập hôm nay!"
        : `Còn ${goal - todayTotal} hoạt động nữa để đạt mục tiêu hôm nay.`;

    const dayStreak = calculateDayStreak();
    $("kpiDayStreak").textContent = `${dayStreak} ngày`;
    let maxDayActions = 0;
    Object.values(dailyProgress).forEach((e) => {
      maxDayActions = Math.max(maxDayActions, getDayTotalActions(e));
    });
    $("kpiBestDayStreak").textContent = `Ngày tích cực nhất: ${maxDayActions} lượt`;

    const quizTotal = todayEntry.quizAnswered || 0;
    const quizAcc = quizTotal > 0 ? `${Math.round((todayEntry.quizCorrect / quizTotal) * 100)}% đúng` : "Chưa làm Quiz";
    $("kpiTodayQuizAcc").textContent = quizAcc;
    $("kpiTodayDetail").textContent = `${todayEntry.wordsAdded || 0} từ mới • ${todayEntry.cardsReviewed || 0} lượt thẻ • ${quizTotal} câu Quiz`;

    const masteredTotal = words.filter((w) => w.mastered).length;
    const masteryPct = words.length > 0 ? Math.round((masteredTotal / words.length) * 100) : 0;
    $("kpiMasteryPct").textContent = `${masteryPct}%`;
    $("kpiMasteryDetail").textContent = `${masteredTotal} / ${words.length} từ đã thuộc`;

    // Daily Bar Chart
    $("chartRange7Btn").className = `btn btn-sm ${progressState.chartDays === 7 ? "btn-primary" : "btn-secondary"}`;
    $("chartRange14Btn").className = `btn btn-sm ${progressState.chartDays === 14 ? "btn-primary" : "btn-secondary"}`;

    const days = [];
    const base = new Date();
    for (let i = progressState.chartDays - 1; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      const key = getLocalDateKey(d);
      const entry = dailyProgress[key];
      days.push({
        key,
        label: i === 0 ? "Hôm nay" : formatShortDate(key),
        isToday: i === 0,
        total: getDayTotalActions(entry),
        entry
      });
    }

    const maxScale = Math.max(goal, ...days.map((d) => d.total), 1);
    const chartEl = $("dailyChartBars");
    chartEl.innerHTML = "";
    days.forEach((d) => {
      const col = document.createElement("div");
      col.className = `chart-col${d.isToday ? " is-today" : ""}`;
      const e = d.entry || {};
      col.title = `${formatFullDate(d.key)}: ${d.total} hoạt động (${e.wordsAdded || 0} từ mới, ${e.cardsReviewed || 0} thẻ, ${e.quizAnswered || 0} Quiz)`;

      const countEl = document.createElement("span");
      countEl.className = "chart-count";
      countEl.textContent = String(d.total);

      const wrap = document.createElement("div");
      wrap.className = "chart-bar-wrap";

      const bar = document.createElement("div");
      const heightPct = d.total > 0 ? Math.max(6, Math.round((d.total / maxScale) * 100)) : 0;
      bar.className = `chart-bar${d.total >= goal ? " goal-hit" : ""}${d.total === 0 ? " is-empty" : ""}`;
      bar.style.height = `${heightPct}%`;

      wrap.appendChild(bar);

      const dayLabel = document.createElement("span");
      dayLabel.className = "chart-day-label";
      dayLabel.textContent = d.label;

      col.append(countEl, wrap, dayLabel);
      chartEl.appendChild(col);
    });

    // Topic Breakdown
    const topicContainer = $("topicStatsList");
    topicContainer.innerHTML = "";
    const topics = getAllTopics();
    const withWords = topics
      .map((t) => {
        const list = words.filter((w) => (w.topic || "General") === t.id);
        const mastered = list.filter((w) => w.mastered).length;
        return { ...t, total: list.length, mastered };
      })
      .filter((t) => t.total > 0)
      .sort((a, b) => b.total - a.total);

    if (withWords.length === 0) {
      topicContainer.innerHTML = `<p class="muted-text">Chưa có từ vựng nào.</p>`;
    } else {
      withWords.forEach((t) => {
        const pct = Math.round((t.mastered / t.total) * 100);
        const row = document.createElement("div");
        row.className = "topic-stat-row";

        const top = document.createElement("div");
        top.className = "topic-stat-top";

        const titleWrap = document.createElement("div");
        const nameStrong = document.createElement("strong");
        nameStrong.textContent = t.label;
        const countSpan = document.createElement("span");
        countSpan.className = "muted-text";
        countSpan.style.marginLeft = "0.45rem";
        countSpan.style.fontSize = "0.82rem";
        countSpan.textContent = `${t.mastered}/${t.total} thuộc (${pct}%)`;
        titleWrap.append(nameStrong, countSpan);

        const actions = document.createElement("div");
        actions.className = "topic-stat-actions";

        const studyBtn = document.createElement("button");
        studyBtn.type = "button";
        studyBtn.className = "btn btn-secondary btn-sm";
        studyBtn.textContent = "Thẻ";
        studyBtn.addEventListener("click", () => {
          fcState.topic = t.id;
          $("fcTopicSelect").value = t.id;
          switchTab("flashcards");
        });

        const quizBtn = document.createElement("button");
        quizBtn.type = "button";
        quizBtn.className = "btn btn-primary btn-sm";
        quizBtn.textContent = "Quiz";
        quizBtn.addEventListener("click", () => {
          $("quizTopicSelect").value = t.id;
          switchTab("quiz");
          showQuizView("setup");
        });

        actions.append(studyBtn, quizBtn);
        top.append(titleWrap, actions);

        const track = document.createElement("div");
        track.className = "topic-progress-track";
        const fill = document.createElement("div");
        fill.className = "topic-progress-fill";
        fill.style.width = `${pct}%`;
        track.appendChild(fill);

        row.append(top, track);
        topicContainer.appendChild(row);
      });
    }

    // Daily History Table
    const tbody = $("dailyHistoryBody");
    tbody.innerHTML = "";
    const sortedKeys = Object.keys(dailyProgress)
      .filter((k) => getDayTotalActions(dailyProgress[k]) > 0 || k === todayKey)
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 14);

    if (sortedKeys.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.className = "muted-text";
      td.textContent = "Chưa có lịch sử học tập. Hãy thêm từ, lật thẻ Flashcard hoặc làm Quiz!";
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      sortedKeys.forEach((key) => {
        const e = dailyProgress[key] || {};
        const totalAct = getDayTotalActions(e);
        const qTot = e.quizAnswered || 0;
        const qCor = e.quizCorrect || 0;
        const qPct = qTot > 0 ? ` (${Math.round((qCor / qTot) * 100)}%)` : "";

        const tr = document.createElement("tr");
        const cells = [
          key === todayKey ? `${formatFullDate(key)} (Hôm nay)` : formatFullDate(key),
          String(e.wordsAdded || 0),
          String(e.cardsReviewed || 0),
          `${qCor} / ${qTot}${qPct}`,
          `🔥 ${e.bestStreak || 0}`,
          totalAct >= goal ? "✅ Đạt mục tiêu" : `${totalAct} / ${goal}`
        ];
        cells.forEach((val) => {
          const td = document.createElement("td");
          td.textContent = val;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
    }
  }

  // ========================
  // AUTHENTICATION MODAL
  // ========================
  function switchAuthMode(mode) {
    const isLogin = mode === "login";
    $("authTabLoginBtn").className = `btn btn-sm ${isLogin ? "btn-primary" : "btn-secondary"}`;
    $("authTabRegisterBtn").className = `btn btn-sm ${!isLogin ? "btn-primary" : "btn-secondary"}`;
    $("loginForm").classList.toggle("hidden", !isLogin);
    $("registerForm").classList.toggle("hidden", isLogin);
    $("loginError").classList.add("hidden");
    $("registerError").classList.add("hidden");
  }

  function openAuthModal() {
    const isLoggedIn = Boolean(currentUser);
    $("authGuestView").classList.toggle("hidden", isLoggedIn);
    $("authProfileView").classList.toggle("hidden", !isLoggedIn);

    if (isLoggedIn) {
      $("profileBigAvatar").textContent = (currentUser.displayName[0] || "U").toUpperCase();
      $("profileDisplayName").textContent = currentUser.displayName;
      $("profileUsernameMeta").textContent = `@${currentUser.username}`;
      $("profileEditName").value = currentUser.displayName;
    } else {
      switchAuthMode("login");
      $("loginForm").reset();
      $("registerForm").reset();
      $("regMigrateGuestCheck").checked = true;
    }
    $("authModal").classList.remove("hidden");
  }

  function closeAuthModal() {
    $("authModal").classList.add("hidden");
  }

  async function handleLogin(e) {
    e.preventDefault();
    const errEl = $("loginError");
    errEl.classList.add("hidden");

    const username = $("loginUsername").value.trim().toLowerCase();
    const password = $("loginPassword").value;
    const users = getRegisteredUsers();
    const user = users.find((u) => u.username === username);

    if (!user) {
      errEl.textContent = "Tên đăng nhập không tồn tại.";
      errEl.classList.remove("hidden");
      return;
    }

    const pwHash = await hashPassword(password);
    if (pwHash !== user.passwordHash) {
      errEl.textContent = "Mật khẩu chưa chính xác.";
      errEl.classList.remove("hidden");
      return;
    }

    currentUser = { username: user.username, displayName: user.displayName, createdAt: user.createdAt };
    saveSession(user.username);
    loadAccountData();
    syncAllUIAfterAccountChange();
    closeAuthModal();
    showToast(`Chào mừng ${user.displayName} đã quay lại!`);
  }

  async function handleRegister(e) {
    e.preventDefault();
    const errEl = $("registerError");
    errEl.classList.add("hidden");

    const displayName = $("regDisplayName").value.trim();
    const username = $("regUsername").value.trim().toLowerCase();
    const password = $("regPassword").value;
    const migrateGuest = $("regMigrateGuestCheck").checked;

    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      errEl.textContent = "Tên đăng nhập cần dài 3–24 ký tự (chữ thường, số, _, ., -).";
      errEl.classList.remove("hidden");
      return;
    }
    if (password.length < 4) {
      errEl.textContent = "Mật khẩu cần tối thiểu 4 ký tự.";
      errEl.classList.remove("hidden");
      return;
    }

    const users = getRegisteredUsers();
    if (users.some((u) => u.username === username)) {
      errEl.textContent = "Tên đăng nhập này đã được sử dụng.";
      errEl.classList.remove("hidden");
      return;
    }

    const guestSnapshot = migrateGuest
      ? {
          words: words.map((w) => ({ ...w })),
          customTopics: [...customTopics],
          dailyProgress: JSON.parse(JSON.stringify(dailyProgress)),
          settings: { ...settings }
        }
      : null;

    const passwordHash = await hashPassword(password);
    const newUser = {
      username,
      displayName: displayName || username,
      passwordHash,
      createdAt: Date.now()
    };
    users.push(newUser);
    saveRegisteredUsers(users);

    currentUser = { username: newUser.username, displayName: newUser.displayName, createdAt: newUser.createdAt };
    saveSession(newUser.username);

    if (guestSnapshot) {
      words = guestSnapshot.words;
      customTopics = guestSnapshot.customTopics;
      dailyProgress = guestSnapshot.dailyProgress;
      settings = guestSnapshot.settings;
      saveState();
    } else {
      loadAccountData();
      saveState();
    }

    syncAllUIAfterAccountChange();
    closeAuthModal();
    showToast(`Tạo tài khoản "${newUser.displayName}" thành công!`);
  }

  function handleProfileUpdate(e) {
    e.preventDefault();
    if (!currentUser) return;
    const newName = $("profileEditName").value.trim();
    if (!newName) return;

    const users = getRegisteredUsers();
    const user = users.find((u) => u.username === currentUser.username);
    if (user) {
      user.displayName = newName;
      saveRegisteredUsers(users);
    }
    currentUser.displayName = newName;
    $("profileDisplayName").textContent = newName;
    $("profileBigAvatar").textContent = (newName[0] || "U").toUpperCase();
    syncAuthUI();
    showToast("Đã cập nhật tên hiển thị!");
  }

  function handleLogout() {
    currentUser = null;
    saveSession(null);
    loadAccountData();
    syncAllUIAfterAccountChange();
    closeAuthModal();
    showToast("Đã đăng xuất (quay về chế độ Khách).");
  }

  async function copyText(text, successMsg) {
    if (!text) {
      showToast("Không có nội dung để sao chép.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      showToast("Trình duyệt không cho phép copy tự động, hãy bôi đen và Ctrl+C.");
    }
  }

  // ========================
  // EVENT BINDINGS
  // ========================
  function bindEvents() {
    // Tabs
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll("[data-goto-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.gotoTab));
    });

    // Theme & Auth
    $("themeToggleBtn").addEventListener("click", () => {
      settings.darkMode = !settings.darkMode;
      saveState();
      applyTheme();
    });

    $("authStatusBtn").addEventListener("click", openAuthModal);
    $("closeAuthModalBtn").addEventListener("click", closeAuthModal);
    $("profileDoneBtn").addEventListener("click", closeAuthModal);
    $("authModal").addEventListener("click", (e) => {
      if (e.target === $("authModal")) closeAuthModal();
    });
    $("authTabLoginBtn").addEventListener("click", () => switchAuthMode("login"));
    $("authTabRegisterBtn").addEventListener("click", () => switchAuthMode("register"));
    $("loginForm").addEventListener("submit", handleLogin);
    $("registerForm").addEventListener("submit", handleRegister);
    $("profileUpdateForm").addEventListener("submit", handleProfileUpdate);
    $("logoutBtn").addEventListener("click", handleLogout);

    // Auto-sort toggles
    const handleAutoSortChange = (checked) => {
      settings.autoSort = checked;
      if (checked) {
        words.sort((a, b) => compareAlpha(a, b, "az"));
        showToast("Đã bật tự động sắp xếp A→Z và sắp xếp lại danh sách!");
      } else {
        showToast("Đã tắt tự động sắp xếp A→Z.");
      }
      saveState();
      syncAutoSortUI();
      renderVocabularyList();
      renderSorterView();
      rebuildFlashcardDeck(true);
    };

    $("autoSortToggle").addEventListener("change", (e) => handleAutoSortChange(e.target.checked));
    $("autoSortMirrorToggle").addEventListener("change", (e) => handleAutoSortChange(e.target.checked));

    // Flashcard controls
    $("fcFilterSelect").addEventListener("change", (e) => {
      fcState.filter = e.target.value;
      rebuildFlashcardDeck(false);
    });
    $("fcTopicSelect").addEventListener("change", (e) => {
      fcState.topic = e.target.value;
      rebuildFlashcardDeck(false);
    });
    $("fcOrderSelect").addEventListener("change", (e) => {
      fcState.order = e.target.value;
      rebuildFlashcardDeck(false);
    });
    $("fcShuffleBtn").addEventListener("click", () => {
      fcState.order = "shuffle";
      $("fcOrderSelect").value = "shuffle";
      rebuildFlashcardDeck(false);
    });

    $("flashcard").addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      flipFlashcard();
    });
    $("fcSpeakBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (fcState.deck[fcState.index]) speakWord(fcState.deck[fcState.index].word);
    });
    $("fcSpeakBackBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (fcState.deck[fcState.index]) speakWord(fcState.deck[fcState.index].word);
    });
    $("fcPrevBtn").addEventListener("click", () => moveFlashcard(-1));
    $("fcNextBtn").addEventListener("click", () => moveFlashcard(1));
    $("fcReviewBtn").addEventListener("click", () => setCardMastery(false));
    $("fcMasteredBtn").addEventListener("click", () => setCardMastery(true));

    // Quiz controls
    $("startQuizBtn").addEventListener("click", () => startQuiz());
    $("quizSfxToggleBtn").addEventListener("click", () => {
      settings.sfxEnabled = !settings.sfxEnabled;
      saveState();
      syncSfxUI();
      showToast(settings.sfxEnabled ? "Đã bật âm thanh hiệu ứng Quiz." : "Đã tắt âm thanh hiệu ứng Quiz.");
    });
    $("quitQuizBtn").addEventListener("click", () => {
      quizState.active = false;
      showQuizView("setup");
    });
    $("quizSpeakBtn").addEventListener("click", () => {
      const q = quizState.questions[quizState.index];
      if (q) speakWord(q.word);
    });
    $("quizTypingForm").addEventListener("submit", handleTypingAnswer);
    $("quizNextBtn").addEventListener("click", advanceQuiz);
    $("toggleReviewQuizBtn").addEventListener("click", () => {
      const sec = $("quizReviewSection");
      const hidden = sec.classList.toggle("hidden");
      $("toggleReviewQuizBtn").innerHTML = hidden
        ? `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg><span>Xem lại Quiz (${quizState.history.length})</span>`
        : `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><line x1="1" y1="1" x2="23" y2="23"/></svg><span>Ẩn xem lại Quiz</span>`;
    });
    $("restartQuizBtn").addEventListener("click", () => showQuizView("setup"));
    $("retryMissedBtn").addEventListener("click", () => {
      if (quizState.missed.length > 0) startQuiz(quizState.missed);
    });

    // Vocab add, card images & OCR
    $("addWordForm").addEventListener("submit", handleAddSingleWord);
    $("inputWordImage").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file);
        setInputCardImage(dataUrl);
      } catch {
        showToast("Không thể đọc tệp ảnh này.");
      }
    });
    $("clearInputImgBtn").addEventListener("click", () => setInputCardImage(""));

    $("editWordImage").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file);
        setEditCardImage(dataUrl);
      } catch {
        showToast("Không thể đọc tệp ảnh này.");
      }
    });
    $("clearEditImgBtn").addEventListener("click", () => setEditCardImage(""));

    $("ocrDropzone").addEventListener("click", (e) => {
      if (e.target.closest("#clearOcrImgBtn")) return;
      $("ocrImageInput").click();
    });
    $("ocrImageInput").addEventListener("change", (e) => {
      if (e.target.files[0]) setOcrPreviewImage(e.target.files[0]);
    });
    $("clearOcrImgBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      clearOcrImage();
    });
    $("ocrDropzone").addEventListener("dragover", (e) => {
      e.preventDefault();
      $("ocrDropzone").classList.add("drag-over");
    });
    $("ocrDropzone").addEventListener("dragleave", () => {
      $("ocrDropzone").classList.remove("drag-over");
    });
    $("ocrDropzone").addEventListener("drop", (e) => {
      e.preventDefault();
      $("ocrDropzone").classList.remove("drag-over");
      const file = e.dataTransfer && e.dataTransfer.files ? e.dataTransfer.files[0] : null;
      if (file) setOcrPreviewImage(file);
    });
    document.addEventListener("paste", (e) => {
      if (activeTab !== "vocabulary") return;
      const items = e.clipboardData ? Array.from(e.clipboardData.items || []) : [];
      const imgItem = items.find((it) => it.type && it.type.startsWith("image/"));
      if (imgItem) {
        const file = imgItem.getAsFile();
        if (file) {
          setOcrPreviewImage(file);
          showToast("Đã dán ảnh từ clipboard!");
        }
      }
    });
    $("runOcrBtn").addEventListener("click", runImageOcr);
    $("useOcrImgForCardBtn").addEventListener("click", async () => {
      if (!ocrCurrentDataUrl) return;
      try {
        const compressed = await compressImageDataUrl(ocrCurrentDataUrl);
        setInputCardImage(compressed);
        $("inputWord").focus();
        showToast("Đã gắn ảnh này làm ảnh minh họa cho thẻ đang thêm!");
      } catch {
        setInputCardImage(ocrCurrentDataUrl);
      }
    });
    $("ocrSaveBtn").addEventListener("click", handleOcrSave);
    $("quickAddTopicBtn").addEventListener("click", () => {
      const name = window.prompt("Nhập tên chủ đề / lĩnh vực mới (VD: Environment, IELTS, Travel):");
      if (!name || !name.trim()) return;
      const topicId = resolveTopicId(name);
      saveState();
      populateTopicSelects();
      $("inputTopic").value = topicId;
      showToast(`Đã thêm chủ đề "${topicId}"!`);
    });
    $("bulkAddBtn").addEventListener("click", handleBulkAdd);
    $("sortNowBtn").addEventListener("click", () => {
      words.sort((a, b) => compareAlpha(a, b, "az"));
      vocabState.sort = "az";
      $("vocabSortSelect").value = "az";
      saveState();
      renderVocabularyList();
      renderSorterView();
      showToast("Đã sắp xếp toàn bộ từ vựng theo thứ tự A→Z!");
    });
    $("exportJsonBtn").addEventListener("click", exportWordsJson);
    $("importJsonInput").addEventListener("change", (e) => {
      importWordsJson(e.target.files[0]);
      e.target.value = "";
    });
    $("resetSampleBtn").addEventListener("click", () => {
      let restored = 0;
      SAMPLE_WORDS.forEach((sw) => {
        const res = addWordRecord({ ...sw, isNew: false });
        if (res.added) restored += 1;
      });
      saveState();
      updateHeaderStats();
      renderVocabularyList();
      renderSorterView();
      showToast(restored > 0 ? `Đã bổ sung ${restored} từ mẫu!` : "Các từ mẫu đều đã có sẵn.");
    });

    $("vocabSearchInput").addEventListener("input", (e) => {
      vocabState.search = e.target.value;
      renderVocabularyList();
    });
    $("vocabTopicSelect").addEventListener("change", (e) => {
      vocabState.topic = e.target.value;
      vocabState.letter = "";
      renderVocabularyList();
    });
    $("vocabScopeSelect").addEventListener("change", (e) => {
      vocabState.scope = e.target.value;
      vocabState.letter = "";
      renderVocabularyList();
    });
    $("vocabSortSelect").addEventListener("change", (e) => {
      vocabState.sort = e.target.value;
      renderVocabularyList();
    });

    // Modal
    $("closeEditModalBtn").addEventListener("click", closeEditModal);
    $("cancelEditBtn").addEventListener("click", closeEditModal);
    $("editModal").addEventListener("click", (e) => {
      if (e.target === $("editModal")) closeEditModal();
    });
    $("editWordForm").addEventListener("submit", handleSaveEdit);

    // Sorter utility tab
    $("sorterShowNewBtn").addEventListener("click", () => {
      sorterState.scope = "new";
      sorterState.letter = "";
      renderSorterView();
    });
    $("sorterShowAllBtn").addEventListener("click", () => {
      sorterState.scope = "all";
      sorterState.letter = "";
      renderSorterView();
    });
    $("sorterTopicSelect").addEventListener("change", (e) => {
      sorterState.topic = e.target.value;
      sorterState.letter = "";
      renderSorterView();
    });
    $("sorterDirAzBtn").addEventListener("click", () => {
      sorterState.direction = "az";
      renderSorterView();
    });
    $("sorterDirZaBtn").addEventListener("click", () => {
      sorterState.direction = "za";
      renderSorterView();
    });
    $("sorterCopyBtn").addEventListener("click", () => {
      const list = getSorterFilteredWords();
      const text = list.map((w) => `${w.word} - ${w.meaning}`).join("\n");
      copyText(text, "Đã sao chép danh sách từ đã sắp xếp A–Z!");
    });

    // Scratchpad sorter
    $("scratchInput").addEventListener("input", () => {
      if ($("scratchAutoLiveCheck").checked) runScratchSort();
    });
    $("scratchDedupCheck").addEventListener("change", () => runScratchSort());
    $("scratchSortAzBtn").addEventListener("click", () => runScratchSort("az"));
    $("scratchSortZaBtn").addEventListener("click", () => runScratchSort("za"));
    $("scratchDemoBtn").addEventListener("click", () => {
      $("scratchInput").value = [
        "zebra - ngựa vằn",
        "orange - quả cam",
        "apple - quả táo",
        "dolphin - cá heo",
        "banana - quả chuối",
        "elephant - con voi",
        "cat - con mèo"
      ].join("\n");
      runScratchSort("az");
    });
    $("scratchCopyResultBtn").addEventListener("click", () => {
      copyText($("scratchOutput").value, "Đã copy kết quả đã sắp xếp A→Z!");
    });
    $("scratchSaveToDeckBtn").addEventListener("click", saveScratchToDeck);

    // Progress tab controls
    $("dailyGoalSelect").addEventListener("change", (e) => {
      settings.dailyGoal = Number(e.target.value) || 10;
      saveState();
      renderProgressView();
      showToast(`Đã đặt mục tiêu ${settings.dailyGoal} hoạt động/ngày!`);
    });
    $("chartRange7Btn").addEventListener("click", () => {
      progressState.chartDays = 7;
      renderProgressView();
    });
    $("chartRange14Btn").addEventListener("click", () => {
      progressState.chartDays = 14;
      renderProgressView();
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      const isTypingField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (isTypingField) return;

      if (activeTab === "flashcards" && fcState.deck.length > 0) {
        if (e.code === "Space") {
          e.preventDefault();
          flipFlashcard();
        } else if (e.code === "ArrowLeft") {
          e.preventDefault();
          moveFlashcard(-1);
        } else if (e.code === "ArrowRight") {
          e.preventDefault();
          moveFlashcard(1);
        } else if (e.key === "s" || e.key === "S") {
          speakWord(fcState.deck[fcState.index].word);
        } else if (e.key === "1") {
          setCardMastery(false);
        } else if (e.key === "2") {
          setCardMastery(true);
        }
      } else if (activeTab === "quiz" && quizState.active) {
        if (!quizState.answered && quizState.mode !== "typing" && ["1", "2", "3", "4"].includes(e.key)) {
          const btns = $("quizChoicesGrid").querySelectorAll(".quiz-choice-btn");
          const targetBtn = btns[Number(e.key) - 1];
          if (targetBtn) targetBtn.click();
        } else if (quizState.answered && e.key === "Enter") {
          advanceQuiz();
        }
      }
    });
  }

  // Init
  function init() {
    loadState();
    bindEvents();
    syncAllUIAfterAccountChange();
  }

  init();
})();
