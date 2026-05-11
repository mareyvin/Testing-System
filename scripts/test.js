
const API_URL = 'http://localhost:3000/api';

// Глобальная переменная для хранения вопросов
let currentQuestions = [];

// Получение ID теста из URL
function getTestIdFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('id');
}

// Загрузка данных при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    const testId = getTestIdFromURL();
    
    if (!testId) {
        showError('ID теста не указан');
        return;
    }
    
    loadTest(testId);
    loadQuestions(testId);
});

// Загрузка информации о тесте
async function loadTest(testId) {
    try {
        const response = await fetch(`${API_URL}/tests/${testId}`);
        
        if (!response.ok) {
            throw new Error(`Ошибка HTTP: ${response.status}`);
        }
        
        const test = await response.json();
        displayTestInfo(test);
        
    } catch (err) {
        showError(`Ошибка загрузки теста: ${err.message}`);
        console.error('Ошибка:', err);
    }
}

// Загрузка вопросов теста с вариантами ответов
async function loadQuestions(testId) {
    const loading = document.getElementById('loading');
    const container = document.getElementById('questions-container');
    
    try {
        const response = await fetch(`${API_URL}/tests/${testId}/questions`);
        
        if (!response.ok) {
            throw new Error(`Ошибка HTTP: ${response.status}`);
        }
        
        const questions = await response.json();
        
        loading.style.display = 'none';
        
        if (questions.length === 0) {
            container.innerHTML = '<div class="no-questions">В этом тесте пока нет вопросов</div>';
            return;
        }
        
        currentQuestions = questions;
        displayQuestions(questions);
        
        // Показываем кнопку отправки
        const submitSection = document.getElementById('submit-section');
        if (submitSection) {
            submitSection.style.display = 'block';
        }
        
    } catch (err) {
        loading.style.display = 'none';
        showError(`Ошибка загрузки вопросов: ${err.message}`);
        console.error('Ошибка:', err);
    }
}

// Отображение информации о тесте
function displayTestInfo(test) {
    document.getElementById('test-title').textContent = test.title;
    document.getElementById('test-description').textContent = test.description || '';
    
    const metaHtml = `
        <span> Создан: ${formatDate(test.created_at)}</span>
        ${test.time_limit ? `<span> Время: ${test.time_limit} мин</span>` : ''}
    `;
    
    document.getElementById('test-meta').innerHTML = metaHtml;
}

// Перемешивание массива (алгоритм Фишера-Йетса)
function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// Отображение вопросов
function displayQuestions(questions) {
    const container = document.getElementById('questions-container');
    
    container.innerHTML = questions.map((question, index) => {
        const answersHtml = renderAnswerOptions(question);
        
        return `
            <div class="question-card" id="question-card-${question.id}">
                <div class="question-number">Вопрос ${index + 1}</div>
                <div class="question-text">${escapeHtml(question.question_text)}</div>
                
                ${answersHtml}
                
                <div class="question-meta">
                    <span class="question-type type-${question.type}">
                        ${getTypeLabel(question.type)}
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

// Рендер вариантов ответа (только одиночный выбор)
function renderAnswerOptions(question) {
    if (!question.options || question.options.length === 0) {
        return '<p style="color: #94a3b8; font-style: italic;">Варианты ответов отсутствуют</p>';
    }

    // Перемешиваем варианты ответов
    const shuffledOptions = shuffleArray(question.options);

    // Возвращаем только разметку для радио-кнопок
    return `
        <div class="answer-options">
            ${shuffledOptions.map((option, idx) => `
                <div class="answer-option">
                    <input 
                        type="radio" 
                        id="q${question.id}_opt${idx}" 
                        name="question_${question.id}"
                        value="${option.id}"
                        data-is-correct="${option.is_correct}"
                    >
                    <label for="q${question.id}_opt${idx}">
                        ${escapeHtml(option.option_text)}
                    </label>
                </div>
            `).join('')}
        </div>
    `;
}

// Проверка заполнения всех вопросов
function checkAllQuestionsAnswered() {
    for (let question of currentQuestions) {
        if (question.type === 'single') {
            const answered = document.querySelector(`input[name="question_${question.id}"]:checked`);
            if (!answered) {
                return question.id;
            }
        } else if (question.type === 'multiple') {
            const answered = document.querySelectorAll(`input[name="question_${question.id}[]"]:checked`);
            if (answered.length === 0) {
                return question.id;
            }
        } else if (question.type === 'text') {
            const textarea = document.getElementById(`q${question.id}_text`);
            if (!textarea.value.trim()) {
                return question.id;
            }
        }
    }
    return null;
}

// Отправка теста
async function submitTest() {
    console.log('submitTest вызвана');
    
    // Проверяем все ли вопросы отвечены
    const unansweredQuestionId = checkAllQuestionsAnswered();
    
    if (unansweredQuestionId !== null) {
        console.log('Найден неотвеченный вопрос:', unansweredQuestionId);
        // Находим карточку вопроса и скроллим к ней
        const questionCard = document.getElementById(`question-card-${unansweredQuestionId}`);
        questionCard.classList.add('unanswered');
        questionCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // Убираем класс через 2 секунды
        setTimeout(() => {
            questionCard.classList.remove('unanswered');
        }, 2000);
        
        return;
    }
    
    console.log('Все вопросы отвечены, проверяем ответы');
    
    // Проверяем ответы
    const results = checkAnswers();
    
    console.log('Результаты:', results);

    // Сохраняем результаты в БД (если пользователь авторизован)
    await saveUserAnswers(results);
    
    // Показываем результаты
    showResults(results);
}

// Сохранение ответов пользователя в базу данных
async function saveUserAnswers(results) {
    // Проверяем авторизацию
    const token = localStorage.getItem('authToken');
    const userId = localStorage.getItem('userId');
    
    if (!token || !userId) {
        console.log('Пользователь не авторизован, ответы не сохраняются');
        return;
    }
    
    const testId = getTestIdFromURL();
    
    // Формируем массив ответов для отправки
    const answers = [];
    
    for (let question of currentQuestions) {
        let answerData = {
            question_id: question.id,
            selected_options: [],
            text_answer: null,
            points_earned: 0
        };
        
        if (question.type === 'single') {
            const selectedOption = document.querySelector(`input[name="question_${question.id}"]:checked`);
            if (selectedOption) {
                answerData.selected_options = [parseInt(selectedOption.value)];
                if (selectedOption.dataset.isCorrect === 'true') {
                    answerData.points_earned = parseFloat(question.points);
                }
            }
        } else if (question.type === 'multiple') {
            const selectedOptions = Array.from(document.querySelectorAll(`input[name="question_${question.id}[]"]:checked`));
            answerData.selected_options = selectedOptions.map(opt => parseInt(opt.value));
            
            const correctOptions = question.options.filter(opt => opt.is_correct);
            const selectedCorrectly = selectedOptions.every(opt => opt.dataset.isCorrect === 'true') &&
                                     selectedOptions.length === correctOptions.length;
            
            if (selectedCorrectly) {
                answerData.points_earned = parseFloat(question.points);
            }
        } else if (question.type === 'text') {
            const textarea = document.getElementById(`q${question.id}_text`);
            answerData.text_answer = textarea.value.trim();
            // Текстовые ответы не оцениваем автоматически
        }
        
        answers.push(answerData);
    }
    
    try {
        const response = await fetch(`${API_URL}/user-answers`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                user_id: parseInt(userId),
                test_id: parseInt(testId),
                answers: answers
            })
        });
        
        if (response.ok) {
            console.log('Ответы успешно сохранены в БД');
        } else {
            console.error('Ошибка сохранения ответов:', await response.text());
        }
    } catch (error) {
        console.error('Ошибка при сохранении ответов:', error);
    }
}

// Проверка ответов
function checkAnswers() {
    let correctCount = 0;
    let incorrectCount = 0;
    let totalPoints = 0;
    let earnedPoints = 0;
    
    for (let question of currentQuestions) {
        totalPoints += parseFloat(question.points);
        
        if (question.type === 'single') {
            const selectedOption = document.querySelector(`input[name="question_${question.id}"]:checked`);
            if (selectedOption && selectedOption.dataset.isCorrect === 'true') {
                correctCount++;
                earnedPoints += parseFloat(question.points);
            } else {
                incorrectCount++;
            }
        } else if (question.type === 'multiple') {
            const selectedOptions = Array.from(document.querySelectorAll(`input[name="question_${question.id}[]"]:checked`));
            const correctOptions = question.options.filter(opt => opt.is_correct);
            
            // Проверяем что выбраны ВСЕ правильные и НЕ выбраны неправильные
            const selectedCorrectly = selectedOptions.every(opt => opt.dataset.isCorrect === 'true') &&
                                     selectedOptions.length === correctOptions.length;
            
            if (selectedCorrectly) {
                correctCount++;
                earnedPoints += parseFloat(question.points);
            } else {
                incorrectCount++;
            }
        } else if (question.type === 'text') {
            // Текстовые ответы не проверяем автоматически
            // Можно добавить проверку позже
            incorrectCount++; // Пока считаем как неправильные
        }
    }
    
    return {
        total: currentQuestions.length,
        correct: correctCount,
        incorrect: incorrectCount,
        totalPoints: totalPoints,
        earnedPoints: earnedPoints,
        percentage: Math.round((earnedPoints / totalPoints) * 100)
    };
}

// Показать результаты в модальном окне
function showResults(results) {
    const modal = document.getElementById('resultModal');
    const content = document.getElementById('resultContent');
    
    content.innerHTML = `
        <div class="result-score">
            <div class="result-score-number">${results.percentage}%</div>
            <div class="result-score-text">Ваш результат</div>
        </div>
        
        <div class="result-details">
            <div class="result-detail-item">
                <span class="result-detail-label">Правильных ответов:</span>
                <span class="result-detail-value correct">${results.correct} из ${results.total}</span>
            </div>
            <div class="result-detail-item">
                <span class="result-detail-label">Неправильных ответов:</span>
                <span class="result-detail-value incorrect">${results.incorrect}</span>
            </div>
            <div class="result-detail-item">
                <span class="result-detail-label">Набрано баллов:</span>
                <span class="result-detail-value">${results.earnedPoints.toFixed(2)} из ${results.totalPoints.toFixed(2)}</span>
            </div>
        </div>
    `;
    
    modal.style.display = 'flex';
}

// Закрыть модальное окно
function closeModal() {
    document.getElementById('resultModal').style.display = 'none';
}

function getTypeLabel(type) {
    // Функция остается, логика не ломается, но текст в HTML не выводится
    return ''; 
}

// Показать ошибку
function showError(message) {
    const error = document.getElementById('error');
    error.style.display = 'block';
    error.textContent = message;
}

// Возврат к списку тестов
function goBack() {
    window.location.href = 'tests.html';
}

// Форматирование даты
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

// Экранирование HTML для безопасности
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}











// const API_URL = 'http://localhost:3000/api';

// // Глобальные переменные
// let currentTest = null;
// let currentQuestions = [];
// let isSubmitting = false; // ЗАЩИТА ОТ ПОВТОРНОЙ ОТПРАВКИ

// // Получить test_id из URL
// function getTestId() {
//     const urlParams = new URLSearchParams(window.location.search);
//     const testId = parseInt(urlParams.get('id') || urlParams.get('test_id'));
    
//     console.log(' Test ID из URL:', testId, 'Type:', typeof testId);
    
//     if (!testId || isNaN(testId)) {
//         console.error(' ОШИБКА: test_id не найден!');
//         return null;
//     }
    
//     return testId;
// }

// // Получить user_id (из JWT токена или временно хардкод)
// function getUserId() {
//     // Вариант 1: Из localStorage токена
//     const token = localStorage.getItem('authToken');
//     if (token) {
//         try {
//             const payload = JSON.parse(atob(token.split('.')[1]));
//             console.log(' User ID из токена:', payload.id);
//             return payload.id;
//         } catch (e) {
//             console.error('Ошибка декодирования токена:', e);
//         }
//     }
    
//     // Вариант 2: Временно хардкод (ЗАМЕНИТЕ!)
//     console.warn('Используется хардкод user_id = 1');
//     return 1; // ИЗМЕНИТЕ НА РЕАЛЬНЫЙ СПОСОБ ПОЛУЧЕНИЯ
// }

// // Загрузка теста
// async function loadTest() {
//     const testId = getTestId();
    
//     if (!testId) {
//         showError('Не указан ID теста');
//         return;
//     }
    
//     try {
//         // Загружаем информацию о тесте
//         const testResponse = await fetch(`${API_URL}/tests/${testId}`);
//         if (!testResponse.ok) throw new Error('Тест не найден');
//         currentTest = await testResponse.json();
        
//         // Загружаем вопросы
//         const questionsResponse = await fetch(`${API_URL}/tests/${testId}/questions`);
//         if (!questionsResponse.ok) throw new Error('Вопросы не найдены');
//         currentQuestions = await questionsResponse.json();
        
//         console.log('Тест загружен:', currentTest.title);
//         console.log('Вопросов загружено:', currentQuestions.length);
        
//         displayTest();
        
//     } catch (error) {
//         console.error('Ошибка загрузки теста:', error);
//         showError('Ошибка загрузки теста: ' + error.message);
//     }
// }

// // Отображение теста
// function displayTest() {
//     document.getElementById('loading').style.display = 'none';
//     document.getElementById('testContent').style.display = 'block';
    
//     // Заголовок теста
//     document.getElementById('testTitle').textContent = currentTest.title;
//     document.getElementById('testDescription').textContent = currentTest.description || '';
    
//     // Отображаем вопросы
//     const questionsContainer = document.getElementById('questionsContainer');
//     questionsContainer.innerHTML = '';
    
//     currentQuestions.forEach((question, index) => {
//         const questionEl = createQuestionElement(question, index + 1);
//         questionsContainer.appendChild(questionEl);
//     });
// }

// // Создание элемента вопроса
// function createQuestionElement(question, number) {
//     const div = document.createElement('div');
//     div.className = 'question';
//     div.dataset.questionId = question.id;
//     div.dataset.questionType = question.type;
    
//     let html = `
//         <div class="question-text">${number}. ${question.question_text}</div>
//         <div class="question-points">Баллов: ${question.points}</div>
//     `;
    
//     // В зависимости от типа вопроса
//     if (question.type === 'radio') {
//         question.options.forEach(option => {
//             html += `
//                 <div class="option">
//                     <input type="radio" 
//                            id="option_${option.id}" 
//                            name="question_${question.id}" 
//                            value="${option.id}">
//                     <label for="option_${option.id}">${option.option_text}</label>
//                 </div>
//             `;
//         });
//     } else if (question.type === 'checkbox') {
//         question.options.forEach(option => {
//             html += `
//                 <div class="option">
//                     <input type="checkbox" 
//                            id="option_${option.id}" 
//                            name="question_${question.id}" 
//                            value="${option.id}">
//                     <label for="option_${option.id}">${option.option_text}</label>
//                 </div>
//             `;
//         });
//     } else if (question.type === 'text') {
//         html += `
//             <textarea class="text-answer" 
//                       name="question_${question.id}" 
//                       rows="4" 
//                       placeholder="Введите ваш ответ..."></textarea>
//         `;
//     }
    
//     div.innerHTML = html;
//     return div;
// }

// // Сбор ответов
// function collectAnswers() {
//     const answers = [];
    
//     currentQuestions.forEach(question => {
//         const questionEl = document.querySelector(`[data-question-id="${question.id}"]`);
        
//         const answer = {
//             question_id: question.id,
//             selected_options: [],
//             text_answer: null,
//             points_earned: 0
//         };
        
//         if (question.type === 'radio') {
//             // Для radio - один правильный ответ
//             const checkedOption = questionEl.querySelector('input[type="radio"]:checked');
//             if (checkedOption) {
//                 const optionId = parseInt(checkedOption.value);
//                 answer.selected_options = [optionId];
                
//                 // Проверяем правильность
//                 const correctOption = question.options.find(o => o.id === optionId);
//                 if (correctOption && correctOption.is_correct) {
//                     answer.points_earned = question.points;
//                 }
//             }
//         } else if (question.type === 'checkbox') {
//             // Для checkbox - несколько правильных ответов
//             const checkedOptions = questionEl.querySelectorAll('input[type="checkbox"]:checked');
//             answer.selected_options = Array.from(checkedOptions).map(input => parseInt(input.value));
            
//             // Проверяем правильность (все правильные выбраны, неправильные не выбраны)
//             const correctOptions = question.options.filter(o => o.is_correct);
//             const correctIds = correctOptions.map(o => o.id);
            
//             const allCorrect = correctIds.every(id => answer.selected_options.includes(id));
//             const noIncorrect = answer.selected_options.every(id => correctIds.includes(id));
            
//             if (allCorrect && noIncorrect) {
//                 answer.points_earned = question.points;
//             }
//         } else if (question.type === 'text') {
//             // Для текстовых вопросов
//             const textInput = questionEl.querySelector('textarea');
//             answer.text_answer = textInput ? textInput.value.trim() : '';
//             // Для текстовых вопросов баллы начисляет преподаватель вручную
//             answer.points_earned = 0;
//         }
        
//         answers.push(answer);
//     });
    
//     console.log('Собрано ответов:', answers.length);
//     return answers;
// }

// // ГЛАВНАЯ ФУНКЦИЯ ОТПРАВКИ (С ЗАЩИТОЙ ОТ ДУБЛИКАТОВ!)
// async function submitTest() {
    
//     // ЗАЩИТА #1: Проверяем флаг
//     if (isSubmitting) {
//         console.log(' Отправка уже идет, пропускаем...');
//         return;
//     }
    
//     // БЛОКИРУЕМ ПОВТОРНУЮ ОТПРАВКУ
//     isSubmitting = true;
//     console.log(' Блокируем повторную отправку');
    
//     const submitBtn = document.getElementById('submitBtn');
//     submitBtn.disabled = true;
//     submitBtn.textContent = 'Отправка...';
    
//     try {
//         const user_id = getUserId();
//         const test_id = getTestId();
//         const answers = collectAnswers();
        
//         // ВАЛИДАЦИЯ
//         if (!user_id || !test_id) {
//             alert('Ошибка: не удалось определить пользователя или тест');
//             return;
//         }
        
//         console.log('=== ОТПРАВКА РЕЗУЛЬТАТОВ ===');
//         console.log('User ID:', user_id);
//         console.log('Test ID:', test_id);
//         console.log(' Ответов:', answers.length);
//         console.log('Детали:', JSON.stringify(answers, null, 2));
        
//         // ОТПРАВКА НА СЕРВЕР
//         const response = await fetch(`${API_URL}/user-answers`, {
//             method: 'POST',
//             headers: {
//                 'Content-Type': 'application/json'
//             },
//             body: JSON.stringify({
//                 user_id: user_id,
//                 test_id: test_id,
//                 answers: answers
//             })
//         });
        
//         const result = await response.json();
        
//         console.log('=== ОТВЕТ СЕРВЕРА ===');
//         console.log('Status:', response.status);
//         console.log('Result:', result);
        
//         if (response.ok && result.success) {
            
//             alert('Результаты успешно сохранены!');
            
//             // Перенаправляем на страницу результатов или истории
//             // window.location.href = `results.html?test_id=${test_id}`;
//             // window.location.href = 'tests.html';
            
//         } else {
//             console.error(' Ошибка:', result.error);
//             alert('Ошибка сохранения: ' + result.error);
            
//             // При ошибке разблокируем кнопку
//             isSubmitting = false;
//             submitBtn.disabled = false;
//             submitBtn.textContent = 'Отправить ответы';
//         }
        
//     } catch (error) {
//         console.error(' Ошибка отправки:', error);
//         alert('Ошибка соединения с сервером');
        
//         // При ошибке разблокируем кнопку
//         isSubmitting = false;
//         submitBtn.disabled = false;
//         submitBtn.textContent = 'Отправить ответы';
//     }
    
//     // НЕ РАЗБЛОКИРУЕМ при успехе - чтобы нельзя было отправить дважды!
// }

// // Показать ошибку
// function showError(message) {
//     document.getElementById('loading').style.display = 'none';
//     const errorEl = document.getElementById('error');
//     errorEl.textContent = message;
//     errorEl.style.display = 'block';
// }

// // Инициализация при загрузке страницы
// document.addEventListener('DOMContentLoaded', () => {
//     console.log('Страница загружена');
    
//     // Загружаем тест
//     loadTest();
    
//     // Привязываем кнопку отправки
//     const submitBtn = document.getElementById('submitBtn');
//     if (submitBtn) {
//         submitBtn.addEventListener('click', submitTest);
//     }
// });

// document.getElementById('btnBack')?.addEventListener('click', goBack);