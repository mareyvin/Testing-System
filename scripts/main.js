
const API_URL = 'http://localhost:3000/api';
let allTests = []; // Сюда будем сохранять все загруженные тесты

// Загрузка тестов при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    loadTests();
    const searchInput = document.getElementById('test-search');
    searchInput.addEventListener('input', (e) => {
        const searchText = e.target.value.toLowerCase();

        const filteredTests = allTests.filter(test => 
            test.title.toLowerCase().includes(searchText)
        );
        
        displayTests(filteredTests);
    });
});

function updateNavigation() {
    const authLink = document.getElementById('nav-auth-link');
    const token = localStorage.getItem('authToken');
    const username = localStorage.getItem('username');

    if (token && username) {
        authLink.textContent = username;
        authLink.href = 'profile.html';
        
    } else {
        authLink.textContent = 'Вход / Регистрация';
        authLink.href = 'auth.html';
    }
}

document.addEventListener('DOMContentLoaded', updateNavigation);
// Функция загрузки тестов из базы данных
async function loadTests() {
    const loading = document.getElementById('loading');
    const error = document.getElementById('error');
    
    try {
        const response = await fetch(`${API_URL}/tests`);
        if (!response.ok) throw new Error(`Ошибка HTTP: ${response.status}`);
        
        allTests = await response.json(); // Сохраняем данные в глобальную переменную
        
        loading.style.display = 'none';
        displayTests(allTests);
        
    } catch (err) {
        loading.style.display = 'none';
        error.style.display = 'block';
        error.textContent = `Ошибка загрузки тестов: ${err.message}`;
    }
}

// Функция отображения тестов
function displayTests(tests) {
    const container = document.getElementById('tests-container');
    const query = document.getElementById('test-search')?.value || ''; 
    
    container.innerHTML = tests.map(test => `
    <div class="test-card">
        <h2>${highlightText(test.title, query)}</h2>
        <p class="test-description">${escapeHtml(test.description || 'Описание отсутствует')}</p>
        
        <button 
            class="btn-start" 
            onclick="startTest(${test.id})"
            ${!test.is_active ? 'disabled' : ''}
        >
            ${test.is_active ? 'Начать тест' : 'Тест недоступен'}
        </button>
    </div>
`).join('');
}

// Функция начала теста
function startTest(testId) {
    window.location.href = `test.html?id=${testId}`;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function highlightText(text, query) {
    if (!query) return escapeHtml(text); 
    
    const escapedText = escapeHtml(text);
    // Создаем регулярное выражение: g - глобально, i - игнорировать регистр
    const regex = new RegExp(`(${query})`, 'gi');
    
    // Заменяем найденное на текст с классом .highlight
    return escapedText.replace(regex, '<span class="highlight">$1</span>');
}
// Экранирование HTML для безопасности
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}