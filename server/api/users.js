const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validate } = require('../security');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';

// для проверки токена
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Токен не предоставлен' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Недействительный токен' });
        }
        req.user = user;
        next();
    });
};

// POST /api/users/register
router.post('/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Валидация
        if (!username || !email || !password) {
            return res.status(400).json({ error: 'Все поля обязательны' });
        }

        if (!validate.isValidUsername(username)) {
            return res.status(400).json({ 
                error: 'Имя пользователя: 3-50 символов, буквы/цифры/подчеркивание' 
            });
        }

        if (!validate.isValidEmail(email)) {
            return res.status(400).json({ error: 'Неверный формат email' });
        }

        if (!validate.isValidPassword(password)) {
            return res.status(400).json({ error: 'Пароль минимум 6 символов' });
        }

        // Проверка существования
        const userExists = await pool.query(
            'SELECT id FROM users WHERE username = $1 OR email = $2',
            [username, email]
        );

        if (userExists.rows.length > 0) {
            return res.status(400).json({ 
                error: 'Пользователь с таким именем или email уже существует' 
            });
        }
        const password_hash = await bcrypt.hash(password, 10);

        // Создание пользователя
        const result = await pool.query(
            'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email, created_at',
            [username, email, password_hash]
        );

        const user = result.rows[0];

        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            message: 'Пользователь успешно зарегистрирован',
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                created_at: user.created_at
            },
            token
        });
    } catch (err) {
        console.error('Ошибка при регистрации:', err);
        res.status(500).json({ error: 'Ошибка регистрации' });
    }
});

// POST /api/users/login
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Введите имя пользователя и пароль' });
        }

        const result = await pool.query(
            'SELECT id, username, email, password_hash, created_at FROM users WHERE username = $1',
            [username]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
        }

        const user = result.rows[0];

        const validPassword = await bcrypt.compare(password, user.password_hash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Вход выполнен успешно',
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                created_at: user.created_at
            },
            token
        });
    } catch (err) {
        console.error('Ошибка при входе:', err);
        res.status(500).json({ error: 'Ошибка входа' });
    }
});

// GET /api/users/me
router.get('/me', authenticateToken, async (req, res) => {
    try {
        if (!validate.isValidId(req.user.id)) {
            return res.status(400).json({ error: 'Неверный ID' });
        }

        const result = await pool.query(
            'SELECT id, username, email, created_at FROM users WHERE id = $1',
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Ошибка при получении данных:', err);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
});

// DELETE /api/users/me
router.delete('/me', authenticateToken, async (req, res) => {
    try {
        const { password } = req.body;

        if (!password) {
            return res.status(400).json({ error: 'Введите пароль для подтверждения' });
        }

        const userResult = await pool.query(
            'SELECT password_hash FROM users WHERE id = $1',
            [req.user.id]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        const validPassword = await bcrypt.compare(password, userResult.rows[0].password_hash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Неверный пароль' });
        }

        await pool.query('DELETE FROM users WHERE id = $1', [req.user.id]);

        res.json({ message: 'Аккаунт успешно удален' });
    } catch (err) {
        console.error('Ошибка при удалении аккаунта:', err);
        res.status(500).json({ error: 'Ошибка удаления аккаунта' });
    }
});

// POST /api/users/logout
router.post('/logout', authenticateToken, (req, res) => {
    res.json({ message: 'Выход выполнен успешно' });
});

module.exports = router;