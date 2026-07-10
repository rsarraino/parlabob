/**
 * Content Administration Interface
 * UI for generating and managing AI-generated content
 */

const ContentAdmin = {
    isGenerating: false,
    generatedContent: [],

    /**
     * Initialize admin interface
     */
    async init() {
        try {
            // Initialize ContentGenerator first
            await ContentGenerator.init();
            this.setupEventListeners();
            this.loadConfiguration();
            this.updateStats();
        } catch (error) {
            console.error('Error initializing ContentAdmin:', error);
            this.showToast('Error initializing admin panel', 'error');
        }
    },

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Generation buttons
        const generateSentenceBtn = document.getElementById('generate-sentence-btn');
        if (generateSentenceBtn) {
            generateSentenceBtn.addEventListener('click', () => this.showGenerateDialog('sentence'));
        }

        const generateStoryBtn = document.getElementById('generate-story-btn');
        if (generateStoryBtn) {
            generateStoryBtn.addEventListener('click', () => this.showGenerateDialog('story'));
        }

        // Batch generation
        const batchGenerateBtn = document.getElementById('batch-generate-btn');
        if (batchGenerateBtn) {
            batchGenerateBtn.addEventListener('click', () => this.showBatchDialog());
        }

        // Config save
        const saveConfigBtn = document.getElementById('save-config-btn');
        if (saveConfigBtn) {
            saveConfigBtn.addEventListener('click', () => this.saveConfiguration());
        }

        // View history
        const viewHistoryBtn = document.getElementById('view-history-btn');
        if (viewHistoryBtn) {
            viewHistoryBtn.addEventListener('click', () => this.showHistory());
        }
    },

    /**
     * Show generation dialog
     */
    showGenerateDialog(type) {
        const dialog = document.getElementById('generate-dialog');
        const title = document.getElementById('dialog-title');
        const typeInput = document.getElementById('generate-type');

        title.textContent = `Generate ${type === 'sentence' ? 'Sentence' : 'Story'}`;
        typeInput.value = type;

        // Show story-specific options
        const storyOptions = document.getElementById('story-options');
        if (storyOptions) {
            storyOptions.style.display = type === 'story' ? 'block' : 'none';
        }

        dialog.style.display = 'flex';
    },

    /**
     * Show batch generation dialog
     */
    showBatchDialog() {
        const dialog = document.getElementById('batch-dialog');
        dialog.style.display = 'flex';
    },

    /**
     * Close dialog
     */
    closeDialog(dialogId) {
        const dialog = document.getElementById(dialogId);
        if (dialog) {
            dialog.style.display = 'none';
        }
    },

    /**
     * Generate single content
     */
    async generateContent() {
        if (this.isGenerating) return;

        const type = document.getElementById('generate-type').value;
        const difficulty = document.getElementById('gen-difficulty').value;
        const category = document.getElementById('gen-category').value;
        const wordCount = document.getElementById('gen-word-count')?.value || 100;

        this.isGenerating = true;
        this.showProgress('Generating content...');

        try {
            let content;
            if (type === 'sentence') {
                content = await ContentGenerator.generateSentence(difficulty, category);
            } else {
                content = await ContentGenerator.generateStory(difficulty, category, parseInt(wordCount));
            }

            this.generatedContent.push(content);
            this.showPreview(content, type);
            this.showToast('Content generated successfully!', 'success');

        } catch (error) {
            console.error('Generation error:', error);
            this.showToast(`Error: ${error.message}`, 'error');
        } finally {
            this.isGenerating = false;
            this.hideProgress();
        }
    },

    /**
     * Generate batch content
     */
    async generateBatch() {
        if (this.isGenerating) return;

        const type = document.getElementById('batch-type').value;
        const difficulty = document.getElementById('batch-difficulty').value;
        const category = document.getElementById('batch-category').value;
        const count = parseInt(document.getElementById('batch-count').value);

        if (count < 1 || count > 50) {
            this.showToast('Count must be between 1 and 50', 'error');
            return;
        }

        this.isGenerating = true;
        this.showProgress(`Generating ${count} ${type}s...`);

        try {
            const { results, errors } = await ContentGenerator.generateBatch(
                type,
                difficulty,
                category,
                count
            );

            this.generatedContent.push(...results);
            
            const message = `Generated ${results.length} ${type}s successfully!` +
                (errors.length > 0 ? ` (${errors.length} failed)` : '');
            
            this.showToast(message, errors.length > 0 ? 'warning' : 'success');
            this.showBatchResults(results, errors);

        } catch (error) {
            console.error('Batch generation error:', error);
            this.showToast(`Error: ${error.message}`, 'error');
        } finally {
            this.isGenerating = false;
            this.hideProgress();
            this.closeDialog('batch-dialog');
        }
    },

    /**
     * Show content preview
     */
    showPreview(content, type) {
        const previewArea = document.getElementById('preview-area');
        const previewContent = document.getElementById('preview-content');

        let html = `
            <div class="preview-card">
                <h3>${type === 'sentence' ? 'Sentence' : content.title}</h3>
                <div class="preview-section">
                    <label>English:</label>
                    <p>${content.english || content.source}</p>
                </div>
                <div class="preview-section">
                    <label>Italian:</label>
                    <p>${content.italian}</p>
                </div>
        `;

        if (content.neapolitan_comparison) {
            html += `
                <div class="preview-section">
                    <label>Neapolitan:</label>
                    <p>${content.neapolitan_comparison.neapolitan || content.neapolitan_comparison.text}</p>
                </div>
            `;
        }

        if (type === 'sentence' && content.hints) {
            html += `
                <div class="preview-section">
                    <label>Hints:</label>
                    <ul>${content.hints.map(h => `<li>${h}</li>`).join('')}</ul>
                </div>
            `;
        }

        if (type === 'story' && content.vocabulary) {
            const vocabCount = Object.keys(content.vocabulary).length;
            html += `
                <div class="preview-section">
                    <label>Vocabulary:</label>
                    <p>${vocabCount} words</p>
                </div>
            `;
        }

        html += `
                <div class="preview-actions">
                    <button onclick="ContentAdmin.approveContent(${this.generatedContent.length - 1})" class="btn btn-primary">
                        ✓ Approve & Add
                    </button>
                    <button onclick="ContentAdmin.rejectContent(${this.generatedContent.length - 1})" class="btn btn-secondary">
                        ✗ Reject
                    </button>
                    <button onclick="ContentAdmin.editContent(${this.generatedContent.length - 1})" class="btn btn-secondary">
                        ✏️ Edit
                    </button>
                </div>
            </div>
        `;

        previewContent.innerHTML = html;
        previewArea.style.display = 'block';
        previewArea.scrollIntoView({ behavior: 'smooth' });
    },

    /**
     * Show batch results
     */
    showBatchResults(results, errors) {
        const resultsArea = document.getElementById('batch-results');
        const resultsContent = document.getElementById('batch-results-content');

        let html = `
            <div class="batch-summary">
                <h3>Batch Generation Complete</h3>
                <p>✓ Successfully generated: ${results.length}</p>
                ${errors.length > 0 ? `<p>✗ Failed: ${errors.length}</p>` : ''}
            </div>
            <div class="batch-actions">
                <button onclick="ContentAdmin.approveAllBatch()" class="btn btn-primary">
                    ✓ Approve All
                </button>
                <button onclick="ContentAdmin.reviewBatch()" class="btn btn-secondary">
                    👁️ Review Each
                </button>
                <button onclick="ContentAdmin.rejectAllBatch()" class="btn btn-danger">
                    ✗ Reject All
                </button>
            </div>
        `;

        resultsContent.innerHTML = html;
        resultsArea.style.display = 'block';
        resultsArea.scrollIntoView({ behavior: 'smooth' });
    },

    /**
     * Approve content and add to database
     */
    async approveContent(index) {
        const content = this.generatedContent[index];
        if (!content) return;

        try {
            // Determine type
            const type = content.title ? 'story' : 'sentence';

            // Add to appropriate array
            if (type === 'sentence') {
                App.sentences.push(content);
                App.filteredSentences.push(content);
            } else {
                App.stories.push(content);
                App.filteredStories.push(content);
            }

            // Save to localStorage for persistence
            this.saveToStorage(type, content);

            // Remove from generated content
            this.generatedContent.splice(index, 1);

            this.showToast('Content approved and added!', 'success');
            this.updateStats();

            // Clear preview
            const previewArea = document.getElementById('preview-area');
            if (previewArea) {
                previewArea.style.display = 'none';
            }

        } catch (error) {
            console.error('Error approving content:', error);
            this.showToast('Error adding content', 'error');
        }
    },

    /**
     * Reject content
     */
    rejectContent(index) {
        this.generatedContent.splice(index, 1);
        this.showToast('Content rejected', 'info');

        const previewArea = document.getElementById('preview-area');
        if (previewArea) {
            previewArea.style.display = 'none';
        }
    },

    /**
     * Edit content
     */
    editContent(index) {
        const content = this.generatedContent[index];
        if (!content) return;

        // Show edit dialog with content
        const dialog = document.getElementById('edit-dialog');
        const editForm = document.getElementById('edit-form');

        // Populate form with content
        document.getElementById('edit-english').value = content.english || content.source || '';
        document.getElementById('edit-italian').value = content.italian || '';
        document.getElementById('edit-difficulty').value = content.difficulty || '';
        document.getElementById('edit-category').value = content.category || '';

        // Store index for saving
        editForm.dataset.index = index;

        dialog.style.display = 'flex';
    },

    /**
     * Save edited content
     */
    saveEdit() {
        const editForm = document.getElementById('edit-form');
        const index = parseInt(editForm.dataset.index);
        const content = this.generatedContent[index];

        if (!content) return;

        // Update content with edited values
        content.english = document.getElementById('edit-english').value;
        content.italian = document.getElementById('edit-italian').value;
        content.difficulty = document.getElementById('edit-difficulty').value;
        content.category = document.getElementById('edit-category').value;

        this.showToast('Content updated', 'success');
        this.closeDialog('edit-dialog');
        this.showPreview(content, content.title ? 'story' : 'sentence');
    },

    /**
     * Approve all batch content
     */
    async approveAllBatch() {
        const count = this.generatedContent.length;
        
        for (let i = count - 1; i >= 0; i--) {
            await this.approveContent(i);
        }

        this.showToast(`${count} items added successfully!`, 'success');
        
        const resultsArea = document.getElementById('batch-results');
        if (resultsArea) {
            resultsArea.style.display = 'none';
        }
    },

    /**
     * Review batch content one by one
     */
    reviewBatch() {
        if (this.generatedContent.length === 0) {
            this.showToast('No content to review', 'info');
            return;
        }

        const content = this.generatedContent[0];
        const type = content.title ? 'story' : 'sentence';
        this.showPreview(content, type);

        const resultsArea = document.getElementById('batch-results');
        if (resultsArea) {
            resultsArea.style.display = 'none';
        }
    },

    /**
     * Reject all batch content
     */
    rejectAllBatch() {
        const count = this.generatedContent.length;
        this.generatedContent = [];
        this.showToast(`${count} items rejected`, 'info');

        const resultsArea = document.getElementById('batch-results');
        if (resultsArea) {
            resultsArea.style.display = 'none';
        }
    },

    /**
     * Save to localStorage
     */
    saveToStorage(type, content) {
        const key = type === 'sentence' ? 'generatedSentences' : 'generatedStories';
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        existing.push(content);
        localStorage.setItem(key, JSON.stringify(existing));
    },

    /**
     * Load configuration into form
     */
    loadConfiguration() {
        const config = ContentGenerator.config;
        
        const providerEl = document.getElementById('config-provider');
        const apiKeyEl = document.getElementById('config-api-key');
        const modelEl = document.getElementById('config-model');
        const temperatureEl = document.getElementById('config-temperature');
        const similarityEl = document.getElementById('config-similarity');
        
        if (providerEl) providerEl.value = config.aiProvider || 'gemini';
        if (apiKeyEl) apiKeyEl.value = config.apiKey || '';
        if (modelEl) modelEl.value = config.model || 'gemini-1.5-flash';
        if (temperatureEl) temperatureEl.value = config.temperature || 0.7;
        if (similarityEl) similarityEl.value = config.similarityThreshold || 0.85;
    },

    /**
     * Save configuration
     */
    saveConfiguration() {
        const apiKey = document.getElementById('config-api-key').value;
        const provider = document.getElementById('config-provider').value;
        
        // Validate API key for non-Ollama providers
        if (provider !== 'ollama' && !apiKey) {
            this.showToast('Please enter an API key', 'error');
            return;
        }
        
        const config = {
            apiKey: apiKey,
            aiProvider: provider,
            model: document.getElementById('config-model').value,
            temperature: parseFloat(document.getElementById('config-temperature').value),
            similarityThreshold: parseFloat(document.getElementById('config-similarity').value)
        };

        ContentGenerator.updateConfig(config);
        this.showToast('Configuration saved securely in your browser!', 'success');
    },

    /**
     * Show generation history
     */
    showHistory() {
        const history = ContentGenerator.generationHistory;
        const dialog = document.getElementById('history-dialog');
        const historyList = document.getElementById('history-list');

        let html = '';
        history.slice(-20).reverse().forEach((item, index) => {
            const date = new Date(item.timestamp).toLocaleString();
            html += `
                <div class="history-item">
                    <span class="history-type">${item.type}</span>
                    <span class="history-date">${date}</span>
                    <span class="history-text">${item.content.english?.substring(0, 50) || item.content.title}...</span>
                </div>
            `;
        });

        historyList.innerHTML = html || '<p>No generation history yet.</p>';
        dialog.style.display = 'flex';
    },

    /**
     * Update statistics
     */
    updateStats() {
        const stats = ContentGenerator.getStats();
        
        const statsEl = document.getElementById('generator-stats');
        if (statsEl) {
            statsEl.innerHTML = `
                <div class="stat-item">
                    <label>Total Generated:</label>
                    <span>${stats.totalGenerated}</span>
                </div>
                <div class="stat-item">
                    <label>Sentences:</label>
                    <span>${stats.sentences}</span>
                </div>
                <div class="stat-item">
                    <label>Stories:</label>
                    <span>${stats.stories}</span>
                </div>
                <div class="stat-item">
                    <label>Unique Phrases:</label>
                    <span>${stats.uniquePhrases}</span>
                </div>
            `;
        }
    },

    /**
     * Show progress indicator
     */
    showProgress(message) {
        const progress = document.getElementById('generation-progress');
        const progressText = document.getElementById('progress-text');
        
        if (progress && progressText) {
            progressText.textContent = message;
            progress.style.display = 'flex';
        }
    },

    /**
     * Hide progress indicator
     */
    hideProgress() {
        const progress = document.getElementById('generation-progress');
        if (progress) {
            progress.style.display = 'none';
        }
    },

    /**
     * Show toast notification
     */
    showToast(message, type = 'info') {
        if (typeof App !== 'undefined' && App.showToast) {
            App.showToast(message, type);
        } else {
            console.log(`[${type}] ${message}`);
        }
    }
};

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => ContentAdmin.init());
} else {
    ContentAdmin.init();
}

// Made with Bob
