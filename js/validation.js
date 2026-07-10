/**
 * Módulo de Validação - Gerencia validação de tradução e explicações de erros
 * Fornece feedback detalhado sobre gramática, vocabulário e uso contextual
 */

// Constants for validation thresholds and patterns
const SIMILARITY_THRESHOLD = 70;
const SENTENCE_DELIMITER = /[.!?]+/;

const Validation = {
    /**
     * Normalizar texto para comparação
     */
    normalize(text) {
        return text
            .toLowerCase()
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/[.,!?;:]/g, '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, ''); // Remover acentos para comparação
    },

    /**
     * Calcular similaridade entre duas strings usando distância de Levenshtein
     */
    calculateSimilarity(str1, str2) {
        const s1 = this.normalize(str1);
        const s2 = this.normalize(str2);
        
        if (s1 === s2) return 100;
        
        const longer = s1.length > s2.length ? s1 : s2;
        const shorter = s1.length > s2.length ? s2 : s1;
        
        if (longer.length === 0) return 100;
        
        const editDistance = this.levenshteinDistance(longer, shorter);
        return Math.round(((longer.length - editDistance) / longer.length) * 100);
    },

    /**
     * Algoritmo de distância de Levenshtein
     */
    levenshteinDistance(str1, str2) {
        const matrix = [];
        
        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }
        
        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }
        
        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        
        return matrix[str2.length][str1.length];
    },

    /**
     * Validar resposta do usuário contra resposta correta
     */
    validate(userAnswer, correctAnswer, alternatives = [], strictMode = false) {
        // Early return for empty input
        if (!userAnswer || !userAnswer.trim()) {
            return this._buildResponse(false, 0, 'Please provide an answer.', []);
        }

        const normalizedUser = this.normalize(userAnswer);
        const normalizedCorrect = this.normalize(correctAnswer);
        
        // Verificar correspondência exata
        if (normalizedUser === normalizedCorrect) {
            return this._buildResponse(true, 100, 'Perfect! Your translation is correct!', []);
        }

        // Verificar alternativas (pre-normalized for efficiency)
        const normalizedAlternatives = alternatives.map(alt => this.normalize(alt));
        if (normalizedAlternatives.includes(normalizedUser)) {
            return this._buildResponse(true, 100, 'Correct! This is an acceptable alternative translation.', []);
        }

        // Calcular métricas uma única vez
        const similarity = this.calculateSimilarity(userAnswer, correctAnswer);
        const errors = this.findErrors(userAnswer, correctAnswer);

        // No modo estrito, apenas correspondências exatas são aceitas
        if (strictMode) {
            return this._buildResponse(false, similarity, 'It\'s not right. In strict mode, exact matches are required.', errors);
        }

        // Aceitar respostas com alta similaridade (90% ou mais)
        const SIMILARITY_THRESHOLD = 90;
        if (similarity >= SIMILARITY_THRESHOLD) {
            return this._buildResponse(true, similarity, 'Very close! Your answer is essentially correct with minor differences.', errors);
        }

        // Fornecer feedback para respostas incorretas
        return this._buildResponse(false, similarity, this.getSimilarityMessage(similarity), errors);
    },

    /**
     * Construir objeto de resposta de validação padronizado
     * @private
     */
    _buildResponse(isCorrect, similarity, message, errors) {
        return { isCorrect, similarity, message, errors };
    },

    /**
     * Obter mensagem baseada na pontuação de similaridade
     */
    getSimilarityMessage(similarity) {
        if (similarity >= 80) {
            return 'Almost there! You are very close to the correct answer.';
        } else if (similarity >= 60) {
            return 'Nice try! You got part of it right, but there are some mistakes.';
        } else if (similarity >= 40) {
            return 'Not exactly. Review the tips and try again.';
        } else {
            return 'This is not correct. Take another look at the sentence.';
        }
    },

    /**
     * Encontrar erros específicos entre resposta do usuário e resposta correta
     */
    findErrors(userAnswer, correctAnswer) {
        const errors = [];
        const userWords = userAnswer.toLowerCase().split(/\s+/);
        const correctWords = correctAnswer.toLowerCase().split(/\s+/);

        // Verificar palavras faltando
        const missingWords = correctWords.filter(word => 
            !userWords.some(uw => this.normalize(uw) === this.normalize(word))
        );
        
        if (missingWords.length > 0) {
            errors.push({
                type: 'missing',
                message: `Missing words: ${missingWords.join(', ')}`,
                severity: 'high'
            });
        }

        // Verificar palavras extras
        const extraWords = userWords.filter(word => 
            !correctWords.some(cw => this.normalize(cw) === this.normalize(word))
        );
        
        if (extraWords.length > 0) {
            errors.push({
                type: 'extra',
                message: `Extra words that should not be there: ${extraWords.join(', ')}`,
                severity: 'medium'
            });
        }

        // Verificar ordem das palavras
        if (userWords.length === correctWords.length && missingWords.length === 0 && extraWords.length === 0) {
            const orderDiff = userWords.some((word, idx) => 
                this.normalize(word) !== this.normalize(correctWords[idx])
            );
            
            if (orderDiff) {
                errors.push({
                    type: 'order',
                    message: 'Words are the correct ones but on the wrong order.',
                    severity: 'medium'
                });
            }
        }

        return errors;
    },

    /**
     * Gerar explicação detalhada para erros
     */
    generateExplanation(userAnswer, correctAnswer, sentence) {
        const explanation = [];
        
        // Notas gramaticais
        if (sentence.grammar_notes) {
            explanation.push({
                title: '📚 Grammar notes',
                content: sentence.grammar_notes
            });
        }

        // Dicas
        if (sentence.hints && sentence.hints.length > 0) {
            explanation.push({
                title: '💡 Key points',
                content: sentence.hints.join('\n')
            });
        }

        // Ajuda de vocabulário
        const userWords = userAnswer.toLowerCase().split(/\s+/);
        const correctWords = correctAnswer.toLowerCase().split(/\s+/);
        
        const incorrectWords = userWords.filter(word => 
            !correctWords.some(cw => this.normalize(cw) === this.normalize(word))
        );

        if (incorrectWords.length > 0 && sentence.hints) {
            explanation.push({
                title: '📖 Vocabulary check',
                content: 'Review the tips above for correct vocabulary use.'
            });
        }

        return explanation;
    },

    /**
     * Validar tradução de história (mais tolerante)
     */
    validateStory(userAnswer, correctAnswer) {
        if (!userAnswer || !userAnswer.trim()) {
            return {
                isCorrect: false,
                similarity: 0,
                message: 'Please, provide a translation.',
                feedback: []
            };
        }

        const similarity = this.calculateSimilarity(userAnswer, correctAnswer);
        const userSentences = this.splitIntoSentences(userAnswer);
        const correctSentences = this.splitIntoSentences(correctAnswer);
        
        const feedback = [
            ...this.generateSentenceFeedback(userSentences, correctSentences),
            ...this.checkMissingSentences(userSentences, correctSentences)
        ];

        return {
            isCorrect: similarity >= SIMILARITY_THRESHOLD,
            similarity,
            message: this.getStoryMessage(similarity),
            feedback
        };
    },

    /**
     * Split text into sentences using delimiter pattern
     */
    splitIntoSentences(text) {
        return text.split(SENTENCE_DELIMITER).filter(s => s.trim());
    },

    /**
     * Generate feedback for each sentence comparison
     */
    generateSentenceFeedback(userSentences, correctSentences) {
        const minLength = Math.min(userSentences.length, correctSentences.length);
        return userSentences
            .slice(0, minLength)
            .map((sentence, index) => {
                const sentenceSimilarity = this.calculateSimilarity(
                    sentence,
                    correctSentences[index]
                );
                
                return sentenceSimilarity < SIMILARITY_THRESHOLD ? {
                    paragraph: index + 1,
                    similarity: sentenceSimilarity,
                    message: `Paragraph ${index + 1} needs improvement.`
                } : null;
            })
            .filter(Boolean);
    },

    /**
     * Check for missing sentences and return feedback
     */
    checkMissingSentences(userSentences, correctSentences) {
        const missing = correctSentences.length - userSentences.length;
        return missing > 0 ? [{
            type: 'missing',
            message: `Missing ${missing} paragraph(s).`
        }] : [];
    },

    /**
     * Obter mensagem para validação de história
     */
    getStoryMessage(similarity) {
        if (similarity >= 90) {
            return 'Excellent translation! Your Italian is very precise!';
        } else if (similarity >= 80) {
            return 'Great work! Your translation captures the meaning well.';
        } else if (similarity >= 70) {
            return 'Good effort! Your translation is mostly correct.';
        } else if (similarity >= 60) {
            return 'Reasonable attempt. Review vocabulary and try to improve accuracy.';
        } else {
            return 'Keep practicing! Compare your translation with the correct one.';
        }
    },

    /**
     * Verificar erros comuns de gramática italiana
     */
    checkCommonMistakes(userAnswer) {
        const mistakes = [];
        const lower = userAnswer.toLowerCase();

        // Verificar artigos faltando
        const nounsWithoutArticles = /\b(casa|scuola|lavoro|città|famiglia)\b/g;
        if (nounsWithoutArticles.test(lower) && !/\b(la|il|una|un)\s+(casa|scuola|lavoro|città|famiglia)\b/.test(lower)) {
            mistakes.push({
                type: 'article',
                message: 'Remember to use the pronouns (il, la, un, una) before the nouns in italian.'
            });
        }

        // Verificar padrões incorretos de conjugação verbal
        if (/\bio\s+\w+o\b/.test(lower)) {
            mistakes.push({
                type: 'conjugation',
                message: 'Check your verb conjugation. First person singular usually ends in -o.'
            });
        }

        // Verificar pronomes reflexivos faltando
        if (/\b(sveglio|vesto|chiamo)\b/.test(lower) && !/\b(mi|ti|si)\s+(sveglio|vesto|chiamo)\b/.test(lower)) {
            mistakes.push({
                type: 'reflexive',
                message: 'Don\'t forget reflexive pronouns (mi, ti, si) with reflexive verbs.'
            });
        }

        return mistakes;
    },

    /**
     * Fornecer dicas contextuais baseadas em erros
     */
    getContextualHints(errors, sentence) {
        const hints = [];

        errors.forEach(error => {
            switch (error.type) {
                case 'missing':
                    hints.push('💡 Some important words are missing. Check the original sentence again.');
                    break;
                case 'extra':
                    hints.push('💡 You have some extra words. Keep your translation concise.');
                    break;
                case 'order':
                    hints.push('💡 Word order matters in Italian. Review the sentence structure.');
                    break;
                case 'article':
                    hints.push('💡 Italian requires articles before most nouns.');
                    break;
                case 'conjugation':
                    hints.push('💡 Check your verb conjugation for the correct person and tense.');
                    break;
                case 'reflexive':
                    hints.push('💡 Reflexive verbs need reflexive pronouns (mi, ti, si, ci, vi, si).');
                    break;
            }
        });

        return hints;
    },

    /**
     * Calcular velocidade de digitação (palavras por minuto)
     */
    calculateSpeed(text, timeInSeconds) {
        const words = text.trim().split(/\s+/).length;
        const minutes = timeInSeconds / 60;
        return Math.round(words / minutes);
    },

    /**
     * Analisar qualidade da resposta
     */
    analyzeQuality(userAnswer, correctAnswer) {
        const similarity = this.calculateSimilarity(userAnswer, correctAnswer);
        const errors = this.findErrors(userAnswer, correctAnswer);
        const commonMistakes = this.checkCommonMistakes(userAnswer);

        return {
            similarity,
            errorCount: errors.length,
            hasCommonMistakes: commonMistakes.length > 0,
            quality: similarity >= 90 ? 'excellent' : 
                     similarity >= 80 ? 'good' : 
                     similarity >= 70 ? 'fair' : 'needs improvement',
            suggestions: [
                ...errors.map(e => e.message),
                ...commonMistakes.map(m => m.message)
            ]
        };
    }
};

// Feito com Bob
