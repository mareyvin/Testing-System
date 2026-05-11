const API_URL = 'http://localhost:3000/api';

// Проверка авторизации при загрузке страницы
function checkAuth() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = 'auth.html';
        return false;
    }
    return true;
}

// Получить токен из localStorage
function getAuthToken() {
    return localStorage.getItem('authToken');
}

// Получить ID пользователя из localStorage
function getUserId() {
    return localStorage.getItem('userId');
}

// Загрузить данные профиля
async function loadProfile() {
    const token = getAuthToken();
    
    try {
        const response = await fetch(`${API_URL}/users/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const user = await response.json();
            displayProfile(user);
        } else {
            showMessage('Сессия истекла. Пожалуйста, войдите снова.', 'error');
            setTimeout(() => {
                logout();
            }, 2000);
        }
    } catch (error) {
        console.error('Ошибка загрузки профиля:', error);
        showMessage('Ошибка загрузки данных профиля', 'error');
    }
}

// Отобразить данные профиля
function displayProfile(user) {
    document.getElementById('profileUsername').textContent = user.username;
    document.getElementById('profileEmail').textContent = user.email;
    
    const date = new Date(user.created_at);
    document.getElementById('profileDate').textContent = date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
    

    document.getElementById('loading').style.display = 'none';
    document.getElementById('profileContent').style.display = 'block';

    loadTestHistory(user.id);
}

// Загрузить историю тестов пользователя
async function loadTestHistory(userId) {
    try {
        const response = await fetch(`${API_URL}/user-answers/history/${userId}`);
        
        if (response.ok) {
            const history = await response.json();
            displayTestHistory(history);
        } else {
            console.error('Ошибка загрузки истории');
        }
    } catch (error) {
        console.error('Ошибка загрузки истории тестов:', error);
    }
}

// Отобразить историю тестов
function displayTestHistory(history) {
    const container = document.getElementById('test-history');
    
    if (history.length === 0) {
        container.innerHTML = '<p class="empty-msg">Вы еще не прошли ни одного теста</p>';
        return;
    }
    
    container.innerHTML = history.map(test => `
        <div class="test-history-item">
            <div class="test-history-header">
                <h4>${escapeHtml(test.title)}</h4>
                <button class="btn-delete-result" onclick="deleteTestResult(${test.test_id})" title="Удалить результат">
                    🗑️
                </button>
            </div>
            <p class="test-history-description">${escapeHtml(test.description || '')}</p>
            <div class="test-history-stats">
                <div class="stat-item">
                    <span class="stat-label">Результат:</span>
                    <span class="stat-value ${getScoreClass(test.percentage)}">${test.percentage}%</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Баллы:</span>
                    <span class="stat-value">${test.earned_points.toFixed(1)} / ${test.total_points.toFixed(1)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Дата:</span>
                    <span class="stat-value">${formatDate(test.completed_at)}</span>
                </div>
            </div>
        </div>
    `).join('');
}

// Получить класс для окраски результата
function getScoreClass(percentage) {
    if (percentage >= 80) return 'score-good';
    if (percentage >= 60) return 'score-medium';
    return 'score-bad';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Удалить результат конкретного теста
async function deleteTestResult(testId) {
    if (!confirm('Вы уверены, что хотите удалить результаты этого теста?')) {
        return;
    }
    
    const userId = getUserId();
    const token = getAuthToken();
    
    try {
        const response = await fetch(`${API_URL}/user-answers/${userId}/${testId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            showMessage('Результаты теста удалены', 'success');
            // Перезагружаем историю
            loadTestHistory(userId);
        } else {
            const data = await response.json();
            showMessage(data.error || 'Ошибка удаления результатов', 'error');
        }
    } catch (error) {
        console.error('Ошибка удаления результатов:', error);
        showMessage('Ошибка соединения с сервером', 'error');
    }
}

function showMessage(text, type = 'error') {
    const messageEl = document.getElementById('message');
    messageEl.textContent = text;
    messageEl.className = `message ${type} show`;
    
    setTimeout(() => {
        hideMessage();
    }, 5000);
}

function hideMessage() {
    const messageEl = document.getElementById('message');
    messageEl.classList.remove('show');
}

// Выход из аккаунта
async function logout() {
    const token = getAuthToken();
    
    try {
        await fetch(`${API_URL}/users/logout`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
    } catch (error) {
        console.error('Ошибка при выходе:', error);
    } finally {
        localStorage.removeItem('authToken');
        localStorage.removeItem('username');
        localStorage.removeItem('userId');
        
        window.location.href = 'auth.html';
    }
}

// Показать модальное окно
function showDeleteModal() {
    document.getElementById('deleteModal').classList.add('show');
    document.getElementById('deletePassword').value = '';
}
function hideDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
}

// Удалить аккаунт
async function deleteAccount() {
    const password = document.getElementById('deletePassword').value;
    
    if (!password) {
        alert('Введите пароль для подтверждения');
        return;
    }
    
    if (!confirm('Вы точно хотите удалить свой аккаунт? Это действие необратимо!')) {
        return;
    }
    
    const token = getAuthToken();
    
    try {
        const response = await fetch(`${API_URL}/users/me`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            alert('Аккаунт успешно удален');

            localStorage.removeItem('authToken');
            localStorage.removeItem('username');
            localStorage.removeItem('userId');
            
            window.location.href = 'auth.html';
        } else {
            alert(data.error || 'Ошибка удаления аккаунта');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Ошибка соединения с сервером');
    } finally {
        hideDeleteModal();
    }
}

// Закрытие модального окна при клике вне его
document.getElementById('deleteModal').addEventListener('click', (e) => {
    if (e.target.id === 'deleteModal') {
        hideDeleteModal();
    }
});

// Проверяем авторизацию и загружаем профиль при загрузке страницы
if (checkAuth()) {
    loadProfile();
}

// Экранирование HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}