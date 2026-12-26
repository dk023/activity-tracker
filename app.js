// ==========================================
// STATE MANAGEMENT & LOCAL STORAGE
// ==========================================

const STORAGE_KEY = 'habit_streak_data_v2';

// Initial state struct
let appState = {
    daily_streak_count: 0,
    last_activity_date: null,
    habits: [] // Array of {id, habit_name, streak_count, last_completed_date}
};

// ==========================================
// AUDIO SYNTHESIS
// ==========================================
let audioCtx = null;

function playSuccessSound() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    // Friendly, game-like "bloop" up tone
    oscillator.frequency.setValueAtTime(400, audioCtx.currentTime); 
    oscillator.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.1);
    
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.3);
}

// ==========================================
// DATE VERIFICATION LOGIC
// ==========================================

function getTodayString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getYesterdayString() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getDaysDifference(dateString1, dateString2) {
    if (!dateString1 || !dateString2) return Infinity;
    const d1 = new Date(`${dateString1}T00:00:00Z`);
    const d2 = new Date(`${dateString2}T00:00:00Z`);
    const diffMs = d2 - d1;
    return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

// ==========================================
// INITIALIZATION
// ==========================================

function loadState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        appState = JSON.parse(saved);
    }
    evaluateDailyConsistency();
    renderApp();
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    renderApp();
}

/** Evaluates date rules on boot to clear out missed streaks */
function evaluateDailyConsistency() {
    const today = getTodayString();
    
    // Check Global daily streak
    if (appState.last_activity_date) {
        const diff = getDaysDifference(appState.last_activity_date, today);
        if (diff > 1) {
            // Missed a whole day or more, reset global streak
            appState.daily_streak_count = 0;
            // No need to nullify activity date because changing the count to 0 handles it logically
        }
    }
    
    // Check Individual habits
    appState.habits.forEach(h => {
        if (h.last_completed_date) {
            const hDiff = getDaysDifference(h.last_completed_date, today);
            if (hDiff > 1) {
                // Completely missed yesterday, streak dies
                h.streak_count = 0;
                h.last_completed_date = null;
            }
        }
    });
}

// ==========================================
// DOM RENDERING LOGIC
// ==========================================
function renderApp() {
    const today = getTodayString();
    
    // 1. Header Global Streak
    document.getElementById('dailyStreakCount').textContent = appState.daily_streak_count;

    // 2. Dynamic Status Message
    const hasCompletedToday = appState.habits.some(h => getDaysDifference(h.last_completed_date, today) === 0);
    const dynamicMsg = document.getElementById('dynamicMessage');
    
    if (appState.habits.length === 0) {
        dynamicMsg.textContent = "🚀 Let's start building habits!";
        dynamicMsg.className = "dynamic-message msg-warning";
    } else if (hasCompletedToday) {
        dynamicMsg.textContent = "✅ Great job! You're consistent!";
        dynamicMsg.className = "dynamic-message msg-success";
    } else {
        dynamicMsg.textContent = "⚠️ Complete at least one habit today!";
        dynamicMsg.className = "dynamic-message msg-warning";
    }

    // 3. Render list cards
    const list = document.getElementById('habitList');
    const emptyState = document.getElementById('emptyState');
    
    // Remove existing habits
    const existingCards = list.querySelectorAll('.habit-card');
    existingCards.forEach(card => card.remove());

    if (appState.habits.length === 0) {
        emptyState.style.display = "block";
    } else {
        emptyState.style.display = "none";
        
        appState.habits.forEach(habit => {
            const isCompletedToday = getDaysDifference(habit.last_completed_date, today) === 0;
            
            const card = document.createElement('div');
            card.className = `habit-card ${isCompletedToday ? 'finished-today' : ''}`;
            card.dataset.id = habit.id;
            
            card.innerHTML = `
                <div class="habit-info-group">
                    <div class="check-circle" onclick="toggleHabit('${habit.id}')">
                        <svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <div class="habit-text">
                        <h3>${habit.habit_name}</h3>
                        <div class="streak-count">🔥 ${habit.streak_count} days</div>
                    </div>
                </div>
                <button class="btn-delete" onclick="deleteHabit('${habit.id}', this)" aria-label="Delete">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                </button>
            `;
            list.appendChild(card);
        });
    }
}

// ==========================================
// ACTIONS (Create, Delete, Toggle)
// ==========================================

window.addHabit = function(name) {
    if (!name.trim()) return;
    
    // Duplicate blocker
    if (appState.habits.find(h => h.habit_name.toLowerCase() === name.trim().toLowerCase())) {
        alert("Wait, you already have this habit!");
        return;
    }

    appState.habits.push({
        id: 'hab_' + Date.now().toString(36) + Math.random().toString(36).substr(2),
        habit_name: name.trim(),
        streak_count: 0,
        last_completed_date: null
    });
    
    saveState();
}

window.deleteHabit = function(id, btnElement) {
    const card = btnElement.closest('.habit-card');
    card.classList.add('slide-out');
    
    // Give animation time to play before destructive state flush
    setTimeout(() => {
        appState.habits = appState.habits.filter(h => h.id !== id);
        saveState();
    }, 280);
}

window.toggleHabit = function(id) {
    const today = getTodayString();
    const habit = appState.habits.find(h => h.id === id);
    if (!habit) return;

    const diff = getDaysDifference(habit.last_completed_date, today);

    // Rule: if diff is 0, we are un-checking it because they tapped again today
    if (diff === 0) {
        habit.streak_count = Math.max(0, habit.streak_count - 1);
        habit.last_completed_date = habit.streak_count > 0 ? getYesterdayString() : null;
        
        rollbackGlobalStreakIfNeeded();
        saveState();
        return;
    } 
    
    // MARK AS DONE
    playSuccessSound();

    if (diff === 1) {
        // Core rule: completed yesterday -> streak + 1
        habit.streak_count += 1;
    } else {
        // Core rule: missed -> reset streak
        habit.streak_count = 1;
    }
    
    habit.last_completed_date = today;

    // Check Global consistency rules
    verifyGlobalActivityTap();
    
    saveState();
}

/** Evaluates the global streak upon checking off a habit */
function verifyGlobalActivityTap() {
    const today = getTodayString();
    const globalDiff = getDaysDifference(appState.last_activity_date, today);
    
    if (globalDiff === 1) {
        // Consecutive global consistency
        appState.daily_streak_count += 1;
        appState.last_activity_date = today;
    } else if (globalDiff > 1 || !appState.last_activity_date) {
        // Missed or fresh
        appState.daily_streak_count = 1;
        appState.last_activity_date = today;
    }
    // Prevent double count if globalDiff === 0
}

/** If user un-checks the ONLY habit completed today, remove the global streak bump */
function rollbackGlobalStreakIfNeeded() {
    const today = getTodayString();
    const hasCompletedToday = appState.habits.some(h => getDaysDifference(h.last_completed_date, today) === 0);
    
    if (!hasCompletedToday && appState.last_activity_date === today) {
        appState.daily_streak_count = Math.max(0, appState.daily_streak_count - 1);
        appState.last_activity_date = appState.daily_streak_count > 0 ? getYesterdayString() : null;
    }
}

// ==========================================
// MODAL LOGIC & LISTENERS
// ==========================================

const addModal = document.getElementById('addModal');
const fabButton = document.getElementById('fabButton');
const cancelBtn = document.getElementById('cancelBtn');
const saveBtn = document.getElementById('saveBtn');
const habitInput = document.getElementById('habitInput');

function openModal() {
    addModal.classList.add('active');
    habitInput.value = '';
    setTimeout(() => habitInput.focus(), 150);
}

function closeModal() {
    addModal.classList.remove('active');
    habitInput.blur();
}

fabButton.addEventListener('click', openModal);
cancelBtn.addEventListener('click', closeModal);

saveBtn.addEventListener('click', () => {
    if (habitInput.value.trim()) {
        addHabit(habitInput.value);
        closeModal();
    }
});

habitInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && habitInput.value.trim()) {
        addHabit(habitInput.value);
        closeModal();
    }
});

addModal.addEventListener('click', (e) => {
    if (e.target === addModal) {
        closeModal();
    }
});

// Bind initiation
document.addEventListener('DOMContentLoaded', loadState);
