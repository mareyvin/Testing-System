// const express = require('express');
// const cors = require('cors');
// const path = require('path');
// const testsRouter = require(require('path').join(__dirname, 'api', 'tests'));
// // const usersRouter = require(require('path').join(__dirname, 'api', 'users'));
// const usersRouter = require('./api/users'); // Путь к твоему файлу users.js
// const userAnswersRouter = require('./api/user_answers.js');

// const app = express();
// const PORT = 3000;

// // Middleware
// app.use(cors());
// app.use(express.json());

// // Статические файлы (HTML, CSS, JS)
// app.use(express.static(path.join(__dirname, '..')));

// // API маршруты
// app.use('/api/tests', testsRouter);
// app.use('/api/users', usersRouter);
// app.use('/api/user-answers', userAnswersRouter);

// // Запуск сервера
// app.listen(PORT, () => {
//     console.log(` Сервер запущен на http://localhost:${PORT}`);
//     console.log(` Откройте http://localhost:${PORT}/pages/auth.html`);
// });

// // Обработка ошибок
// app.use((err, req, res, next) => {
//     console.error('Ошибка сервера:', err);
//     res.status(500).json({ error: 'Внутренняя ошибка сервера' });
// });



const express = require('express');
const cors = require('cors');
const path = require('path');

const testsRouter = require(require('path').join(__dirname, 'api', 'tests'));
const usersRouter = require(require('path').join(__dirname, 'api', 'users'));
const userAnswersRouter = require(require('path').join(__dirname, 'api', 'user_answers'));

const { 
    sanitizeMiddleware, 
    checkSqlInjection, 
    simpleRateLimit 
} = require('./security');

const app = express();
const PORT = 3000;

// 1. только свой домен
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true
}));

// 2. Парсинг JSON с ограничением размера
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 3. Санитизация входящих данных (защита от XSS)
app.use(sanitizeMiddleware);
app.use(checkSqlInjection);

// // 4. Rate Limiting для всех API
// app.use('/api', simpleRateLimit(100000, 15 * 60 * 1000)); // 100 запросов за 15 минут

// // 5. Строгий лимит для авторизации
// app.use('/api/users/login', simpleRateLimit(5, 15 * 60 * 1000)); // 5 попыток за 15 минут
// app.use('/api/users/register', simpleRateLimit(5, 15 * 60 * 1000));


app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

app.use(express.static(path.join(__dirname, '..')));

// API МАРШРУТЫ

app.use('/api/tests', testsRouter);
app.use('/api/users', usersRouter);
app.use('/api/user-answers', userAnswersRouter);

// 404
app.use((req, res) => {
    res.status(404).json({ error: 'Маршрут не найден' });
});

// Общий обработчик ошибок
app.use((err, req, res, next) => {
    console.error(' Ошибка сервера:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});


// ============================================

app.listen(PORT, () => {
    console.log(' Сервер запущен с защитой!');
    console.log(` URL: http://localhost:${PORT}`);
});

process.on('unhandledRejection', (err) => {
    console.error(' Ошибка:', err);
});
