const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/tests - Получить все тесты
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                t.id,
                t.title,
                t.description,
                t.created_at,
                t.is_active,
                t.time_limit,
                u.username as created_by_username,
                COUNT(q.id) as questions_count
            FROM tests t
            LEFT JOIN users u ON t.created_by = u.id
            LEFT JOIN questions q ON t.id = q.test_id
            GROUP BY t.id, u.username
            ORDER BY t.created_at DESC
        `);
        
        res.json(result.rows);
    } catch (err) {
        console.error('Ошибка при получении тестов:', err);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
});

// GET /api/tests/:id - Получить конкретный тест
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(`
            SELECT 
                t.*,
                u.username as created_by_username
            FROM tests t
            LEFT JOIN users u ON t.created_by = u.id
            WHERE t.id = $1
        `, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Тест не найден' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Ошибка при получении теста:', err);
        res.status(500).json({ error: 'Ошибка получения данных' });
    }
});

// POST /api/tests - Создать новый тест
router.post('/', async (req, res) => {
    try {
        const { title, description, created_by, time_limit, is_active } = req.body;
        
        const result = await pool.query(`
            INSERT INTO tests (title, description, created_by, time_limit, is_active)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `, [title, description, created_by, time_limit || null, is_active !== false]);
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Ошибка при создании теста:', err);
        res.status(500).json({ error: 'Ошибка создания теста' });
    }
});

// PUT /api/tests/:id - Обновить тест
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, time_limit, is_active } = req.body;
        
        const result = await pool.query(`
            UPDATE tests 
            SET title = $1, description = $2, time_limit = $3, is_active = $4
            WHERE id = $5
            RETURNING *
        `, [title, description, time_limit, is_active, id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Тест не найден' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Ошибка при обновлении теста:', err);
        res.status(500).json({ error: 'Ошибка обновления теста' });
    }
});

// DELETE /api/tests/:id - Удалить тест
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query('DELETE FROM tests WHERE id = $1 RETURNING *', [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Тест не найден' });
        }
        
        res.json({ message: 'Тест успешно удален', test: result.rows[0] });
    } catch (err) {
        console.error('Ошибка при удалении теста:', err);
        res.status(500).json({ error: 'Ошибка удаления теста' });
    }
});

// GET /api/tests/:id/questions - Получить все вопросы теста с вариантами ответов
router.get('/:id/questions', async (req, res) => {
    try {
        const { id } = req.params;
        
        // Получаем вопросы
        const questionsResult = await pool.query(`
            SELECT 
                id,
                test_id,
                question_text,
                type,
                points
            FROM questions
            WHERE test_id = $1
            ORDER BY id ASC
        `, [id]);
        
        const questions = questionsResult.rows;
        
        // Для каждого вопроса получаем варианты ответов
        for (let question of questions) {
            const optionsResult = await pool.query(`
                SELECT 
                    id,
                    question_id,
                    option_text,
                    is_correct
                FROM answer_options
                WHERE question_id = $1
                ORDER BY id ASC
            `, [question.id]);
            
            question.options = optionsResult.rows;
        }
        
        res.json(questions);
    } catch (err) {
        console.error('Ошибка при получении вопросов:', err);
        res.status(500).json({ error: 'Ошибка получения вопросов' });
    }
});

module.exports = router;