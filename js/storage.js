/**
 * Módulo de Armazenamento - Gerencia operações de localStorage para o Portal de Aprendizado de Italiano
 * Gerencia progresso do usuário, estatísticas, configurações e sequências de aprendizado
 */

const Storage = {
    // Chaves de armazenamento
    KEYS: {
        PROGRESS: 'ita_progress',
        HISTORY: 'ita_history',
        SETTINGS: 'ita_settings',
        STREAK: 'ita_streak',
        STATS: 'ita_stats'
    },

    /**
     * Inicializar armazenamento com valores padrão se não existir
     */
    init() {
        if (!this.get(this.KEYS.PROGRESS)) {
            this.set(this.KEYS.PROGRESS, {
                totalAttempts: 0,
                correctAnswers: 0,
                sentencesCompleted: [],
                storiesCompleted: [],
                lastPracticeDate: null
            });
        }

        if (!this.get(this.KEYS.HISTORY)) {
            this.set(this.KEYS.HISTORY, []);
        }

        if (!this.get(this.KEYS.SETTINGS)) {
            this.set(this.KEYS.SETTINGS, {
                autoNext: false,
                showHints: true,
                strictMode: false,
                theme: 'light',
                fontSize: 16
            });
        }

        if (!this.get(this.KEYS.STREAK)) {
            this.set(this.KEYS.STREAK, {
                currentStreak: 0,
                longestStreak: 0,
                lastPracticeDate: null
            });
        }

        if (!this.get(this.KEYS.STATS)) {
            this.set(this.KEYS.STATS, {
                categoryStats: {},
                difficultyStats: {},
                dailyProgress: [],
                weakAreas: []
            });
        }
    },

    /**
     * Obter item do localStorage
     */
    get(key) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : null;
        } catch (error) {
            console.error('Error reading from localStorage:', error);
            return null;
        }
    },

    /**
     * Definir item no localStorage
     */
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error('Error writing to localStorage:', error);
            return false;
        }
    },

    /**
     * Remover item do localStorage
     */
    remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error('Error removing from localStorage:', error);
            return false;
        }
    },

    /**
     * Limpar todos os dados da aplicação
     */
    clearAll() {
        Object.values(this.KEYS).forEach(key => {
            this.remove(key);
        });
        this.init();
    },

    /**
     * Atualizar progresso após uma tentativa
     */
    updateProgress(isCorrect, sentenceId, type = 'sentence') {
        const progress = this.get(this.KEYS.PROGRESS);
        progress.totalAttempts++;
        
        if (isCorrect) {
            progress.correctAnswers++;
            if (type === 'sentence' && !progress.sentencesCompleted.includes(sentenceId)) {
                progress.sentencesCompleted.push(sentenceId);
            } else if (type === 'story' && !progress.storiesCompleted.includes(sentenceId)) {
                progress.storiesCompleted.push(sentenceId);
            }
        }
        
        progress.lastPracticeDate = new Date().toISOString();
        this.set(this.KEYS.PROGRESS, progress);
        this.updateStreak();
    },

    /**
     * Adicionar tentativa ao histórico
     */
    addToHistory(attempt) {
        const history = this.get(this.KEYS.HISTORY);
        history.unshift({
            ...attempt,
            timestamp: new Date().toISOString()
        });
        
        // Manter apenas as últimas 100 tentativas
        if (history.length > 100) {
            history.pop();
        }
        
        this.set(this.KEYS.HISTORY, history);
    },

    /**
     * Atualizar sequência de aprendizado
     */
    updateStreak() {
        const streak = this.get(this.KEYS.STREAK);
        const today = new Date().toDateString();
        const lastDate = streak.lastPracticeDate ? new Date(streak.lastPracticeDate).toDateString() : null;
        
        if (lastDate === today) {
            // Já praticou hoje
            return;
        }
        
        if (!lastDate) {
            // Primeira prática
            streak.currentStreak = 1;
            streak.longestStreak = 1;
        } else {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = yesterday.toDateString();
            
            if (lastDate === yesterdayStr) {
                // Dia consecutivo
                streak.currentStreak++;
                if (streak.currentStreak > streak.longestStreak) {
                    streak.longestStreak = streak.currentStreak;
                }
            } else {
                // Sequência quebrada
                streak.currentStreak = 1;
            }
        }
        
        streak.lastPracticeDate = new Date().toISOString();
        this.set(this.KEYS.STREAK, streak);
    },

    /**
     * Atualizar estatísticas por categoria
     */
    updateCategoryStats(category, isCorrect) {
        const stats = this.get(this.KEYS.STATS);
        
        if (!stats.categoryStats[category]) {
            stats.categoryStats[category] = {
                attempts: 0,
                correct: 0
            };
        }
        
        stats.categoryStats[category].attempts++;
        if (isCorrect) {
            stats.categoryStats[category].correct++;
        }
        
        this.set(this.KEYS.STATS, stats);
    },

    /**
     * Atualizar estatísticas por dificuldade
     */
    updateDifficultyStats(difficulty, isCorrect) {
        const stats = this.get(this.KEYS.STATS);
        
        if (!stats.difficultyStats[difficulty]) {
            stats.difficultyStats[difficulty] = {
                attempts: 0,
                correct: 0
            };
        }
        
        stats.difficultyStats[difficulty].attempts++;
        if (isCorrect) {
            stats.difficultyStats[difficulty].correct++;
        }
        
        this.set(this.KEYS.STATS, stats);
    },

    /**
     * Atualizar progresso diário
     */
    updateDailyProgress() {
        const stats = this.get(this.KEYS.STATS);
        const today = new Date().toDateString();
        
        const todayProgress = stats.dailyProgress.find(p => p.date === today);
        
        if (todayProgress) {
            todayProgress.count++;
        } else {
            stats.dailyProgress.push({
                date: today,
                count: 1
            });
        }
        
        // Manter apenas os últimos 30 dias
        if (stats.dailyProgress.length > 30) {
            stats.dailyProgress.shift();
        }
        
        this.set(this.KEYS.STATS, stats);
    },

    /**
     * Adicionar às áreas fracas
     */
    addWeakArea(sentenceId, portuguese, italian) {
        const stats = this.get(this.KEYS.STATS);
        const existing = stats.weakAreas.find(w => w.sentenceId === sentenceId);
        
        if (existing) {
            existing.attempts++;
        } else {
            stats.weakAreas.push({
                sentenceId,
                portuguese,
                italian,
                attempts: 1
            });
        }
        
        // Ordenar por tentativas (decrescente) e manter top 10
        stats.weakAreas.sort((a, b) => b.attempts - a.attempts);
        if (stats.weakAreas.length > 10) {
            stats.weakAreas = stats.weakAreas.slice(0, 10);
        }
        
        this.set(this.KEYS.STATS, stats);
    },

    /**
     * Obter dados de progresso
     */
    getProgress() {
        return this.get(this.KEYS.PROGRESS);
    },

    /**
     * Obter histórico
     */
    getHistory(limit = 10) {
        const history = this.get(this.KEYS.HISTORY);
        return limit ? history.slice(0, limit) : history;
    },

    /**
     * Obter configurações
     */
    getSettings() {
        return this.get(this.KEYS.SETTINGS);
    },

    /**
     * Atualizar configurações
     */
    updateSettings(newSettings) {
        const settings = this.get(this.KEYS.SETTINGS);
        this.set(this.KEYS.SETTINGS, { ...settings, ...newSettings });
    },

    /**
     * Obter dados de sequência
     */
    getStreak() {
        return this.get(this.KEYS.STREAK);
    },

    /**
     * Obter estatísticas
     */
    getStats() {
        return this.get(this.KEYS.STATS);
    },

    /**
     * Obter taxa de precisão
     */
    getAccuracyRate() {
        const progress = this.getProgress();
        if (progress.totalAttempts === 0) return 0;
        return Math.round((progress.correctAnswers / progress.totalAttempts) * 100);
    },

    /**
     * Obter domínio por categoria
     */
    getCategoryMastery() {
        const stats = this.getStats();
        const mastery = {};
        
        for (const [category, data] of Object.entries(stats.categoryStats)) {
            mastery[category] = data.attempts > 0 
                ? Math.round((data.correct / data.attempts) * 100)
                : 0;
        }
        
        return mastery;
    },

    /**
     * Exportar todos os dados
     */
    exportData() {
        const data = {
            progress: this.get(this.KEYS.PROGRESS),
            history: this.get(this.KEYS.HISTORY),
            settings: this.get(this.KEYS.SETTINGS),
            streak: this.get(this.KEYS.STREAK),
            stats: this.get(this.KEYS.STATS),
            exportDate: new Date().toISOString()
        };
        
        return JSON.stringify(data, null, 2);
    },

    /**
     * Importar dados
     */
    importData(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            
            if (data.progress) this.set(this.KEYS.PROGRESS, data.progress);
            if (data.history) this.set(this.KEYS.HISTORY, data.history);
            if (data.settings) this.set(this.KEYS.SETTINGS, data.settings);
            if (data.streak) this.set(this.KEYS.STREAK, data.streak);
            if (data.stats) this.set(this.KEYS.STATS, data.stats);
            
            return true;
        } catch (error) {
            console.error('Error importing data:', error);
            return false;
        }
    },

    /**
     * Verificar se frase foi completada
     */
    isSentenceCompleted(sentenceId) {
        const progress = this.getProgress();
        return progress.sentencesCompleted.includes(sentenceId);
    },

    /**
     * Verificar se história foi completada
     */
    isStoryCompleted(storyId) {
        const progress = this.getProgress();
        return progress.storiesCompleted.includes(storyId);
    },

    /**
     * Obter porcentagem de conclusão para frases
     */
    getSentenceCompletionRate(totalSentences) {
        const progress = this.getProgress();
        return Math.round((progress.sentencesCompleted.length / totalSentences) * 100);
    },

    /**
     * Obter porcentagem de conclusão para histórias
     */
    getStoryCompletionRate(totalStories) {
        const progress = this.getProgress();
        return Math.round((progress.storiesCompleted.length / totalStories) * 100);
    }
};

// Inicializar armazenamento ao carregar
Storage.init();

// Feito com Bob
