const { HfInference } = require('@huggingface/inference');
const config = require('../config');
const logger = require('../config/logger');

/**
 * Embedding Generator Utility
 * Generates vector embeddings using Hugging Face sentence-transformers
 */
class EmbeddingGenerator {
  constructor() {
    this.apiKey = config.rag.embeddingApiKey || config.huggingFace.apiKey;
    this.model = config.rag.embeddingModel;
    this.client = new HfInference(this.apiKey);
    this.timeout = config.huggingFace.timeout || 30000;
    this.maxRetries = config.huggingFace.maxRetries || 3;
    this.retryDelay = config.huggingFace.retryDelay || 1000;
    this.embeddingDimension = 384; // all-MiniLM-L6-v2 produces 384-dimensional vectors
  }

  /**
   * Generate embeddings for text
   * @param {String|Array<String>} text - Text or array of texts to embed
   * @returns {Promise<Array<Number>|Array<Array<Number>>>}
   */
  async generateEmbeddings(text) {
    try {
      if (!text || (Array.isArray(text) && text.length === 0)) {
        throw new Error('Text is required for embedding generation');
      }

      const isArray = Array.isArray(text);
      const inputs = isArray ? text : [text];

      logger.info(`Generating embeddings for ${inputs.length} text(s)`);

      const embeddings = await this.makeRequest(inputs);

      // Return single array for single input, array of arrays for multiple
      return isArray ? embeddings : embeddings[0];
    } catch (error) {
      logger.error(`Error generating embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate embeddings for knowledge article
   * Combines title, description, and content with appropriate weighting
   * @param {Object} knowledge - Knowledge object with title, content, description
   * @returns {Promise<Array<Number>>}
   */
  async generateKnowledgeEmbeddings(knowledge) {
    try {
      // Create a comprehensive text representation
      // Title is most important, then description, then content (truncated)
      const title = knowledge.title || '';
      const description = knowledge.description || '';
      const content = knowledge.content || '';
      
      // Limit content length to avoid token limits (approx 512 tokens = ~2000 chars)
      const maxContentLength = 2000;
      const truncatedContent = content.length > maxContentLength 
        ? content.substring(0, maxContentLength) + '...' 
        : content;

      // Combine with weighted importance
      const combinedText = `${title}\n\n${description}\n\n${truncatedContent}`;

      logger.info(`Generating embeddings for knowledge: ${knowledge._id || 'new'}`);
      
      const embedding = await this.generateEmbeddings(combinedText);
      
      return embedding;
    } catch (error) {
      logger.error(`Error generating knowledge embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Make API request to Hugging Face with retry logic
   * @param {Array<String>} inputs - Array of texts to embed
   * @param {Number} attempt - Current attempt number
   * @returns {Promise<Array<Array<Number>>>}
   */
  async makeRequest(inputs, attempt = 1) {
    try {
      const startTime = Date.now();

      // Process each input separately and collect embeddings
      const embeddings = [];
      
      for (const input of inputs) {
        const embedding = await this.client.featureExtraction({
          model: this.model,
          inputs: input,
        });
        
        // Convert Float32Array to regular array if needed
        const embeddingArray = Array.isArray(embedding) ? embedding : Array.from(embedding);
        embeddings.push(embeddingArray);
      }

      const duration = Date.now() - startTime;
      logger.info(`Embedding generation completed in ${duration}ms`);

      return embeddings;
    } catch (error) {
      // Handle rate limiting and model loading
      if (error.message?.includes('503') && attempt < this.maxRetries) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        logger.warn(
          `Model loading, retrying in ${delay}ms (attempt ${attempt}/${this.maxRetries})`
        );

        await this.sleep(delay);
        return this.makeRequest(inputs, attempt + 1);
      }

      // Handle other retryable errors  
      if (attempt < this.maxRetries && this.isRetryableError(error)) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        logger.warn(
          `Request failed, retrying in ${delay}ms (attempt ${attempt}/${this.maxRetries})`
        );

        await this.sleep(delay);
        return this.makeRequest(inputs, attempt + 1);
      }

      logger.error(`Embedding generation failed: ${error.message}`);

      throw new Error(`Failed to generate embeddings: ${error.message}`);
    }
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
   * Calculate cosine similarity between two vectors
   * @param {Array<Number>} vecA
   * @param {Array<Number>} vecB
   * @returns {Number}
   */
  cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  /**
   * Get embedding dimension
   * @returns {Number}
   */
  getEmbeddingDimension() {
    return this.embeddingDimension;
  }

  /**
   * Get model name
   * @returns {String}
   */
  getModelName() {
    return this.model;
  }
}

// Export singleton instance
module.exports = new EmbeddingGenerator();
