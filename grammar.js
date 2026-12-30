const API_HOST = "generativelanguage" + ".googleapis.com";
const STORAGE_API_KEY = "englishTrainerGeminiKey";
const STORAGE_MODEL_KEY = "englishTrainerGeminiModel";
const STORAGE_MODELS_CACHE_KEY = "englishTrainerGeminiModelsCache";
const STORAGE_SEEN_KEY = "englishTrainerSeenSentences";
const STORAGE_GRAMMAR_DIR_KEY = "englishTrainerGrammarDirection";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const GRAMMAR_BATCH_SIZE = 10;
const TRANSLATION_BATCH_SIZE = 8;
const MAX_SEEN_PER_BUCKET = 120;

const DEPRECATED_MODELS = new Set([
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
    "gemini-1.5-pro"
]);

const FALLBACK_MODELS = [
    { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (рекомендовано)" },
    { id: "gemini-3.8-flash", label: "gemini-3.8-flash" },
    { id: "gemini-4-hydrogen", label: "gemini-4-hydrogen" }
];

const CONTEXT_THEMES = [
    "software engineering", "healthcare", "environmental protection", "aviation",
    "modern architecture", "culinary arts", "international sports", "cinema production",
    "space exploration", "world history", "personal finance", "global logistics",
    "university life", "investigative journalism", "everyday travel", "robotics",
    "marine biology", "music festivals", "sustainable farming", "archaeology",
    "urban transport", "renewable energy", "cybersecurity", "literature"
];

const GRAMMAR_LIST_SCHEMA = {
    type: "ARRAY",
    items: {
        type: "OBJECT",
        properties: {
            sentence: { type: "STRING" },
            answer: { type: "STRING" },
            options: {
                type: "ARRAY",
                items: { type: "STRING" }
            },
            tag: { type: "STRING" },
            translation: { type: "STRING" },
            explanation: { type: "STRING" }
        },
        required: ["sentence", "answer", "options", "tag", "translation", "explanation"]
    }
};

const TRANSLATION_LIST_SCHEMA = {
    type: "ARRAY",
    items: {
        type: "OBJECT",
        properties: {
            sourceSentence: { type: "STRING" },
            referenceTranslation: { type: "STRING" },
            hintWords: { type: "STRING" },
            tag: { type: "STRING" }
        },
        required: ["sourceSentence", "referenceTranslation", "hintWords", "tag"]
    }
};

const TRANSLATION_EVAL_SCHEMA = {
    type: "OBJECT",
    properties: {
        isCorrect: { type: "BOOLEAN" },
        verdict: { type: "STRING" },
        corrected: { type: "STRING" },
        naturalVersion: { type: "STRING" },
        explanation: { type: "STRING" }
    },
    required: ["isCorrect", "verdict", "corrected", "naturalVersion", "explanation"]
};

const GRAMMAR_SECTIONS = {
    tenses: {
        kicker: "MODULE 02 · TENSES",
        title: "12 Часів (Active Voice)",
        topics: [
            { value: "all12", label: "Усі 12 часів (Мікс)" },
            { value: "presentGroup", label: "Група Present (4 часи)" },
            { value: "pastGroup", label: "Група Past (4 часи)" },
            { value: "futureGroup", label: "Група Future (4 часи)" },
            { value: "Present Simple vs Present Continuous", label: "Present Simple vs Present Continuous" },
            { value: "Past Simple vs Present Perfect", label: "Past Simple vs Present Perfect" },
            { value: "Present Perfect vs Present Perfect Continuous", label: "Present Perfect vs Present Perfect Continuous" },
            { value: "Past Simple vs Past Continuous vs Past Perfect", label: "Past Simple / Continuous / Perfect" },
            { value: "Future Simple vs Future Continuous vs Future Perfect", label: "Future Simple / Continuous / Perfect" },
            { value: "Present Simple", label: "Тільки Present Simple" },
            { value: "Present Continuous", label: "Тільки Present Continuous" },
            { value: "Present Perfect", label: "Тільки Present Perfect" },
            { value: "Present Perfect Continuous", label: "Тільки Present Perfect Continuous" },
            { value: "Past Simple", label: "Тільки Past Simple" },
            { value: "Past Continuous", label: "Тільки Past Continuous" },
            { value: "Past Perfect", label: "Тільки Past Perfect" },
            { value: "Past Perfect Continuous", label: "Тільки Past Perfect Continuous" },
            { value: "Future Simple", label: "Тільки Future Simple" },
            { value: "Future Continuous", label: "Тільки Future Continuous" },
            { value: "Future Perfect", label: "Тільки Future Perfect" },
            { value: "Future Perfect Continuous", label: "Тільки Future Perfect Continuous" }
        ]
    },
    passive: {
        kicker: "MODULE 03 · PASSIVE",
        title: "Пасивний стан (Passive Voice)",
        topics: [
            { value: "main8Passive", label: "8 основних часів Passive (Мікс)" },
            { value: "activeVsPassive", label: "Active vs Passive (вибір стану)" },
            { value: "modalPassive", label: "Модальний пасив (must be / should have been)" },
            { value: "activeToPassive", label: "Перетворення Active -> Passive" },
            { value: "Present Simple Passive", label: "Present Simple Passive" },
            { value: "Present Continuous Passive", label: "Present Continuous Passive" },
            { value: "Present Perfect Passive", label: "Present Perfect Passive" },
            { value: "Past Simple Passive", label: "Past Simple Passive" },
            { value: "Past Continuous Passive", label: "Past Continuous Passive" },
            { value: "Past Perfect Passive", label: "Past Perfect Passive" },
            { value: "Future Simple Passive", label: "Future Simple Passive" },
            { value: "Future Perfect Passive", label: "Future Perfect Passive" },
            { value: "all12Passive", label: "Усі 12 форм Passive (з рідкісними)" }
        ]
    },
    conditionals: {
        kicker: "MODULE 04 · CONDITIONALS",
        title: "Умовні речення (Conditionals)",
        topics: [
            { value: "allConditionals", label: "Усі типи Conditionals (Мікс)" },
            { value: "inversionAlternatives", label: "Інверсія та альтернативи (unless / in case / Had I...)" },
            { value: "Zero Conditional", label: "Zero Conditional" },
            { value: "First Conditional", label: "First Conditional" },
            { value: "Second Conditional", label: "Second Conditional" },
            { value: "Third Conditional", label: "Third Conditional" },
            { value: "Mixed Conditionals (3+2 and 2+3)", label: "Mixed Conditionals" }
        ]
    },
    articles: {
        kicker: "MODULE 05 · ARTICLES",
        title: "Артиклі (a / an / the / -)",
        topics: [
            { value: "allArticles", label: "Усі випадки артиклів (Мікс)" },
            { value: "aVsAn", label: "a vs an (звуки та винятки)" },
            { value: "indefiniteVsDefinite", label: "a / an vs the (конкретне й загальне)" },
            { value: "zeroArticle", label: "Нульовий артикль (-) vs the" },
            { value: "geographyArticles", label: "Географічні назви" },
            { value: "fixedExpressionsArticles", label: "Сталі вирази та заклади" }
        ]
    },
    modals: {
        kicker: "MODULE 06 · MODALS",
        title: "Модальні дієслова (Modals)",
        topics: [
            { value: "allModals", label: "Усі модальні дієслова (Мікс)" },
            { value: "obligationModals", label: "Обов'язок і заборона (must / have to / mustn't)" },
            { value: "abilityPermissionModals", label: "Здатність і дозвіл (can / could / be able to / may)" },
            { value: "adviceModals", label: "Поради й очікування (should / ought to / had better)" },
            { value: "deductionPresentModals", label: "Припущення зараз (must / might / can't + V1)" },
            { value: "pastModals", label: "Модальні в минулому (must / might / should have + V3)" }
        ]
    },
    phrasals: {
        kicker: "MODULE 07 · PHRASAL VERBS",
        title: "Фразові дієслова (Phrasal Verbs)",
        topics: [
            { value: "allPhrasals", label: "Популярні фразові дієслова (Мікс B1–B2)" },
            { value: "workTechPhrasals", label: "Робота, навчання та IT" },
            { value: "dailyPhrasals", label: "Повсякденне життя та звички" },
            { value: "travelSocialPhrasals", label: "Подорожі та спілкування" },
            { value: "sameVerbPhrasals", label: "Схожі дієслова (get / take / look / put / break)" }
        ]
    }
};

const CONTRACTION_REPLACEMENTS = [
    [/\bain't\b/g, "is not"],
    [/\bwon't\b/g, "will not"],
    [/\bcan't\b/g, "cannot"],
    [/\bcan\s+not\b/g, "cannot"],
    [/\bdon't\b/g, "do not"],
    [/\bdoesn't\b/g, "does not"],
    [/\bdidn't\b/g, "did not"],
    [/\bisn't\b/g, "is not"],
    [/\baren't\b/g, "are not"],
    [/\bwasn't\b/g, "was not"],
    [/\bweren't\b/g, "were not"],
    [/\bhaven't\b/g, "have not"],
    [/\bhasn't\b/g, "has not"],
    [/\bhadn't\b/g, "had not"],
    [/\bwouldn't\b/g, "would not"],
    [/\bcouldn't\b/g, "could not"],
    [/\bshouldn't\b/g, "should not"],
    [/\bshan't\b/g, "shall not"],
    [/\bmustn't\b/g, "must not"],
    [/\bneedn't\b/g, "need not"],
    [/\bi'm\b/g, "i am"],
    [/([a-z])'re\b/g, "$1 are"],
    [/([a-z])'ve\b/g, "$1 have"],
    [/([a-z])'ll\b/g, "$1 will"],
    [/\b(i|you|he|she|we|they)'d better\b/g, "$1 had better"]
];

const ZERO_ARTICLE_ALIASES = new Set(["-", "–", "—", "no article", "zero", "zero article", "none", "nothing", "x"]);

$(document).ready(function () {
    let activeGrammarSection = "tenses";
    let grammarMode = "choice";
    let translationDirection = localStorage.getItem(STORAGE_GRAMMAR_DIR_KEY) === "en-ua" ? "en-ua" : "ua-en";
    let questions = [];
    let currentIndex = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let questionStates = [];
    let userAnswers = [];
    let evalResults = [];
    let isEvaluating = false;
    let activeBatchRequestId = 0;
    let activeBatchController = null;
    let activeEvalRequestId = 0;
    let activeEvalController = null;
    let activeWhyController = null;

    function cancelPendingGrammarRequests() {
        activeBatchRequestId++;
        if (activeBatchController) {
            activeBatchController.abort();
            activeBatchController = null;
        }
        activeEvalRequestId++;
        if (activeEvalController) {
            activeEvalController.abort();
            activeEvalController = null;
        }
        if (activeWhyController) {
            activeWhyController.abort();
            activeWhyController = null;
        }
        isEvaluating = false;
        $("#generate-grammar-btn").prop("disabled", false).text("Нові речення");
    }

    function padTwo(num) {
        return String(num).padStart(2, "0");
    }

    function isGrammarEnToUa() {
        return translationDirection === "en-ua";
    }

    function syncGrammarDirectionButtons() {
        $(".grammar-dir-btn").removeClass("active");
        $(`.grammar-dir-btn[data-grammar-dir="${translationDirection}"]`).addClass("active");
    }

    function getApiKey() {
        return (localStorage.getItem(STORAGE_API_KEY) || "").trim();
    }

    function getSelectedModel() {
        const saved = localStorage.getItem(STORAGE_MODEL_KEY);
        if (!saved || DEPRECATED_MODELS.has(saved.toLowerCase())) {
            localStorage.setItem(STORAGE_MODEL_KEY, DEFAULT_MODEL);
            return DEFAULT_MODEL;
        }
        return saved;
    }

    function getThinkingLevelForModel(modelName) {
        const lowerName = String(modelName || "").toLowerCase();
        if (/(neon|argon|carbon|pro)/.test(lowerName)) {
            return "low";
        }
        return "minimal";
    }

    function buildGenerationConfig(thinkingLevel, responseSchema, isJson, temperature) {
        const config = {
            temperature: typeof temperature === "number" ? temperature : 0.85
        };
        if (isJson) {
            config.responseMimeType = "application/json";
            if (responseSchema) {
                config.responseSchema = responseSchema;
            }
        }
        if (thinkingLevel) {
            config.thinkingConfig = {
                thinkingLevel: thinkingLevel
            };
        }
        return config;
    }

    function renderUsageStats(usageMetadata, modelName, appliedThinkingLevel) {
        if (!usageMetadata) {
            $("#grammar-usage-bar").addClass("hidden");
            return;
        }

        const inputTokens = Number(usageMetadata.promptTokenCount || 0);
        const outputTokens = Number(usageMetadata.candidatesTokenCount || 0);
        const thinkingTokens = Number(usageMetadata.thoughtsTokenCount || 0);
        const totalTokens = Number(usageMetadata.totalTokenCount || (inputTokens + outputTokens + thinkingTokens));
        const modeSuffix = appliedThinkingLevel ? " (" + appliedThinkingLevel + ")" : "";

        $("#usage-model-name").text(modelName + modeSuffix);
        $("#usage-total-tokens").text("Разом: " + totalTokens.toLocaleString("uk-UA") + " токенів");
        $("#usage-input-tokens").text(inputTokens.toLocaleString("uk-UA"));
        $("#usage-output-tokens").text(outputTokens.toLocaleString("uk-UA"));
        $("#usage-thinking-tokens").text(thinkingTokens.toLocaleString("uk-UA"));
        $("#grammar-usage-bar").removeClass("hidden");
    }

    function getCachedModels() {
        try {
            const raw = localStorage.getItem(STORAGE_MODELS_CACHE_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        } catch (error) {
            return FALLBACK_MODELS;
        }
        return FALLBACK_MODELS;
    }

    function isSupportedTextModel(model) {
        if (!model || !model.name || !Array.isArray(model.supportedGenerationMethods)) {
            return false;
        }
        if (!model.supportedGenerationMethods.includes("generateContent")) {
            return false;
        }

        const modelId = model.name.replace(/^models\//, "");
        const lowerId = modelId.toLowerCase();

        if (!lowerId.startsWith("gemini-")) {
            return false;
        }
        if (DEPRECATED_MODELS.has(lowerId)) {
            return false;
        }
        if (/gemini-(1\.|2\.0|2\.5)/.test(lowerId)) {
            return false;
        }
        if (/(embedding|imagen|veo|tts|audio|image|vision|robotics|computer-use|deep-research|live|aqa|carbon|ultra)/.test(lowerId)) {
            return false;
        }

        return true;
    }

    function getModelPriority(modelId) {
        const lowerId = modelId.toLowerCase();
        if (lowerId === DEFAULT_MODEL) return 0;
        if (lowerId.includes("hydrogen")) return 1;
        if (lowerId.includes("flash-lite")) return 2;
        if (lowerId.includes("flash")) return 3;
        return 4;
    }

    function populateModelSelect(modelList, preferredId) {
        const $select = $("#model-select");
        const targetId = preferredId || getSelectedModel();
        $select.empty();

        modelList.forEach(item => {
            $select.append($("<option>").val(item.id).text(item.label));
        });

        const hasTarget = modelList.some(item => item.id === targetId);
        if (hasTarget) {
            $select.val(targetId);
        } else if (modelList.length > 0) {
            $select.val(modelList[0].id);
        }
    }

    async function loadAvailableModels(isSilent) {
        const enteredKey = ($("#api-key-input").val() || "").trim() || getApiKey();
        if (!enteredKey) {
            if (!isSilent) {
                $("#settings-status").text("Спочатку введіть API-ключ");
            }
            return;
        }

        const $refreshBtn = $("#refresh-models-btn");
        $refreshBtn.prop("disabled", true).text("Оновлення...");

        try {
            const modelsEndpoint = ["https:", "", API_HOST, "v1beta", "models"].join("/") + "?pageSize=100";
            const response = await fetch(modelsEndpoint, {
                method: "GET",
                headers: {
                    "x-goog-api-key": enteredKey
                }
            });

            const rawText = await response.text();
            const payload = JSON.parse(rawText);

            if (!response.ok) {
                const message = payload && payload.error && payload.error.message
                    ? payload.error.message
                    : "Помилка завантаження моделей (" + response.status + ")";
                throw new Error(message);
            }

            const rawModels = Array.isArray(payload.models) ? payload.models : [];
            const filtered = rawModels
                .filter(isSupportedTextModel)
                .map(model => {
                    const id = model.name.replace(/^models\//, "");
                    const displayLabel = id === DEFAULT_MODEL ? id + " (рекомендовано)" : id;
                    return { id: id, label: displayLabel };
                })
                .sort((a, b) => {
                    const diff = getModelPriority(a.id) - getModelPriority(b.id);
                    return diff !== 0 ? diff : a.id.localeCompare(b.id);
                });

            if (filtered.length === 0) {
                populateModelSelect(FALLBACK_MODELS, getSelectedModel());
                if (!isSilent) {
                    $("#settings-status").text("Актуальні моделі не знайдені, показано базовий список");
                }
                return;
            }

            localStorage.setItem(STORAGE_MODELS_CACHE_KEY, JSON.stringify(filtered));
            const currentSelection = $("#model-select").val() || getSelectedModel();
            populateModelSelect(filtered, currentSelection);

            if (!isSilent) {
                $("#settings-status").text("Знайдено доступних моделей: " + filtered.length);
            }
        } catch (error) {
            if (!isSilent) {
                $("#settings-status").text("Не вдалося оновити список: " + error.message);
            }
        } finally {
            $refreshBtn.prop("disabled", false).text("Оновити з API");
        }
    }

    function loadSeenStore() {
        try {
            const raw = localStorage.getItem(STORAGE_SEEN_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return { legacy: parsed };
            }
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    function getTotalSeenCount(storeObj) {
        const store = storeObj || loadSeenStore();
        return Object.values(store).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
    }

    function getSeenForBucket(bucketKey) {
        const store = loadSeenStore();
        const bucket = Array.isArray(store[bucketKey]) ? store[bucketKey] : [];
        return bucket;
    }

    function saveSeenForBucket(bucketKey, list) {
        const store = loadSeenStore();
        store[bucketKey] = list.slice(-MAX_SEEN_PER_BUCKET);
        localStorage.setItem(STORAGE_SEEN_KEY, JSON.stringify(store));
        $("#seen-sentences-count").text(getTotalSeenCount(store));
    }

    function normalizeSignature(text) {
        return String(text || "")
            .toLowerCase()
            .replace(/[^a-zа-яіїєґ0-9\s]/g, "")
            .replace(/\s+/g, " ")
            .trim();
    }

    function normalizeBaseAnswer(text) {
        let normalized = String(text || "")
            .replace(/[’`]/g, "'")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " ");

        if (activeGrammarSection === "articles" && ZERO_ARTICLE_ALIASES.has(normalized)) {
            return "-";
        }

        for (const [pattern, replacement] of CONTRACTION_REPLACEMENTS) {
            normalized = normalized.replace(pattern, replacement);
        }

        return normalized.replace(/\s+/g, " ").trim();
    }

    function getNormalizedAnswerVariants(text) {
        const base = normalizeBaseAnswer(text);
        const variants = new Set([base]);

        const expansions = [
            { regex: /\b([a-z]+)'s\b/, options: ["$1 is", "$1 has"] },
            { regex: /\b([a-z]+)'d\b/, options: ["$1 would", "$1 had"] }
        ];

        let frontier = [base];
        for (const rule of expansions) {
            let guard = 0;
            while (guard < 4) {
                const nextFrontier = [];
                let changed = false;
                for (const candidate of frontier) {
                    if (rule.regex.test(candidate)) {
                        changed = true;
                        for (const rep of rule.options) {
                            const expanded = candidate.replace(rule.regex, rep).replace(/\s+/g, " ").trim();
                            if (!variants.has(expanded) && variants.size < 24) {
                                variants.add(expanded);
                                nextFrontier.push(expanded);
                            }
                        }
                    }
                }
                if (!changed || nextFrontier.length === 0) break;
                frontier = nextFrontier;
                guard++;
            }
        }

        return variants;
    }

    function answersMatch(userRaw, correctRaw) {
        const userVariants = getNormalizedAnswerVariants(userRaw);
        const correctVariants = getNormalizedAnswerVariants(correctRaw);
        for (const variant of userVariants) {
            if (correctVariants.has(variant)) {
                return true;
            }
        }
        return false;
    }

    function shuffleList(items) {
        const arr = [...items];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function pickRandomThemes(count) {
        return shuffleList(CONTEXT_THEMES).slice(0, count).join(", ");
    }

    function updateApiVisibility() {
        const hasKey = Boolean(getApiKey());
        $("#grammar-api-notice").toggleClass("hidden", hasKey);
        $("#grammar-workspace").toggleClass("hidden", !hasKey);
    }

    function populateTopics(sectionKey) {
        const config = GRAMMAR_SECTIONS[sectionKey];
        if (!config) return;

        $("#grammar-kicker").text(config.kicker || "GRAMMAR");
        $("#grammar-section-title").text(config.title);
        const $select = $("#grammar-topic-select");
        $select.empty();

        config.topics.forEach(topic => {
            $select.append($("<option>").val(topic.value).text(topic.label));
        });
    }

    function buildTopicInstruction(sectionKey, topicValue) {
        if (sectionKey === "tenses") {
            if (topicValue === "all12") {
                return "Cover a balanced mix across all 12 English Active Voice tenses (Present, Past, Future in Simple, Continuous, Perfect, Perfect Continuous), including rare ones like Past Perfect Continuous, Future Continuous, Future Perfect, and Future Perfect Continuous. Mix roughly 50% affirmative, 25% negative, and 25% question forms (including Wh-questions).";
            }
            if (topicValue === "presentGroup") {
                return "Mix all 4 Present Active tenses: Present Simple, Present Continuous, Present Perfect, Present Perfect Continuous. Include affirmative (~50%), negative (~25%), and question forms (~25%, including Wh-questions).";
            }
            if (topicValue === "pastGroup") {
                return "Mix all 4 Past Active tenses: Past Simple, Past Continuous, Past Perfect, Past Perfect Continuous. Include affirmative (~50%), negative (~25%), and question forms (~25%, including Wh-questions).";
            }
            if (topicValue === "futureGroup") {
                return "Mix all 4 Future Active tenses: Future Simple, Future Continuous, Future Perfect, Future Perfect Continuous. Include affirmative (~50%), negative (~25%), and question forms (~25%, including Wh-questions).";
            }
            return "Focus strictly on " + topicValue + " in Active Voice. Include a natural mix of affirmative (~50%), negative (~25%), and question forms (~25%, including Wh-questions).";
        }

        if (sectionKey === "passive") {
            if (topicValue === "main8Passive") {
                return "Cover a balanced mix across the 8 standard English Passive Voice tenses (Present/Past/Future Simple, Present/Past Continuous, Present/Past/Future Perfect). Include affirmative, negative, and question forms, plus occasional phrasal verbs in passive (e.g. dealt with, put off, looked into) and two-object passives.";
            }
            if (topicValue === "activeVsPassive") {
                return "Mix Active Voice and Passive Voice sentences (~50% Active, ~50% Passive) across different tenses so the student must determine from meaning whether the subject performs or receives the action. Include at least 2 traps with intransitive verbs that cannot be passive (e.g. happen, occur, appear, arrive).";
            }
            if (topicValue === "modalPassive") {
                return "Focus on Modal Passive structures: present/future modal passive (must be done, can be fixed, should be tested, might be delayed) and past modal passive (should have been checked, must have been stolen, could have been prevented). Include affirmative, negative, and question forms.";
            }
            if (topicValue === "all12Passive") {
                return "Cover all 12 English Passive Voice forms including rare ones like Future Continuous Passive and Perfect Continuous Passive. Include affirmative, negative, and question forms.";
            }
            if (topicValue === "activeToPassive") {
                return "Create Active-to-Passive transformation tasks across various tenses, including questions, negatives, and modal passives. Format each sentence as: 'Active: [active sentence] -> Passive: [passive sentence with ___ where the passive verb phrase belongs]'. Do NOT repeat the base verb in parentheses after ___ because it is already visible in the Active sentence.";
            }
            return "Focus strictly on " + topicValue + ". Include affirmative, negative, and question forms.";
        }

        if (sectionKey === "conditionals") {
            if (topicValue === "allConditionals") {
                return "Cover a rich mix of Zero, First, Second, Third, Mixed Conditionals (3+2 and 2+3), plus 2-3 items using formal inversion (Should/Were/Had without 'if') or alternative conjunctions (unless, provided that, as long as, in case, when, as soon as).";
            }
            if (topicValue === "inversionAlternatives") {
                return "Focus on Conditional Inversion without 'if' (Should + S + V1, Were + S + to V1/noun, Had + S + V3) and alternative conditional conjunctions (unless, provided that, as long as, in case, supposing, but for).";
            }
            return "Focus strictly on " + topicValue + ".";
        }

        if (sectionKey === "articles") {
            if (topicValue === "allArticles") {
                return "Cover a balanced mix of English articles: 'a', 'an', 'the', and zero article ('-'), including general vs specific nouns, professions, superlatives, geography, and fixed expressions.";
            }
            if (topicValue === "aVsAn") {
                return "Focus on phonetic distinctions between 'a' and 'an' (including tricky cases like 'a university', 'an hour', 'an honest', 'a European', 'an MBA') mixed with clear 'the' or '-' cases.";
            }
            if (topicValue === "indefiniteVsDefinite") {
                return "Focus on the contrast between indefinite articles ('a' / 'an') and the definite article ('the') depending on context.";
            }
            if (topicValue === "zeroArticle") {
                return "Focus on when to use zero article ('-') versus 'the' (generalizations, abstract nouns, uncountable nouns, meals, sports, languages vs specific references).";
            }
            if (topicValue === "geographyArticles") {
                return "Focus on English articles with geographical names: countries, plural country names, rivers, seas, oceans, lakes, mountains, mountain ranges, deserts, and cities.";
            }
            return "Focus on fixed expressions and institutions with or without 'the' (at work, in hospital, go to school vs the school, play the piano, by bus, in the morning, at night).";
        }

        if (sectionKey === "modals") {
            if (topicValue === "allModals") {
                return "Cover a balanced mix of English modal verbs: obligation (must, have to, mustn't, don't have to), ability/permission (can, could, be able to, may), advice (should, ought to, had better), and deduction/past modals (must/might/can't/should have + V3).";
            }
            if (topicValue === "obligationModals") {
                return "Focus on obligation, necessity, and prohibition: must, have to, had to, mustn't, don't have to, needn't.";
            }
            if (topicValue === "abilityPermissionModals") {
                return "Focus on ability, possibility, and polite permission: can, could, was able to, will be able to, may, might.";
            }
            if (topicValue === "adviceModals") {
                return "Focus on advice, warnings, and expectations: should, shouldn't, ought to, had better, had better not.";
            }
            if (topicValue === "deductionPresentModals") {
                return "Focus on logical deduction in the present: must + V1, can't + V1, might/may/could + V1 (and continuous forms like must be working).";
            }
            return "Focus on past modals (Perfect Modals): must have + V3, can't have + V3, might/could have + V3, should/shouldn't have + V3, needn't have + V3.";
        }

        if (topicValue === "allPhrasals") {
            return "Cover a diverse B1-B2 mix of high-frequency English phrasal verbs in natural sentences (e.g. figure out, put off, call off, give up, run out of, look forward to, turn down, set up, look into, come across, put up with, carry out, break down, get along with).";
        }
        if (topicValue === "workTechPhrasals") {
            return "Focus on phrasal verbs commonly used in work, study, and IT/tech contexts (e.g. set up, figure out, back up, carry out, look into, roll out, log in, shut down, catch up on, hand in).";
        }
        if (topicValue === "dailyPhrasals") {
            return "Focus on everyday life and habits phrasal verbs (e.g. give up, run out of, put off, turn down, clean up, work out, wake up, throw away, take up, cut down on).";
        }
        if (topicValue === "travelSocialPhrasals") {
            return "Focus on travel and social communication phrasal verbs (e.g. check in, take off, see off, get along with, catch up with, show up, hang out, drop by, break up, make up).";
        }
        return "Focus on easily confused phrasal verbs sharing the same base verb (get, take, look, put, break, turn) with different particles.";
    }

    function buildPrompt(sectionKey, topicValue, seenList) {
        const topicInstruction = buildTopicInstruction(sectionKey, topicValue);
        const themes = pickRandomThemes(6);
        const avoidList = seenList.slice(-40);
        const avoidText = avoidList.length > 0
            ? "Do NOT repeat or paraphrase any of these previously used sentences:\n- " + avoidList.join("\n- ")
            : "Make every sentence completely original and varied.";

        let itemRules = [];

        if (sectionKey === "articles") {
            itemRules = [
                "1. 'sentence': a clear English sentence with exactly ONE blank written as ___ where an article (or zero article) belongs. Do NOT put the answer or any article hint in parentheses. Ensure the sentence has only ONE unambiguous best answer.",
                "2. 'answer': strictly one of: 'a', 'an', 'the', or '-' (use '-' for zero article / no article).",
                "3. 'options': always the array ['a', 'an', 'the', '-'].",
                "4. 'tag': short English label of the article rule (e.g. 'Definite Article (the)', 'Zero Article (-)', 'Indefinite Article (an)').",
                "5. 'translation': natural Ukrainian translation of the completed sentence.",
                "6. 'explanation': concise 1-2 sentence explanation in Ukrainian of why this article (or no article) is required."
            ];
        } else if (sectionKey === "modals") {
            itemRules = [
                "1. 'sentence': an English sentence with exactly ONE blank written as ___ where the modal verb phrase belongs. Right after ___, add a brief Ukrainian meaning cue and the base verb in parentheses WITHOUT revealing the modal itself, e.g. 'You ___ (заборонено / park) near the emergency exit.' or 'She ___ (напевно / forget) her keys at home.'",
                "2. 'answer': the exact single best English modal verb phrase (including the main verb in the right form, e.g. 'mustn't park', 'must have forgotten', 'don't have to pay').",
                "3. 'options': an array of exactly 4 distinct English modal verb phrases including the exact 'answer' and 3 plausible distractors with different modals or verb forms.",
                "4. 'tag': short English grammar tag (e.g. 'Prohibition (mustn\\'t)', 'Past Deduction', 'Advice (had better)').",
                "5. 'translation': natural Ukrainian translation of the completed sentence.",
                "6. 'explanation': concise 1-2 sentence explanation in Ukrainian of why this modal verb and form are required."
            ];
        } else if (sectionKey === "phrasals") {
            itemRules = [
                "1. 'sentence': an English sentence with exactly ONE blank written as ___ where the phrasal verb belongs, followed immediately by a short Ukrainian meaning hint in parentheses (e.g. 'They decided to ___ (скасувати) the conference due to the storm.').",
                "2. 'answer': the exact English phrasal verb conjugated in the tense/form required by the sentence (e.g. 'call off', 'gave up', 'ran out of').",
                "3. 'options': an array of exactly 4 distinct English phrasal verbs in the same grammatical form, including the exact 'answer' and 3 plausible distractors.",
                "4. 'tag': the base infinitive form of the phrasal verb (e.g. 'call off', 'give up', 'run out of').",
                "5. 'translation': natural Ukrainian translation of the completed sentence.",
                "6. 'explanation': concise 1-2 sentence explanation in Ukrainian explaining the meaning of this phrasal verb and why the distractors do not fit."
            ];
        } else if (sectionKey === "conditionals") {
            itemRules = [
                "1. Structural variety is MANDATORY: at least 40-50% of sentences MUST start with the main clause first (no comma before if/unless/when/in case), e.g. 'We will cancel the launch unless the tests pass.' Alternate the blank ___ roughly 50/50 between the conditional clause and the main clause.",
                "2. Conjunction & modal variety: do NOT use only 'if'. Naturally include 'unless' (never put a negative verb after unless!), 'when', 'as soon as', 'as long as', 'provided that', 'in case', and questions (e.g. 'What ___ (you / do) if...?') or imperatives where natural. In main clauses vary between will/would and could/might when context makes the single best choice unambiguous.",
                "3. 'sentence': an English sentence with exactly ONE blank written as ___ and the base verb (plus 'not' or subject/adverb if needed) in parentheses right after ___. For inversion/conjunction items where the blank tests the conjunction or auxiliary, make the prompt unambiguous.",
                "4. 'answer': the exact single best English phrase that fills the blank.",
                "5. 'options': an array of exactly 4 distinct plausible grammar options including 'answer'. NEVER include two synonymous modal options (like both 'will go' and 'might go') that could both be valid in the same sentence.",
                "6. 'tag': short English conditional label (e.g. 'Second Conditional', 'Mixed (3+2)', 'Third Conditional Inversion', 'First Conditional (unless)').",
                "7. 'translation': natural Ukrainian translation of the completed sentence.",
                "8. 'explanation': concise 1-2 sentence explanation in Ukrainian of the conditional rule, clause order, or conjunction nuance."
            ];
        } else if (sectionKey === "tenses") {
            itemRules = [
                "1. Context over obvious markers: at least half of the sentences MUST determine the correct tense from situational logic or a two-clause/two-sentence sequence rather than cliché single-word markers like 'yesterday', 'right now', or 'already'.",
                "2. Stative verbs: include 2-3 natural items testing stative verbs (e.g. know, believe, own, belong, seem, understand) or state-vs-action contrast (think / have / see) whenever compatible with the selected topic.",
                "3. 'sentence': an English sentence with exactly ONE blank written as ___ and the base verb (plus 'not' or subject for questions, e.g. '___ (you / ever / deploy) to production?') in parentheses right after ___.",
                "4. 'answer': the exact single best English verb phrase that fills the blank.",
                "5. 'options': an array of exactly 4 distinct English verb forms including the exact 'answer' and 3 plausible distractors from neighboring tenses. Ensure only ONE option is grammatically and contextually valid.",
                "6. 'tag': the exact English tense name (e.g. 'Past Perfect Continuous', 'Present Simple (Stative)').",
                "7. 'translation': natural Ukrainian translation of the completed sentence.",
                "8. 'explanation': concise 1-2 sentence explanation in Ukrainian explaining the temporal logic and why this tense is required."
            ];
        } else {
            const passiveSentenceRule = topicValue === "activeToPassive"
                ? "1. 'sentence': follow 'Active: [active sentence] -> Passive: [passive sentence with ___]' with NO verb hint in parentheses after ___."
                : "1. 'sentence': an English sentence with exactly ONE blank written as ___ and the base verb (plus 'not', modal cue, or subject for questions if needed) in parentheses right after ___. Include varied sentence types (+ / - / ?), phrasal verbs with preserved prepositions (e.g. dealt with, put off), 'by' vs 'with' contexts, and two-object passives.";
            itemRules = [
                passiveSentenceRule,
                "2. 'answer': the exact single best English verb phrase that fills the blank.",
                "3. 'options': an array of exactly 4 distinct English verb forms including the exact 'answer' and 3 plausible distractors (mix wrong tense, wrong voice Active vs Passive, or missing 'be'/'been'/'being'). Ensure only ONE option is unambiguously correct.",
                "4. 'tag': the exact English Passive/Active grammar label (e.g. 'Present Continuous Passive', 'Modal Perfect Passive', 'Active Voice (Intransitive)').",
                "5. 'translation': natural Ukrainian translation of the completed sentence.",
                "6. 'explanation': concise 1-2 sentence explanation in Ukrainian explaining why this voice and tense/modal form are required."
            ];
        }

        return [
            "You are an expert English grammar teacher for Ukrainian-speaking students.",
            "Generate exactly 12 unique fill-in-the-blank grammar exercises. " + topicInstruction,
            "Use diverse, natural, modern B1-C1 contexts drawn from these domains: " + themes + ".",
            "Requirements for every item:",
            ...itemRules,
            avoidText,
            "Return ONLY a valid JSON array of 12 objects with keys: sentence, answer, options, tag, translation, explanation."
        ].join("\n");
    }

    function buildTranslationBatchPrompt(sectionKey, topicValue, seenList) {
        const topicInstruction = buildTopicInstruction(sectionKey, topicValue);
        const themes = pickRandomThemes(6);
        const avoidList = seenList.slice(-40);
        const avoidText = avoidList.length > 0
            ? "Do NOT repeat or closely paraphrase any of these previously used sentences:\n- " + avoidList.join("\n- ")
            : "Make every sentence completely original and varied.";

        if (isGrammarEnToUa()) {
            let extraEnGuidance = "";
            if (sectionKey === "conditionals") {
                extraEnGuidance = "Ensure 40-50% of English sentences start with the main clause first (no comma before if/unless/in case), and include 'unless', 'in case', 'as long as', 'provided that', mixed conditionals, and inversion (Had I..., Were I...) where appropriate.";
            } else if (sectionKey === "tenses") {
                extraEnGuidance = "Mix affirmative, negative, and question sentences, including subtle tense/aspect nuances (e.g. Past Perfect vs Past Simple, Present Perfect Continuous, stative verbs).";
            } else if (sectionKey === "passive") {
                extraEnGuidance = "Mix affirmative, negative, and question sentences, including modal passives (should have been, must be), phrasal verbs in passive, and natural English passive structures.";
            }

            return [
                "You are an expert English grammar teacher for Ukrainian-speaking students.",
                "Generate exactly " + (TRANSLATION_BATCH_SIZE + 2) + " natural, modern English sentences (B1-C1) for the student to translate into natural Ukrainian to practice understanding this grammar topic: " + topicInstruction,
                extraEnGuidance,
                "Use realistic contexts from these domains: " + themes + ".",
                "Requirements for every item:",
                "1. 'sourceSentence': a clear, natural English sentence that directly showcases the target grammar structure and its nuance.",
                "2. 'referenceTranslation': one accurate, natural Ukrainian translation that faithfully conveys the exact tense, modality, condition, or voice nuance.",
                "3. 'hintWords': 1-2 short vocabulary hints (e.g. 'audit — аудит') ONLY if the sentence contains an uncommon or C1 word; otherwise empty string ''. Do NOT reveal the grammar rule.",
                "4. 'tag': short English label of the target grammar structure (e.g. 'Third Conditional', 'Modal Perfect Passive', 'Past Deduction').",
                avoidText,
                "Return ONLY a valid JSON array of objects with keys: sourceSentence, referenceTranslation, hintWords, tag."
            ].join("\n");
        }

        let extraGuidance = "";
        if (sectionKey === "conditionals") {
            extraGuidance = "Ensure 40-50% of Ukrainian sentences put the result clause first (e.g. 'Ми не встигнемо, якщо не вийдемо зараз') and include 'якщо не' (unless), 'про всяк випадок' (in case), 'за умови що' (as long as / provided that), and formal/mixed conditionals where appropriate.";
        } else if (sectionKey === "tenses") {
            extraGuidance = "Mix affirmative, negative, and question sentences, and rely on clear situational context rather than only obvious time adverbs.";
        } else if (sectionKey === "passive") {
            extraGuidance = "Mix affirmative, negative, and question sentences, including modal passives and natural contexts where Passive Voice is preferred in English.";
        }

        return [
            "You are an expert English grammar teacher for Ukrainian-speaking students.",
            "Generate exactly " + (TRANSLATION_BATCH_SIZE + 2) + " natural Ukrainian sentences for the student to translate completely into English to practice this grammar topic: " + topicInstruction,
            extraGuidance,
            "Use modern, realistic contexts from these domains: " + themes + ".",
            "Requirements for every item:",
            "1. 'sourceSentence': a clear, natural Ukrainian sentence (B1-B2+ level) whose natural English translation directly uses the target grammar structure.",
            "2. 'referenceTranslation': one accurate, natural English translation of the sentence.",
            "3. 'hintWords': 1-3 helpful English vocabulary words (base forms, e.g. 'deploy, deadline') ONLY if the sentence has a less common word; otherwise empty string ''. Do NOT give away the grammatical form.",
            "4. 'tag': short English label of the target grammar structure (e.g. 'Third Conditional', 'Present Perfect Passive', 'Past Deduction').",
            avoidText,
            "Return ONLY a valid JSON array of objects with keys: sourceSentence, referenceTranslation, hintWords, tag."
        ].join("\n");
    }

    function buildTranslationEvalPrompt(item, userTranslation) {
        if (isGrammarEnToUa()) {
            return [
                "You are a fair, supportive English teacher checking whether the user understood an English sentence and its grammar nuance by translating it into Ukrainian.",
                "IMPORTANT: This is an ENGLISH comprehension & grammar trainer, NOT a Ukrainian spelling or literary stylistics exam.",
                "Target grammar section: " + activeGrammarSection + " (" + item.tag + ").",
                "Original English sentence: " + item.sourceSentence,
                "Reference Ukrainian translation: " + item.referenceTranslation,
                "User's Ukrainian translation: " + userTranslation,
                "Evaluation rules:",
                "1. Focus primarily on whether the user understood the core meaning AND the English grammar nuance (tense/aspect, modality, condition type, passive focus, phrasal verb meaning).",
                "2. Be LENIENT toward Ukrainian surface imperfections: NEVER mark 'isCorrect' as false merely for Ukrainian typos/case endings (e.g. 'сервере' instead of 'сервера'), punctuation, casual wording, or modern IT/colloquial anglicisms (e.g. 'крашнувся', 'задеплоїли', 'фіксити', 'бекенд').",
                "3. Set 'isCorrect' to TRUE if the core meaning and English grammar nuance are conveyed correctly — even if there is a minor lexical slip, typo, or colloquial word (use verdict 'Відмінно' when clean, or 'Вірно (з нюансом)' when you want to suggest a cleaner/more precise Ukrainian phrasing).",
                "4. Set 'isCorrect' to FALSE ONLY if the user clearly misunderstood the English grammar structure (e.g. wrong time frame, confused 'must have' with 'should have', missed 'unless', mixed up active/passive) or significantly distorted/omitted the core meaning.",
                "5. 'verdict': short Ukrainian label — strictly one of: 'Відмінно', 'Вірно (з нюансом)', 'Майже вірно', or 'Є помилки'.",
                "6. 'corrected': minimally polished Ukrainian version of the user's translation (or their sentence if already clean).",
                "7. 'naturalVersion': a natural, idiomatic Ukrainian translation of the English sentence.",
                "8. 'explanation': concise 2-3 sentence feedback in Ukrainian addressing the user directly (use 'Ти'/'Ви', NEVER talk in 3rd person like 'Студент...'). Briefly confirm what was understood well and gently note any nuance.",
                "Return ONLY a valid JSON object with keys: isCorrect, verdict, corrected, naturalVersion, explanation."
            ].join("\n");
        }

        return [
            "You are a fair, supportive English teacher evaluating the user's full-sentence English translation.",
            "Target grammar section: " + activeGrammarSection + " (" + item.tag + ").",
            "Original Ukrainian sentence: " + item.sourceSentence,
            "Reference translation: " + item.referenceTranslation,
            "User's English translation: " + userTranslation,
            "Evaluation rules:",
            "1. Accept alternative valid English translations and synonyms if they accurately convey the Ukrainian meaning and use valid English grammar (do NOT mark wrong just for differing from the reference).",
            "2. Ignore trivial punctuation, capitalization, or a single harmless spelling typo that does not break grammar.",
            "3. Set 'isCorrect' to TRUE if the target grammar structure is used correctly and the sentence clearly conveys the meaning (use 'Відмінно' when natural, or 'Вірно (з нюансом)' when there is only a minor stylistic or non-critical wording tweak).",
            "4. Set 'isCorrect' to FALSE if there is a real grammar error (especially in the target structure: tense, voice, conditional, modal, article, phrasal verb) or the meaning is noticeably distorted.",
            "5. 'verdict': short Ukrainian label — strictly one of: 'Відмінно', 'Вірно (з нюансом)', 'Майже вірно', or 'Є помилки'.",
            "6. 'corrected': minimally corrected version of the user's English sentence (or their clean sentence if already accurate).",
            "7. 'naturalVersion': how an educated native speaker would phrase this idea most naturally.",
            "8. 'explanation': concise 2-3 sentence feedback in Ukrainian addressing the user directly (NEVER talk in 3rd person like 'Студент...'), clearly noting any grammar mistake or why the natural version sounds smoother.",
            "Return ONLY a valid JSON object with keys: isCorrect, verdict, corrected, naturalVersion, explanation."
        ].join("\n");
    }

    function buildWhyPrompt(item, userAnswer) {
        if (grammarMode === "translation") {
            if (isGrammarEnToUa()) {
                return [
                    "Ти викладач англійської мови. Звертайся напряму на «ти» або «ви» (не пиши у 3-й особі «студент»).",
                    "Коротко й зрозуміло (3–4 речення українською, без зайвої води та без Markdown-заголовків) поясни:",
                    "1) Який саме граматичний відтінок чи конструкцію в англійському реченні студент передав неточно.",
                    "2) Як працює ця англійська конструкція і як її правильно перекладати українською.",
                    "3) Коротка порада, на що звертати увагу наступного разу.",
                    "Англійське речення: " + item.sourceSentence,
                    "Переклад студента: " + userAnswer,
                    "Еталонний переклад: " + (item.referenceTranslation || ""),
                    "Тема: " + (item.tag || activeGrammarSection)
                ].join("\n");
            }
            return [
                "Ти викладач англійської мови для україномовного студента.",
                "Коротко й зрозуміло (3–4 речення українською, без зайвої води та без Markdown-заголовків) поясни:",
                "1) Чому переклад студента містить помилку або звучить неприродно.",
                "2) Яке саме граматичне правило або маркер часу/конструкції тут працює.",
                "3) Коротка порада, як не помилятися в подібних реченнях.",
                "Українське речення: " + item.sourceSentence,
                "Переклад студента: " + userAnswer,
                "Еталон / виправлений варіант: " + (item.referenceTranslation || ""),
                "Тема: " + (item.tag || activeGrammarSection)
            ].join("\n");
        }

        return [
            "Ти викладач англійської мови для україномовного студента.",
            "Коротко й по суті (3–4 речення українською, без води та без Markdown-заголовків) розбери конкретну помилку студента:",
            "1) Чому обраний варіант «" + userAnswer + "» не підходить саме в цьому реченні (що саме він ламає граматично чи за змістом).",
            "2) На який маркер, сполучник або контекстний сигнал треба було звернути увагу, щоб обрати «" + item.answer + "».",
            "3) Коротка практична підказка для запам'ятовування.",
            "Речення: " + item.sentence,
            "Правильна відповідь: " + item.answer,
            "Відповідь студента: " + userAnswer,
            "Тема: " + (item.tag || activeGrammarSection)
        ].join("\n");
    }

    function parseGeminiJson(rawText, expectArray) {
        const cleaned = String(rawText || "")
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();

        let parsed = null;
        try {
            parsed = JSON.parse(cleaned);
        } catch (error) {
            const openChar = expectArray ? "[" : "{";
            const closeChar = expectArray ? "]" : "}";
            const startIndex = cleaned.indexOf(openChar);
            const endIndex = cleaned.lastIndexOf(closeChar);
            if (startIndex !== -1 && endIndex > startIndex) {
                parsed = JSON.parse(cleaned.slice(startIndex, endIndex + 1));
            } else {
                throw error;
            }
        }

        if (expectArray && !Array.isArray(parsed)) {
            throw new Error("Некоректний формат відповіді від Gemini");
        }
        return parsed;
    }

    async function sendGenerateRequest(endpoint, apiKey, promptText, thinkingLevel, responseSchema, isJson, temperature, signal) {
        const fetchOptions = {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey
            },
            body: JSON.stringify({
                contents: [{
                    role: "user",
                    parts: [{ text: promptText }]
                }],
                generationConfig: buildGenerationConfig(thinkingLevel, responseSchema, isJson, temperature)
            })
        };
        if (signal) {
            fetchOptions.signal = signal;
        }
        const response = await fetch(endpoint, fetchOptions);

        const rawResponseText = await response.text();
        let payload = null;

        try {
            payload = JSON.parse(rawResponseText);
        } catch (parseError) {
            const titleMatch = rawResponseText.match(/<title[^>]*>([^<]+)<\/title>/i);
            const plainSnippet = rawResponseText
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 120);
            const reason = titleMatch ? titleMatch[1].trim() : plainSnippet;
            throw new Error("HTTP " + response.status + " [" + (response.url || endpoint) + "]: " + (reason || "Отримано HTML замість JSON"));
        }

        return { response: response, payload: payload };
    }

    async function executeGeminiCall(promptText, options) {
        const opts = options || {};
        const apiKey = getApiKey();
        if (!apiKey) {
            throw new Error("Не вказано Gemini API Key");
        }

        const modelName = getSelectedModel();
        const isJson = opts.isJson !== false;
        const temperature = typeof opts.temperature === "number" ? opts.temperature : 0.85;
        const signal = opts.signal || null;
        const endpoint = ["https:", "", API_HOST, "v1beta", "models", encodeURIComponent(modelName) + ":generateContent"].join("/");

        let appliedThinkingLevel = getThinkingLevelForModel(modelName);
        let appliedSchema = isJson ? (opts.schema || null) : null;
        let result = await sendGenerateRequest(endpoint, apiKey, promptText, appliedThinkingLevel, appliedSchema, isJson, temperature, signal);

        if (!result.response.ok && result.response.status === 400) {
            const errMsg = result.payload && result.payload.error && result.payload.error.message
                ? result.payload.error.message.toLowerCase()
                : "";

            if (errMsg.includes("schema") && appliedSchema) {
                appliedSchema = null;
                result = await sendGenerateRequest(endpoint, apiKey, promptText, appliedThinkingLevel, null, isJson, temperature, signal);
            }

            const errMsgAfterSchema = result.payload && result.payload.error && result.payload.error.message
                ? result.payload.error.message.toLowerCase()
                : "";

            if (!result.response.ok && result.response.status === 400 && errMsgAfterSchema.includes("thinking")) {
                if (appliedThinkingLevel === "minimal") {
                    appliedThinkingLevel = "low";
                    result = await sendGenerateRequest(endpoint, apiKey, promptText, appliedThinkingLevel, appliedSchema, isJson, temperature, signal);
                }
                if (!result.response.ok && result.response.status === 400) {
                    appliedThinkingLevel = null;
                    result = await sendGenerateRequest(endpoint, apiKey, promptText, null, appliedSchema, isJson, temperature, signal);
                }
            }
        }

        const response = result.response;
        const payload = result.payload;

        if (!response.ok) {
            const apiMessage = payload && payload.error && payload.error.message
                ? payload.error.message
                : "Помилка запиту до Gemini API (" + response.status + ")";
            throw new Error(apiMessage);
        }

        renderUsageStats(payload.usageMetadata, modelName, appliedThinkingLevel);

        const textPart = payload &&
            payload.candidates &&
            payload.candidates[0] &&
            payload.candidates[0].content &&
            payload.candidates[0].content.parts &&
            payload.candidates[0].content.parts[0] &&
            payload.candidates[0].content.parts[0].text;

        if (!textPart) {
            throw new Error("Порожня відповідь від Gemini API");
        }

        return textPart;
    }

    window.TrainerGemini = {
        hasApiKey: function () {
            return Boolean(getApiKey());
        },
        getApiKey: getApiKey,
        getSelectedModel: getSelectedModel,
        requestJson: async function (promptText, schema, options) {
            const opts = options || {};
            const expectArray = opts.expectArray !== undefined
                ? opts.expectArray
                : Boolean(schema && schema.type === "ARRAY");
            const rawText = await executeGeminiCall(promptText, {
                isJson: true,
                schema: schema,
                temperature: opts.temperature,
                signal: opts.signal
            });
            return parseGeminiJson(rawText, expectArray);
        },
        requestText: async function (promptText, options) {
            const opts = options || {};
            const rawText = await executeGeminiCall(promptText, {
                isJson: false,
                temperature: typeof opts.temperature === "number" ? opts.temperature : 0.4,
                signal: opts.signal
            });
            return String(rawText).trim();
        }
    };

    function getCompletedGrammarSentence(item) {
        if (!item) return "";
        if (grammarMode === "translation") {
            if (isGrammarEnToUa()) {
                return item.sourceSentence || "";
            }
            const ev = evalResults[currentIndex];
            if (ev && ev.naturalVersion) return ev.naturalVersion;
            if (ev && ev.corrected) return ev.corrected;
            return item.referenceTranslation || "";
        }
        const baseSentence = String(item.sentence || "");
        const baseAnswer = String(item.answer || "");
        const rawFilled = baseSentence
            .replace(/___\s*\([^)]*\)/g, baseAnswer === "-" ? "" : baseAnswer)
            .replace(/___/g, baseAnswer === "-" ? "" : baseAnswer)
            .replace(/\s+/g, " ")
            .trim();
        return rawFilled;
    }

    function updateGrammarSpeakButton(textToSpeak) {
        const $btn = $("#grammar-speak-btn");
        if (textToSpeak && window.TrainerSpeech && window.TrainerSpeech.isSupported()) {
            $btn.data("text", textToSpeak).removeClass("hidden");
        } else {
            $btn.removeData("text").addClass("hidden").removeClass("speaking");
        }
    }

    async function fetchGrammarBatch() {
        const apiKey = getApiKey();
        if (!apiKey) {
            cancelPendingGrammarRequests();
            updateApiVisibility();
            return;
        }

        cancelPendingGrammarRequests();
        const requestId = activeBatchRequestId;
        const controller = new AbortController();
        activeBatchController = controller;

        const targetSection = activeGrammarSection;
        const topicValue = $("#grammar-topic-select").val();
        const isTranslation = grammarMode === "translation";
        const targetDirection = translationDirection;
        const bucketKey = targetSection + ":" + (isTranslation ? "translation-" + targetDirection : "blank");
        const seenList = getSeenForBucket(bucketKey);
        const seenSet = new Set(seenList.map(normalizeSignature));

        questions = [];
        currentIndex = 0;
        correctCount = 0;
        wrongCount = 0;
        questionStates = [];
        userAnswers = [];
        evalResults = [];
        $("#grammar-correct-count").text(0);
        $("#grammar-wrong-count").text(0);

        updateGrammarModeUI();
        $("#generate-grammar-btn").prop("disabled", true).text("Генерація...");
        $("#grammar-error").text("");
        $("#grammar-feedback").addClass("hidden");
        $("#grammar-tag").addClass("hidden");
        $("#grammar-card").removeClass("card-correct card-wrong");
        $("#grammar-vocab-hint").addClass("hidden").text("");
        $("#grammar-sentence").text(isTranslation
            ? (targetDirection === "en-ua"
                ? "Gemini створює англійські речення для перекладу..."
                : "Gemini створює українські речення для перекладу...")
            : "Gemini генерує нові унікальні речення...");
        $("#grammar-hint").text("Зачекайте кілька секунд");
        $("#grammar-step-counter").text("00 / 00");
        $("#grammar-choice-wrapper").empty();
        $("#grammar-input").val("").prop("disabled", true);
        $("#grammar-check-btn").prop("disabled", true);
        $("#grammar-translation-input").val("").prop("disabled", true);
        $("#grammar-translation-check-btn").prop("disabled", true).text("Перевірити з AI");
        updateGrammarSpeakButton("");

        try {
            let freshQuestions = [];
            const newSeenEntries = [...seenList];

            if (isTranslation) {
                const promptText = buildTranslationBatchPrompt(targetSection, topicValue, seenList);
                const rawItems = shuffleList(await window.TrainerGemini.requestJson(promptText, TRANSLATION_LIST_SCHEMA, {
                    expectArray: true,
                    signal: controller.signal
                }));

                if (requestId !== activeBatchRequestId) return;

                for (const item of rawItems) {
                    const srcText = item && (item.sourceSentence || item.ukSentence || item.enSentence);
                    if (!item || !srcText || !item.referenceTranslation) {
                        continue;
                    }
                    const cleanSource = String(srcText).trim();
                    const signature = normalizeSignature(cleanSource);
                    if (!signature || seenSet.has(signature)) {
                        continue;
                    }

                    seenSet.add(signature);
                    newSeenEntries.push(cleanSource);

                    freshQuestions.push({
                        sourceSentence: cleanSource,
                        referenceTranslation: String(item.referenceTranslation).trim(),
                        hintWords: String(item.hintWords || "").trim(),
                        tag: String(item.tag || "").trim(),
                        deepExplanation: ""
                    });

                    if (freshQuestions.length === TRANSLATION_BATCH_SIZE) {
                        break;
                    }
                }

                if (freshQuestions.length === 0) {
                    throw new Error("Не вдалося отримати нові унікальні речення для перекладу. Спробуйте ще раз.");
                }
            } else {
                const promptText = buildPrompt(targetSection, topicValue, seenList);
                const rawItems = shuffleList(await window.TrainerGemini.requestJson(promptText, GRAMMAR_LIST_SCHEMA, {
                    expectArray: true,
                    signal: controller.signal
                }));

                if (requestId !== activeBatchRequestId) return;

                for (const item of rawItems) {
                    if (!item || !item.sentence || !item.answer || !Array.isArray(item.options)) {
                        continue;
                    }

                    const signature = normalizeSignature(item.sentence);
                    if (!signature || seenSet.has(signature)) {
                        continue;
                    }

                    const rawAnswer = String(item.answer).trim();
                    const cleanAnswer = targetSection === "articles" && ZERO_ARTICLE_ALIASES.has(rawAnswer.toLowerCase())
                        ? "-"
                        : rawAnswer;

                    let finalOptions;
                    if (targetSection === "articles") {
                        finalOptions = ["a", "an", "the", "-"];
                    } else {
                        const optionSet = new Set(item.options.map(opt => String(opt).trim()).filter(Boolean));
                        optionSet.add(cleanAnswer);
                        finalOptions = shuffleList(Array.from(optionSet)).slice(0, 4);
                        if (!finalOptions.includes(cleanAnswer)) {
                            finalOptions[0] = cleanAnswer;
                        }
                        finalOptions = shuffleList(finalOptions);
                    }

                    seenSet.add(signature);
                    newSeenEntries.push(String(item.sentence).trim());

                    freshQuestions.push({
                        sentence: String(item.sentence).trim(),
                        answer: cleanAnswer,
                        options: finalOptions,
                        tag: String(item.tag || "").trim(),
                        translation: String(item.translation || "").trim(),
                        explanation: String(item.explanation || "").trim(),
                        deepExplanation: ""
                    });

                    if (freshQuestions.length === GRAMMAR_BATCH_SIZE) {
                        break;
                    }
                }

                if (freshQuestions.length === 0) {
                    throw new Error("Не вдалося отримати нові унікальні речення. Спробуйте ще раз.");
                }
            }

            if (requestId !== activeBatchRequestId) return;

            saveSeenForBucket(bucketKey, newSeenEntries);
            questions = freshQuestions;
            currentIndex = 0;
            correctCount = 0;
            wrongCount = 0;
            questionStates = new Array(questions.length).fill(null);
            userAnswers = new Array(questions.length).fill("");
            evalResults = new Array(questions.length).fill(null);

            $("#grammar-correct-count").text(0);
            $("#grammar-wrong-count").text(0);
            $("#grammar-result-modal").fadeOut(180);
            renderCurrentQuestion();
        } catch (error) {
            if ((error && error.name === "AbortError") || requestId !== activeBatchRequestId) {
                return;
            }
            $("#grammar-sentence").text("Не вдалося завантажити завдання");
            $("#grammar-hint").text("Перевірте API-ключ або спробуйте ще раз");
            $("#grammar-error").text(error.message);
        } finally {
            if (requestId === activeBatchRequestId) {
                activeBatchController = null;
                $("#generate-grammar-btn").prop("disabled", false).text("Нові речення");
            }
        }
    }

    function updateGrammarModeUI() {
        const isTranslation = grammarMode === "translation";
        $("#grammar-choice-wrapper").toggleClass("hidden", grammarMode !== "choice");
        $("#grammar-typing-wrapper").toggleClass("hidden", grammarMode !== "typing");
        $("#grammar-translation-wrapper").toggleClass("hidden", !isTranslation);
        $("#grammar-translation-dir-bar").toggleClass("hidden", !isTranslation);
        syncGrammarDirectionButtons();

        const badges = {
            choice: "4 CHOICE",
            typing: "TYPING",
            translation: isGrammarEnToUa() ? "AI TRANSLATION · EN→UA" : "AI TRANSLATION · UA→EN"
        };
        $("#grammar-mode-badge").text(badges[grammarMode] || "GRAMMAR");

        const placeholder = activeGrammarSection === "articles"
            ? "Впишіть a, an, the або - (без артикля)..."
            : "Впишіть пропущену форму...";
        $("#grammar-input").attr("placeholder", placeholder);

        $("#grammar-translation-input").attr(
            "placeholder",
            isGrammarEnToUa()
                ? "Перекладіть речення українською..."
                : "Перекладіть речення англійською..."
        );
    }

    function renderCurrentQuestion() {
        updateGrammarModeUI();
        $("#grammar-error").text("");
        $("#grammar-card").removeClass("card-correct card-wrong");
        $("#grammar-vocab-hint").addClass("hidden").text("");

        if (questions.length === 0) {
            $("#grammar-tag").addClass("hidden");
            $("#grammar-sentence").text("Натисніть «Нові речення», щоб почати тренування");
            $("#grammar-hint").text("Завдання генеруються індивідуально без повторів");
            $("#grammar-step-counter").text("00 / 00");
            $("#grammar-choice-wrapper").empty();
            $("#grammar-feedback").addClass("hidden");
            $("#grammar-input").val("").prop("disabled", true);
            $("#grammar-check-btn").prop("disabled", true);
            $("#grammar-translation-input").val("").prop("disabled", true);
            $("#grammar-translation-check-btn").prop("disabled", true);
            updateGrammarSpeakButton("");
            return;
        }

        const item = questions[currentIndex];
        const state = questionStates[currentIndex];
        const answered = state !== null;

        $("#grammar-step-counter").text(padTwo(currentIndex + 1) + " / " + padTwo(questions.length));

        if (answered && item.tag) {
            $("#grammar-tag").text(item.tag).removeClass("hidden");
        } else {
            $("#grammar-tag").addClass("hidden");
        }

        if (grammarMode === "translation") {
            const sourceText = String(item.sourceSentence || "");
            $("#grammar-sentence").text(sourceText);
            if (item.hintWords) {
                $("#grammar-vocab-hint").text((isGrammarEnToUa() ? "Словник: " : "Ключові слова: ") + item.hintWords).removeClass("hidden");
            }
            $("#grammar-hint").text(isGrammarEnToUa()
                ? "Перекладіть речення природною українською, передаючи граматичний відтінок — Gemini перевірить точність"
                : "Перекладіть речення повністю англійською — Gemini перевірить граматику й природність");

            if (answered) {
                $("#grammar-translation-input").val(userAnswers[currentIndex]).prop("disabled", true);
                $("#grammar-translation-check-btn").prop("disabled", true).text("Перевірити з AI");
            } else {
                $("#grammar-translation-input").val("").prop("disabled", !sourceText).focus();
                $("#grammar-translation-check-btn").prop("disabled", !sourceText).text("Перевірити з AI");
            }
        } else if (grammarMode === "choice") {
            $("#grammar-sentence").text(String(item.sentence || ""));
            $("#grammar-hint").text(activeGrammarSection === "articles"
                ? "Оберіть артикль або «-» (клавіші 1–4)"
                : "Оберіть правильний варіант для пропуску (клавіші 1–4)");
            renderGrammarChoices(item, answered);
        } else {
            $("#grammar-sentence").text(String(item.sentence || ""));
            $("#grammar-hint").text(activeGrammarSection === "articles"
                ? "Впишіть a, an, the або - і натисніть Enter"
                : "Впишіть пропущену форму і натисніть Enter");
            if (answered) {
                $("#grammar-input").val(userAnswers[currentIndex]).prop("disabled", true);
                $("#grammar-check-btn").prop("disabled", true);
            } else {
                $("#grammar-input").val("").prop("disabled", false).focus();
                $("#grammar-check-btn").prop("disabled", false);
            }
        }

        if (answered) {
            $("#grammar-card").addClass(state ? "card-correct" : "card-wrong");
            showFeedback(item, state, currentIndex);
            updateGrammarSpeakButton(getCompletedGrammarSentence(item));
        } else {
            $("#grammar-feedback").addClass("hidden");
            updateGrammarSpeakButton(grammarMode === "translation" && isGrammarEnToUa() ? item.sourceSentence : "");
        }
    }

    function renderGrammarChoices(item, answered) {
        const $wrapper = $("#grammar-choice-wrapper");
        $wrapper.empty();
        if (!item || !Array.isArray(item.options)) return;

        const selected = userAnswers[currentIndex];

        item.options.forEach((option, idx) => {
            const labelText = activeGrammarSection === "articles" && option === "-"
                ? "- (без артикля)"
                : option;
            const $btn = $("<button>").attr("type", "button").addClass("choice-btn");
            $btn.append($("<span>").addClass("choice-key").text(padTwo(idx + 1)));
            $btn.append($("<span>").addClass("choice-text").text(labelText));

            if (answered) {
                $btn.prop("disabled", true);
                if (answersMatch(option, item.answer)) {
                    $btn.addClass("choice-correct");
                } else if (option === selected) {
                    $btn.addClass("choice-wrong");
                }
            } else {
                $btn.on("click", function () {
                    submitGrammarAnswer(option);
                });
            }

            $wrapper.append($btn);
        });
    }

    async function fetchDeepExplanation(questionIdx, $button, $box) {
        const item = questions[questionIdx];
        if (!item) return;

        if (item.deepExplanation) {
            $box.text(item.deepExplanation).removeClass("hidden");
            $button.text("Сховати розбір");
            return;
        }

        if (activeWhyController) {
            activeWhyController.abort();
        }
        const controller = new AbortController();
        activeWhyController = controller;
        const batchIdAtStart = activeBatchRequestId;

        $button.prop("disabled", true).text("Аналізую...");
        try {
            const promptText = buildWhyPrompt(item, userAnswers[questionIdx] || "");
            const explanation = await window.TrainerGemini.requestText(promptText, {
                temperature: 0.35,
                signal: controller.signal
            });
            if (batchIdAtStart !== activeBatchRequestId || questions[questionIdx] !== item) {
                return;
            }
            item.deepExplanation = explanation;
            $box.text(explanation).removeClass("hidden");
            $button.text("Сховати розбір");
        } catch (error) {
            if ((error && error.name === "AbortError") || batchIdAtStart !== activeBatchRequestId) {
                return;
            }
            $box.text("Не вдалося отримати розбір: " + error.message).removeClass("hidden");
            $button.text("Чому так?");
        } finally {
            if (activeWhyController === controller) {
                activeWhyController = null;
            }
            $button.prop("disabled", false);
        }
    }

    function showFeedback(item, isCorrect, qIndex) {
        const $box = $("#grammar-feedback");
        $box.removeClass("hidden feedback-correct feedback-wrong");
        $box.addClass(isCorrect ? "feedback-correct" : "feedback-wrong");

        const $corrected = $("#grammar-feedback-corrected").addClass("hidden").empty();
        const $natural = $("#grammar-feedback-natural").addClass("hidden").empty();
        const $translation = $("#grammar-feedback-translation").text("");
        const $explanation = $("#grammar-feedback-explanation").text("");
        const $whyWrap = $("#grammar-why-wrap").addClass("hidden");
        const $whyBtn = $("#grammar-why-btn").prop("disabled", false).text("Чому так?");
        const $overrideBtn = $("#grammar-override-btn").addClass("hidden");
        const $whyBox = $("#grammar-why-box").addClass("hidden").text("");

        if (grammarMode === "translation") {
            const ev = evalResults[qIndex];
            const verdict = (ev && ev.verdict) ? ev.verdict : (isCorrect ? "Вірно" : "Є помилки");
            $("#grammar-feedback-status").text((isCorrect ? "ВІРНО · " : "РОЗБІР · ") + verdict);

            if (ev && ev.corrected) {
                $corrected.append($("<strong>").text(isGrammarEnToUa() ? "Точніший варіант:" : "Виправлений варіант:")).append(document.createTextNode(ev.corrected)).removeClass("hidden");
            }
            if (ev && ev.naturalVersion) {
                $natural.append($("<strong>").text(isGrammarEnToUa() ? "Природний переклад:" : "Як скаже носій:")).append(document.createTextNode(ev.naturalVersion)).removeClass("hidden");
            }
            if (ev && ev.explanation) {
                $explanation.text(ev.explanation);
            }
        } else {
            const displayAnswer = activeGrammarSection === "articles" && item.answer === "-"
                ? "- (без артикля)"
                : item.answer;

            const statusText = isCorrect
                ? "ВІРНО · " + displayAnswer
                : "ПРАВИЛЬНА ВІДПОВІДЬ · " + displayAnswer;

            $("#grammar-feedback-status").text(statusText);
            $translation.text(item.translation ? "Переклад: " + item.translation : "");
            $explanation.text(item.explanation || "");
        }

        if (!isCorrect) {
            $whyWrap.removeClass("hidden");
            if (grammarMode === "translation") {
                $overrideBtn.removeClass("hidden");
            }
            if (item.deepExplanation) {
                $whyBox.text(item.deepExplanation).removeClass("hidden");
                $whyBtn.text("Сховати розбір");
            }
        }
    }

    function submitGrammarAnswer(rawAnswer) {
        if (questions.length === 0 || questionStates[currentIndex] !== null) return;

        const cleanedInput = String(rawAnswer || "").trim();
        if (!cleanedInput) {
            $("#grammar-error").text("Введіть вашу відповідь!");
            return;
        }

        const item = questions[currentIndex];
        const isCorrect = answersMatch(cleanedInput, item.answer);

        userAnswers[currentIndex] = cleanedInput;
        questionStates[currentIndex] = isCorrect;
        if (window.TrainerAnalytics) {
            window.TrainerAnalytics.recordAnswer({ category: "grammar", isCorrect: isCorrect });
        }

        if (isCorrect) {
            correctCount++;
            $("#grammar-correct-count").text(correctCount);
        } else {
            wrongCount++;
            $("#grammar-wrong-count").text(wrongCount);
        }

        renderCurrentQuestion();

        if (!questionStates.includes(null)) {
            setTimeout(showGrammarResults, 1200);
        }
    }

    async function submitTranslationAnswer() {
        if (questions.length === 0 || questionStates[currentIndex] !== null || isEvaluating) return;

        const idx = currentIndex;
        const item = questions[idx];
        if (!item || !item.sourceSentence) return;

        const rawInput = $("#grammar-translation-input").val().trim();
        if (!rawInput) {
            $("#grammar-error").text(isGrammarEnToUa()
                ? "Напишіть ваш переклад українською!"
                : "Напишіть ваш переклад англійською!");
            return;
        }

        const batchIdAtSubmit = activeBatchRequestId;
        const evalId = ++activeEvalRequestId;
        if (activeEvalController) {
            activeEvalController.abort();
        }
        const controller = new AbortController();
        activeEvalController = controller;

        isEvaluating = true;
        $("#grammar-error").text("");
        $("#grammar-translation-input").prop("disabled", true);
        $("#grammar-translation-check-btn").prop("disabled", true).text("Перевірка...");

        try {
            const promptText = buildTranslationEvalPrompt(item, rawInput);
            const ev = await window.TrainerGemini.requestJson(promptText, TRANSLATION_EVAL_SCHEMA, {
                expectArray: false,
                temperature: 0.25,
                signal: controller.signal
            });

            if (batchIdAtSubmit !== activeBatchRequestId || evalId !== activeEvalRequestId || questions[idx] !== item) {
                return;
            }

            const isCorrect = Boolean(ev && ev.isCorrect);
            const fallbackRef = String(item.referenceTranslation || "").trim();
            userAnswers[idx] = rawInput;
            questionStates[idx] = isCorrect;
            evalResults[idx] = {
                isCorrect: isCorrect,
                verdict: String((ev && ev.verdict) || (isCorrect ? "Вірно" : "Є помилки")).trim(),
                corrected: String((ev && ev.corrected) || fallbackRef).trim(),
                naturalVersion: String((ev && ev.naturalVersion) || fallbackRef).trim(),
                explanation: String((ev && ev.explanation) || "").trim()
            };

            if (window.TrainerAnalytics) {
                window.TrainerAnalytics.recordAnswer({ category: "grammar", isCorrect: isCorrect });
            }

            if (isCorrect) {
                correctCount++;
                $("#grammar-correct-count").text(correctCount);
            } else {
                wrongCount++;
                $("#grammar-wrong-count").text(wrongCount);
            }

            if (currentIndex === idx) {
                renderCurrentQuestion();
            }

            if (!questionStates.includes(null)) {
                setTimeout(function () {
                    if (batchIdAtSubmit === activeBatchRequestId) {
                        showGrammarResults();
                    }
                }, 1500);
            }
        } catch (error) {
            if ((error && error.name === "AbortError") || batchIdAtSubmit !== activeBatchRequestId || evalId !== activeEvalRequestId) {
                return;
            }
            $("#grammar-error").text("Помилка перевірки: " + error.message);
            $("#grammar-translation-input").prop("disabled", false);
            $("#grammar-translation-check-btn").prop("disabled", false).text("Перевірити з AI");
        } finally {
            if (evalId === activeEvalRequestId) {
                activeEvalController = null;
                isEvaluating = false;
            }
        }
    }

    function showGrammarResults() {
        const total = questions.length;
        const percentage = Math.round((correctCount / total) * 100);
        $("#grammar-modal-score").text("Вірно: " + correctCount + " з " + total + " (" + percentage + "%)");

        if (percentage >= 85) {
            $("#grammar-modal-level").text("Відмінне володіння темою!").css("color", "var(--ok)");
        } else if (percentage >= 65) {
            $("#grammar-modal-level").text("Добрий результат!").css("color", "var(--accent)");
        } else if (percentage >= 45) {
            $("#grammar-modal-level").text("Непогано, але варто переглянути теорію").css("color", "var(--warn)");
        } else {
            $("#grammar-modal-level").text("Рекомендуємо повторити правила у вкладці «Теорія»").css("color", "var(--bad)");
        }

        const $list = $("#grammar-mistakes-list");
        const $wrapper = $("#grammar-mistakes-wrapper");
        $list.empty();
        $("#grammar-result-modal .no-mistakes").remove();

        let hasMistakes = false;
        for (let i = 0; i < total; i++) {
            if (questionStates[i] === false) {
                hasMistakes = true;
                const q = questions[i];
                const $row = $("<div>").addClass("mistake-item");

                if (grammarMode === "translation") {
                    const ev = evalResults[i];
                    $row.append($("<span>").addClass("mistake-ua").text(q.sourceSentence));
                    $row.append($("<span>").addClass("mistake-user").text(userAnswers[i]));
                    $row.append($("<span>").addClass("mistake-correct").text("→ " + ((ev && ev.naturalVersion) || q.referenceTranslation)));
                    if (ev && ev.explanation) {
                        $row.append($("<span>").addClass("mistake-note").text(ev.explanation));
                    }
                } else {
                    $row.append($("<span>").addClass("mistake-ua").text(q.sentence));
                    $row.append($("<span>").addClass("mistake-user").text(userAnswers[i]));
                    $row.append($("<span>").addClass("mistake-correct").text("→ " + q.answer));
                    if (q.explanation) {
                        $row.append($("<span>").addClass("mistake-note").text(q.explanation));
                    }
                }

                const $whyRow = $("<div>").addClass("mistake-why-row");
                const $whyBtn = $("<button>")
                    .attr("type", "button")
                    .addClass("why-btn")
                    .text(q.deepExplanation ? "Сховати розбір" : "Чому так?");
                const $whyBox = $("<div>").addClass("why-box");
                if (q.deepExplanation) {
                    $whyBox.text(q.deepExplanation);
                } else {
                    $whyBox.addClass("hidden");
                }

                $whyBtn.on("click", function () {
                    if (!$whyBox.hasClass("hidden") && q.deepExplanation) {
                        $whyBox.addClass("hidden");
                        $whyBtn.text("Чому так?");
                        return;
                    }
                    fetchDeepExplanation(i, $whyBtn, $whyBox);
                });

                $whyRow.append($whyBtn, $whyBox);
                $row.append($whyRow);
                $list.append($row);
            }
        }

        if (hasMistakes) {
            $wrapper.show();
        } else {
            $wrapper.hide();
            $("<div class='no-mistakes'>Жодної помилки в цьому раунді!</div>").insertBefore("#grammar-restart-btn");
        }

        $("#grammar-result-modal").css("display", "flex").hide().fadeIn(220);
    }

    function openSettingsModal() {
        $("#api-key-input").val(getApiKey());
        populateModelSelect(getCachedModels(), getSelectedModel());
        $("#seen-sentences-count").text(getTotalSeenCount());
        $("#settings-status").text("");
        $("#settings-modal").css("display", "flex").hide().fadeIn(180);

        if (getApiKey()) {
            loadAvailableModels(true);
        }
    }

    $(document).on("mainSectionChanged", function (event, sectionName) {
        if (!GRAMMAR_SECTIONS[sectionName]) {
            cancelPendingGrammarRequests();
            return;
        }

        const sectionChanged = activeGrammarSection !== sectionName;
        activeGrammarSection = sectionName;

        if (sectionChanged || $("#grammar-topic-select").children().length === 0) {
            cancelPendingGrammarRequests();
            populateTopics(sectionName);
            questions = [];
            currentIndex = 0;
            correctCount = 0;
            wrongCount = 0;
            questionStates = [];
            userAnswers = [];
            evalResults = [];
            $("#grammar-correct-count").text(0);
            $("#grammar-wrong-count").text(0);
        }

        updateApiVisibility();
        if (getApiKey() && questions.length === 0) {
            fetchGrammarBatch();
        } else {
            renderCurrentQuestion();
        }
    });

    $("#grammar-topic-select").on("change", function () {
        if (getApiKey()) {
            fetchGrammarBatch();
        } else {
            cancelPendingGrammarRequests();
        }
    });

    $(".grammar-mode-btn").click(function () {
        const selectedMode = $(this).data("grammar-mode");
        if (selectedMode === grammarMode) return;

        const formatChanged = (grammarMode === "translation") !== (selectedMode === "translation");
        grammarMode = selectedMode;
        $(".grammar-mode-btn").removeClass("active");
        $(this).addClass("active");

        if (formatChanged) {
            cancelPendingGrammarRequests();
            questions = [];
            currentIndex = 0;
            correctCount = 0;
            wrongCount = 0;
            questionStates = [];
            userAnswers = [];
            evalResults = [];
            $("#grammar-correct-count").text(0);
            $("#grammar-wrong-count").text(0);
            if (getApiKey()) {
                fetchGrammarBatch();
            } else {
                renderCurrentQuestion();
            }
            return;
        }

        if (activeBatchController) {
            updateGrammarModeUI();
            return;
        }

        renderCurrentQuestion();
    });

    $(".grammar-dir-btn").click(function () {
        const nextDir = $(this).data("grammar-dir");
        if (!nextDir || nextDir === translationDirection) return;

        cancelPendingGrammarRequests();
        translationDirection = nextDir;
        localStorage.setItem(STORAGE_GRAMMAR_DIR_KEY, translationDirection);
        syncGrammarDirectionButtons();

        questions = [];
        currentIndex = 0;
        correctCount = 0;
        wrongCount = 0;
        questionStates = [];
        userAnswers = [];
        evalResults = [];
        $("#grammar-correct-count").text(0);
        $("#grammar-wrong-count").text(0);

        if (getApiKey()) {
            fetchGrammarBatch();
        } else {
            renderCurrentQuestion();
        }
    });

    $("#generate-grammar-btn").click(function () {
        fetchGrammarBatch();
    });

    $("#grammar-check-btn").click(function () {
        submitGrammarAnswer($("#grammar-input").val());
    });

    $("#grammar-input").on("keydown", function (e) {
        if (e.key === "Enter") {
            submitGrammarAnswer($("#grammar-input").val());
        }
    });

    $("#grammar-translation-check-btn").click(function () {
        submitTranslationAnswer();
    });

    $("#grammar-translation-input").on("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submitTranslationAnswer();
        }
    });

    $("#grammar-why-btn").click(function () {
        const $btn = $(this);
        const $box = $("#grammar-why-box");
        const item = questions[currentIndex];
        if (!item) return;

        if (!$box.hasClass("hidden") && item.deepExplanation) {
            $box.addClass("hidden");
            $btn.text("Чому так?");
            return;
        }
        fetchDeepExplanation(currentIndex, $btn, $box);
    });

    $("#grammar-override-btn").click(function () {
        if (grammarMode !== "translation" || questionStates[currentIndex] !== false) return;

        questionStates[currentIndex] = true;
        wrongCount = Math.max(0, wrongCount - 1);
        correctCount++;
        $("#grammar-correct-count").text(correctCount);
        $("#grammar-wrong-count").text(wrongCount);

        if (evalResults[currentIndex]) {
            evalResults[currentIndex].isCorrect = true;
            evalResults[currentIndex].verdict = "Зараховано (сенс передано)";
        }

        renderCurrentQuestion();
    });

    $("#grammar-speak-btn").click(function (e) {
        e.stopPropagation();
        const text = $(this).data("text");
        if (text && window.TrainerSpeech) {
            window.TrainerSpeech.speak(text, $(this));
        }
    });

    $("#grammar-next-btn").click(function () {
        if (currentIndex < questions.length - 1) {
            currentIndex++;
            renderCurrentQuestion();
        }
    });

    $("#grammar-prev-btn").click(function () {
        if (currentIndex > 0) {
            currentIndex--;
            renderCurrentQuestion();
        }
    });

    $(document).on("keydown", function (e) {
        if ($("#section-grammar").hasClass("hidden") || questions.length === 0) return;
        if ($(".modal-overlay:visible").length > 0) return;

        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") return;

        if (e.key === "ArrowRight" && currentIndex < questions.length - 1) {
            currentIndex++;
            renderCurrentQuestion();
        } else if (e.key === "ArrowLeft" && currentIndex > 0) {
            currentIndex--;
            renderCurrentQuestion();
        } else if (grammarMode === "choice" && ["1", "2", "3", "4"].includes(e.key) && questionStates[currentIndex] === null) {
            const idx = Number(e.key) - 1;
            const item = questions[currentIndex];
            if (item && item.options && item.options[idx] !== undefined) {
                submitGrammarAnswer(item.options[idx]);
            }
        }
    });

    $("#grammar-restart-btn").click(function () {
        fetchGrammarBatch();
    });

    $("#grammar-close-result-btn").click(function () {
        $("#grammar-result-modal").fadeOut(180);
    });

    $("#open-settings-btn, #open-settings-inline-btn").click(openSettingsModal);

    $("#refresh-models-btn").click(function () {
        loadAvailableModels(false);
    });

    $("#close-settings-btn").click(function () {
        $("#settings-modal").fadeOut(180);
    });

    $("#save-settings-btn").click(function () {
        const enteredKey = $("#api-key-input").val().trim();
        const selectedModel = $("#model-select").val() || DEFAULT_MODEL;

        if (enteredKey) {
            localStorage.setItem(STORAGE_API_KEY, enteredKey);
        } else {
            localStorage.removeItem(STORAGE_API_KEY);
        }
        localStorage.setItem(STORAGE_MODEL_KEY, selectedModel);

        $("#settings-status").text("Збережено!");
        updateApiVisibility();
        $(document).trigger("geminiSettingsUpdated");

        setTimeout(function () {
            $("#settings-modal").fadeOut(180);
            if (enteredKey && !$("#section-grammar").hasClass("hidden") && questions.length === 0) {
                fetchGrammarBatch();
            }
        }, 420);
    });

    $("#clear-history-btn").click(function () {
        localStorage.removeItem(STORAGE_SEEN_KEY);
        $("#seen-sentences-count").text(0);
        $("#settings-status").text("Історію пройдених речень очищено");
    });

    populateModelSelect(getCachedModels(), getSelectedModel());
    populateTopics(activeGrammarSection);
    updateApiVisibility();
});
