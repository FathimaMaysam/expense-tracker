// ── STORAGE HELPERS ────────────────────────────────────────────
const KEYS = { users: 'et_users', expenses: 'et_expenses_' };

function loadUsers() {
    try { return JSON.parse(localStorage.getItem(KEYS.users)) || [{ username: 'admin', password: 'admin123' }]; }
    catch { return [{ username: 'admin', password: 'admin123' }]; }
}

function saveUsers() {
    localStorage.setItem(KEYS.users, JSON.stringify(users));
}

function loadExpenses(username) {
    try { return JSON.parse(localStorage.getItem(KEYS.expenses + username)) || []; }
    catch { return []; }
}

function saveExpenses() {
    localStorage.setItem(KEYS.expenses + currentUser, JSON.stringify(expenses));
}

// ── STATE ──────────────────────────────────────────────────────
let users = loadUsers();
let currentUser = null;
let expenses = [];
let expenseChart = null;
let isRegisterMode = false;

// ── DOM REFS ───────────────────────────────────────────────────
const authPage     = document.getElementById('auth-page');
const appPage      = document.getElementById('app-page');
const authTitle    = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const authBtn      = document.getElementById('auth-btn');
const authError    = document.getElementById('auth-error');
const toggleLink   = document.getElementById('toggle-link');
const toggleMsg    = document.getElementById('toggle-msg');
const ctx          = document.getElementById('expenseChart').getContext('2d');

// ── AUTH ───────────────────────────────────────────────────────
toggleLink.addEventListener('click', () => {
    isRegisterMode = !isRegisterMode;
    authTitle.textContent    = isRegisterMode ? 'Create account'         : 'Welcome back';
    authSubtitle.textContent = isRegisterMode ? 'Register a new account' : 'Sign in to your account';
    authBtn.textContent      = isRegisterMode ? 'Register'               : 'Sign In';
    toggleMsg.textContent    = isRegisterMode ? 'Already have an account?' : "Don't have an account?";
    toggleLink.textContent   = isRegisterMode ? 'Login here'             : 'Register here';
    authError.textContent    = '';
});

authBtn.addEventListener('click', () => {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    authError.style.color = '#ef4444';

    if (!username || !password) {
        authError.textContent = 'Please fill in all fields';
        return;
    }

    if (isRegisterMode) {
        if (users.find(u => u.username === username)) {
            authError.textContent = 'Username already exists';
            return;
        }
        users.push({ username, password });
        saveUsers();                                        // ← persist new user
        authError.style.color = '#16a34a';
        authError.textContent = 'Registered successfully! Please sign in.';
        toggleLink.click();
    } else {
        const user = users.find(u => u.username === username && u.password === password);
        if (!user) {
            authError.textContent = 'Invalid username or password';
            return;
        }
        currentUser = username;
        expenses    = loadExpenses(username);               // ← load this user's expenses
        authPage.style.display = 'none';
        appPage.style.display  = 'block';
        document.getElementById('nav-username').textContent = `Hi, ${username}`;
        restoreCustomCategories();                          // ← restore saved custom categories
        updateAll();
    }
});

document.getElementById('password').addEventListener('keydown', e => {
    if (e.key === 'Enter') authBtn.click();
});

// ── LOGOUT ─────────────────────────────────────────────────────
document.getElementById('logout-btn').addEventListener('click', () => {
    currentUser = null;
    expenses    = [];
    authPage.style.display = 'flex';
    appPage.style.display  = 'none';
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    authError.textContent = '';
    if (expenseChart) { expenseChart.destroy(); expenseChart = null; }
});

// ── CUSTOM CATEGORY ────────────────────────────────────────────
const sel     = document.getElementById('category-select');
const row     = document.getElementById('custom-row');
const inp     = document.getElementById('custom-input');
const saveBtn = document.getElementById('save-custom-btn');

// Built-in values — used to identify which options are user-added
const BUILTIN_CATEGORIES = [
    'Food & Beverage', 'Rent', 'Transport',
    'Relaxing', 'Shopping', 'Health', '__custom__'
];

function getCustomCategories() {
    try { return JSON.parse(localStorage.getItem('et_custom_cats_' + currentUser)) || []; }
    catch { return []; }
}

function saveCustomCategories() {
    const custom = [...sel.options]
        .map(o => o.value)
        .filter(v => !BUILTIN_CATEGORIES.includes(v));
    localStorage.setItem('et_custom_cats_' + currentUser, JSON.stringify(custom));
}

function restoreCustomCategories() {
    // First remove any leftover custom options from a previous session
    [...sel.options].forEach(o => {
        if (!BUILTIN_CATEGORIES.includes(o.value)) o.remove();
    });
    // Re-insert saved custom categories
    getCustomCategories().forEach(cat => {
        if (![...sel.options].some(o => o.value === cat)) {
            sel.insertBefore(new Option(cat, cat), sel.querySelector('[value="__custom__"]'));
        }
    });
}

sel.addEventListener('change', () => {
    row.style.display = sel.value === '__custom__' ? 'flex' : 'none';
    if (sel.value === '__custom__') inp.focus();
});

function addCustomCategory() {
    const raw = inp.value.trim();
    if (!raw) return inp.focus();
    if (![...sel.options].some(o => o.value === raw)) {
        sel.insertBefore(new Option(raw, raw), sel.querySelector('[value="__custom__"]'));
    }
    sel.value = raw;
    row.style.display = 'none';
    inp.value = '';
    saveCustomCategories();                                 // ← persist custom categories
}

saveBtn.addEventListener('click', addCustomCategory);
inp.addEventListener('keydown', e => e.key === 'Enter' && addCustomCategory());

// ── ADD EXPENSE ────────────────────────────────────────────────
document.getElementById('add-btn').addEventListener('click', () => {
    const category = document.getElementById('category-select').value;
    const amount   = parseFloat(document.getElementById('amount-input').value);
    const date     = document.getElementById('date-input').value;

    if (category === '__custom__') {
        alert('Please save your custom category first.');
        return;
    }
    if (!amount || amount <= 0 || !date) {
        alert('Please enter a valid amount and date');
        return;
    }

    expenses.push({ category, amount, date });
    saveExpenses();                                         // ← persist after every add
    document.getElementById('amount-input').value = '';
    document.getElementById('date-input').value   = '';
    updateAll();
});

// ── FILTER ─────────────────────────────────────────────────────
document.getElementById('time-frame-select').addEventListener('change', updateAll);

function getFiltered(timeFrame) {
    const now = new Date();
    return expenses.filter(exp => {
        const d = new Date(exp.date);
        if (timeFrame === 'weekly') {
            const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
            return d >= weekAgo;
        } else if (timeFrame === 'monthly') {
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
        return true;
    });
}

// ── UPDATE ALL ─────────────────────────────────────────────────
function updateAll() {
    const timeFrame = document.getElementById('time-frame-select').value;
    const filtered  = getFiltered(timeFrame);
    renderTable(filtered);
    renderSummary();
    renderChart(filtered);
}

// ── SUMMARY ────────────────────────────────────────────────────
function renderSummary() {
    const monthly = getFiltered('monthly').reduce((s, e) => s + e.amount, 0);
    const weekly  = getFiltered('weekly').reduce((s, e) => s + e.amount, 0);
    document.getElementById('total-month').textContent   = `₹${monthly.toFixed(2)}`;
    document.getElementById('total-week').textContent    = `₹${weekly.toFixed(2)}`;
    document.getElementById('total-entries').textContent = expenses.length;
}

// ── TABLE ──────────────────────────────────────────────────────
function renderTable(filtered) {
    const tbody = document.getElementById('expense-table-body');
    tbody.innerHTML = '';

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-msg">No expenses found</td></tr>';
        document.getElementById('total-amount').textContent = '₹0';
        return;
    }

    filtered.forEach(expense => {
        const tr = tbody.insertRow();
        tr.insertCell().textContent = expense.category;
        tr.insertCell().textContent = `₹${expense.amount.toFixed(2)}`;
        tr.insertCell().textContent = expense.date;
        const cell = tr.insertCell();
        const btn  = document.createElement('button');
        btn.textContent = 'Delete';
        btn.className   = 'delete-btn';
        btn.addEventListener('click', () => {
            expenses.splice(expenses.indexOf(expense), 1);
            saveExpenses();                                 // ← persist after every delete
            updateAll();
        });
        cell.appendChild(btn);
    });

    const total = filtered.reduce((s, e) => s + e.amount, 0);
    document.getElementById('total-amount').textContent = `₹${total.toFixed(2)}`;
}

// ── CHART ──────────────────────────────────────────────────────
function renderChart(filtered) {
    if (expenseChart) expenseChart.destroy();
    if (filtered.length === 0) return;

    const categories = [...new Set(filtered.map(e => e.category))];
    const amounts    = categories.map(cat =>
        filtered.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0)
    );

    expenseChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categories,
            datasets: [{
                label: 'Amount (₹)',
                data: amounts,
                backgroundColor: [
                    'rgba(37,99,235,0.75)',
                    'rgba(16,185,129,0.75)',
                    'rgba(245,158,11,0.75)',
                    'rgba(239,68,68,0.75)',
                    'rgba(139,92,246,0.75)',
                    'rgba(236,72,153,0.75)',
                    'rgba(20,184,166,0.75)',
                    'rgba(251,146,60,0.75)',
                ],
                borderRadius: 6,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#f1f5f9' },
                    ticks: { font: { family: 'DM Mono' } }
                },
                x: {
                    grid: { display: false },
                    ticks: { font: { family: 'DM Sans' } }
                }
            }
        }
    });
}