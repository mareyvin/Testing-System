const express = require('express');
const router = express.Router();
const pool = require('../db.js');

// POST /api/user-answers - Сохранить ответы пользователя на тест
router.post('/', async (req, res) => {
    const client = await pool.connect();
    
    try {
        const { user_id, test_id, answers } = req.body;
        
        await client.query('BEGIN');
        await client.query(`
            DELETE FROM user_answers
            WHERE user_id = $1
            AND question_id IN (
                SELECT id FROM questions WHERE test_id = $2
            )
        `, [user_id, test_id]);
        
        console.log(`Удалены старые ответы пользователя ${user_id} на тест ${test_id}`);
        
        // Сохраняем каждый ответ
        for (let answer of answers) {
            const { question_id, selected_options, text_answer, points_earned } = answer;
            
            if (selected_options && selected_options.length > 0) {
                for (let option_id of selected_options) {
                    await client.query(`
                        INSERT INTO user_answers (user_id, question_id, answer, points_earned)
                        VALUES ($1, $2, $3, $4)
                    `, [user_id, question_id, option_id.toString(), points_earned]);
                }
            } else if (text_answer) {
                await client.query(`
                    INSERT INTO user_answers (user_id, question_id, answer, points_earned)
                    VALUES ($1, $2, $3, $4)
                `, [user_id, question_id, text_answer, points_earned]);
            }
        }
        
        await client.query('COMMIT');
        
        res.json({ 
            success: true, 
            message: 'Ответы успешно сохранены' 
        });
        
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Ошибка при сохранении ответов:', err);
        res.status(500).json({ error: 'Ошибка сохранения ответов' });
    } finally {
        client.release();
    }
});

// GET /api/user-answers/history/:user_id - Получить историю тестов пользователя
router.get('/history/:user_id', async (req, res) => {
    try {
        const { user_id } = req.params;
        const result = await pool.query(`
            SELECT DISTINCT
                t.id as test_id,
                t.title,
                t.description,
                MIN(ua.answered_at) as completed_at,
                SUM(ua.points_earned) as earned_points,
                (
                    SELECT SUM(q.points)
                    FROM questions q
                    WHERE q.test_id = t.id
                ) as total_points,
                COUNT(DISTINCT ua.question_id) as answered_questions,
                (
                    SELECT COUNT(*)
                    FROM questions q
                    WHERE q.test_id = t.id
                ) as total_questions
            FROM user_answers ua
            JOIN questions q ON ua.question_id = q.id
            JOIN tests t ON q.test_id = t.id
            WHERE ua.user_id = $1
            GROUP BY t.id, t.title, t.description
            ORDER BY MIN(ua.answered_at) DESC
        `, [user_id]);
        
        const history = result.rows.map(row => ({
            test_id: row.test_id,
            title: row.title,
            description: row.description,
            completed_at: row.completed_at,
            earned_points: parseFloat(row.earned_points) || 0,
            total_points: parseFloat(row.total_points) || 0,
            percentage: Math.round((parseFloat(row.earned_points) / parseFloat(row.total_points)) * 100) || 0,
            answered_questions: parseInt(row.answered_questions),
            total_questions: parseInt(row.total_questions)
        }));
        
        res.json(history);
        
    } catch (err) {
        console.error('Ошибка при получении истории:', err);
        res.status(500).json({ error: 'Ошибка получения истории тестов' });
    }
});

// DELETE /api/user-answers/:user_id/:test_id - Удалить результаты конкретного теста
router.delete('/:user_id/:test_id', async (req, res) => {
    try {
        const { user_id, test_id } = req.params;
        
        // Удаляем все ответы пользователя на вопросы этого теста
        const result = await pool.query(`
            DELETE FROM user_answers
            WHERE user_id = $1
            AND question_id IN (
                SELECT id FROM questions WHERE test_id = $2
            )
            RETURNING *
        `, [user_id, test_id]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Результаты не найдены' });
        }
        
        res.json({ 
            success: true, 
            message: 'Результаты теста удалены',
            deleted_count: result.rowCount
        });
        
    } catch (err) {
        console.error('Ошибка при удалении результатов:', err);
        res.status(500).json({ error: 'Ошибка удаления результатов' });
    }
});

module.exports = router;