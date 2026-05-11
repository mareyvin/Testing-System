// Санитизация HTML (защита от XSS)
function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '/': '&#x2F;'
    };
    
    return text.replace(/[&<>"'/]/g, char => map[char]);
}

// Рекурсивная санитизация объекта
function sanitizeData(data) {
    if (typeof data === 'string') {
        return escapeHtml(data);
    }
    
    if (Array.isArray(data)) {
        return data.map(item => sanitizeData(item));
    }
    
    if (typeof data === 'object' && data !== null) {
        const sanitized = {};
        for (const key in data) {
            sanitized[key] = sanitizeData(data[key]);
        }
        return sanitized;
    }
    
    return data;
}

// Middleware для санитизации
function sanitizeMiddleware(req, res, next) {
    if (req.body) req.body = sanitizeData(req.body);
    if (req.query) req.query = sanitizeData(req.query);
    if (req.params) req.params = sanitizeData(req.params);
    next();
}

// Проверка на SQL-инъекции
function checkSqlInjection(req, res, next) {
    const sqlPattern = /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|OR|AND)\b.*=|--|;|\*|'|")/gi;
    
    const checkValue = (value) => {
        if (typeof value === 'string' && sqlPattern.test(value)) {
            return true;
        }
        if (typeof value === 'object' && value !== null) {
            for (const key in value) {
                if (checkValue(value[key])) return true;
            }
        }
        return false;
    };
    
    if (checkValue(req.body) || checkValue(req.query) || checkValue(req.params)) {
        return res.status(400).json({ error: 'Недопустимые символы в запросе' });
    }
    
    next();
}

// Простой rate limiting (в памяти)
const requestCounts = new Map();

function simpleRateLimit(maxRequests = 100, windowMs = 15 * 60 * 1000) {
    return (req, res, next) => {
        const ip = req.ip || req.connection.remoteAddress;
        const now = Date.now();
        
        if (!requestCounts.has(ip)) {
            requestCounts.set(ip, []);
        }
        
        const requests = requestCounts.get(ip);
        
        // Удаляем старые запросы
        const validRequests = requests.filter(time => now - time < windowMs);
        
        if (validRequests.length >= maxRequests) {
            return res.status(429).json({ error: 'Слишком много запросов, попробуйте позже' });
        }
        
        validRequests.push(now);
        requestCounts.set(ip, validRequests);
        
        next();
    };
}

// Валидация данных
const validate = {
    isValidId: (id) => {
        const num = parseInt(id);
        return !isNaN(num) && num > 0;
    },
    
    isValidEmail: (email) => {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    },
    
    isValidUsername: (username) => {
        return /^[a-zA-Z0-9_]{3,50}$/.test(username);
    },
    
    isValidPassword: (password) => {
        return typeof password === 'string' && password.length >= 6;
    },
    
    isValidString: (str, maxLength = 5000) => {
        return typeof str === 'string' && 
               str.trim().length > 0 && 
               str.length <= maxLength;
    }
};

// Очистка старых записей rate limit каждые 5 минут
setInterval(() => {
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;
    
    for (const [ip, requests] of requestCounts.entries()) {
        const validRequests = requests.filter(time => now - time < fiveMinutes);
        if (validRequests.length === 0) {
            requestCounts.delete(ip);
        } else {
            requestCounts.set(ip, validRequests);
        }
    }
}, 5 * 60 * 1000);

module.exports = {
    sanitizeMiddleware,
    checkSqlInjection,
    simpleRateLimit,
    validate,
    escapeHtml
};