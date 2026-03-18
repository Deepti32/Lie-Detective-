// DOM Elements
const screens = {
    landing: document.getElementById('landing-screen'),
    testing: document.getElementById('testing-screen'),
    result: document.getElementById('result-screen')
};

const buttons = {
    start: document.getElementById('start-btn'),
    submit: document.getElementById('submit-btn'),
    restart: document.getElementById('restart-btn')
};

const testingUI = {
    question: document.getElementById('question-text'),
    input: document.getElementById('answer-input'),
    progressBar: document.getElementById('progress-bar')
};

const resultUI = {
    delay: document.getElementById('res-delay-val'),
    backspaces: document.getElementById('res-bs-val'),
    pauses: document.getElementById('res-pauses-val'),
    wpm: document.getElementById('res-wpm-val'),
    scoreCircle: document.getElementById('lie-score-circle'),
    scoreText: document.getElementById('lie-score-text'),
    verdict: document.getElementById('verdict-text')
};

// Questions Bank
const questions = [
    "Where were you last Friday night between 9 PM and 11 PM?",
    "Describe in detail the last time you stole something, even if it was small.",
    "Have you ever lied on your resume? If so, what was the lie?",
    "Who is the one person you secretly dislike but pretend to be friendly with? Why?",
    "What is the biggest secret you are currently keeping from your family?"
];

// Tracking Variables
let currentQuestion = "";
let questionShownTime = 0;
let firstKeypressTime = 0;
let lastKeypressTime = 0;
let finalSubmitTime = 0;

let metrics = {
    responseDelay: 0,   // ms between question shown and first key
    backspaceCount: 0,  // nr of backspaces
    typingPauses: 0,    // nr of pauses > 1.5s
    typingDuration: 0,  // ms between first and last key
    charCount: 0
};

let pauseTimer = null;
let isTyping = false;

// Initialization
function init() {
    buttons.start.addEventListener('click', startTest);
    buttons.submit.addEventListener('click', finishTest);
    buttons.restart.addEventListener('click', resetApp);
    
    testingUI.input.addEventListener('keydown', handleKeyDown);
    testingUI.input.addEventListener('input', handleInput);
}

// Navigation
function switchScreen(screenName) {
    Object.values(screens).forEach(screen => {
        screen.classList.remove('active');
        screen.classList.add('hidden');
    });
    screens[screenName].classList.remove('hidden');
    screens[screenName].classList.add('active');
}

// Core Logic
function startTest() {
    resetMetrics();
    switchScreen('testing');
    
    // Select random question
    currentQuestion = questions[Math.floor(Math.random() * questions.length)];
    testingUI.question.textContent = currentQuestion;
    
    // Aesthetic progress bar load
    setTimeout(() => {
        testingUI.progressBar.style.width = '100%';
    }, 100);

    questionShownTime = Date.now();
    testingUI.input.focus();
}

function handleKeyDown(e) {
    if (!firstKeypressTime) {
        firstKeypressTime = Date.now();
        metrics.responseDelay = firstKeypressTime - questionShownTime;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
        metrics.backspaceCount++;
    }

    buttons.submit.disabled = testingUI.input.value.trim().length < 10;
}

function handleInput() {
    isTyping = true;
    lastKeypressTime = Date.now();
    metrics.charCount = testingUI.input.value.length;

    // Detect pauses
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(() => {
        if (isTyping && testingUI.input.value.trim().length > 0) {
            metrics.typingPauses++;
        }
        isTyping = false;
    }, 1500); // 1.5 seconds without typing is considered a pause
}

function finishTest() {
    finalSubmitTime = Date.now();
    clearTimeout(pauseTimer);
    
    if (!lastKeypressTime) lastKeypressTime = finalSubmitTime;
    metrics.typingDuration = lastKeypressTime - firstKeypressTime;

    calculateResults();
    switchScreen('result');
}

function calculateResults() {
    // 1. Calculate WPM (Words Per Minute)
    // Assume avg word is 5 chars
    let words = testingUI.input.value.trim().split(/\s+/).filter(word => word.length > 0).length;
    let minutesContent = metrics.typingDuration / 60000;
    let wpm = minutesContent > 0 ? Math.round(words / minutesContent) : 0;

    // 2. Score Calculation Engine 
    /*
        Rule-based heuristic:
        - Response Delay: Normal is < 3s. > 3s adds to lie probability.
        - Backspaces: High backspace ratio (backspaces per character) implies story changing.
        - Pauses: Pausing implies cognitive load (fabricating details).
    */

    let score = 0;

    // Evaluate Delay (Max 30 points)
    let delaySecs = metrics.responseDelay / 1000;
    if (delaySecs > 3) {
        score += Math.min(30, (delaySecs - 3) * 5); 
    }

    // Evaluate Backspaces (Max 35 points)
    // Ratio of backspaces to final length
    let bsRatio = metrics.charCount > 0 ? metrics.backspaceCount / metrics.charCount : 0;
    if (bsRatio > 0.05) {
        score += Math.min(35, (bsRatio - 0.05) * 200);
    }

    // Evaluate Pauses (Max 35 points)
    // Expected 1 pause per 20 seconds of typing
    let expectedPauses = metrics.typingDuration > 0 ? Math.floor(delaySecs / 20) : 0;
    if (metrics.typingPauses > expectedPauses) {
        score += Math.min(35, (metrics.typingPauses - expectedPauses) * 10);
    }

    // Cap at 98% because ML is never 100% sure setup
    let finalScore = Math.min(98, Math.round(score));
    
    // Update UI
    resultUI.delay.textContent = delaySecs.toFixed(1) + 's';
    resultUI.backspaces.textContent = metrics.backspaceCount;
    resultUI.pauses.textContent = metrics.typingPauses;
    resultUI.wpm.textContent = wpm;

    animateScore(finalScore);
}

function animateScore(targetScore) {
    let currentScore = 0;
    let duration = 2500; // 2.5 seconds
    let intervalTime = 20;
    let step = targetScore / (duration / intervalTime);

    // Initial state check
    if (targetScore === 0) {
        setVerdict(0);
        return;
    }

    let counter = setInterval(() => {
        currentScore += step;
        if (currentScore >= targetScore) {
            currentScore = targetScore;
            clearInterval(counter);
            setVerdict(targetScore);
            
            // Add pulse animation on finish
            resultUI.scoreCircle.style.boxShadow = `
                0 10px 40px rgba(0,0,0,0.5),
                inset 0 4px 10px rgba(0,0,0,0.5),
                0 0 30px ${getScoreColor(currentScore, 0.4)}
            `;
        }
        
        resultUI.scoreText.textContent = Math.round(currentScore) + '%';
        
        let color = getScoreColor(currentScore);
        resultUI.scoreCircle.style.background = `conic-gradient(${color} ${currentScore * 3.6}deg, rgba(255,255,255,0.05) 0deg)`;
        
    }, intervalTime);
}

function getScoreColor(score, alpha = 1) {
    if (score < 30) return `rgba(0, 230, 118, ${alpha})`; // var(--success)
    if (score < 65) return `rgba(255, 214, 0, ${alpha})`; // var(--warning)
    return `rgba(255, 23, 68, ${alpha})`; // var(--danger)
}

function setVerdict(score) {
    let verdictObj = resultUI.verdict;
    
    // Remove old animation classes
    resultUI.scoreCircle.classList.remove('score-animate-high', 'score-animate-mid', 'score-animate-low');
    
    if (score < 30) {
        verdictObj.textContent = "High Truth Probability";
        verdictObj.style.color = "var(--success)";
        verdictObj.style.borderColor = "rgba(0, 230, 118, 0.3)";
        verdictObj.style.background = "rgba(0, 230, 118, 0.05)";
        resultUI.scoreCircle.classList.add('score-animate-low');
    } else if (score < 65) {
        verdictObj.textContent = "Inconclusive / Mild Stress";
        verdictObj.style.color = "var(--warning)";
        verdictObj.style.borderColor = "rgba(255, 214, 0, 0.3)";
        verdictObj.style.background = "rgba(255, 214, 0, 0.05)";
        resultUI.scoreCircle.classList.add('score-animate-mid');
    } else {
        verdictObj.textContent = "Deception Detected";
        verdictObj.style.color = "var(--danger)";
        verdictObj.style.borderColor = "rgba(255, 23, 68, 0.3)";
        verdictObj.style.background = "rgba(255, 23, 68, 0.05)";
        resultUI.scoreCircle.classList.add('score-animate-high');
    }
}

function resetApp() {
    testingUI.input.value = "";
    testingUI.progressBar.style.width = '0%';
    buttons.submit.disabled = true;
    
    resultUI.scoreCircle.style.background = `conic-gradient(rgba(255,255,255,0.05) 100%, transparent 0)`;
    resultUI.scoreCircle.style.boxShadow = `0 10px 40px rgba(0,0,0,0.5), inset 0 4px 10px rgba(0,0,0,0.5)`;
    resultUI.scoreCircle.classList.remove('score-animate-high', 'score-animate-mid', 'score-animate-low');
    
    resultUI.scoreText.textContent = "0%";
    resultUI.verdict.textContent = "Compiling...";
    resultUI.verdict.style.color = "var(--text-secondary)";
    resultUI.verdict.style.borderColor = "var(--card-border)";
    resultUI.verdict.style.background = "rgba(255,255,255,0.03)";
    
    switchScreen('landing');
}

function resetMetrics() {
    questionShownTime = 0;
    firstKeypressTime = 0;
    lastKeypressTime = 0;
    finalSubmitTime = 0;
    isTyping = false;
    clearTimeout(pauseTimer);

    metrics = {
        responseDelay: 0,
        backspaceCount: 0,
        typingPauses: 0,
        typingDuration: 0,
        charCount: 0
    };
}

// Boot
window.onload = init;
