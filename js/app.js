/**
 * Main Application Module - Italian and Napolitano Learning Portal
 * Manages UI interactions, loading sentences/stories, and user input
 */

const App = {
    sentences: [],
    stories: [],
    currentSentence: null,
    currentStory: null,
    currentSentenceIndex: 0,
    currentStoryIndex: 0,
    filteredSentences: [],
    filteredStories: [],
    startTime: null,
    
    // Translation header constants
    TRANSLATION_HEADERS: {
        ITALIAN: 'Translate to Italian:',
        NEAPOLITAN: 'Translate to Neapolitan:'
    },
    
    // Cached DOM elements for sentence practice
    sentenceElements: null,

    /**
     * Initialize the application
     */
    async init() {
        try {
            await this.loadData();
            this.cacheDOMElements();
            this.setupEventListeners();
            this.setupKeyboardShortcuts();
            this.loadSettings();
            this.loadFirstSentence();
            this.loadFirstStory();
            Statistics.init();
            this.showToast('Welcome to the Italian & Neapolitan Practice Portal! 🇮🇹', 'info');
        } catch (error) {
            console.error('Error initializing app:', error);
            this.showToast('Error loading application. Please refresh the page.', 'error');
        }
    },
    
    /**
     * Cache frequently accessed DOM elements
     */
    cacheDOMElements() {
        this.sentenceElements = {
            header: document.querySelector('.sentence-header h2'),
            sourceSentence: document.getElementById('source-sentence'),
            difficultyBadge: document.getElementById('difficulty-badge'),
            categoryBadge: document.getElementById('category-badge'),
            progressIndicator: document.getElementById('progress-indicator'),
            userInput: document.getElementById('user-input'),
            feedbackArea: document.getElementById('feedback-area'),
            hintsArea: document.getElementById('hints-area')
        };
    },

    /**
     * Load sentence and story data
     */
    async loadData() {
        try {
            const [sentencesResponse, storiesResponse] = await Promise.all([
                fetch('data/sentences.json'),
                fetch('data/stories.json')
            ]);

            this.sentences = await sentencesResponse.json();
            this.stories = await storiesResponse.json();
            this.filteredSentences = [...this.sentences];
            this.filteredStories = [...this.stories];
        } catch (error) {
            console.error('Error loading data:', error);
            throw error;
        }
    },

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Button handlers
        this.setupButtonHandlers();

        // Filter handlers
        this.setupFilterHandlers();

        // Input handlers
        this.setupInputHandlers();

        // Settings handlers
        this.setupSettingsHandlers();

        // Data management handlers
        this.setupDataManagementHandlers();
    },

    /**
     * Helper method to add button click handler
     */
    addButtonHandler(id, handler) {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('click', () => handler.call(this));
        }
    },

    /**
     * Setup button click handlers
     */
    setupButtonHandlers() {
        const buttonHandlers = {
            // Sentence practice
            'check-btn': this.checkAnswer,
            'hint-btn': this.showHints,
            'skip-btn': this.skipSentence,
            'next-btn': this.nextSentence,
            'repeat-btn': this.repeatSentence,
            'random-sentence-btn': this.randomSentence,
            // Story practice
            'check-story-btn': this.checkStory,
            'story-hint-btn': this.showStoryVocabulary,
            'skip-story-btn': this.skipStory,
            'next-story-btn': this.nextStory,
            'repeat-story-btn': this.repeatStory,
            'random-story-btn': this.randomStory
        };

        Object.entries(buttonHandlers).forEach(([id, handler]) => {
            this.addButtonHandler(id, handler);
        });
    },

    /**
     * Setup filter change handlers
     */
    setupFilterHandlers() {
        const filterHandlers = [
            ['difficulty-filter', this.applyFilters],
            ['category-filter', this.applyFilters],
            ['story-difficulty-filter', this.applyStoryFilters],
            ['story-category-filter', this.applyStoryFilters]
        ];

        filterHandlers.forEach(([id, handler]) => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('change', () => handler.call(this));
            }
        });
    },

    /**
     * Setup input keyboard handlers
     */
    setupInputHandlers() {
        const keyboardHandlers = [
            {
                id: 'user-input',
                condition: (e) => e.key === 'Enter' && !e.shiftKey,
                action: this.checkAnswer
            },
            {
                id: 'story-input',
                condition: (e) => e.key === 'Enter' && e.ctrlKey,
                action: this.checkStory
            }
        ];

        keyboardHandlers.forEach(({ id, condition, action }) => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('keydown', (e) => {
                    if (condition(e)) {
                        e.preventDefault();
                        action.call(this);
                    }
                });
            }
        });
    },

    /**
     * Setup settings change handlers
     */
    setupSettingsHandlers() {
        const settingsHandlers = [
            {
                id: 'auto-next',
                event: 'change',
                handler: (e) => Storage.updateSettings({ autoNext: e.target.checked })
            },
            {
                id: 'show-hints',
                event: 'change',
                handler: (e) => Storage.updateSettings({ showHints: e.target.checked })
            },
            {
                id: 'strict-mode',
                event: 'change',
                handler: (e) => Storage.updateSettings({ strictMode: e.target.checked })
            },
            {
                id: 'theme-select',
                event: 'change',
                handler: (e) => this.setTheme(e.target.value)
            },
            {
                id: 'font-size',
                event: 'input',
                handler: (e) => this.setFontSize(e.target.value)
            }
        ];

        settingsHandlers.forEach(({ id, event, handler }) => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener(event, handler);
            }
        });
    },

    /**
     * Setup data management handlers
     */
    setupDataManagementHandlers() {
        this.addButtonHandler('export-data-btn', this.handleExport);
        this.addButtonHandler('import-data-btn', this.handleImportClick);
        this.addButtonHandler('reset-data-btn', this.handleReset);

        const importInput = document.getElementById('import-file-input');
        if (importInput) {
            importInput.addEventListener('change', (e) => this.handleImportFile(e));
        }
    },

    /**
     * Handle export data
     */
    handleExport() {
        Statistics.exportStats();
        this.showToast('Progress exported successfully!', 'success');
    },

    /**
     * Handle import button click
     */
    handleImportClick() {
        const importInput = document.getElementById('import-file-input');
        if (importInput) {
            importInput.click();
        }
    },

    /**
     * Handle import file selection
     */
    async handleImportFile(e) {
        const file = e.target.files[0];
        if (file) {
            try {
                await Statistics.importStats(file);
                this.showToast('Progress imported successfully!', 'success');
                Statistics.init();
            } catch (error) {
                this.showToast('Error importing progress. Please check the file.', 'error');
            }
        }
    },

    /**
     * Handle reset data
     */
    handleReset() {
        if (Statistics.resetStats()) {
            this.showToast('All data has been reset.', 'info');
        }
    },

    /**
     * Configurar atalhos de teclado
     */
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ignorar se estiver digitando em campo de entrada
            if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') {
                return;
            }

            const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
            const modifier = isMac ? e.metaKey : e.ctrlKey;

            if (modifier) {
                switch (e.key.toLowerCase()) {
                    case 'n':
                        e.preventDefault();
                        this.nextSentence();
                        break;
                    case 'r':
                        e.preventDefault();
                        this.repeatSentence();
                        break;
                    case 'h':
                        e.preventDefault();
                        this.showHints();
                        break;
                    case 's':
                        e.preventDefault();
                        this.switchTab('statistics');
                        break;
                }
            }

            if (e.key === 'Escape') {
                document.getElementById('user-input').value = '';
                document.getElementById('story-input').value = '';
            }
        });
    },

    /**
     * Carregar configurações do armazenamento
     */
    loadSettings() {
        const settings = Storage.getSettings();
        document.getElementById('auto-next').checked = settings.autoNext;
        document.getElementById('show-hints').checked = settings.showHints;
        document.getElementById('strict-mode').checked = settings.strictMode;
        document.getElementById('theme-select').value = settings.theme;
        document.getElementById('font-size').value = settings.fontSize;
        document.getElementById('font-size-value').textContent = `${settings.fontSize}px`;

        this.setTheme(settings.theme);
        this.setFontSize(settings.fontSize);
    },

    /**
     * Definir tema
     */
    setTheme(theme) {
        if (theme === 'auto') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            theme = prefersDark ? 'dark' : 'light';
        }
        document.documentElement.setAttribute('data-theme', theme);
        Storage.updateSettings({ theme });
    },

    /**
     * Definir tamanho da fonte
     */
    setFontSize(size) {
        document.documentElement.style.setProperty('--font-size', `${size}px`);
        document.getElementById('font-size-value').textContent = `${size}px`;
        Storage.updateSettings({ fontSize: parseInt(size) });
    },

    /**
     * Switch tab
     */
    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === `${tabName}-tab`);
        });

        // Update statistics if switching to statistics tab
        if (tabName === 'statistics') {
            Statistics.renderStatistics();
        }
    },

    /**
     * Apply filters to sentences
     */
    applyFilters() {
        const difficulty = document.getElementById('difficulty-filter').value;
        const category = document.getElementById('category-filter').value;

        this.filteredSentences = this.sentences.filter(s => {
            const difficultyMatch = difficulty === 'all' || s.difficulty === difficulty;
            const categoryMatch = category === 'all' || s.category === category;
            return difficultyMatch && categoryMatch;
        });

        // Randomize after applying filters
        this.shuffleArray(this.filteredSentences);
        this.currentSentenceIndex = 0;
        this.loadSentence(0);
    },

    /**
     * Apply filters to stories
     */
    applyStoryFilters() {
        const difficulty = document.getElementById('story-difficulty-filter').value;
        const category = document.getElementById('story-category-filter').value;

        this.filteredStories = this.stories.filter(s => {
            const difficultyMatch = difficulty === 'all' || s.difficulty === difficulty;
            const categoryMatch = category === 'all' || s.category === category;
            return difficultyMatch && categoryMatch;
        });

        // Randomize after applying filters
        this.shuffleArray(this.filteredStories);
        this.currentStoryIndex = 0;
        this.loadStory(0);
    },

    /**
     * Load first sentence
     */
    loadFirstSentence() {
        // Randomize sentence order on start
        this.shuffleArray(this.filteredSentences);
        this.loadSentence(0);
    },

    /**
     * Shuffle array (Fisher-Yates shuffle)
     */
    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    },

    /**
     * Parse translation request from source text
     */
    parseTranslationRequest(sourceText) {
        const match = sourceText.match(/^Translate to (Neapolitan|Italian):\s*(.+)$/i);
        if (match) {
            return {
                target: match[1],
                text: match[2]
            };
        }
        return {
            target: 'Italian',
            text: sourceText
        };
    },
    
    /**
     * Update sentence display elements
     */
    updateSentenceDisplay(headerText, sentenceText) {
        this.sentenceElements.header.textContent = headerText;
        this.sentenceElements.sourceSentence.textContent = sentenceText;
    },
    
    /**
     * Update metadata display elements
     */
    updateMetadataDisplay(difficulty, category, progress) {
        this.sentenceElements.difficultyBadge.textContent = difficulty;
        this.sentenceElements.categoryBadge.textContent = category.replace('_', ' ');
        this.sentenceElements.progressIndicator.textContent = progress;
    },
    
    /**
     * Reset UI state for new sentence
     */
    resetUIState() {
        // Clear input
        this.sentenceElements.userInput.value = '';
        
        // Hide feedback and hints
        this.sentenceElements.feedbackArea.style.display = 'none';
        this.sentenceElements.hintsArea.style.display = 'none';
        
        // Remove previous Neapolitan comparison if exists
        const existingNeapolitan = document.querySelector('.neapolitan-comparison');
        if (existingNeapolitan) {
            existingNeapolitan.remove();
        }
        
        // Focus input
        this.sentenceElements.userInput.focus();
    },

    /**
     * Load sentence by index
     */
    loadSentence(index) {
        // Guard clause: validate index
        if (typeof index !== 'number' || !isFinite(index)) {
            console.warn('Invalid sentence index:', index);
            return;
        }
        
        // Guard clause: check for empty filtered sentences
        if (this.filteredSentences.length === 0) {
            this.showToast('No sentences match the selected filters.', 'info');
            return;
        }

        // Update state
        this.currentSentenceIndex = index % this.filteredSentences.length;
        this.currentSentence = this.filteredSentences[this.currentSentenceIndex];

        // Parse translation request
        const sourceText = this.currentSentence.source || this.currentSentence.english || '';
        const { target, text } = this.parseTranslationRequest(sourceText);

        // Update UI
        this.updateSentenceDisplay(
            `Translate to ${target}:`,
            text
        );
        
        this.updateMetadataDisplay(
            this.currentSentence.difficulty,
            this.currentSentence.category,
            `${this.currentSentenceIndex + 1} / ${this.filteredSentences.length}`
        );
        
        this.resetUIState();

        // Start timing
        this.startTime = Date.now();
    },

    /**
     * Check answer
     */
    checkAnswer() {
        const userAnswer = document.getElementById('user-input').value.trim();
        
        if (!userAnswer) {
            this.showToast('Please enter your translation first.', 'info');
            return;
        }

        const settings = Storage.getSettings();
        const result = Validation.validate(
            userAnswer,
            this.currentSentence.italian,
            this.currentSentence.alternatives || [],
            settings.strictMode
        );

        // Calculate time spent
        const timeInSeconds = (Date.now() - this.startTime) / 1000;

        // Show feedback
        this.showFeedback(result, userAnswer);

        // Update statistics
        Statistics.updateAfterAttempt(result.isCorrect, this.currentSentence, 'sentence');

        // Auto-advance if enabled and correct
        if (result.isCorrect && settings.autoNext) {
            setTimeout(() => this.nextSentence(), 2000);
        }
    },

    /**
     * Show feedback
     */
    showFeedback(result, userAnswer) {
        const feedbackArea = document.getElementById('feedback-area');
        const feedbackIcon = document.getElementById('feedback-icon');
        const feedbackTitle = document.getElementById('feedback-title');
        const userAnswerEl = document.getElementById('user-answer');
        const correctAnswerEl = document.getElementById('correct-answer');
        const explanationEl = document.getElementById('explanation');
        const grammarNotesEl = document.getElementById('grammar-notes');
        const alternativesEl = document.getElementById('alternatives');

        // Remove any existing Neapolitan comparison section first
        const existingNeapolitan = document.querySelector('.neapolitan-comparison');
        if (existingNeapolitan) {
            existingNeapolitan.remove();
        }

        // Set correct/incorrect class
        feedbackArea.className = `feedback-area ${result.isCorrect ? 'correct' : 'incorrect'}`;
        feedbackIcon.textContent = result.isCorrect ? '✓' : '✗';
        feedbackTitle.textContent = result.message;

        // Show answers - Display both Italian and Napolitano
        userAnswerEl.textContent = userAnswer;
        
        // Display Standard Italian translation
        let correctAnswerHTML = `<strong>Standard Italian:</strong><br>${this.currentSentence.italian}`;
        
        // Add Napolitano if available
        if (this.currentSentence.neapolitan_comparison) {
            correctAnswerHTML += `<br><br><strong>Napolitano Dialect:</strong><br>${this.currentSentence.neapolitan_comparison.neapolitan}`;
        }
        
        correctAnswerEl.innerHTML = correctAnswerHTML;

        // Show explanation
        if (result.errors.length > 0) {
            explanationEl.innerHTML = `
                <h4>What went wrong:</h4>
                ${result.errors.map(e => `<p>• ${e.message}</p>`).join('')}
            `;
            explanationEl.style.display = 'block';
        } else {
            explanationEl.style.display = 'none';
        }

        // Show grammar notes
        if (this.currentSentence.grammar_notes) {
            grammarNotesEl.innerHTML = `
                <h4>📚 Grammar Note:</h4>
                <p>${this.currentSentence.grammar_notes}</p>
            `;
            grammarNotesEl.style.display = 'block';
        } else {
            grammarNotesEl.style.display = 'none';
        }

        // Show Neapolitan comparison
        if (this.currentSentence.neapolitan_comparison) {
            const neapolitanSection = document.createElement('div');
            neapolitanSection.className = 'neapolitan-comparison';
            
            //const culturalNote = '<p class="cultural-note"><strong>Cultural Note:</strong> Neapolitan (Napulitano) is a Romance language spoken in Naples and southern Italy. It has distinct pronunciation, vocabulary, and grammar from Standard Italian, with influences from Greek, Spanish, French, and Arabic due to Naples\' rich history.</p>';
            
            neapolitanSection.innerHTML = `
                <h4>🇮🇹 Neapolitan Dialect Comparison:</h4>
                <div class="neapolitan-content">
                    <p class="neapolitan-text"><strong>Neapolitan:</strong> ${this.currentSentence.neapolitan_comparison.neapolitan}</p>
                    <p class="neapolitan-notes">${this.currentSentence.neapolitan_comparison.notes}</p>
                </div>
            `;
            //${culturalNote}
            // Insert after grammar notes or before alternatives
            if (grammarNotesEl.style.display === 'block') {
                grammarNotesEl.insertAdjacentElement('afterend', neapolitanSection);
            } else {
                alternativesEl.insertAdjacentElement('beforebegin', neapolitanSection);
            }
        }

        // Show alternatives
        if (this.currentSentence.alternatives && this.currentSentence.alternatives.length > 0) {
            alternativesEl.innerHTML = `
                <h4>Alternative Translations:</h4>
                <ul>
                    ${this.currentSentence.alternatives.map(alt => `<li>${alt}</li>`).join('')}
                </ul>
            `;
            alternativesEl.style.display = 'block';
        } else {
            alternativesEl.style.display = 'none';
        }

        feedbackArea.style.display = 'block';
        feedbackArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },

    /**
     * Show hints
     */
    showHints() {
        const settings = Storage.getSettings();
        if (!settings.showHints) {
            this.showToast('Hints are disabled in settings.', 'info');
            return;
        }

        const hintsArea = document.getElementById('hints-area');
        const hintsList = document.getElementById('hints-list');

        if (hintsArea.style.display === 'block') {
            hintsArea.style.display = 'none';
            return;
        }

        hintsList.innerHTML = this.currentSentence.hints
            .map(hint => `<li>${hint}</li>`)
            .join('');

        hintsArea.style.display = 'block';
        hintsArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },

    /**
     * Skip sentence
     */
    skipSentence() {
        this.nextSentence();
        this.showToast('Sentence skipped.', 'info');
    },

    /**
     * Next sentence
     */
    nextSentence() {
        this.loadSentence(this.currentSentenceIndex + 1);
    },

    /**
     * Repeat sentence
     */
    repeatSentence() {
        document.getElementById('user-input').value = '';
        document.getElementById('feedback-area').style.display = 'none';
        document.getElementById('hints-area').style.display = 'none';
        document.getElementById('user-input').focus();
        this.startTime = Date.now();
    },

    /**
     * Random sentence
     */
    randomSentence() {
        const randomIndex = Math.floor(Math.random() * this.filteredSentences.length);
        this.loadSentence(randomIndex);
    },

    /**
     * Load first story
     */
    loadFirstStory() {
        // Randomize story order on start
        this.shuffleArray(this.filteredStories);
        this.loadStory(0);
    },

    /**
     * Load story by index
     */
    loadStory(index) {
        if (this.filteredStories.length === 0) {
            this.showToast('No stories match the selected filters.', 'info');
            return;
        }

        this.currentStoryIndex = index % this.filteredStories.length;
        this.currentStory = this.filteredStories[this.currentStoryIndex];

        // Get the source text and title (English)
        const storyTitle = this.currentStory.title;
        const storyText = this.currentStory.source || this.currentStory.english || '';

        // Update UI
        document.getElementById('story-title').textContent = storyTitle;
        document.getElementById('source-story').textContent = storyText;
        document.getElementById('story-difficulty-badge').textContent = this.currentStory.difficulty;
        document.getElementById('story-category-badge').textContent = this.currentStory.category.replace('_', ' ');
        document.getElementById('story-progress-indicator').textContent =
            `${this.currentStoryIndex + 1} / ${this.filteredStories.length}`;

        // Clear input and feedback
        document.getElementById('story-input').value = '';
        document.getElementById('story-feedback-area').style.display = 'none';
        document.getElementById('story-vocabulary-area').style.display = 'none';
        document.getElementById('story-input').focus();

        this.startTime = Date.now();
    },

    /**
     * Check story translation
     */
    checkStory() {
        const userAnswer = document.getElementById('story-input').value.trim();
        
        if (!userAnswer) {
            this.showToast('Please enter your translation first.', 'info');
            return;
        }

        const result = Validation.validateStory(userAnswer, this.currentStory.italian);

        // Show story feedback
        this.showStoryFeedback(result, userAnswer);

        // Update statistics
        Statistics.updateAfterAttempt(result.isCorrect, this.currentStory, 'story');
    },

    /**
     * Mostrar feedback da história
     */
    showStoryFeedback(result, userAnswer) {
        const feedbackArea = document.getElementById('story-feedback-area');
        const feedbackIcon = document.getElementById('story-feedback-icon');
        const feedbackTitle = document.getElementById('story-feedback-title');
        const userAnswerEl = document.getElementById('story-user-answer');
        const correctAnswerEl = document.getElementById('story-correct-answer');
        const similarityScore = document.getElementById('similarity-score');
        const scoreFill = document.getElementById('score-fill');
        const explanationEl = document.getElementById('story-explanation');
        const grammarNotesEl = document.getElementById('story-grammar-notes');

        // Definir classe correto/incorreto
        feedbackArea.className = `feedback-area ${result.isCorrect ? 'correct' : 'incorrect'}`;
        feedbackIcon.textContent = result.isCorrect ? '✓' : '✗';
        feedbackTitle.textContent = result.message;

        // Mostrar respostas
        userAnswerEl.textContent = userAnswer;
        correctAnswerEl.textContent = this.currentStory.italian;

        // Mostrar pontuação de similaridade
        similarityScore.textContent = `${result.similarity}%`;
        scoreFill.style.width = `${result.similarity}%`;

        // Mostrar feedback
        if (result.feedback.length > 0) {
            explanationEl.innerHTML = `
                <h4>Feedback:</h4>
                ${result.feedback.map(f => `<p>• ${f.message || f}</p>`).join('')}
            `;
            explanationEl.style.display = 'block';
        } else {
            explanationEl.style.display = 'none';
        }

        // Mostrar foco gramatical
        if (this.currentStory.grammar_focus) {
            grammarNotesEl.innerHTML = `
                <h4>📚 Foco Gramatical:</h4>
                <p>${this.currentStory.grammar_focus.join(', ')}</p>
            `;
            grammarNotesEl.style.display = 'block';
        } else {
            grammarNotesEl.style.display = 'none';
        }

        feedbackArea.style.display = 'block';
        feedbackArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },

    /**
     * Mostrar vocabulário da história
     */
    showStoryVocabulary() {
        const vocabArea = document.getElementById('story-vocabulary-area');
        const vocabList = document.getElementById('vocabulary-list');

        if (vocabArea.style.display === 'block') {
            vocabArea.style.display = 'none';
            return;
        }

        vocabList.innerHTML = Object.entries(this.currentStory.vocabulary)
            .map(([pt, it]) => `
                <div class="vocabulary-item">
                    <strong>${pt}</strong>
                    <span>${it}</span>
                </div>
            `).join('');

        vocabArea.style.display = 'block';
        vocabArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },

    /**
     * Skip story
     */
    skipStory() {
        this.nextStory();
        this.showToast('Story skipped.', 'info');
    },

    /**
     * Next story
     */
    nextStory() {
        this.loadStory(this.currentStoryIndex + 1);
    },

    /**
     * Repeat story
     */
    repeatStory() {
        document.getElementById('story-input').value = '';
        document.getElementById('story-feedback-area').style.display = 'none';
        document.getElementById('story-vocabulary-area').style.display = 'none';
        document.getElementById('story-input').focus();
        this.startTime = Date.now();
    },

    /**
     * Random story
     */
    randomStory() {
        const randomIndex = Math.floor(Math.random() * this.filteredStories.length);
        this.loadStory(randomIndex);
    },

    /**
     * Show toast notification
     */
    showToast(message, type = 'info') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast ${type} show`;

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
};

// Inicializar aplicação quando DOM estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
} else {
    App.init();
}

// Feito com Bob
