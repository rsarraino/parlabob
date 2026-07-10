/**
 * AI Content Generator Module
 * Generates unique Italian/Neapolitan sentences and stories using AI
 * Includes deduplication and validation
 */

const ContentGenerator = {
    // Configuration
    config: {
        aiProvider: 'gemini',
        apiKey: 'AQ.Ab8RN6Ih6Lgqm_TbXoGIoWphfp2AgpgHNBeJ2evo8PVqoGq9fA', // API key will be loaded from localStorage
        model: 'gemini-1.5-flash', // Ou use: gemini-1.5-pro, gemini-pro
        temperature: 0.7,
        maxRetries: 3,
        batchSize: 10,
        similarityThreshold: 0.85,
        maxPhraseReuse: 3,
        ollamaUrl: 'http://localhost:11434' // For local Ollama
    },

    // Content tracking
    contentHashes: new Set(),
    phraseIndex: new Map(),
    generationHistory: [],
    isInitialized: false,

    /**
     * Initialize the content generator
     */
    async init() {
        if (this.isInitialized) return;

        // Load existing content for deduplication
        await this.loadExistingContent();
        
        // Load configuration from storage
        this.loadConfig();
        
        this.isInitialized = true;
        console.log('Content Generator initialized');
    },

    /**
     * Load existing content to build deduplication index
     */
    async loadExistingContent() {
        try {
            // Wait for App to be initialized
            if (typeof App === 'undefined' || !App.sentences) {
                console.log('App not yet initialized, skipping content indexing');
                return;
            }

            // Load sentences
            const sentences = App.sentences || [];
            sentences.forEach(sentence => {
                this.indexContent(sentence);
            });

            // Load stories
            const stories = App.stories || [];
            stories.forEach(story => {
                this.indexContent(story);
            });

            console.log(`Indexed ${sentences.length} sentences and ${stories.length} stories`);
        } catch (error) {
            console.error('Error loading existing content:', error);
        }
    },

    /**
     * Index content for deduplication
     */
    indexContent(content) {
        // Create content hash
        const hash = this.createContentHash(content);
        this.contentHashes.add(hash);

        // Extract and track phrases
        const text = content.italian || content.english || '';
        const phrases = this.extractPhrases(text);
        phrases.forEach(phrase => {
            const count = this.phraseIndex.get(phrase) || 0;
            this.phraseIndex.set(phrase, count + 1);
        });
    },

    /**
     * Create a hash of content for exact duplicate detection
     */
    createContentHash(content) {
        const text = (content.italian || '') + (content.english || '');
        return this.simpleHash(text.toLowerCase().replace(/\s+/g, ''));
    },

    /**
     * Simple hash function
     */
    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString(36);
    },

    /**
     * Extract key phrases from text
     */
    extractPhrases(text) {
        // Simple n-gram extraction (2-3 word phrases)
        const words = text.toLowerCase().split(/\s+/);
        const phrases = [];

        // 2-grams
        for (let i = 0; i < words.length - 1; i++) {
            phrases.push(words[i] + ' ' + words[i + 1]);
        }

        // 3-grams
        for (let i = 0; i < words.length - 2; i++) {
            phrases.push(words[i] + ' ' + words[i + 1] + ' ' + words[i + 2]);
        }

        return phrases;
    },

    /**
     * Calculate similarity between two texts
     */
    calculateSimilarity(text1, text2) {
        const words1 = new Set(text1.toLowerCase().split(/\s+/));
        const words2 = new Set(text2.toLowerCase().split(/\s+/));

        const intersection = new Set([...words1].filter(x => words2.has(x)));
        const union = new Set([...words1, ...words2]);

        return intersection.size / union.size;
    },

    /**
     * Check if content is unique
     */
    isUnique(newContent) {
        // 1. Check exact hash match
        const hash = this.createContentHash(newContent);
        if (this.contentHashes.has(hash)) {
            console.log('Duplicate detected: exact match');
            return false;
        }

        // 2. Check similarity with existing content
        const newText = newContent.italian || newContent.english || '';
        const existingContent = [...App.sentences, ...App.stories];
        
        for (const existing of existingContent) {
            const existingText = existing.italian || existing.english || '';
            const similarity = this.calculateSimilarity(newText, existingText);
            
            if (similarity > this.config.similarityThreshold) {
                console.log(`Duplicate detected: ${(similarity * 100).toFixed(1)}% similar`);
                return false;
            }
        }

        // 3. Check phrase overuse
        const phrases = this.extractPhrases(newText);
        for (const phrase of phrases) {
            const count = this.phraseIndex.get(phrase) || 0;
            if (count >= this.config.maxPhraseReuse) {
                console.log(`Phrase overused: "${phrase}" (${count} times)`);
                return false;
            }
        }

        return true;
    },

    /**
     * Get recently used phrases to avoid
     */
    getRecentPhrases(count = 50) {
        const sortedPhrases = [...this.phraseIndex.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, count)
            .map(([phrase]) => phrase);
        
        return sortedPhrases;
    },

    /**
     * Generate sentence prompt
     */
    createSentencePrompt(difficulty, category) {
        const recentPhrases = this.getRecentPhrases(30);
        
        return `Generate a unique Italian language learning sentence with these specifications:

Difficulty: ${difficulty}
Category: ${category}

Requirements:
1. Create an engaging English sentence appropriate for the category
2. Provide accurate Standard Italian translation
3. Provide Neapolitan dialect translation with cultural context
4. Include 2-3 helpful learning hints
5. Add grammar notes explaining key concepts
6. Suggest 1-2 alternative Italian translations
7. Add cultural notes if relevant

IMPORTANT: Avoid using these recently used phrases: ${recentPhrases.join(', ')}

Respond ONLY with valid JSON in this exact format:
{
  "english": "The English sentence to translate",
  "italian": "La traduzione italiana standard",
  "difficulty": "${difficulty}",
  "category": "${category}",
  "hints": [
    "First helpful hint",
    "Second helpful hint"
  ],
  "grammar_notes": "Explanation of key grammar concepts",
  "alternatives": [
    "Alternative translation 1"
  ],
  "neapolitan_comparison": {
    "neapolitan": "A traduzzione napulitana",
    "notes": "Explanation of differences between Standard Italian and Neapolitan"
  },
  "cultural_note": "Optional cultural context",
  "source": "ai-generated"
}`;
    },

    /**
     * Generate story prompt
     */
    createStoryPrompt(difficulty, category, wordCount = 100) {
        return `Generate a unique Italian language learning story with these specifications:

Difficulty: ${difficulty}
Category: ${category}
Length: Approximately ${wordCount} words

Requirements:
1. Create an engaging narrative in English
2. Provide complete Standard Italian translation
3. Include Neapolitan dialect version with key differences
4. Add vocabulary list (20-30 English-Italian word pairs)
5. Specify 3-5 grammar focus points
6. Ensure cultural authenticity and educational value

Respond ONLY with valid JSON in this exact format:
{
  "title": "Story Title",
  "english": "The complete English story...",
  "italian": "La storia completa in italiano...",
  "difficulty": "${difficulty}",
  "category": "${category}",
  "vocabulary": {
    "word1": "parola1",
    "word2": "parola2"
  },
  "grammar_focus": [
    "Grammar point 1",
    "Grammar point 2"
  ],
  "neapolitan_comparison": {
    "text": "A storia 'n napulitano...",
    "key_differences": [
      "Difference 1",
      "Difference 2"
    ]
  },
  "source": "ai-generated"
}`;
    },

    /**
     * Call AI API
     */
    async callAI(prompt) {
        // Ollama doesn't need API key
        if (this.config.aiProvider !== 'ollama' && !this.config.apiKey) {
            throw new Error('API key not configured. Please set it in settings.');
        }

        switch (this.config.aiProvider) {
            case 'openai':
                return await this.callOpenAI(prompt);
            case 'claude':
                return await this.callClaude(prompt);
            case 'groq':
                return await this.callGroq(prompt);
            case 'ollama':
                return await this.callOllama(prompt);
            case 'huggingface':
                return await this.callHuggingFace(prompt);
            case 'together':
                return await this.callTogether(prompt);
            case 'gemini':
                return await this.callGemini(prompt);
            default:
                throw new Error(`Unsupported AI provider: ${this.config.aiProvider}`);
        }
    },

    /**
     * Call OpenAI API
     */
    async callOpenAI(prompt) {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.apiKey}`
            },
            body: JSON.stringify({
                model: this.config.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert Italian and Neapolitan language teacher. You create high-quality, culturally authentic learning materials. Always respond with valid JSON only.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: this.config.temperature,
                response_format: { type: 'json_object' }
            })
        });

        if (!response.ok) {
            throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        return JSON.parse(data.choices[0].message.content);
    },

    /**
     * Call Claude API
     */
    async callClaude(prompt) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': this.config.apiKey,
                'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
                model: this.config.model,
                max_tokens: 2000,
                messages: [
                    {
                        role: 'user',
                        content: prompt
                    }
                ]
            })
        });

        if (!response.ok) {
            throw new Error(`Claude API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        const content = data.content[0].text;
        
        // Extract JSON from response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No valid JSON found in Claude response');
        }
        
        return JSON.parse(jsonMatch[0]);
    },

    /**
     * Call Groq API (FREE!)
     */
    async callGroq(prompt) {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.apiKey}`
            },
            body: JSON.stringify({
                model: this.config.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert Italian and Neapolitan language teacher. You create high-quality, culturally authentic learning materials. Always respond with valid JSON only.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: this.config.temperature,
                response_format: { type: 'json_object' }
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Groq API error: ${response.status} ${response.statusText} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        return JSON.parse(data.choices[0].message.content);
    },

    /**
     * Call Ollama API (LOCAL & FREE!)
     */
    async callOllama(prompt) {
        const response = await fetch(`${this.config.ollamaUrl}/api/generate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: this.config.model,
                prompt: `You are an expert Italian and Neapolitan language teacher. You create high-quality, culturally authentic learning materials. Always respond with valid JSON only.\n\n${prompt}`,
                stream: false,
                format: 'json',
                options: {
                    temperature: this.config.temperature
                }
            })
        });

        if (!response.ok) {
            throw new Error(`Ollama API error: ${response.status} ${response.statusText}. Make sure Ollama is running locally.`);
        }

        const data = await response.json();
        
        // Ollama returns the response in the 'response' field
        try {
            return JSON.parse(data.response);
        } catch (error) {
            // Try to extract JSON from the response
            const jsonMatch = data.response.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('No valid JSON found in Ollama response');
            }
            return JSON.parse(jsonMatch[0]);
        }
    },

    /**
     * Call Hugging Face Inference API (FREE!)
     */
    async callHuggingFace(prompt) {
        const systemPrompt = 'You are an expert Italian and Neapolitan language teacher. You create high-quality, culturally authentic learning materials. Always respond with valid JSON only.';
        const fullPrompt = `${systemPrompt}\n\n${prompt}`;

        const response = await fetch(`https://api-inference.huggingface.co/models/${this.config.model}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.apiKey}`
            },
            body: JSON.stringify({
                inputs: fullPrompt,
                parameters: {
                    temperature: this.config.temperature,
                    max_new_tokens: 2000,
                    return_full_text: false
                }
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Hugging Face API error: ${response.status} ${response.statusText} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        
        // Hugging Face returns array with generated text
        let generatedText = '';
        if (Array.isArray(data) && data[0]?.generated_text) {
            generatedText = data[0].generated_text;
        } else if (data.generated_text) {
            generatedText = data.generated_text;
        } else {
            throw new Error('Unexpected Hugging Face response format');
        }

        // Extract JSON from response
        const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No valid JSON found in Hugging Face response');
        }
        
        return JSON.parse(jsonMatch[0]);
    },

    /**
     * Call Together AI API (FREE!)
     */
    async callTogether(prompt) {
        const response = await fetch('https://api.together.xyz/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.apiKey}`
            },
            body: JSON.stringify({
                model: this.config.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert Italian and Neapolitan language teacher. You create high-quality, culturally authentic learning materials. Always respond with valid JSON only.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: this.config.temperature,
                max_tokens: 2000
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Together AI error: ${response.status} ${response.statusText} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;
        
        // Extract JSON from response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No valid JSON found in Together AI response');
        }
        
        return JSON.parse(jsonMatch[0]);
    },

    /**
     * Call Google Gemini API (FREE!)
     */
    async callGemini(prompt) {
        // Use v1 API (stable) instead of v1beta
        const response = await fetch(`https://generativelanguage.googleapis.com/v1/models/${this.config.model}:generateContent?key=${this.config.apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: `You are an expert Italian and Neapolitan language teacher. You create high-quality, culturally authentic learning materials. Always respond with valid JSON only.\n\n${prompt}`
                    }]
                }],
                generationConfig: {
                    temperature: this.config.temperature,
                    maxOutputTokens: 2000
                }
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Gemini API error: ${response.status} ${response.statusText} - ${JSON.stringify(errorData)}`);
        }

        const data = await response.json();
        
        // Gemini returns content in candidates array
        if (!data.candidates || !data.candidates[0]?.content?.parts?.[0]?.text) {
            throw new Error('Unexpected Gemini response format');
        }
        
        const content = data.candidates[0].content.parts[0].text;
        
        // Extract JSON from response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No valid JSON found in Gemini response');
        }
        
        return JSON.parse(jsonMatch[0]);
    },

    /**
     * Validate generated content
     */
    validateContent(content, type = 'sentence') {
        const errors = [];

        // Required fields check
        const requiredFields = type === 'sentence' 
            ? ['english', 'italian', 'difficulty', 'category', 'hints', 'grammar_notes']
            : ['title', 'english', 'italian', 'difficulty', 'category', 'vocabulary', 'grammar_focus'];

        for (const field of requiredFields) {
            if (!content[field]) {
                errors.push(`Missing required field: ${field}`);
            }
        }

        // Length checks
        if (content.italian && content.italian.length < 10) {
            errors.push('Italian translation too short');
        }

        if (content.english && content.english.length < 10) {
            errors.push('English text too short');
        }

        // Array checks
        if (type === 'sentence' && (!content.hints || content.hints.length < 2)) {
            errors.push('Need at least 2 hints');
        }

        if (type === 'story' && (!content.vocabulary || Object.keys(content.vocabulary).length < 10)) {
            errors.push('Need at least 10 vocabulary items');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    },

    /**
     * Generate a sentence
     */
    async generateSentence(difficulty, category) {
        let attempts = 0;
        
        while (attempts < this.config.maxRetries) {
            try {
                attempts++;
                console.log(`Generating sentence (attempt ${attempts})...`);

                const prompt = this.createSentencePrompt(difficulty, category);
                const content = await this.callAI(prompt);

                // Add metadata
                content.id = Date.now() + Math.random();
                content.generated_at = new Date().toISOString();
                content.generator_version = '1.0';

                // Validate
                const validation = this.validateContent(content, 'sentence');
                if (!validation.isValid) {
                    console.warn('Validation failed:', validation.errors);
                    continue;
                }

                // Check uniqueness
                if (!this.isUnique(content)) {
                    console.warn('Content not unique, regenerating...');
                    continue;
                }

                // Success!
                this.indexContent(content);
                this.generationHistory.push({
                    type: 'sentence',
                    timestamp: new Date().toISOString(),
                    content
                });

                return content;

            } catch (error) {
                console.error(`Generation attempt ${attempts} failed:`, error);
                if (attempts >= this.config.maxRetries) {
                    throw error;
                }
            }
        }

        throw new Error('Failed to generate unique content after maximum retries');
    },

    /**
     * Generate a story
     */
    async generateStory(difficulty, category, wordCount = 100) {
        let attempts = 0;
        
        while (attempts < this.config.maxRetries) {
            try {
                attempts++;
                console.log(`Generating story (attempt ${attempts})...`);

                const prompt = this.createStoryPrompt(difficulty, category, wordCount);
                const content = await this.callAI(prompt);

                // Add metadata
                content.id = Date.now() + Math.random();
                content.generated_at = new Date().toISOString();
                content.generator_version = '1.0';

                // Validate
                const validation = this.validateContent(content, 'story');
                if (!validation.isValid) {
                    console.warn('Validation failed:', validation.errors);
                    continue;
                }

                // Check uniqueness
                if (!this.isUnique(content)) {
                    console.warn('Content not unique, regenerating...');
                    continue;
                }

                // Success!
                this.indexContent(content);
                this.generationHistory.push({
                    type: 'story',
                    timestamp: new Date().toISOString(),
                    content
                });

                return content;

            } catch (error) {
                console.error(`Generation attempt ${attempts} failed:`, error);
                if (attempts >= this.config.maxRetries) {
                    throw error;
                }
            }
        }

        throw new Error('Failed to generate unique content after maximum retries');
    },

    /**
     * Generate batch of sentences
     */
    async generateBatch(type, difficulty, category, count) {
        const results = [];
        const errors = [];

        for (let i = 0; i < count; i++) {
            try {
                console.log(`Generating ${type} ${i + 1}/${count}...`);
                
                const content = type === 'sentence'
                    ? await this.generateSentence(difficulty, category)
                    : await this.generateStory(difficulty, category);
                
                results.push(content);
                
                // Small delay to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                console.error(`Failed to generate ${type} ${i + 1}:`, error);
                errors.push({ index: i, error: error.message });
            }
        }

        return { results, errors };
    },

    /**
     * Load configuration
     */
    loadConfig() {
        const saved = localStorage.getItem('contentGeneratorConfig');
        if (saved) {
            try {
                const config = JSON.parse(saved);
                Object.assign(this.config, config);
            } catch (error) {
                console.error('Error loading config:', error);
            }
        }
    },

    /**
     * Save configuration
     */
    saveConfig() {
        localStorage.setItem('contentGeneratorConfig', JSON.stringify(this.config));
    },

    /**
     * Update configuration
     */
    updateConfig(updates) {
        Object.assign(this.config, updates);
        this.saveConfig();
    },

    /**
     * Get generation statistics
     */
    getStats() {
        return {
            totalGenerated: this.generationHistory.length,
            sentences: this.generationHistory.filter(h => h.type === 'sentence').length,
            stories: this.generationHistory.filter(h => h.type === 'story').length,
            uniquePhrases: this.phraseIndex.size,
            contentHashes: this.contentHashes.size
        };
    }
};

// Don't auto-initialize to prevent errors when App is not loaded
// ContentAdmin will initialize it when needed

// Made with Bob
