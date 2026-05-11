(function() {
    const token = localStorage.getItem('authToken');
    const isAuthPage = window.location.pathname.includes('auth.html');

    if (!token && !isAuthPage) {
        // Если токена нет и мы НЕ на странице входа — отправляем на вход
        window.location.href = 'auth.html';
        return;
    }
})();

// Функция для получения токена авторизации
function getAuthToken() {
    return localStorage.getItem('authToken');
}

// Функция для получения имени пользователя
function getCurrentUsername() {
    return localStorage.getItem('username');
}

async function logoutUser() {
    const token = getAuthToken();
    const API_URL = 'http://localhost:3000/api';
    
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
        localStorage.removeItem('userId');
        localStorage.removeItem('username');
        window.location.href = 'auth.html';
    }
}
