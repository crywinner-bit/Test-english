const SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vR1sejaorscaaf2PnpWtqyxICuFmvOnxd7Kf1nS2NE5ATPIdKwVXIs4qdw3BOoFwv2_dXzP-06qtUoJ/pub?gid=0&single=true&output=tsv";
const TEST_SIZE = 15;
const CLOZE_BATCH_SIZE = 10;
const CHOICE_COUNT = 4;
const THEME_STORAGE_KEY = "englishTrainerTheme";
const SRS_STORAGE_KEY = "englishTrainerSrsV1";
const VOCAB_DIR_STORAGE_KEY = "englishTrainerVocabDirection";
const DAY_MS = 24 * 60 * 60 * 1000;
const LEITNER_INTERVAL_DAYS = [0, 1, 3, 7, 14];
const SPEAKER_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const MOON_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const SUN_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';

const CLOZE_SCHEMA = {
    type: "ARRAY",
    items: {
        type: "OBJECT",
        properties: {
            targetEn: { type: "STRING" },
            sentence: { type: "STRING" },
            answer: { type: "STRING" },
            options: {
                type: "ARRAY",
                items: { type: "STRING" }
            },
            translation: { type: "STRING" },
            collocation: { type: "STRING" }
        },
        required: ["targetEn", "sentence", "answer", "options", "translation", "collocation"]
    }
};

window.TrainerAnalytics = (function () {
    const STORAGE_KEY = "englishTrainerAnalyticsV1";
    const DAILY_GOAL = 20;
    const DAY_NAMES_UK = ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

    function getLocalDateKey(dateObj) {
        const d = dateObj || new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function shiftDateKey(baseDate, offsetDays) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays);
        return getLocalDateKey(d);
    }

    function getDefaultState() {
        return {
            bestStreak: 0,
            totals: {
                total: 0,
                correct: 0,
                vocabTotal: 0,
                vocabCorrect: 0,
                grammarTotal: 0,
                grammarCorrect: 0
            },
            dailyLog: {}
        };
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return getDefaultState();
            const parsed = JSON.parse(raw);
            return {
                bestStreak: Number(parsed.bestStreak || 0),
                totals: Object.assign(getDefaultState().totals, parsed.totals || {}),
                dailyLog: parsed.dailyLog && typeof parsed.dailyLog === "object" ? parsed.dailyLog : {}
            };
        } catch (error) {
            return getDefaultState();
        }
    }

    function saveState(state) {
        const now = new Date();
        const cutoffKey = shiftDateKey(now, -90);
        const prunedLog = {};

        Object.keys(state.dailyLog).forEach(key => {
            if (key >= cutoffKey) {
                prunedLog[key] = state.dailyLog[key];
            }
        });

        state.dailyLog = prunedLog;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function calculateStreaks(dailyLog, storedBest) {
        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const yesterdayKey = shiftDateKey(now, -1);

        let current = 0;
        let offset = (dailyLog[todayKey] && dailyLog[todayKey].total > 0) ? 0 : -1;

        if (offset === 0 || (dailyLog[yesterdayKey] && dailyLog[yesterdayKey].total > 0)) {
            while (true) {
                const key = shiftDateKey(now, offset);
                if (dailyLog[key] && dailyLog[key].total > 0) {
                    current++;
                    offset--;
                } else {
                    break;
                }
            }
        }

        const best = Math.max(Number(storedBest || 0), current);
        return { current, best };
    }

    function formatPct(correct, total) {
        if (!total) return "0%";
        return Math.round((correct / total) * 100) + "%";
    }

    function renderStrip() {
        const state = loadState();
        const todayKey = getLocalDateKey(new Date());
        const todayTotal = (state.dailyLog[todayKey] && state.dailyLog[todayKey].total) || 0;
        const streaks = calculateStreaks(state.dailyLog, state.bestStreak);
        const progressPct = Math.min(100, Math.round((todayTotal / DAILY_GOAL) * 100));

        const $badge = $("#streak-badge");
        $badge.text(`${streaks.current}D`);
        $badge.toggleClass("inactive", streaks.current === 0);

        $("#daily-goal-text").text(`${todayTotal}/${DAILY_GOAL}`);
        $("#daily-progress-fill").css("width", progressPct + "%");
    }

    function renderModal() {
        const state = loadState();
        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const todayTotal = (state.dailyLog[todayKey] && state.dailyLog[todayKey].total) || 0;
        const streaks = calculateStreaks(state.dailyLog, state.bestStreak);

        $("#kpi-current-streak").text(`${streaks.current} дн.`);
        $("#kpi-best-streak").text(`Рекорд: ${streaks.best} дн.`);
        $("#kpi-today-count").text(`${todayTotal} / ${DAILY_GOAL}`);
        $("#kpi-today-status").text(todayTotal >= DAILY_GOAL ? "Ціль виконано!" : "Денна ціль");
        $("#kpi-accuracy").text(formatPct(state.totals.correct, state.totals.total));
        $("#kpi-total-answered").text(`Усього: ${state.totals.total}`);

        $("#breakdown-vocab").text(`${state.totals.vocabTotal} відповідей · ${formatPct(state.totals.vocabCorrect, state.totals.vocabTotal)}`);
        $("#breakdown-grammar").text(`${state.totals.grammarTotal} відповідей · ${formatPct(state.totals.grammarCorrect, state.totals.grammarTotal)}`);

        const days = [];
        let maxCount = DAILY_GOAL;
        for (let i = -6; i <= 0; i++) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
            const key = getLocalDateKey(d);
            const count = (state.dailyLog[key] && state.dailyLog[key].total) || 0;
            if (count > maxCount) maxCount = count;
            days.push({
                dayLabel: DAY_NAMES_UK[d.getDay()],
                count: count,
                isToday: i === 0
            });
        }

        const $chart = $("#analytics-week-chart");
        $chart.empty();

        days.forEach(item => {
            const heightPct = item.count > 0 ? Math.max(8, Math.round((item.count / maxCount) * 100)) : 0;
            const $col = $("<div>").addClass("week-col" + (item.isToday ? " today" : ""));
            $col.append($("<span>").addClass("week-count").text(item.count));

            const $barWrap = $("<div>").addClass("week-bar-wrap");
            $barWrap.append($("<div>").addClass("week-bar").css("height", heightPct + "%"));
            $col.append($barWrap);

            $col.append($("<span>").addClass("week-day").text(item.dayLabel));
            $chart.append($col);
        });
    }

    function recordAnswer(options) {
        if (!options) return;
        const category = options.category === "grammar" ? "grammar" : "vocab";
        const isCorrect = Boolean(options.isCorrect);

        const state = loadState();
        const todayKey = getLocalDateKey(new Date());

        if (!state.dailyLog[todayKey]) {
            state.dailyLog[todayKey] = { total: 0, correct: 0 };
        }

        state.dailyLog[todayKey].total += 1;
        state.totals.total += 1;

        if (isCorrect) {
            state.dailyLog[todayKey].correct += 1;
            state.totals.correct += 1;
        }

        if (category === "grammar") {
            state.totals.grammarTotal += 1;
            if (isCorrect) state.totals.grammarCorrect += 1;
        } else {
            state.totals.vocabTotal += 1;
            if (isCorrect) state.totals.vocabCorrect += 1;
        }

        const streaks = calculateStreaks(state.dailyLog, state.bestStreak);
        state.bestStreak = streaks.best;

        saveState(state);
        renderStrip();
    }

    function initUI() {
        renderStrip();

        $("#open-analytics-btn").on("click", function () {
            renderModal();
            $("#analytics-modal").css("display", "flex").hide().fadeIn(180);
        });

        $("#close-analytics-btn").on("click", function () {
            $("#analytics-modal").fadeOut(180);
        });

        $("#reset-analytics-btn").on("click", function () {
            if (!confirm("Скинути всю статистику та серію днів?")) return;
            localStorage.removeItem(STORAGE_KEY);
            renderStrip();
            renderModal();
        });
    }

    return {
        recordAnswer: recordAnswer,
        initUI: initUI
    };
})();

window.TrainerSRS = (function () {
    function normalizeWordKey(wordEn) {
        return String(wordEn || "").trim().toLowerCase().replace(/\s+/g, " ");
    }

    function loadMap() {
        try {
            const raw = localStorage.getItem(SRS_STORAGE_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    function saveMap(map) {
        localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(map));
    }

    function recordResult(wordEn, isCorrect) {
        const key = normalizeWordKey(wordEn);
        if (!key) return null;

        const map = loadMap();
        const now = Date.now();
        const existing = map[key] || {
            box: 0,
            nextReview: 0,
            lapses: 0,
            inMistakeBank: false,
            lastSeen: 0
        };

        if (isCorrect) {
            const nextBox = Math.min(5, Math.max(1, Number(existing.box || 0) + 1));
            const intervalDays = LEITNER_INTERVAL_DAYS[nextBox - 1] || 0;
            existing.box = nextBox;
            existing.nextReview = now + intervalDays * DAY_MS;
            existing.inMistakeBank = false;
        } else {
            existing.box = 1;
            existing.nextReview = now;
            existing.lapses = Number(existing.lapses || 0) + 1;
            existing.inMistakeBank = true;
        }

        existing.lastSeen = now;
        map[key] = existing;
        saveMap(map);
        return existing;
    }

    function getRecord(wordEn) {
        const key = normalizeWordKey(wordEn);
        if (!key) return null;
        const map = loadMap();
        return map[key] || null;
    }

    function getBadgeInfo(wordEn) {
        const rec = getRecord(wordEn);
        if (!rec) {
            return { label: "NEW", shortLabel: "NEW", cls: "" };
        }
        if (rec.inMistakeBank) {
            return { label: "БАНК ПОМИЛОК · BOX 1", shortLabel: "ПОМ", cls: "srs-bank" };
        }
        if (rec.box >= 4) {
            return { label: "BOX " + rec.box, shortLabel: "B" + rec.box, cls: "srs-mastered" };
        }
        return { label: "BOX " + rec.box, shortLabel: "B" + rec.box, cls: "srs-learning" };
    }

    function getStats(dictionary) {
        const map = loadMap();
        const now = Date.now();
        let dueCount = 0;
        let masteredCount = 0;
        let bankCount = 0;

        dictionary.forEach(item => {
            const rec = map[normalizeWordKey(item.en)];
            if (!rec) return;
            if (rec.inMistakeBank) {
                bankCount++;
                dueCount++;
            } else if (rec.nextReview <= now) {
                dueCount++;
            }
            if (rec.box >= 4 && !rec.inMistakeBank) {
                masteredCount++;
            }
        });

        return { dueCount, masteredCount, bankCount };
    }

    function shuffleLocal(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function selectRoundWords(dictionary, maxCount, bankOnly) {
        const map = loadMap();
        const now = Date.now();

        const bankWords = [];
        const dueWords = [];
        const newWords = [];
        const futureWords = [];

        dictionary.forEach(item => {
            const rec = map[normalizeWordKey(item.en)];
            if (!rec) {
                newWords.push(item);
            } else if (rec.inMistakeBank) {
                bankWords.push(item);
            } else if (rec.nextReview <= now) {
                dueWords.push(item);
            } else {
                futureWords.push({ item: item, nextReview: rec.nextReview });
            }
        });

        if (bankOnly) {
            return shuffleLocal(bankWords).slice(0, maxCount);
        }

        futureWords.sort((a, b) => a.nextReview - b.nextReview);

        const combined = [
            ...shuffleLocal(bankWords),
            ...shuffleLocal(dueWords),
            ...shuffleLocal(newWords),
            ...futureWords.map(entry => entry.item)
        ];

        return shuffleLocal(combined.slice(0, maxCount));
    }

    return {
        recordResult: recordResult,
        getRecord: getRecord,
        getBadgeInfo: getBadgeInfo,
        getStats: getStats,
        selectRoundWords: selectRoundWords
    };
})();

$(document).ready(async function () {
    let fullDictionary = [];
    let testWords = [];
    let choiceOptions = [];
    let flashcardQueue = [];
    let flashcardRepeats = new Map();
    let clozeQuestions = [];
    let currentMode = "typing";
    let clozeInputMode = "choice";
    let vocabDirection = localStorage.getItem(VOCAB_DIR_STORAGE_KEY) === "en-ua" ? "en-ua" : "ua-en";
    let bankOnlyMode = false;
    let currentTestSize = TEST_SIZE;
    let currentIndex = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let cardStates = [];
    let userAnswers = [];
    let isShowingTranslation = false;
    let hasRevealedCard = false;
    let activeClozeRequestId = 0;
    let activeClozeController = null;

    function cancelPendingClozeRequest() {
        activeClozeRequestId++;
        if (activeClozeController) {
            activeClozeController.abort();
            activeClozeController = null;
        }
        $("#vocab-refresh-btn").prop("disabled", false).text("Оновити");
    }
    let autoNextTimer = null;
    let preferredEnglishVoice = null;

    function padTwo(num) {
        return String(num).padStart(2, "0");
    }

    function isEnToUa() {
        return vocabDirection === "en-ua";
    }

    function getWordPrompt(word) {
        return isEnToUa() ? word.en : word.ua;
    }

    function getWordTarget(word) {
        return isEnToUa() ? word.ua : word.en;
    }

    function normalizeVocabText(text) {
        return String(text || "")
            .replace(/[’`]/g, "'")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " ");
    }

    function doesVocabAnswerMatch(userInput, expectedRaw, allowVariants) {
        const normalizedUser = normalizeVocabText(userInput);
        const normalizedExpected = normalizeVocabText(expectedRaw);
        if (!normalizedUser || !normalizedExpected) return false;
        if (normalizedUser === normalizedExpected) return true;

        const strippedFull = normalizedExpected.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
        if (strippedFull && normalizedUser === strippedFull) return true;

        if (!allowVariants) return false;

        const parts = normalizedExpected.split(/[,;/]/);
        for (const rawPart of parts) {
            const cleanPart = rawPart.trim();
            if (cleanPart && normalizedUser === cleanPart) return true;
            const strippedPart = cleanPart.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
            if (strippedPart && normalizedUser === strippedPart) return true;
        }
        return false;
    }

    function syncVocabDirectionButtons() {
        $(".vocab-dir-btn").removeClass("active");
        $(`.vocab-dir-btn[data-vocab-dir="${vocabDirection}"]`).addClass("active");
    }

    function syncThemeButton() {
        const isDark = document.documentElement.classList.contains("dark-theme");
        const $btn = $("#theme-toggle-btn");
        $btn.html(isDark ? SUN_ICON_SVG : MOON_ICON_SVG);
        $btn.attr("title", isDark ? "Світла тема" : "Темна тема");
        $btn.attr("aria-label", isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему");
    }

    $("#theme-toggle-btn").click(function () {
        const isDark = document.documentElement.classList.toggle("dark-theme");
        localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
        syncThemeButton();
    });

    syncThemeButton();

    function selectEnglishVoice() {
        if (!("speechSynthesis" in window)) return;
        const voices = window.speechSynthesis.getVoices();
        if (!voices.length) return;

        preferredEnglishVoice =
            voices.find(v => v.lang === "en-US" && v.name.toLowerCase().includes("google")) ||
            voices.find(v => v.lang === "en-US") ||
            voices.find(v => v.lang.startsWith("en-GB")) ||
            voices.find(v => v.lang.startsWith("en")) ||
            null;
    }

    if ("speechSynthesis" in window) {
        selectEnglishVoice();
        window.speechSynthesis.onvoiceschanged = selectEnglishVoice;
    }

    function speakEnglishWord(text, $button) {
        if (!text || !("speechSynthesis" in window)) return;

        window.speechSynthesis.cancel();
        $(".speak-btn, .speak-card-btn").removeClass("speaking");

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = preferredEnglishVoice ? preferredEnglishVoice.lang : "en-US";
        utterance.rate = 0.92;

        if (preferredEnglishVoice) {
            utterance.voice = preferredEnglishVoice;
        }

        if ($button) {
            utterance.onstart = function () {
                $button.addClass("speaking");
            };
            utterance.onend = function () {
                $button.removeClass("speaking");
            };
            utterance.onerror = function () {
                $button.removeClass("speaking");
            };
        }

        window.speechSynthesis.speak(utterance);
    }

    window.TrainerSpeech = {
        speak: speakEnglishWord,
        isSupported: function () {
            return "speechSynthesis" in window;
        }
    };

    function updateCardSpeakButton(englishText) {
        const $btn = $("#speak-word-btn");
        if (englishText && "speechSynthesis" in window) {
            $btn.data("word", englishText).removeClass("hidden");
        } else {
            $btn.removeData("word").addClass("hidden").removeClass("speaking");
        }
    }

    function updateSrsUI() {
        const stats = window.TrainerSRS.getStats(fullDictionary);
        $("#mistake-bank-count").text(stats.bankCount);
        $("#srs-due-count").text(stats.dueCount);
        $("#srs-mastered-count").text(stats.masteredCount);
        $("#vocab-bank-btn").toggleClass("active", bankOnlyMode);
        $("#srs-bank-indicator").toggleClass("hidden", !bankOnlyMode);
    }

    function updateCardSrsBadge(wordEn) {
        const $badge = $("#vocab-srs-tag");
        if (!wordEn) {
            $badge.addClass("hidden").removeClass("srs-mastered srs-bank srs-learning").text("");
            return;
        }
        const info = window.TrainerSRS.getBadgeInfo(wordEn);
        $badge
            .removeClass("hidden srs-mastered srs-bank srs-learning")
            .addClass(info.cls)
            .text(info.label);
    }

    function switchMainSection(sectionName) {
        $(".main-nav-btn").removeClass("active");
        const $activeTab = $(`.main-nav-btn[data-section="${sectionName}"]`).addClass("active");
        if ($activeTab.length && typeof $activeTab[0].scrollIntoView === "function") {
            $activeTab[0].scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
        }

        $("#section-vocab, #section-grammar, #section-theory").addClass("hidden");
        $("#app-container").toggleClass("wide-container", sectionName === "theory");

        if (sectionName === "vocab") {
            $("#section-vocab").removeClass("hidden");
        } else if (sectionName === "theory") {
            $("#section-theory").removeClass("hidden");
        } else {
            $("#section-grammar").removeClass("hidden");
        }

        $(document).trigger("mainSectionChanged", [sectionName]);
    }

    $(".main-nav-btn").click(function () {
        switchMainSection($(this).data("section"));
    });

    $(".modal-overlay").on("click", function (event) {
        if (event.target === this) {
            if (this.id === "dictionary-modal" && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
            $(this).fadeOut(180);
        }
    });

    async function loadWordsFromSheet() {
        if (!SHEET_URL) {
            throw new Error("Не вказано посилання на таблицю");
        }

        const requestUrl = new URL(SHEET_URL);
        requestUrl.searchParams.set("t", Date.now());

        const response = await fetch(requestUrl.toString());
        if (!response.ok) {
            throw new Error("HTTP помилка: " + response.status);
        }

        const text = await response.text();
        const rows = text.split(/\r?\n/);
        const loadedWords = [];

        for (let i = 0; i < rows.length; i++) {
            const columns = rows[i].split("\t");
            const en = columns[0] ? columns[0].trim() : "";
            const ua = columns[1] ? columns[1].trim() : "";

            if (i === 0 && (en.toLowerCase() === "en" || en.toLowerCase() === "word")) {
                continue;
            }

            if (en && ua) {
                loadedWords.push({ ua, en });
            }
        }

        return loadedWords;
    }

    function shuffleArray(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function buildChoiceOptions(correctWord) {
        const correctText = getWordTarget(correctWord);
        const distractors = [];
        const usedAnswers = new Set([normalizeVocabText(correctText)]);
        const candidates = shuffleArray(fullDictionary);

        for (const item of candidates) {
            const candidateText = getWordTarget(item);
            const normalizedCandidate = normalizeVocabText(candidateText);
            if (normalizedCandidate && !usedAnswers.has(normalizedCandidate)) {
                usedAnswers.add(normalizedCandidate);
                distractors.push(candidateText);
            }
            if (distractors.length === CHOICE_COUNT - 1) {
                break;
            }
        }

        return shuffleArray([correctText, ...distractors]);
    }

    function updateVocabApiVisibility() {
        const isCloze = currentMode === "cloze";
        const hasKey = Boolean(window.TrainerGemini && window.TrainerGemini.hasApiKey());
        $("#vocab-api-notice").toggleClass("hidden", !isCloze || hasKey);
        $("#vocab-workspace").toggleClass("hidden", isCloze && !hasKey);
    }

    function updateModeInterface() {
        const isCloze = currentMode === "cloze";
        const isFlashcards = currentMode === "flashcards";
        const showTyping = currentMode === "typing" || (isCloze && clozeInputMode === "typing");
        const showChoice = currentMode === "choice" || (isCloze && clozeInputMode === "choice");

        $("#typing-wrapper").toggleClass("hidden", !showTyping);
        $("#choice-wrapper").toggleClass("hidden", !showChoice);
        $("#flashcard-actions").addClass("hidden");
        $("#vocab-direction-bar").toggleClass("hidden", isCloze);
        $("#cloze-submode-bar").toggleClass("hidden", !isCloze);
        $("#vocab-cloze-feedback").addClass("hidden");
        syncVocabDirectionButtons();

        $("#word-card").toggleClass("vocab-cloze-card", isCloze);
        $("#vocab-card-body")
            .toggleClass("card-body-left", isCloze)
            .toggleClass("card-body-center", !isCloze);
        $("#current-word").toggleClass("vocab-cloze-text", isCloze);

        $("#prev-btn, #next-btn").toggleClass("hidden", isFlashcards);
        $("#correct-label").text(isFlashcards ? "Вивчено" : "Вірно");
        $("#wrong-label").text(isFlashcards ? "Повторень" : "Невірно");

        let inputPlaceholder = "Введіть переклад англійською...";
        if (isCloze) {
            inputPlaceholder = "Впишіть пропущене слово англійською...";
        } else if (isEnToUa()) {
            inputPlaceholder = "Введіть переклад українською...";
        }
        $("#translation-input").attr("placeholder", inputPlaceholder);

        const dirTag = isEnToUa() ? "EN→UA" : "UA→EN";
        const modeLabels = {
            typing: "VOCAB · TYPING · " + dirTag,
            choice: "VOCAB · 4 CHOICE · " + dirTag,
            flashcards: "VOCAB · FLASHCARDS · " + dirTag,
            cloze: clozeInputMode === "choice" ? "VOCAB · CLOZE 4 CHOICE" : "VOCAB · CLOZE TYPING"
        };
        $("#vocab-mode-tag").text(modeLabels[currentMode] || "VOCAB");
        updateVocabApiVisibility();
    }

    function buildClozePrompt(words) {
        const wordLines = words.map(w => `- ${w.en} (${w.ua})`).join("\n");
        const extraPool = shuffleArray(fullDictionary)
            .filter(w => !words.some(t => t.en.toLowerCase() === w.en.toLowerCase()))
            .slice(0, 20)
            .map(w => w.en)
            .join(", ");

        return [
            "You are an expert English vocabulary teacher for Ukrainian-speaking students.",
            "Create exactly ONE natural, modern English fill-in-the-blank (Cloze) sentence for EACH target word below so the student learns real collocations and context:",
            wordLines,
            extraPool ? "Optional distractor pool from the student's dictionary: " + extraPool : "",
            "Requirements for each item:",
            "1. 'targetEn': the EXACT base English word from the target list above (unchanged).",
            "2. 'sentence': a clear, natural English sentence with exactly ONE blank written as ___ where the target word (or its natural inflected form) belongs. Do NOT reveal the English word in the sentence.",
            "3. 'answer': the exact English word or phrase that fills the blank (inflected naturally for the sentence if needed, e.g. past tense or plural).",
            "4. 'options': an array of exactly 4 distinct English words/phrases in the same grammatical form/part of speech, including the exact 'answer' and 3 plausible distractors (prefer words from the target list or distractor pool when they fit grammatically).",
            "5. 'translation': natural Ukrainian translation of the completed sentence.",
            "6. 'collocation': short useful note in Ukrainian highlighting the key collocation, preposition, or usage nuance (e.g. 'Словосполучення: rely on — покладатися на').",
            "Return ONLY a valid JSON array of " + words.length + " objects."
        ].join("\n");
    }

    async function startClozeSession(customWords) {
        clearTimeout(autoNextTimer);
        cancelPendingClozeRequest();
        updateModeInterface();
        updateSrsUI();

        if (!window.TrainerGemini || !window.TrainerGemini.hasApiKey()) {
            updateVocabApiVisibility();
            return;
        }

        let sourceWords = Array.isArray(customWords) && customWords.length > 0
            ? customWords.slice(0, CLOZE_BATCH_SIZE)
            : window.TrainerSRS.selectRoundWords(fullDictionary, CLOZE_BATCH_SIZE, bankOnlyMode);

        if (sourceWords.length === 0) {
            if (bankOnlyMode) {
                bankOnlyMode = false;
                updateSrsUI();
                $("#validation-error").text("Банк помилок порожній — чудовий результат!");
                sourceWords = window.TrainerSRS.selectRoundWords(fullDictionary, CLOZE_BATCH_SIZE, false);
            }
            if (sourceWords.length === 0) {
                $("#current-word").text("Немає слів для контексту");
                return;
            }
        }

        const requestId = activeClozeRequestId;
        const controller = new AbortController();
        activeClozeController = controller;

        clozeQuestions = [];
        testWords = [];
        cardStates = [];
        userAnswers = [];
        currentIndex = 0;
        correctCount = 0;
        wrongCount = 0;
        $("#correct-count").text(0);
        $("#wrong-count").text(0);
        $("#step-counter").text("00 / 00");

        $("#vocab-refresh-btn").prop("disabled", true).text("Генерація...");
        $("#validation-error").text("");
        $("#vocab-cloze-feedback").addClass("hidden");
        $("#word-card").removeClass("card-correct card-wrong card-flipped");
        $("#card-subword").text("").addClass("hidden");
        $("#current-word").text("Gemini генерує речення з вашими словами...");
        $("#card-hint").text("Зачекайте кілька секунд");
        $("#choice-wrapper").empty();
        $("#translation-input").val("").prop("disabled", true);
        updateCardSpeakButton("");
        updateCardSrsBadge("");

        try {
            const promptText = buildClozePrompt(sourceWords);
            const rawItems = await window.TrainerGemini.requestJson(promptText, CLOZE_SCHEMA, {
                signal: controller.signal
            });
            if (requestId !== activeClozeRequestId || currentMode !== "cloze") {
                return;
            }

            const wordLookup = new Map(sourceWords.map(w => [w.en.toLowerCase(), w]));
            const built = [];

            for (const item of rawItems) {
                if (!item || !item.sentence || !item.answer || !Array.isArray(item.options)) {
                    continue;
                }

                const cleanAnswer = String(item.answer).trim();
                const targetKey = String(item.targetEn || cleanAnswer).trim().toLowerCase();
                const matchedWord = wordLookup.get(targetKey) ||
                    sourceWords.find(w => cleanAnswer.toLowerCase().includes(w.en.toLowerCase())) ||
                    { en: String(item.targetEn || cleanAnswer).trim(), ua: "" };

                const optSet = new Set(item.options.map(o => String(o).trim()).filter(Boolean));
                optSet.add(cleanAnswer);
                let finalOptions = shuffleArray(Array.from(optSet)).slice(0, CHOICE_COUNT);
                if (!finalOptions.includes(cleanAnswer)) {
                    finalOptions[0] = cleanAnswer;
                }
                finalOptions = shuffleArray(finalOptions);

                built.push({
                    en: matchedWord.en,
                    ua: matchedWord.ua,
                    sentence: String(item.sentence).trim(),
                    answer: cleanAnswer,
                    options: finalOptions,
                    translation: String(item.translation || "").trim(),
                    collocation: String(item.collocation || "").trim()
                });
            }

            if (built.length === 0) {
                throw new Error("Не вдалося згенерувати контекстні речення. Спробуйте ще раз.");
            }

            if (requestId !== activeClozeRequestId || currentMode !== "cloze") {
                return;
            }

            clozeQuestions = built;
            testWords = built.map(b => ({ en: b.en, ua: b.ua }));
            currentTestSize = built.length;
            currentIndex = 0;
            correctCount = 0;
            wrongCount = 0;
            cardStates = new Array(currentTestSize).fill(null);
            userAnswers = new Array(currentTestSize).fill("");

            $("#correct-count").text(0);
            $("#wrong-count").text(0);
            $("#result-modal").fadeOut(180);
            showWord();
        } catch (error) {
            if ((error && error.name === "AbortError") || requestId !== activeClozeRequestId) {
                return;
            }
            $("#current-word").text("Не вдалося створити контекстний тест");
            $("#card-hint").text("Перевірте API-ключ або спробуйте ще раз");
            $("#validation-error").text(error.message);
        } finally {
            if (requestId === activeClozeRequestId) {
                activeClozeController = null;
                $("#vocab-refresh-btn").prop("disabled", false).text("Оновити");
            }
        }
    }

    async function startGame(shouldReloadSheet = true, customClozeWords = null) {
        clearTimeout(autoNextTimer);
        cancelPendingClozeRequest();
        updateModeInterface();
        updateCardSpeakButton("");

        if (shouldReloadSheet || fullDictionary.length === 0) {
            $("#current-word").text("Завантаження...");
            $("#card-subword").text("").addClass("hidden");
            $("#validation-error").text("");
            $("#translation-input").prop("disabled", true);
            $("#choice-wrapper").empty();

            try {
                fullDictionary = await loadWordsFromSheet();
            } catch (error) {
                $("#current-word").text("Помилка завантаження");
                $("#validation-error").text(error.message);
                return;
            }
        }

        $("#total-dict-count").text(fullDictionary.length);
        updateSrsUI();

        if (fullDictionary.length === 0) {
            $("#current-word").text("Таблиця порожня");
            $("#validation-error").text("Перевірте, чи заповнені стовпці A і B");
            return;
        }

        if (currentMode === "cloze") {
            await startClozeSession(customClozeWords);
            return;
        }

        let selectedWords = window.TrainerSRS.selectRoundWords(fullDictionary, TEST_SIZE, bankOnlyMode);
        if (bankOnlyMode && selectedWords.length === 0) {
            bankOnlyMode = false;
            updateSrsUI();
            selectedWords = window.TrainerSRS.selectRoundWords(fullDictionary, TEST_SIZE, false);
            $("#validation-error").text("Банк помилок порожній — повернуто звичайний SRS-режим");
        }

        currentTestSize = selectedWords.length;
        currentIndex = 0;
        correctCount = 0;
        wrongCount = 0;
        cardStates = new Array(currentTestSize).fill(null);
        userAnswers = new Array(currentTestSize).fill("");
        testWords = selectedWords;
        choiceOptions = testWords.map(word => buildChoiceOptions(word));
        flashcardQueue = [...testWords];
        flashcardRepeats = new Map();

        $("#correct-count").text(correctCount);
        $("#wrong-count").text(wrongCount);
        $("#result-modal").fadeOut(180);
        showWord();
    }

    function getCompletedClozeSentence(item) {
        return item.sentence.replace(/_{2,}/g, item.answer);
    }

    function renderClozeFeedback(item, isCorrect) {
        const $box = $("#vocab-cloze-feedback");
        $box.removeClass("hidden feedback-correct feedback-wrong");
        $box.addClass(isCorrect ? "feedback-correct" : "feedback-wrong");

        const statusText = isCorrect
            ? "ВІРНО · " + item.answer
            : "ПРАВИЛЬНА ВІДПОВІДЬ · " + item.answer;

        $("#vocab-cloze-status").text(statusText);
        $("#vocab-cloze-translation").text(item.translation ? "Переклад: " + item.translation : "");
        $("#vocab-cloze-collocation").text(item.collocation || "");
    }

    function renderChoiceButtons() {
        const $choiceWrapper = $("#choice-wrapper");
        $choiceWrapper.empty();

        const isCloze = currentMode === "cloze";
        const currentItem = isCloze ? clozeQuestions[currentIndex] : testWords[currentIndex];
        if (!currentItem) return;

        const correctText = isCloze ? currentItem.answer : getWordTarget(currentItem);
        const options = isCloze ? currentItem.options : choiceOptions[currentIndex];
        const isAnswered = cardStates[currentIndex] !== null;
        const selectedAnswer = userAnswers[currentIndex];

        options.forEach((option, idx) => {
            const $button = $("<button>").attr("type", "button").addClass("choice-btn");
            $button.append($("<span>").addClass("choice-key").text(padTwo(idx + 1)));
            $button.append($("<span>").addClass("choice-text").text(option));

            if (isAnswered) {
                $button.prop("disabled", true);
                if (normalizeVocabText(option) === normalizeVocabText(correctText)) {
                    $button.addClass("choice-correct");
                } else if (option === selectedAnswer) {
                    $button.addClass("choice-wrong");
                }
            } else {
                $button.on("click", function () {
                    handleChoiceSelection(option);
                });
            }

            $choiceWrapper.append($button);
        });
    }

    function finalizeVocabAnswer(isCorrect, rawAnswer, srsWordEn, speakText) {
        userAnswers[currentIndex] = rawAnswer;
        cardStates[currentIndex] = isCorrect;

        if (isCorrect) {
            correctCount++;
            $("#correct-count").text(correctCount);
            $("#word-card").addClass("card-correct");
        } else {
            wrongCount++;
            $("#wrong-count").text(wrongCount);
            $("#word-card").addClass("card-wrong");
        }

        window.TrainerSRS.recordResult(srsWordEn, isCorrect);
        window.TrainerAnalytics.recordAnswer({ category: "vocab", isCorrect: isCorrect });
        updateSrsUI();
        updateCardSrsBadge(srsWordEn);
        updateCardSpeakButton(speakText);
    }

    function handleChoiceSelection(selectedOption) {
        if (cardStates[currentIndex] !== null) return;

        clearTimeout(autoNextTimer);
        const isCloze = currentMode === "cloze";

        if (isCloze) {
            const item = clozeQuestions[currentIndex];
            const isCorrect = selectedOption.toLowerCase() === item.answer.toLowerCase();
            finalizeVocabAnswer(isCorrect, selectedOption, item.en, getCompletedClozeSentence(item));
            renderChoiceButtons();
            renderClozeFeedback(item, isCorrect);

            if (!cardStates.includes(null)) {
                autoNextTimer = setTimeout(showResults, 1200);
            }
            return;
        }

        const currentWord = testWords[currentIndex];
        const expectedText = getWordTarget(currentWord);
        const isCorrect = normalizeVocabText(selectedOption) === normalizeVocabText(expectedText);

        if (!isCorrect) {
            $("#validation-error").text("Правильно: " + expectedText);
        }
        finalizeVocabAnswer(isCorrect, selectedOption, currentWord.en, currentWord.en);
        renderChoiceButtons();

        autoNextTimer = setTimeout(function () {
            if (!cardStates.includes(null)) {
                showResults();
            } else if (currentIndex < currentTestSize - 1) {
                currentIndex++;
                showWord();
            }
        }, 900);
    }

    function showWord() {
        $("#validation-error").text("");
        $("#word-card").removeClass("card-correct card-wrong card-flipped");
        $("#card-subword").text("").addClass("hidden");
        $("#vocab-cloze-feedback").addClass("hidden");

        if (currentMode === "cloze") {
            if (clozeQuestions.length === 0) {
                $("#current-word").text("Натисніть «Оновити», щоб згенерувати речення");
                $("#card-hint").text("Gemini підбере контекст під ваші SRS-слова");
                $("#step-counter").text("00 / 00");
                $("#choice-wrapper").empty();
                $("#translation-input").val("").prop("disabled", true);
                updateCardSpeakButton("");
                updateCardSrsBadge("");
                return;
            }

            const item = clozeQuestions[currentIndex];
            const isAnswered = cardStates[currentIndex] !== null;

            if (item.ua) {
                $("#card-subword").text("Підказка: " + item.ua).removeClass("hidden");
            }
            $("#current-word").text(item.sentence);
            $("#step-counter").text(padTwo(currentIndex + 1) + " / " + padTwo(currentTestSize));
            updateCardSrsBadge(item.en);
            updateCardSpeakButton(isAnswered ? getCompletedClozeSentence(item) : "");

            if (clozeInputMode === "choice") {
                $("#card-hint").text("Оберіть слово для пропуску (клавіші 1–4)");
                renderChoiceButtons();
            } else {
                $("#card-hint").text("Впишіть пропущене слово і натисніть Enter");
                if (!isAnswered) {
                    $("#translation-input").val("").prop("disabled", false).focus();
                } else {
                    $("#translation-input").val(userAnswers[currentIndex]).prop("disabled", true);
                }
            }

            if (isAnswered) {
                $("#word-card").addClass(cardStates[currentIndex] ? "card-correct" : "card-wrong");
                renderClozeFeedback(item, cardStates[currentIndex]);
            }
            return;
        }

        if (currentMode === "flashcards") {
            const currentWord = flashcardQueue[0];
            if (!currentWord) return;
            isShowingTranslation = false;
            hasRevealedCard = false;

            $("#current-word").text(getWordPrompt(currentWord));
            $("#card-hint").text("Натисніть на картку або Space, щоб побачити переклад");
            $("#step-counter").text(`${padTwo(correctCount)} / ${padTwo(currentTestSize)} · LEFT ${padTwo(flashcardQueue.length)}`);
            $("#flashcard-actions").addClass("hidden");
            updateCardSpeakButton(isEnToUa() ? currentWord.en : "");
            updateCardSrsBadge(currentWord.en);
            return;
        }

        const currentWord = testWords[currentIndex];
        if (!currentWord) return;
        const isAnswered = cardStates[currentIndex] !== null;
        const expectedText = getWordTarget(currentWord);

        $("#current-word").text(getWordPrompt(currentWord));
        $("#step-counter").text(padTwo(currentIndex + 1) + " / " + padTwo(currentTestSize));
        updateCardSpeakButton((isAnswered || isEnToUa()) ? currentWord.en : "");
        updateCardSrsBadge(currentWord.en);

        if (currentMode === "typing") {
            $("#card-hint").text("Натисніть на картку або Enter для перевірки");
            if (!isAnswered) {
                $("#translation-input").val("").prop("disabled", false).focus();
            } else {
                $("#translation-input").val(userAnswers[currentIndex]).prop("disabled", true);
                if (cardStates[currentIndex] === true) {
                    $("#word-card").addClass("card-correct");
                } else {
                    $("#word-card").addClass("card-wrong");
                    $("#validation-error").text("Правильно: " + expectedText);
                }
            }
            return;
        }

        if (currentMode === "choice") {
            $("#card-hint").text("Оберіть правильний переклад нижче (клавіші 1–4)");
            if (cardStates[currentIndex] === true) {
                $("#word-card").addClass("card-correct");
            } else if (cardStates[currentIndex] === false) {
                $("#word-card").addClass("card-wrong");
                $("#validation-error").text("Правильно: " + expectedText);
            }
            renderChoiceButtons();
        }
    }

    function toggleFlashcard() {
        if (flashcardQueue.length === 0) return;

        const currentWord = flashcardQueue[0];
        isShowingTranslation = !isShowingTranslation;

        if (isShowingTranslation) {
            hasRevealedCard = true;
            $("#word-card").addClass("card-flipped");
            $("#card-subword").text(getWordPrompt(currentWord)).removeClass("hidden");
            $("#current-word").text(getWordTarget(currentWord));
            $("#card-hint").text(isEnToUa()
                ? "Натисніть ще раз, щоб повернути англійське слово"
                : "Натисніть ще раз, щоб повернути українське слово");
            $("#flashcard-actions").removeClass("hidden");
            updateCardSpeakButton(currentWord.en);
        } else {
            $("#word-card").removeClass("card-flipped");
            $("#card-subword").text("").addClass("hidden");
            $("#current-word").text(getWordPrompt(currentWord));
            $("#card-hint").text("Натисніть на картку або Space, щоб побачити переклад");
            updateCardSpeakButton(isEnToUa() ? currentWord.en : "");
        }
    }

    function submitTypingAnswer() {
        const isClozeTyping = currentMode === "cloze" && clozeInputMode === "typing";
        if (currentMode !== "typing" && !isClozeTyping) return;
        if (cardStates[currentIndex] !== null) return;

        const rawInput = $("#translation-input").val().trim().replace(/\s+/g, " ");
        const expectUk = !isClozeTyping && isEnToUa();

        if (rawInput === "") {
            $("#validation-error").text(expectUk ? "Введіть переклад українською!" : "Введіть відповідь англійською!");
            return;
        }

        if (expectUk) {
            if (!/[а-яА-ЯіїєґІЇЄҐ]/.test(rawInput)) {
                $("#validation-error").text("Введіть переклад українською!");
                return;
            }
        } else {
            const englishRegex = /^[a-zA-Z\s'’-]+$/;
            if (!englishRegex.test(rawInput)) {
                $("#validation-error").text("Тільки англійські літери!");
                return;
            }
        }

        const answer = normalizeVocabText(rawInput);

        clearTimeout(autoNextTimer);
        $("#translation-input").prop("disabled", true);
        $("#validation-error").text("");

        if (isClozeTyping) {
            const item = clozeQuestions[currentIndex];
            const isCorrect = doesVocabAnswerMatch(answer, item.answer, false);
            finalizeVocabAnswer(isCorrect, rawInput, item.en, getCompletedClozeSentence(item));
            renderClozeFeedback(item, isCorrect);

            if (!cardStates.includes(null)) {
                autoNextTimer = setTimeout(showResults, 1200);
            }
            return;
        }

        if (testWords.length === 0) return;
        const currentWord = testWords[currentIndex];
        const expectedText = getWordTarget(currentWord);
        const isCorrect = doesVocabAnswerMatch(answer, expectedText, true);

        if (!isCorrect) {
            $("#validation-error").text("Правильно: " + expectedText);
        }
        finalizeVocabAnswer(isCorrect, rawInput, currentWord.en, currentWord.en);

        autoNextTimer = setTimeout(function () {
            if (!cardStates.includes(null)) {
                showResults();
            } else if (currentIndex < currentTestSize - 1) {
                currentIndex++;
                showWord();
            }
        }, 900);
    }

    $("#speak-word-btn").click(function (e) {
        e.stopPropagation();
        const wordToSpeak = $(this).data("word");
        speakEnglishWord(wordToSpeak, $(this));
    });

    $("#word-card").click(function () {
        if (currentMode === "flashcards") {
            toggleFlashcard();
            return;
        }
        if (currentMode === "typing") {
            submitTypingAnswer();
        }
    });

    $("#know-card-btn").click(function () {
        if (currentMode !== "flashcards" || !hasRevealedCard || flashcardQueue.length === 0) return;

        const learnedWord = flashcardQueue.shift();
        correctCount++;
        $("#correct-count").text(correctCount);
        window.TrainerSRS.recordResult(learnedWord.en, true);
        window.TrainerAnalytics.recordAnswer({ category: "vocab", isCorrect: true });
        updateSrsUI();

        if (flashcardQueue.length === 0) {
            showResults();
        } else {
            showWord();
        }
    });

    $("#repeat-card-btn").click(function () {
        if (currentMode !== "flashcards" || !hasRevealedCard || flashcardQueue.length === 0) return;

        const repeatedWord = flashcardQueue.shift();
        flashcardQueue.push(repeatedWord);
        wrongCount++;
        $("#wrong-count").text(wrongCount);
        window.TrainerSRS.recordResult(repeatedWord.en, false);
        window.TrainerAnalytics.recordAnswer({ category: "vocab", isCorrect: false });
        updateSrsUI();

        const existingRepeat = flashcardRepeats.get(repeatedWord.en);
        if (existingRepeat) {
            existingRepeat.count++;
        } else {
            flashcardRepeats.set(repeatedWord.en, {
                ua: repeatedWord.ua,
                en: repeatedWord.en,
                count: 1
            });
        }

        showWord();
        if (flashcardQueue.length === 1) {
            $("#validation-error").text("Це останнє слово в черзі — спробуйте згадати його ще раз");
        }
    });

    $(".mode-btn").click(function () {
        const selectedMode = $(this).data("mode");
        if (selectedMode === currentMode) return;

        currentMode = selectedMode;
        $(".mode-btn").removeClass("active");
        $(this).addClass("active");
        startGame(false);
    });

    $("#cloze-submode-bar .cloze-submode-btn").click(function () {
        const nextInput = $(this).data("cloze-input");
        if (!nextInput || nextInput === clozeInputMode) return;

        clozeInputMode = nextInput;
        $("#cloze-submode-bar .cloze-submode-btn").removeClass("active");
        $(this).addClass("active");
        updateModeInterface();
        if (!activeClozeController) {
            showWord();
        }
    });

    $(".vocab-dir-btn").click(function () {
        const nextDir = $(this).data("vocab-dir");
        if (!nextDir || nextDir === vocabDirection) return;

        vocabDirection = nextDir;
        localStorage.setItem(VOCAB_DIR_STORAGE_KEY, vocabDirection);
        syncVocabDirectionButtons();
        startGame(false);
    });

    $("#vocab-bank-btn").click(function () {
        const stats = window.TrainerSRS.getStats(fullDictionary);
        if (!bankOnlyMode && stats.bankCount === 0) {
            $("#validation-error").text("Банк помилок порожній — чудовий результат!");
            return;
        }
        bankOnlyMode = !bankOnlyMode;
        updateSrsUI();
        startGame(false);
    });

    $("#vocab-refresh-btn").click(function () {
        startGame(currentMode !== "cloze");
    });

    $("#vocab-open-settings-btn").click(function () {
        $("#open-settings-btn").click();
    });

    $(document).on("geminiSettingsUpdated", function () {
        updateVocabApiVisibility();
        if (currentMode === "cloze" && window.TrainerGemini && window.TrainerGemini.hasApiKey() && clozeQuestions.length === 0) {
            startClozeSession();
        }
    });

    $("#translation-input").on("keydown", function (e) {
        if (e.key === "Enter" && (currentMode === "typing" || (currentMode === "cloze" && clozeInputMode === "typing"))) {
            submitTypingAnswer();
        }
    });

    $("#next-btn").click(function () {
        if (currentMode !== "flashcards" && currentIndex < currentTestSize - 1) {
            clearTimeout(autoNextTimer);
            currentIndex++;
            showWord();
        }
    });

    $("#prev-btn").click(function () {
        if (currentMode !== "flashcards" && currentIndex > 0) {
            clearTimeout(autoNextTimer);
            currentIndex--;
            showWord();
        }
    });

    $(document).on("keydown", function (e) {
        if ($("#section-vocab").hasClass("hidden") || testWords.length === 0) return;
        if ($(".modal-overlay:visible").length > 0) return;

        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") return;

        if (currentMode === "flashcards") {
            if (e.code === "Space") {
                e.preventDefault();
                toggleFlashcard();
            }
            return;
        }

        if (e.key === "ArrowRight" && currentIndex < currentTestSize - 1) {
            clearTimeout(autoNextTimer);
            currentIndex++;
            showWord();
        } else if (e.key === "ArrowLeft" && currentIndex > 0) {
            clearTimeout(autoNextTimer);
            currentIndex--;
            showWord();
        } else if (
            (currentMode === "choice" || (currentMode === "cloze" && clozeInputMode === "choice")) &&
            ["1", "2", "3", "4"].includes(e.key) &&
            cardStates[currentIndex] === null
        ) {
            const idx = Number(e.key) - 1;
            const opts = currentMode === "cloze"
                ? (clozeQuestions[currentIndex] && clozeQuestions[currentIndex].options)
                : choiceOptions[currentIndex];
            if (opts && opts[idx] !== undefined) {
                handleChoiceSelection(opts[idx]);
            }
        }
    });

    function updateResultModalActionButtons() {
        const stats = window.TrainerSRS.getStats(fullDictionary);
        const $bankBtn = $("#practice-bank-btn");
        if (stats.bankCount > 0) {
            $bankBtn.text(`Добити банк помилок (${stats.bankCount})`).removeClass("hidden");
        } else {
            $bankBtn.addClass("hidden");
        }

        const $clozeBtn = $("#practice-cloze-btn");
        $clozeBtn.toggleClass("hidden", currentMode === "cloze" || testWords.length === 0);
    }

    function showResults() {
        const $mistakesList = $("#mistakes-list");
        const $mistakesWrapper = $("#mistakes-wrapper");
        $mistakesList.empty();
        $("#result-modal .no-mistakes").remove();
        updateResultModalActionButtons();

        if (currentMode === "flashcards") {
            $("#modal-score").text(`Вивчено всі ${currentTestSize} слів (повторень: ${wrongCount})`);

            if (wrongCount === 0) {
                $("#modal-level").text("Ідеально! Усі слова з першого разу").css("color", "var(--ok)");
            } else if (wrongCount <= 5) {
                $("#modal-level").text("Чудовий результат!").css("color", "var(--accent)");
            } else {
                $("#modal-level").text("Сесію завершено! Варто закріпити слова").css("color", "var(--warn)");
            }

            if (flashcardRepeats.size > 0) {
                $("#mistakes-title").text("Слова, які поверталися на повтор");
                flashcardRepeats.forEach(item => {
                    const $row = $("<div>").addClass("mistake-item");
                    $row.append($("<span>").addClass("mistake-ua").text(getWordPrompt(item)));
                    $row.append($("<span>").addClass("mistake-repeat").text(`Повторень: ${item.count}`));
                    $row.append($("<span>").addClass("mistake-correct").text("→ " + getWordTarget(item)));
                    $mistakesList.append($row);
                });
                $mistakesWrapper.show();
            } else {
                $mistakesWrapper.hide();
                $("<div class='no-mistakes'>Жодного повторення! Відмінна пам'ять!</div>").insertBefore("#restart-btn");
            }

            $("#result-modal").css("display", "flex").hide().fadeIn(220);
            return;
        }

        const percentage = Math.round((correctCount / currentTestSize) * 100);
        $("#modal-score").text(`Вірно: ${correctCount} з ${currentTestSize} (${percentage}%)`);

        if (percentage >= 85) {
            $("#modal-level").text("Рівень: Advanced (Відмінно!)").css("color", "var(--ok)");
        } else if (percentage >= 65) {
            $("#modal-level").text("Рівень: Intermediate (Добре)").css("color", "var(--accent)");
        } else if (percentage >= 45) {
            $("#modal-level").text("Рівень: Elementary (Задовільно)").css("color", "var(--warn)");
        } else {
            $("#modal-level").text("Рівень: Beginner (Варто повторити слова)").css("color", "var(--bad)");
        }

        $("#mistakes-title").text("Робота над помилками");
        let hasMistakes = false;
        for (let i = 0; i < currentTestSize; i++) {
            if (cardStates[i] === false) {
                hasMistakes = true;
                const $row = $("<div>").addClass("mistake-item");
                if (currentMode === "cloze" && clozeQuestions[i]) {
                    const q = clozeQuestions[i];
                    $row.append($("<span>").addClass("mistake-ua").text(q.sentence));
                    $row.append($("<span>").addClass("mistake-user").text(userAnswers[i]));
                    $row.append($("<span>").addClass("mistake-correct").text("→ " + q.answer));
                    if (q.collocation) {
                        $row.append($("<span>").addClass("mistake-note").text(q.collocation));
                    }
                } else {
                    $row.append($("<span>").addClass("mistake-ua").text(getWordPrompt(testWords[i])));
                    $row.append($("<span>").addClass("mistake-user").text(userAnswers[i]));
                    $row.append($("<span>").addClass("mistake-correct").text("→ " + getWordTarget(testWords[i])));
                }
                $mistakesList.append($row);
            }
        }

        if (hasMistakes) {
            $mistakesWrapper.show();
        } else {
            $mistakesWrapper.hide();
            $("<div class='no-mistakes'>Жодної помилки! Ідеальний результат!</div>").insertBefore("#restart-btn");
        }

        $("#result-modal").css("display", "flex").hide().fadeIn(220);
    }

    function renderDictionary(filterText = "") {
        const $list = $("#dictionary-list");
        $list.empty();
        const query = filterText.trim().toLowerCase();

        const sortedDict = [...fullDictionary].sort((a, b) => a.en.localeCompare(b.en));

        sortedDict.forEach(item => {
            if (item.en.toLowerCase().includes(query) || item.ua.toLowerCase().includes(query)) {
                const $row = $("<div>").addClass("dict-row");
                const $left = $("<div>").addClass("dict-left");

                if ("speechSynthesis" in window) {
                    const $speakBtn = $("<button>")
                        .attr({
                            type: "button",
                            "aria-label": "Прослухати " + item.en,
                            title: "Прослухати вимову"
                        })
                        .addClass("speak-btn")
                        .html(SPEAKER_ICON_SVG)
                        .on("click", function () {
                            speakEnglishWord(item.en, $(this));
                        });
                    $left.append($speakBtn);
                }

                const badge = window.TrainerSRS.getBadgeInfo(item.en);
                $left.append($("<span>").addClass("dict-srs-pill " + badge.cls).text(badge.shortLabel));
                $left.append($("<span>").addClass("dict-en").text(item.en));
                $row.append($left);
                $row.append($("<span>").addClass("dict-ua").text(item.ua));
                $list.append($row);
            }
        });
    }

    $("#open-dict-btn").click(function () {
        $("#dict-search").val("");
        renderDictionary();
        $("#dictionary-modal").css("display", "flex").hide().fadeIn(180);
    });

    $("#close-dict-btn").click(function () {
        if ("speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
        $("#dictionary-modal").fadeOut(180);
    });

    $("#dict-search").on("input", function () {
        renderDictionary($(this).val());
    });

    $("#restart-btn").click(function () {
        startGame(currentMode !== "cloze");
    });

    $("#practice-bank-btn").click(function () {
        $("#result-modal").fadeOut(180);
        bankOnlyMode = true;
        updateSrsUI();
        startGame(false);
    });

    $("#practice-cloze-btn").click(function () {
        const prioritized = [];
        const rest = [];
        for (let i = 0; i < testWords.length; i++) {
            const w = testWords[i];
            const wasMissed = cardStates[i] === false || flashcardRepeats.has(w.en);
            if (wasMissed) {
                prioritized.push(w);
            } else {
                rest.push(w);
            }
        }
        const chosenForCloze = [...prioritized, ...rest].slice(0, CLOZE_BATCH_SIZE);

        $("#result-modal").fadeOut(180);
        currentMode = "cloze";
        $(".mode-btn").removeClass("active");
        $('.mode-btn[data-mode="cloze"]').addClass("active");
        startGame(false, chosenForCloze);
    });

    window.TrainerAnalytics.initUI();
    await startGame(true);
});
