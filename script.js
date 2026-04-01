// DeepSeek API 配置
const API_KEY = 'sk-dfc1128df3954d059699df48b8676714';
const API_URL = 'https://api.deepseek.com/chat/completions';

// DOM 元素
const messagesContainer = document.getElementById('messages');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const loadingOverlay = document.getElementById('loading');
const themeBtn = document.getElementById('themeBtn');
const menuBtn = document.getElementById('menuBtn');
const sidebar = document.getElementById('sidebar');
const closeSidebar = document.getElementById('closeSidebar');
const subjectGrid = document.getElementById('subjectGrid');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistory');
const currentSubjectSpan = document.querySelector('#currentSubject span');
const reviewModal = document.getElementById('reviewModal');
const closeReview = document.getElementById('closeReview');
const openReview = document.getElementById('openReview');
const modal = document.getElementById('suggestionModal');
const closeModal = document.getElementById('closeModal');

// 科目配置
const subjects = {
    general: { name: '通用', icon: '🌟', prompt: '你是一位专业的AI教学助手。你的任务是帮助学生解答学习中的问题，并提供相关的知识点总结。回答要清晰、有条理，并在适当的时候列出相关的知识点。' },
    math: { name: '数学', icon: '📐', prompt: '你是一位专业的数学老师。你的任务是帮助学生解答数学问题，提供详细的解题步骤和思路，并总结相关的数学知识点和公式。回答要清晰、有条理。' },
    physics: { name: '物理', icon: '⚡', prompt: '你是一位专业的物理老师。你的任务是帮助学生解答物理问题，解释物理原理和现象，提供相关的公式和概念。回答要清晰、有条理。' },
    chemistry: { name: '化学', icon: '🧪', prompt: '你是一位专业的化学老师。你的任务是帮助学生解答化学问题，解释化学反应和原理，提供相关的知识点和方程式。回答要清晰、有条理。' },
    english: { name: '英语', icon: '📖', prompt: '你是一位专业的英语老师。你的任务是帮助学生解答英语问题，包括语法、词汇、阅读理解等，提供详细的解释和例句。回答要用中文或英文皆可，保持清晰有条理。' },
    chinese: { name: '语文', icon: '✍️', prompt: '你是一位专业的语文老师。你的任务是帮助学生解答语文问题，包括阅读理解、作文思路、文言文翻译等，提供详细的分析和建议。回答要清晰、有条理。' }
};

// 状态管理
let currentSubject = 'general';
let messageHistory = [
    {
        role: 'system',
        content: subjects.general.prompt
    }
];

// 学习数据
let learningData = {
    totalQuestions: 0,
    totalKnowledgePoints: 0,
    totalReviews: 0,
    correctAnswers: 0,
    subjectCounts: {},
    history: [],
    reviewHistory: [] // 复习历史记录
};

// 复习状态
let reviewState = {
    questions: [],
    currentIndex: 0,
    timeRange: '',
    results: []
};

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    loadLearningData();
    loadTheme();
    updateStats();
    renderHistory();
    bindEvents();
});

// 绑定事件
function bindEvents() {
    // 发送消息
    sendBtn.addEventListener('click', sendMessage);
    userInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // 自动调整输入框高度
    userInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
    });

    // 主题切换
    themeBtn.addEventListener('click', toggleTheme);

    // 侧边栏
    menuBtn.addEventListener('click', () => sidebar.classList.add('active'));
    closeSidebar.addEventListener('click', () => sidebar.classList.remove('active'));

    // 科目选择
    subjectGrid.addEventListener('click', function(e) {
        if (e.target.classList.contains('subject-btn')) {
            const subject = e.target.dataset.subject;
            changeSubject(subject);
        }
    });

    // 清空历史
    clearHistoryBtn.addEventListener('click', clearHistory);

    // 复习弹窗
    openReview.addEventListener('click', openReviewModal);
    closeReview.addEventListener('click', closeReviewModal);
    reviewModal.addEventListener('click', function(e) {
        if (e.target === reviewModal) closeReviewModal();
    });

    // 时间选择
    document.getElementById('timeOptions').addEventListener('click', function(e) {
        if (e.target.classList.contains('time-btn')) {
            const time = e.target.dataset.time;
            startReview(time);
        }
    });

    // 提交答案
    document.getElementById('submitAnswer').addEventListener('click', submitReviewAnswer);

    // 下一题
    document.getElementById('nextQuestion').addEventListener('click', nextQuestion);
    document.getElementById('finishReview').addEventListener('click', finishReview);

    // 弹窗
    closeModal.addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', function(e) {
        if (e.target === modal) modal.classList.remove('active');
    });
}

// 切换科目
function changeSubject(subject) {
    currentSubject = subject;

    // 更新按钮状态
    document.querySelectorAll('.subject-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.subject === subject);
    });

    // 更新显示
    currentSubjectSpan.textContent = subjects[subject].name;

    // 更新系统提示
    const systemMsg = messageHistory.find(m => m.role === 'system');
    if (systemMsg) {
        systemMsg.content = subjects[subject].prompt;
    } else {
        messageHistory.unshift({
            role: 'system',
            content: subjects[subject].prompt
        });
    }

    // 记录科目使用
    if (!learningData.subjectCounts[subject]) {
        learningData.subjectCounts[subject] = 0;
    }
    learningData.subjectCounts[subject]++;

    saveLearningData();
}

// 发送消息
async function sendMessage() {
    const message = userInput.value.trim();
    if (!message) return;

    // 添加用户消息到界面
    addUserMessage(message);

    // 清空输入框
    userInput.value = '';
    userInput.style.height = 'auto';

    // 添加到历史
    messageHistory.push({
        role: 'user',
        content: message
    });

    // 更新统计数据
    learningData.totalQuestions++;

    // 记录科目使用
    if (!learningData.subjectCounts[currentSubject]) {
        learningData.subjectCounts[currentSubject] = 0;
    }
    learningData.subjectCounts[currentSubject]++;

    // 显示加载动画
    showLoading();

    try {
        // 调用 API
        const response = await callDeepSeekAPI();

        // 解析 AI 回复
        const aiReply = response.choices[0].message.content;

        // 提取知识点
        const { mainContent, knowledgePoints } = extractKnowledgePoints(aiReply);

        // 添加 AI 消息到界面
        addAIMessage(mainContent, knowledgePoints);

        // 添加到历史
        messageHistory.push({
            role: 'assistant',
            content: aiReply
        });

        // 更新知识点统计
        learningData.totalKnowledgePoints += knowledgePoints.length;

        // 添加到历史记录（带时间戳）
        const historyItem = {
            id: Date.now(),
            question: message,
            answer: aiReply,
            subject: currentSubject,
            knowledgePoints: knowledgePoints,
            timestamp: Date.now(),
            time: new Date().toLocaleString('zh-CN', {
                month: 'numeric',
                day: 'numeric',
                hour: 'numeric',
                minute: 'numeric'
            })
        };
        learningData.history.unshift(historyItem);
        if (learningData.history.length > 50) {
            learningData.history.pop();
        }

        saveLearningData();
        updateStats();
        renderHistory();

    } catch (error) {
        console.error('API 调用失败:', error);
        addAIMessage('抱歉，我遇到了一些问题，请稍后再试。', []);
    } finally {
        hideLoading();
    }
}

// 调用 DeepSeek API
async function callDeepSeekAPI() {
    const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            model: 'deepseek-chat',
            messages: messageHistory,
            temperature: 0.7,
            max_tokens: 2000
        })
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
}

// 调用 API（通用）
async function callAPI(messages) {
    const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            model: 'deepseek-chat',
            messages: messages,
            temperature: 0.7,
            max_tokens: 2000
        })
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
}

// 提取知识点
function extractKnowledgePoints(text) {
    const patterns = [
        /(?:相关知识点|知识点|Key Points|第.*?点|📚)[：:]([\s\S]*?)$/i,
        /(?:📝|💡)\s*([\s\S]*?)$/,
    ];

    let knowledgePoints = [];
    let mainContent = text;

    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match) {
            const knowledgeText = match[1].trim();
            mainContent = text.replace(match[0], '').trim();

            knowledgePoints = knowledgeText
                .split(/[\n•\-\*]/)
                .map(item => item.trim())
                .filter(item => item.length > 0 && item.length < 50)
                .slice(0, 5);

            break;
        }
    }

    if (knowledgePoints.length === 0) {
        const listItems = text.match(/[•\-\*]\s*.+/g);
        if (listItems && listItems.length > 0) {
            knowledgePoints = listItems
                .slice(0, 5)
                .map(item => item.replace(/^[•\-\*]\s*/, '').trim());
        }
    }

    return { mainContent, knowledgePoints };
}

// 添加用户消息
function addUserMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message user-message';
    messageDiv.innerHTML = `
        <div class="avatar">👤</div>
        <div class="content">
            <div class="text">${escapeHtml(text)}</div>
        </div>
    `;
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

// 添加 AI 消息
function addAIMessage(text, knowledgePoints) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message ai-message';

    let knowledgeHtml = '';
    if (knowledgePoints.length > 0) {
        knowledgeHtml = `
            <div class="knowledge-points">
                <div class="knowledge-title">📚 相关知识点</div>
                <div class="knowledge-list">
                    ${knowledgePoints.map(point => `<span class="knowledge-tag">${escapeHtml(point)}</span>`).join('')}
                </div>
            </div>
        `;
    }

    const formattedText = formatMarkdown(text);

    messageDiv.innerHTML = `
        <div class="avatar">🤖</div>
        <div class="content">
            <div class="text">${formattedText}</div>
            ${knowledgeHtml}
        </div>
    `;
    messagesContainer.appendChild(messageDiv);
    scrollToBottom();
}

// 格式化 Markdown
function formatMarkdown(text) {
    text = text.replace(/```([\s\S]*?)```/g, '<div class="code-block">$1</div>');
    text = text.replace(/`([^`]+)`/g, '<code style="background:rgba(79,70,229,0.1);padding:2px 6px;border-radius:4px;font-family:monospace;">$1</code>');
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    text = text.replace(/\n/g, '<br>');
    return text;
}

// HTML 转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 滚动到底部
function scrollToBottom() {
    const chatContainer = document.getElementById('chatContainer');
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// 显示/隐藏加载动画
function showLoading() {
    loadingOverlay.classList.add('active');
    sendBtn.disabled = true;
}

function hideLoading() {
    loadingOverlay.classList.remove('active');
    sendBtn.disabled = false;
}

// 主题切换
function toggleTheme() {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    document.body.setAttribute('data-theme', isDark ? 'light' : 'dark');
    themeBtn.textContent = isDark ? '🌙' : '☀️';
    localStorage.setItem('theme', isDark ? 'light' : 'dark');
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        themeBtn.textContent = '☀️';
    }
}

// 历史记录
function renderHistory() {
    if (learningData.history.length === 0) {
        historyList.innerHTML = '<p class="empty-hint">暂无历史记录</p>';
        return;
    }

    historyList.innerHTML = learningData.history.slice(0, 10).map(item => `
        <div class="history-item" onclick="scrollToHistory(${item.id})">
            <div class="history-item-title">${subjects[item.subject]?.icon || '🌟'} ${escapeHtml(item.question.substring(0, 20))}${item.question.length > 20 ? '...' : ''}</div>
            <div class="history-item-time">${item.time}</div>
        </div>
    `).join('');
}

function scrollToHistory(id) {
    // 可以扩展为滚动到对应消息
    console.log('滚动到历史:', id);
}

function clearHistory() {
    if (confirm('确定要清空所有历史记录吗？')) {
        learningData.history = [];
        saveLearningData();
        renderHistory();
    }
}

// 统计数据
function updateStats() {
    document.getElementById('totalQuestions').textContent = learningData.totalQuestions;
    document.getElementById('totalKnowledgePoints').textContent = learningData.totalKnowledgePoints;
    document.getElementById('totalReviews').textContent = learningData.totalReviews;

    // 计算正确率
    const correctRate = learningData.totalReviews > 0
        ? Math.round((learningData.correctAnswers / learningData.totalReviews) * 100)
        : 0;
    document.getElementById('correctRate').textContent = correctRate + '%';

    // 找出最常问的科目
    let topSubject = '-';
    let maxCount = 0;
    for (const [subject, count] of Object.entries(learningData.subjectCounts)) {
        if (count > maxCount) {
            maxCount = count;
            topSubject = subjects[subject]?.name || subject;
        }
    }
    document.getElementById('topSubject').textContent = topSubject;
}

// 数据持久化
function saveLearningData() {
    localStorage.setItem('aiTeachingData', JSON.stringify(learningData));
}

function loadLearningData() {
    const saved = localStorage.getItem('aiTeachingData');
    if (saved) {
        try {
            learningData = JSON.parse(saved);
            // 确保新字段存在
            learningData.totalReviews = learningData.totalReviews || 0;
            learningData.correctAnswers = learningData.correctAnswers || 0;
            learningData.reviewHistory = learningData.reviewHistory || [];
        } catch (e) {
            console.error('加载数据失败:', e);
        }
    }
}

// ==================== 复习功能 ====================

// 打开复习弹窗
function openReviewModal() {
    reviewState = {
        questions: [],
        currentIndex: 0,
        timeRange: '',
        results: []
    };

    // 显示第一步
    showReviewStep(1);

    // 更新按钮状态
    updateTimeButtons();

    reviewModal.classList.add('active');
}

// 关闭复习弹窗
function closeReviewModal() {
    reviewModal.classList.remove('active');
}

// 显示复习步骤
function showReviewStep(step) {
    document.querySelectorAll('.review-step').forEach(el => {
        el.classList.add('hidden');
    });

    if (step === 1) {
        document.getElementById('reviewStep1').classList.remove('hidden');
    } else if (step === 2) {
        document.getElementById('reviewStep2').classList.remove('hidden');
    } else if (step === 3) {
        document.getElementById('reviewStep3').classList.remove('hidden');
    }
}

// 更新时间按钮状态
function updateTimeButtons() {
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;
    const oneDay = 24 * 60 * 60 * 1000;

    const timeFilters = {
        '1h': (item) => now - item.timestamp < oneHour,
        'today': (item) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return item.timestamp >= today.getTime();
        },
        'yesterday': (item) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const yesterday = today.getTime() - oneDay;
            return item.timestamp >= yesterday && item.timestamp < today.getTime();
        },
        'week': (item) => now - item.timestamp < 7 * oneDay,
        'all': () => true
    };

    const summary = document.getElementById('reviewSummary');

    for (const [time, filter] of Object.entries(timeFilters)) {
        const btn = document.querySelector(`[data-time="${time}"]`);
        const count = learningData.history.filter(filter).length;
        btn.disabled = count === 0;

        if (time === '1h') btn.textContent = `⏰ 最近1小时 (${count})`;
        else if (time === 'today') btn.textContent = `📅 今天 (${count})`;
        else if (time === 'yesterday') btn.textContent = `📆 昨天 (${count})`;
        else if (time === 'week') btn.textContent = `📆 近一周 (${count})`;
        else if (time === 'all') btn.textContent = `📚 所有历史 (${count})`;
    }

    const total = learningData.history.length;
    summary.textContent = total === 0
        ? '⚠️ 暂无学习记录，请先进行一些问答后再来复习！'
        : `📊 共 ${total} 条学习记录可复习`;
}

// 开始复习
async function startReview(timeRange) {
    reviewState.timeRange = timeRange;
    reviewState.currentIndex = 0;
    reviewState.results = [];

    // 筛选历史记录
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;
    const oneDay = 24 * 60 * 60 * 1000;

    let filteredHistory = [];

    switch (timeRange) {
        case '1h':
            filteredHistory = learningData.history.filter(item => now - item.timestamp < oneHour);
            break;
        case 'today':
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            filteredHistory = learningData.history.filter(item => item.timestamp >= today.getTime());
            break;
        case 'yesterday':
            const today2 = new Date();
            today2.setHours(0, 0, 0, 0);
            const yesterday = today2.getTime() - oneDay;
            filteredHistory = learningData.history.filter(item => item.timestamp >= yesterday && item.timestamp < today2.getTime());
            break;
        case 'week':
            filteredHistory = learningData.history.filter(item => now - item.timestamp < 7 * oneDay);
            break;
        case 'all':
        default:
            filteredHistory = [...learningData.history];
    }

    if (filteredHistory.length === 0) {
        alert('该时间范围内没有学习记录！');
        return;
    }

    // 显示加载
    showLoading(true, '正在生成复习题目...');

    try {
        // 准备题目生成
        const historyText = filteredHistory.map((item, i) =>
            `【问题${i + 1}】${item.question}\n【答案/知识点】${item.answer}`
        ).join('\n\n');

        // 调用 AI 生成复习题
        const questionPrompt = `你是一位出题老师。请根据以下学习记录，生成3-5道复习题，帮助学生巩固已学知识。

${historyText}

请生成复习题目，要求：
1. 题目要有针对性，能检验学生对知识点的掌握程度
2. 题型可以是：简答题、填空题、选择题（出题但不提供选项）
3. 每道题后标注对应的原问题编号

请用以下JSON格式返回：
{
    "questions": [
        {
            "question": "题目内容",
            "hint": "提示或解题思路",
            "originalIndex": 原问题编号
        }
    ]
}`;

        const response = await callAPI([
            { role: 'user', content: questionPrompt }
        ]);

        let questions = [];
        try {
            const content = response.choices[0].message.content;
            // 尝试解析 JSON
            const match = content.match(/\{[\s\S]*\}/);
            if (match) {
                const parsed = JSON.parse(match[0]);
                questions = parsed.questions || [];
            }
        } catch (e) {
            console.error('解析题目失败:', e);
        }

        // 如果 AI 生成失败，使用默认题目
        if (questions.length === 0) {
            questions = filteredHistory.slice(0, 3).map((item, i) => ({
                question: `请简述你对"${item.question.substring(0, 30)}..."这个问题的理解。`,
                hint: '回顾之前 AI 给出的回答，总结关键知识点。',
                originalIndex: i
            }));
        }

        reviewState.questions = questions;
        reviewState.currentIndex = 0;

        hideLoading();
        showReviewStep(2);
        renderCurrentQuestion();

    } catch (error) {
        console.error('生成题目失败:', error);
        hideLoading();
        alert('生成复习题目失败，请稍后再试！');
    }
}

// 显示当前题目
function renderCurrentQuestion() {
    const question = reviewState.questions[reviewState.currentIndex];
    const total = reviewState.questions.length;

    document.getElementById('questionNum').textContent = `第 ${reviewState.currentIndex + 1} 题`;
    document.getElementById('questionProgress').textContent = `${reviewState.currentIndex + 1}/${total}`;
    document.getElementById('questionContent').innerHTML = `
        <p>${question.question}</p>
        ${question.hint ? `<p style="margin-top: 10px; color: var(--text-secondary); font-size: 13px;">💡 提示：${question.hint}</p>` : ''}
    `;

    // 重置答案区域
    document.getElementById('reviewAnswer').value = '';
    document.getElementById('answerSection').classList.remove('hidden');
    document.getElementById('answerResult').classList.add('hidden');
    document.getElementById('answerResult').className = 'answer-result hidden';
    document.getElementById('reviewNav').classList.add('hidden');

    // 更新下一题按钮文字
    const nextBtn = document.getElementById('nextQuestion');
    const finishBtn = document.getElementById('finishReview');
    if (reviewState.currentIndex >= total - 1) {
        nextBtn.classList.add('hidden');
        finishBtn.classList.remove('hidden');
    } else {
        nextBtn.classList.remove('hidden');
        finishBtn.classList.add('hidden');
    }
}

// 提交答案
async function submitReviewAnswer() {
    const answer = document.getElementById('reviewAnswer').value.trim();
    if (!answer) {
        alert('请先输入答案！');
        return;
    }

    const question = reviewState.questions[reviewState.currentIndex];

    // 显示加载
    showLoading(true, '正在评判答案...');

    try {
        // 调用 AI 评判答案
        const judgePrompt = `你是一位严格的老师。请评判学生的答案是否正确。

【原问题】
${question.question}

【正确答案/知识点】
根据之前的学习，这个问题的参考答案要点包括：${question.hint || '需要根据题意自由发挥'}

【学生答案】
${answer}

请评判学生答案，并给出反馈。要求：
1. 指出答案正确或错误
2. 给出简要解释
3. 如果错误，给出正确答案要点

请用以下JSON格式返回：
{
    "isCorrect": true/false,
    "feedback": "评判反馈内容"
}`;

        const response = await callAPI([
            { role: 'user', content: judgePrompt }
        ]);

        const content = response.choices[0].message.content;
        let result = { isCorrect: false, feedback: '无法评判，请自行检查答案。' };

        try {
            const match = content.match(/\{[\s\S]*\}/);
            if (match) {
                result = JSON.parse(match[0]);
            }
        } catch (e) {
            console.error('解析评判结果失败:', e);
        }

        // 记录结果
        reviewState.results.push({
            question: question.question,
            answer: answer,
            isCorrect: result.isCorrect,
            feedback: result.feedback
        });

        // 更新统计
        learningData.totalReviews++;
        if (result.isCorrect) {
            learningData.correctAnswers++;
        }
        saveLearningData();
        updateStats();

        // 显示结果
        hideLoading();
        document.getElementById('answerSection').classList.add('hidden');
        const resultDiv = document.getElementById('answerResult');
        resultDiv.classList.remove('hidden');
        resultDiv.className = `answer-result ${result.isCorrect ? 'correct' : 'incorrect'}`;
        resultDiv.innerHTML = `
            <div class="result-header ${result.isCorrect ? 'correct' : 'incorrect'}">
                ${result.isCorrect ? '✅ 回答正确！' : '❌ 回答错误'}
            </div>
            <div class="result-content">${result.feedback}</div>
        `;
        document.getElementById('reviewNav').classList.remove('hidden');

    } catch (error) {
        console.error('评判答案失败:', error);
        hideLoading();
        alert('评判答案失败，请稍后再试！');
    }
}

// 下一题
function nextQuestion() {
    reviewState.currentIndex++;
    renderCurrentQuestion();
}

// 完成复习
function finishReview() {
    // 统计结果
    const total = reviewState.results.length;
    const correct = reviewState.results.filter(r => r.isCorrect).length;
    const rate = total > 0 ? Math.round((correct / total) * 100) : 0;

    document.getElementById('reviewResultSummary').innerHTML = `
        <div class="result-stat">
            <span class="result-stat-label">总题数</span>
            <span class="result-stat-value">${total} 题</span>
        </div>
        <div class="result-stat">
            <span class="result-stat-label">正确数</span>
            <span class="result-stat-value">${correct} 题</span>
        </div>
        <div class="result-stat">
            <span class="result-stat-label">正确率</span>
            <span class="result-stat-value">${rate}%</span>
        </div>
        <div class="result-stat">
            <span class="result-stat-label">时间范围</span>
            <span class="result-stat-value">${getTimeRangeName(reviewState.timeRange)}</span>
        </div>
    `;

    showReviewStep(3);
}

// 获取时间范围名称
function getTimeRangeName(timeRange) {
    const names = {
        '1h': '最近1小时',
        'today': '今天',
        'yesterday': '昨天',
        'week': '近一周',
        'all': '所有历史'
    };
    return names[timeRange] || timeRange;
}

// 显示加载（支持自定义文字）
function showLoading(show, text = 'AI 正在思考...') {
    const loadingText = loadingOverlay.querySelector('p');
    if (loadingText) loadingText.textContent = text;
    if (show) {
        loadingOverlay.classList.add('active');
    }
}

// 页面加载完成
console.log('🎓 AI 智能教学辅助平台已启动！');
console.log('🧠 复习功能已加载');
console.log('📊 学习数据:', learningData);