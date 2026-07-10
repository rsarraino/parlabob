/**
 * Módulo de Estatísticas - Gerencia acompanhamento de progresso, análises e visualização
 * Gerencia gráficos, domínio por categoria e métricas de desempenho
 */

const Statistics = {
    chart: null,
    canvasElement: null,
    canvasContext: null,

    /**
     * Inicializar exibição de estatísticas
     */
    init() {
        this.canvasElement = document.getElementById('progress-chart');
        this.canvasContext = this.canvasElement?.getContext('2d');
        this.updateHeaderStats();
        this.renderStatistics();
    },

    /**
     * Atualizar estatísticas do cabeçalho
     */
    updateHeaderStats() {
        const progress = Storage.getProgress();
        const streak = Storage.getStreak();
        const accuracyRate = Storage.getAccuracyRate();

        document.getElementById('streak-count').textContent = streak.currentStreak;
        document.getElementById('accuracy-rate').textContent = `${accuracyRate}%`;
        document.getElementById('total-completed').textContent = 
            progress.sentencesCompleted.length + progress.storiesCompleted.length;
    },

    /**
     * Renderizar todas as estatísticas
     */
    renderStatistics() {
        this.renderOverallStats();
        this.renderProgressChart();
        this.renderCategoryMastery();
        this.renderWeakAreas();
        this.renderRecentActivity();
    },

    /**
     * Renderizar estatísticas gerais
     */
    renderOverallStats() {
        const progress = Storage.getProgress();
        const streak = Storage.getStreak();
        const accuracyRate = Storage.getAccuracyRate();

        document.getElementById('total-attempts').textContent = progress.totalAttempts;
        document.getElementById('correct-answers').textContent = progress.correctAnswers;
        document.getElementById('accuracy-percentage').textContent = `${accuracyRate}%`;
        document.getElementById('current-streak').textContent = `${streak.currentStreak} days`;
    },

    /**
     * Obter configuração do gráfico de progresso
     */
    getChartConfig(labels, data) {
        return {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Sessões de Prática',
                    data,
                    borderColor: '#2563eb',
                    backgroundColor: 'rgba(37, 99, 235, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        padding: 12,
                        titleFont: {
                            size: 14
                        },
                        bodyFont: {
                            size: 13
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        };
    },

    /**
     * Renderizar gráfico de progresso
     */
    renderProgressChart() {
        // Early validation
        if (!this.canvasContext) return;
        
        const stats = Storage.getStats();
        if (!stats?.dailyProgress) return;

        // Destruir gráfico existente se existir
        if (this.chart) {
            this.chart.destroy();
        }

        // Preparar dados dos últimos 7 dias com otimização de lookup
        const last7Days = this.getLast7Days();
        const progressMap = new Map(
            stats.dailyProgress.map(p => [p.date, p.count])
        );
        
        // Gerar labels e dados em uma única iteração
        const chartData = last7Days.map(date => ({
            label: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
            value: progressMap.get(date) || 0
        }));

        // Criar gráfico com configuração extraída
        this.chart = new Chart(
            this.canvasContext,
            this.getChartConfig(
                chartData.map(d => d.label),
                chartData.map(d => d.value)
            )
        );
    },

    /**
     * Obter últimos 7 dias como strings de data
     */
    getLast7Days() {
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            days.push(date.toDateString());
        }
        return days;
    },

    /**
     * Renderizar domínio por categoria
     */
    renderCategoryMastery() {
        const mastery = Storage.getCategoryMastery();
        const container = document.getElementById('category-mastery');
        
        if (!container) return;

        if (Object.keys(mastery).length === 0) {
            container.innerHTML = '<p style="color: var(--text-secondary);">Ainda sem dados. Comece a praticar para ver seu progresso!</p>';
            return;
        }

        container.innerHTML = '';

        const categories = {
            'greetings': 'Greetings',
            'food': 'Food',
            'travel': 'Travel',
            'daily_activities': 'Daily Activities',
            'shopping': 'Shopping',
            'family': 'Family',
            'weather': 'Weather',
            'time': 'Time'
        };

        for (const [key, name] of Object.entries(categories)) {
            const percentage = mastery[key] || 0;
            const masteryItem = document.createElement('div');
            masteryItem.className = 'mastery-item';
            masteryItem.innerHTML = `
                <div class="mastery-header">
                    <span class="mastery-label">${name}</span>
                    <span class="mastery-percentage">${percentage}%</span>
                </div>
                <div class="mastery-bar">
                    <div class="mastery-fill" style="width: ${percentage}%"></div>
                </div>
            `;
            container.appendChild(masteryItem);
        }
    },

    /**
     * Renderizar áreas fracas
     */
    renderWeakAreas() {
        const stats = Storage.getStats();
        const container = document.getElementById('weak-areas');
        
        if (!container) return;

        if (!stats || !stats.weakAreas || stats.weakAreas.length === 0) {
            container.innerHTML = '<p style="color: var(--text-secondary);">Excellent! No weak areas identified yet.</p>';
            return;
        }

        container.innerHTML = '';

        stats.weakAreas.slice(0, 5).forEach(area => {
            const weakItem = document.createElement('div');
            weakItem.className = 'weak-item';
            weakItem.innerHTML = `
                <div class="weak-item-header">
                    <span class="weak-item-sentence">${area.portuguese}</span>
                    <span class="weak-item-attempts">${area.attempts} attempts</span>
                </div>
                <p style="color: var(--text-secondary); margin: 0.5rem 0 0 0; font-size: 0.9rem;">
                    ${area.italian}
                </p>
            `;
            container.appendChild(weakItem);
        });
    },

    /**
     * Renderizar atividade recente
     */
    renderRecentActivity() {
        const history = Storage.getHistory(10);
        const container = document.getElementById('recent-activity');
        
        if (!container) return;

        if (!history || history.length === 0) {
            container.innerHTML = '<p style="color: var(--text-secondary);">Still no activity. Start practicing!</p>';
            return;
        }

        container.innerHTML = '';

        history.forEach(item => {
            const activityItem = document.createElement('div');
            activityItem.className = 'activity-item';
            
            const timeAgo = this.getTimeAgo(item.timestamp);
            const type = item.type === 'story' ? 'Story' : 'Sentence';
            
            activityItem.innerHTML = `
                <div class="activity-info">
                    <div class="activity-type">Practice of ${type}</div>
                    <div class="activity-detail">${item.portuguese.substring(0, 50)}${item.portuguese.length > 50 ? '...' : ''}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <span class="activity-time">${timeAgo}</span>
                    <span class="activity-result ${item.isCorrect ? 'correct' : 'incorrect'}">
                        ${item.isCorrect ? '✓ Right' : '✗ Wrong'}
                    </span>
                </div>
            `;
            container.appendChild(activityItem);
        });
    },

    /**
     * Obter string de tempo atrás
     */
    getTimeAgo(timestamp) {
        const now = new Date();
        const past = new Date(timestamp);
        const diffMs = now - past;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Right now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return past.toLocaleDateString();
    },

    /**
     * Atualizar estatísticas após uma tentativa
     */
    updateAfterAttempt(isCorrect, sentence, type = 'sentence') {
        // Atualizar armazenamento
        Storage.updateProgress(isCorrect, sentence.id, type);
        Storage.updateCategoryStats(sentence.category, isCorrect);
        Storage.updateDifficultyStats(sentence.difficulty, isCorrect);
        Storage.updateDailyProgress();

        // Get the source text (English/Portuguese)
        const sourceText = sentence.source || sentence.english || sentence.portuguese || '';

        if (!isCorrect) {
            Storage.addWeakArea(sentence.id, sourceText, sentence.italian);
        }

        // Adicionar ao histórico
        Storage.addToHistory({
            type,
            sentenceId: sentence.id,
            portuguese: sourceText,
            italian: sentence.italian,
            isCorrect
        });

        // Atualizar exibições
        this.updateHeaderStats();
        this.renderStatistics();
    },

    /**
     * Exportar estatísticas como JSON
     */
    exportStats() {
        const data = Storage.exportData();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `italian-learning-progress-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    /**
     * Importar estatísticas de JSON
     */
    importStats(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                try {
                    const success = Storage.importData(e.target.result);
                    if (success) {
                        this.renderStatistics();
                        resolve(true);
                    } else {
                        reject(new Error('Failed to import data'));
                    }
                } catch (error) {
                    reject(error);
                }
            };
            
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    },

    /**
     * Resetar todas as estatísticas
     */
    resetStats() {
        if (confirm('Are you sure you want to reset all your progress? This cannot be undone.')) {
            Storage.clearAll();
            this.renderStatistics();
            this.updateHeaderStats();
            return true;
        }
        return false;
    },

    /**
     * Obter resumo de desempenho
     */
    getPerformanceSummary() {
        const progress = Storage.getProgress();
        const streak = Storage.getStreak();
        const stats = Storage.getStats();
        const accuracyRate = Storage.getAccuracyRate();

        return {
            totalAttempts: progress.totalAttempts,
            correctAnswers: progress.correctAnswers,
            accuracyRate,
            currentStreak: streak.currentStreak,
            longestStreak: streak.longestStreak,
            sentencesCompleted: progress.sentencesCompleted.length,
            storiesCompleted: progress.storiesCompleted.length,
            categoryMastery: Storage.getCategoryMastery(),
            weakAreasCount: stats.weakAreas.length
        };
    },

    /**
     * Obter emblemas de conquista
     */
    getAchievements() {
        const summary = this.getPerformanceSummary();
        const achievements = [];

        // Conquistas de sequência
        if (summary.currentStreak >= 7) {
            achievements.push({ name: 'Warrior of the Week', icon: '🔥', description: '7 days streak!' });
        }
        if (summary.currentStreak >= 30) {
            achievements.push({ name: 'Master of the Month', icon: '🏆', description: '30 days streak!' });
        }

        // Conquistas de precisão
        if (summary.accuracyRate >= 90) {
            achievements.push({ name: 'Perfectionist', icon: '⭐', description: 'Accuracy over 90%!' });
        }

        // Conquistas de conclusão
        if (summary.sentencesCompleted >= 10) {
            achievements.push({ name: 'Beggining', icon: '🎯', description: '10 completed sentences!' });
        }
        if (summary.sentencesCompleted >= 30) {
            achievements.push({ name: 'Master of Phrases', icon: '📝', description: 'All completed sentences!' });
        }
        if (summary.storiesCompleted >= 5) {
            achievements.push({ name: 'Story Teller', icon: '📖', description: '5 completed stories!' });
        }
        if (summary.storiesCompleted >= 15) {
            achievements.push({ name: 'Master of Stories', icon: '📚', description: 'All completed stories!' });
        }

        // Conquistas de prática
        if (summary.totalAttempts >= 50) {
            achievements.push({ name: 'Dedicated Student', icon: '💪', description: '50+ attempts!' });
        }
        if (summary.totalAttempts >= 100) {
            achievements.push({ name: 'Practice Professional', icon: '🌟', description: '100+ attempts!' });
        }

        return achievements;
    },

    /**
     * Calcular velocidade de aprendizado (taxa de progresso)
     */
    calculateVelocity() {
        const stats = Storage.getStats();
        const recentDays = stats.dailyProgress.slice(-7);
        
        if (recentDays.length === 0) return 0;
        
        const totalPractice = recentDays.reduce((sum, day) => sum + day.count, 0);
        return Math.round(totalPractice / recentDays.length);
    },

    /**
     * Obter recomendações personalizadas
     */
    getRecommendations() {
        const summary = this.getPerformanceSummary();
        const recommendations = [];

        // Recomendações baseadas em precisão
        if (summary.accuracyRate < 70) {
            recommendations.push({
                type: 'accuracy',
                message: 'Focus on reviewing grammar notes and tips before responding.',
                priority: 'high'
            });
        }

        // Recomendações de sequência
        if (summary.currentStreak === 0) {
            recommendations.push({
                type: 'streak',
                message: 'Start a learning streak! Practice daily to build consistency.',
                priority: 'medium'
            });
        }

        // Recomendações de categoria
        const mastery = summary.categoryMastery;
        const weakCategories = Object.entries(mastery)
            .filter(([_, score]) => score < 70)
            .map(([cat, _]) => cat);

        if (weakCategories.length > 0) {
            recommendations.push({
                type: 'category',
                message: `Practice more often on: ${weakCategories.join(', ')}`,
                priority: 'medium'
            });
        }

        // Recomendações de áreas fracas
        if (summary.weakAreasCount > 0) {
            recommendations.push({
                type: 'review',
                message: 'Review your weak areas to improve overall performance.',
                priority: 'high'
            });
        }

        return recommendations;
    }
};

// Feito com Bob
