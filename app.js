// Основной файл приложения

// Ждем загрузки DOM
document.addEventListener('DOMContentLoaded', function() {
    // Инициализация Vue приложения
    new Vue({
        el: '#app',
        
        // Инициализация Vuetify
        vuetify: new Vuetify({
            theme: {
                themes: {
                    light: {
                        primary: '#4A90E2',
                        secondary: '#50E3C2',
                        accent: '#F5A623',
                        error: '#FF5252',
                        info: '#2196F3',
                        success: '#4CAF50',
                        warning: '#FFC107'
                    }
                }
            }
        }),
        
        // Данные приложения
        data: {
            currentPage: 'home',           // Текущая страница
            drawer: false,                 // Состояние бокового меню
            selectedLanguageId: null,      // ID выбранного языка
            selectedLesson: null,          // Выбранный урок
            
            // Загружаем данные пользователя
            user: DataManager.getUserProgress().user || appData.user,
            
            // Загружаем языки с прогрессом
            languages: appData.languages.map(lang => {
                const progress = DataManager.getUserProgress().languages?.[lang.id] || {};
                return {
                    ...lang,
                    completedLessons: progress.completedLessons || 0,
                    completedCategories: progress.completedCategories || []
                };
            }),
            
            // Загружаем уроки с прогрессом
            lessons: appData.lessons,
            
            // Навигационное меню
            menuItems: [
                { title: 'Главная', icon: 'mdi-home', route: 'home' },
                { title: 'Уроки', icon: 'mdi-book-open-variant', route: 'language-detail' },
                { title: 'Словарь', icon: 'mdi-notebook', route: 'dictionary' },
                { title: 'Упражнения', icon: 'mdi-puzzle', route: 'exercises' },
                { title: 'Прогресс', icon: 'mdi-chart-line', route: 'progress' },
                { title: 'Профиль', icon: 'mdi-account', route: 'profile' }
            ],
            
            // Уведомления
            notifications: []
        },
        
        // Вычисляемые свойства
        computed: {
            // Выбранный язык
            selectedLanguage() {
                return this.languages.find(lang => lang.id === this.selectedLanguageId);
            },
            
            // Общий прогресс
            totalProgress() {
                const totalLessons = this.languages.reduce((sum, lang) => sum + lang.totalLessons, 0);
                const completedLessons = this.languages.reduce((sum, lang) => sum + lang.completedLessons, 0);
                return totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
            },
            
            // Количество изученных слов
            learnedWords() {
                let count = 0;
                const progress = DataManager.getUserProgress();
                Object.values(progress.words || {}).forEach(word => {
                    if (word.learned) count++;
                });
                return count;
            },
            
            // Текущая дата
            currentDate() {
                return new Date().toLocaleDateString('ru-RU', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
            }
        },
        
        // Методы
        methods: {
            // Смена страницы
            changePage(page) {
                this.currentPage = page;
                this.drawer = false;
            },
            
            // Выбор языка
            selectLanguage(languageId) {
                this.selectedLanguageId = languageId;
                this.currentPage = 'language-detail';
            },
            
            // Начало урока
            startLesson(lesson) {
                this.selectedLesson = lesson;
                this.currentPage = 'lesson-detail';
            },
            
            // Завершение урока
            completeLesson(points) {
                if (!this.selectedLanguageId || !this.selectedLesson) return;
                
                // Обновляем прогресс языка
                const language = this.languages.find(lang => lang.id === this.selectedLanguageId);
                if (language && !this.selectedLesson.completed) {
                    language.completedLessons++;
                    this.selectedLesson.completed = true;
                    
                    // Обновляем очки
                    this.user.points += points || 10;
                    
                    // Обновляем streak
                    this.updateStreak();
                    
                    // Сохраняем прогресс
                    this.saveProgress();
                    
                    // Показываем уведомление
                    this.showNotification({
                        type: 'success',
                        message: `Урок завершен! +${points || 10} очков`,
                        icon: 'mdi-check-circle'
                    });
                }
            },
            
            // Обновление streak
            updateStreak() {
                const today = new Date().toDateString();
                const lastActive = this.user.lastActive;
                
                if (lastActive === today) {
                    // Уже занимались сегодня
                    return;
                }
                
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                const yesterdayStr = yesterday.toDateString();
                
                if (lastActive === yesterdayStr) {
                    // Занимались вчера - увеличиваем streak
                    this.user.streak++;
                } else if (!lastActive || new Date(lastActive) < yesterday) {
                    // Пропустили день - сбрасываем streak
                    this.user.streak = 1;
                } else {
                    // Первый день
                    this.user.streak = 1;
                }
                
                this.user.lastActive = today;
            },
            
            // Обновление очков пользователя
            updateUserPoints(points) {
                this.user.points += points;
                this.saveProgress();
                
                this.showNotification({
                    type: 'success',
                    message: `+${points} очков!`,
                    icon: 'mdi-star'
                });
            },
            
            // Обновление данных пользователя
            updateUser(updates) {
                this.user = { ...this.user, ...updates };
                this.saveProgress();
                
                this.showNotification({
                    type: 'info',
                    message: 'Профиль обновлен',
                    icon: 'mdi-check'
                });
            },
            
            // Выход из системы
            logout() {
                if (confirm('Вы уверены, что хотите выйти?')) {
                    // Сбрасываем состояние
                    this.currentPage = 'home';
                    this.selectedLanguageId = null;
                    this.selectedLesson = null;
                    
                    // Можно добавить реальную логику выхода
                    this.showNotification({
                        type: 'info',
                        message: 'Вы вышли из системы',
                        icon: 'mdi-logout'
                    });
                }
            },
            
            // Сохранение прогресса
            saveProgress() {
                const progress = {
                    user: this.user,
                    languages: {},
                    lessons: {},
                    words: DataManager.getUserProgress().words || {}
                };
                
                // Сохраняем прогресс по языкам
                this.languages.forEach(lang => {
                    progress.languages[lang.id] = {
                        completedLessons: lang.completedLessons,
                        lastActive: new Date().toISOString()
                    };
                });
                
                // Сохраняем прогресс по урокам
                Object.keys(this.lessons).forEach(langId => {
                    progress.lessons[langId] = {};
                    Object.keys(this.lessons[langId]).forEach(category => {
                        this.lessons[langId][category].forEach(lesson => {
                            if (lesson.completed) {
                                progress.lessons[langId][lesson.id] = {
                                    completed: true,
                                    completedAt: new Date().toISOString()
                                };
                            }
                        });
                    });
                });
                
                DataManager.saveData('progress', progress);
            },
            
            // Показ уведомления
            showNotification(notification) {
                const id = Date.now();
                this.notifications.push({
                    id,
                    ...notification,
                    show: true
                });
                
                // Автоматическое скрытие через 3 секунды
                setTimeout(() => {
                    const index = this.notifications.findIndex(n => n.id === id);
                    if (index !== -1) {
                        this.notifications[index].show = false;
                        setTimeout(() => {
                            this.notifications.splice(index, 1);
                        }, 300);
                    }
                }, 3000);
            },
            
            // Получение прогресса по языку
            getLanguageProgress(languageId) {
                const language = this.languages.find(lang => lang.id === languageId);
                if (!language) return 0;
                return Math.round((language.completedLessons / language.totalLessons) * 100);
            },
            
            // Получение уроков для языка и категории
            getLessons(languageId, categoryId) {
                return this.lessons[languageId]?.[categoryId] || [];
            }
        },
        
        // Хуки жизненного цикла
        created() {
            // Проверяем streak при загрузке
            this.updateStreak();
            
            // Восстанавливаем выбранный урок, если был
            const savedState = DataManager.loadData('state');
            if (savedState) {
                this.selectedLanguageId = savedState.selectedLanguageId;
                if (savedState.selectedLessonId) {
                    // Находим урок по ID
                    // (упрощенная логика, в реальном приложении нужно более сложное восстановление)
                }
            }
        },
        
        // Сохраняем состояние перед закрытием
        beforeDestroy() {
            const state = {
                selectedLanguageId: this.selectedLanguageId,
                selectedLessonId: this.selectedLesson?.id
            };
            DataManager.saveData('state', state);
        }
    });
});