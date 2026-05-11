const API_URL = 'http://localhost:3000/api';

// Проверка, авторизован ли пользователь
function checkAuth() {
    const token = localStorage.getItem('authToken');
    if (token) {
        window.location.href = 'profile.html';
    }
}

checkAuth();

// Переключение между вкладками
const tabs = document.querySelectorAll('.auth-tab');
const forms = document.querySelectorAll('.auth-form');

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        const targetTab = tab.dataset.tab;
        
        tabs.forEach(t => t.classList.remove('active'));
        forms.forEach(f => f.classList.remove('active'));
        
        tab.classList.add('active');
        document.getElementById(`${targetTab}Form`).classList.add('active');
        
        hideMessage();
    });
});

// Показать сообщение
function showMessage(text, type = 'error') {
    const messageEl = document.getElementById('message');
    messageEl.textContent = text;
    messageEl.className = `message ${type} show`;
    
    setTimeout(() => {
        hideMessage();
    }, 5000);
}

// Скрыть сообщение
function hideMessage() {
    const messageEl = document.getElementById('message');
    messageEl.classList.remove('show');
}

// Обработка формы входа
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    
    const btn = e.target.querySelector('.btn');
    btn.disabled = true;
    btn.textContent = 'Загрузка...';
    
    try {
        const response = await fetch(`${API_URL}/users/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('username', data.user.username);
            localStorage.setItem('userId', data.user.id);
            
            showMessage('Вход выполнен успешно!', 'success');
            
            // Перенаправляем на страницу профиля
            setTimeout(() => {
                window.location.href = 'profile.html';
            }, 1000);
        } else {
            showMessage(data.error || 'Ошибка входа');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка соединения с сервером');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Войти';
    }
});

// Обработка формы регистрации
document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('registerUsername').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const passwordConfirm = document.getElementById('registerPasswordConfirm').value;
    
    if (password !== passwordConfirm) {
        showMessage('Пароли не совпадают');
        return;
    }
    
    const btn = e.target.querySelector('.btn');
    btn.disabled = true;
    btn.textContent = 'Загрузка...';
    
    try {
        const response = await fetch(`${API_URL}/users/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, email, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            // Сохраняем токен в localStorage
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('username', data.user.username);
            localStorage.setItem('userId', data.user.id);
            
            showMessage('Регистрация прошла успешно!', 'success');
            
            setTimeout(() => {
                window.location.href = './profile.html';
            }, 1000);
        } else {
            showMessage(data.error || 'Ошибка регистрации');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка соединения с сервером');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Зарегистрироваться';
    }
});