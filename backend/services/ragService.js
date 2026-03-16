const { HfInference } = require('@huggingface/inference');
const vectorRepository = require('../repositories/vectorRepository');
const embeddingGenerator = require('../utils/embeddingGenerator');
const config = require('../config');
const logger = require('../config/logger');

/**
 * RAG Service
 * Retrieval-Augmented Generation for question answering using vector embeddings
 */
class RAGService {
  constructor() {
    this.llmApiKey = config.rag.llmApiKey || config.huggingFace.apiKey;
    this.llmModel = config.rag.llmModel;
    this.client = new HfInference(this.llmApiKey);
    this.timeout = config.rag.llmTimeout || 60000;
    this.maxRetries = config.huggingFace.maxRetries || 3;
    this.retryDelay = config.huggingFace.retryDelay || 1000;
    this.topK = config.rag.topK || 5;
    this.minSimilarityScore = config.rag.minSimilarityScore || 0.3;
    this.maxContextLength = config.rag.maxContextLength || 3000;
  }

  /**
   * Ask a question and get RAG-based answer
   * @param {String} question - User question
   * @param {Object} options - Additional options
   * @returns {Promise<Object>}
   */
  async askQuestion(question, options = {}) {
    try {
      const startTime = Date.now();
      logger.info(`Processing question: "${question}"`);

      // Step 1: Generate embedding for the question
      const questionEmbedding = await embeddingGenerator.generateEmbeddings(question);
      logger.info('Question embedding generated');

      // Step 2: Retrieve relevant documents
      const topK = options.topK || this.topK;
      const filter = options.filter || {};
      
      const retrievedDocs = await vectorRepository.vectorSearch(
        questionEmbedding,
        topK,
        filter
      );

      if (retrievedDocs.length === 0) {
        logger.warn('No relevant documents found');
        return {
          answer: 'No matching knowledge found in the repository.',
          confidence: 0,
          sources: [],
          retrievedContext: [],
          processingTime: Date.now() - startTime,
        };
      }

      // Step 3: Filter by minimum similarity score
      const relevantDocs = retrievedDocs.filter(
        (doc) => doc.score >= this.minSimilarityScore
      );

      if (relevantDocs.length === 0) {
        logger.warn('No documents meet minimum similarity threshold');
        return {
          answer: 'No matching knowledge found in the repository.',
          confidence: 0,
          sources: [],
          retrievedContext: [],
          processingTime: Date.now() - startTime,
        };
      }

      logger.info(`Found ${relevantDocs.length} relevant documents`);

      // Step 4: Build context from retrieved documents
      const context = this.buildContext(relevantDocs);

      // Step 5: Generate answer using LLM (with fallback)
      let llmResponse;
      let usedFallback = false;
      
      try {
        llmResponse = await this.generateAnswer(question, context);
      } catch (llmError) {
        logger.warn(`LLM generation failed, using fallback: ${llmError.message}`);
        // Fallback: Create a structured answer from the context
        llmResponse = {
          generatedText: this.createFallbackAnswer(question, relevantDocs),
          raw: null,
        };
        usedFallback = true;
      }

      // Step 6: Prepare sources/citations
      const sources = relevantDocs.map((doc) => ({
        id: doc._id,
        title: doc.title,
        category: doc.category,
        score: doc.score,
        excerpt: this.extractExcerpt(doc.content, 200),
      }));

      // Step 7: Calculate confidence score
      const confidence = this.calculateConfidence(relevantDocs, llmResponse);

      const response = {
        answer: llmResponse.generatedText,
        confidence,
        sources,
        usedFallback,
        retrievedContext: relevantDocs.map((doc) => ({
          id: doc._id,
          title: doc.title,
          score: doc.score,
        })),
        processingTime: Date.now() - startTime,
        model: {
          embedding: embeddingGenerator.getModelName(),
          llm: this.llmModel,
        },
      };

      logger.info(`Question answered successfully in ${response.processingTime}ms`);
      return response;
    } catch (error) {
      logger.error(`Error in RAG pipeline: ${error.message}`);
      throw error;
    }
  }

  /**
   * Build context window from retrieved documents
   * @param {Array} documents - Retrieved documents
   * @returns {String}
   */
  buildContext(documents) {
    let context = '';
    let currentLength = 0;

    for (const doc of documents) {
      // Use summary if available, otherwise use content excerpt
      const text = doc.aiSummary || doc.content;
      const docContext = `
Title: ${doc.title}
Category: ${doc.category}
Content: ${text}
---`;

      // Check if adding this document exceeds max context length
      if (currentLength + docContext.length > this.maxContextLength) {
        // Try to add a truncated version
        const remaining = this.maxContextLength - currentLength;
        if (remaining > 100) {
          context += docContext.substring(0, remaining) + '...\n---\n';
        }
        break;
      }

      context += docContext + '\n\n';
      currentLength += docContext.length;
    }

    return context.trim();
  }

  /**
   * Generate answer using LLM
   * @param {String} question - User question
   * @param {String} context - Retrieved context
   * @returns {Promise<Object>}
   */
  async generateAnswer(question, context, attempt = 1) {
    try {
      logger.info('Generating answer with LLM');

      // Construct prompt with strict instructions  
      const prompt = `You are a helpful assistant that answers questions ONLY based on the provided context.

Context:
${context}

Question: ${question}

Answer (be concise and only use information from the context):`;

      const response = await this.client.textGeneration({
        model: this.llmModel,
        inputs: prompt,
        parameters: {
          max_new_tokens: 500,
          temperature: 0.3,
          top_p: 0.9,
          return_full_text: false,
        },
      });

      // Parse response
      let generatedText = response.generated_text || '';

      // Clean up the generated text
      generatedText = this.cleanGeneratedText(generatedText, prompt);

      logger.info('Answer generated successfully');

      return {
        generatedText,
        raw: response,
      };
    } catch (error) {
      // Handle rate limiting and model loading
      if (error.message?.includes('503') && attempt < this.maxRetries) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        logger.warn(
          `LLM model loading, retrying in ${delay}ms (attempt ${attempt}/${this.maxRetries})`
        );

        await this.sleep(delay);
        return this.generateAnswer(question, context, attempt + 1);
      }

      // Handle other retryable errors
      if (attempt < this.maxRetries && this.isRetryableError(error)) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        logger.warn(
          `LLM request failed, retrying in ${delay}ms (attempt ${attempt}/${this.maxRetries})`
        );

        await this.sleep(delay);
        return this.generateAnswer(question, context, attempt + 1);
      }

      logger.error(`LLM generation failed: ${error.message}`);

      throw new Error(`Failed to generate answer: ${error.message}`);
    }
  }

  /**
   * Construct prompt for LLM with strict instructions
   * @param {String} question - User question
   * @param {String} context - Retrieved context
   * @returns {String}
   */
  constructPrompt(question, context) {
    // Create a strict prompt that enforces answering only from context
    const prompt = `<s>[INST] You are a helpful assistant that answers questions based ONLY on the provided context from a knowledge repository. 

IMPORTANT RULES:
1. Answer ONLY using information from the context below
2. If the context doesn't contain relevant information, say "I cannot answer this question based on the available knowledge."
3. Do NOT use external knowledge or make assumptions
4. Be concise and accurate
5. If you cite specific information, refer to the relevant knowledge title

Context from Knowledge Repository:
${context}

Question: ${question}

Answer based strictly on the context above: [/INST]`;

    return prompt;
  }

  /**
   * Clean generated text (remove prompt echo, etc.)
   * @param {String} text - Generated text
   * @param {String} prompt - Original prompt
   * @returns {String}
   */
  cleanGeneratedText(text, prompt) {
    // Remove the original prompt if it was echoed back
    if (text.includes(prompt)) {
      text = text.replace(prompt, '');
    }

    // Remove common instruction artifacts
    text = text.replace(/\[INST\].*?\[\/INST\]/gs, '');
    text = text.replace(/<s>|<\/s>/g, '');
    
    // Trim whitespace
    text = text.trim();

    return text;
  }

  /**
   * Calculate confidence score based on retrieval scores and generation
   * @param {Array} documents - Retrieved documents
   * @param {Object} llmResponse - LLM response
   * @returns {Number}
   */
  calculateConfidence(documents, llmResponse) {
    if (documents.length === 0) {
      return 0;
    }

    // Average similarity score of retrieved documents
    const avgScore = documents.reduce((sum, doc) => sum + doc.score, 0) / documents.length;

    // Normalize to 0-1 range
    const confidence = Math.min(avgScore, 1.0);

    // Apply penalties
    let finalConfidence = confidence;

    // Penalty if answer is very short (might indicate uncertainty)
    if (llmResponse.generatedText.length < 50) {
      finalConfidence *= 0.8;
    }

    // Penalty if only one document retrieved
    if (documents.length === 1) {
      finalConfidence *= 0.9;
    }

    // Bonus if top document has high score
    if (documents[0].score > 0.8) {
      finalConfidence *= 1.1;
    }

    return Math.min(Math.max(finalConfidence, 0), 1.0);
  }

  /**
   * Extract excerpt from text
   * @param {String} text - Full text
   * @param {Number} maxLength - Maximum excerpt length
   * @returns {String}
   */
  extractExcerpt(text, maxLength = 200) {
    if (!text || text.length <= maxLength) {
      return text;
    }

    return text.substring(0, maxLength).trim() + '...';
  }

  /**
   * Create a fallback answer when LLM is unavailable
   * @param {String} question - User question
   * @param {Array} documents - Retrieved documents
   * @returns {String}
   */
  createFallbackAnswer(question, documents) {
    if (documents.length === 0) {
      return "I couldn't find relevant information to answer your question.";
    }

    // Get the most relevant document
    const topDoc = documents[0];
    
    // Create a structured answer from the top documents
    let answer = `Based on the knowledge repository, here's what I found:\n\n`;
    
    // Add information from top document
    if (topDoc.aiSummary) {
      answer += `**${topDoc.title}** (${topDoc.category}):\n${topDoc.aiSummary}\n\n`;
    } else {
      const excerpt = this.extractExcerpt(topDoc.content, 300);
      answer += `**${topDoc.title}** (${topDoc.category}):\n${excerpt}\n\n`;
    }
    
    // Add brief info from other relevant documents if available
    if (documents.length > 1) {
      answer += `\nOther relevant knowledge items:\n`;
      for (let i = 1; i < Math.min(documents.length, 3); i++) {
        const doc = documents[i];
        answer += `- **${doc.title}**: ${this.extractExcerpt(doc.aiSummary || doc.content, 100)}\n`;
      }
    }

    answer += `\n*Note: AI generation is currently unavailable. This answer was created from relevant documents in your knowledge base.*`;

    return answer;
  }

  /**
   * Check if error is retryable
   * @param {Error} error
   * @returns {Boolean}
   */
  isRetryableError(error) {
    const retryableMessages = ['503', '429', '500', '502', '504', 'timeout', 'ECONNABORTED', 'ETIMEDOUT'];
    return retryableMessages.some(msg => error.message?.includes(msg) || error.code === msg);
  }

  /**
   * Sleep utility
   * @param {Number} ms - Milliseconds to sleep
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get RAG system statistics
   * @returns {Promise<Object>}
   */
  async getStats() {
    try {
      const embeddingsStats = await vectorRepository.getEmbeddingsStats();
      
      return {
        embeddings: embeddingsStats,
        models: {
          embedding: embeddingGenerator.getModelName(),
          llm: this.llmModel,
        },
        config: {
          topK: this.topK,
          minSimilarityScore: this.minSimilarityScore,
          maxContextLength: this.maxContextLength,
        },
      };
    } catch (error) {
      logger.error(`Error getting RAG stats: ${error.message}`);
      throw error;
    }
  }
}

// Export singleton instance
module.exports = new RAGService();
