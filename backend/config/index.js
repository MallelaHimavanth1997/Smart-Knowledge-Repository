/**
 * Application configuration
 */
module.exports = {
  // Server
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Database
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-knowledge-repo',
  
  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
    expire: process.env.JWT_EXPIRE || '7d',
  },
  
  // Hugging Face
  huggingFace: {
    apiKey: process.env.HUGGINGFACE_API_KEY,
    models: {
      classifier: process.env.HF_CLASSIFIER_MODEL || 'facebook/bart-large-mnli',
      summary: process.env.HF_SUMMARY_MODEL || 'facebook/bart-large-cnn',
      keyword: process.env.HF_KEYWORD_MODEL || 'ml6team/keyphrase-extraction-distilbert-inspec',
    },
    timeout: parseInt(process.env.AI_REQUEST_TIMEOUT) || 30000,
    maxRetries: parseInt(process.env.AI_MAX_RETRIES) || 3,
    retryDelay: parseInt(process.env.AI_RETRY_DELAY) || 1000,
  },
  
  // RAG Configuration
  rag: {
    // Embedding model for vector generation
    embeddingModel: process.env.RAG_EMBEDDING_MODEL || 'sentence-transformers/all-MiniLM-L6-v2',
    embeddingApiKey: process.env.RAG_EMBEDDING_API_KEY || process.env.HUGGINGFACE_API_KEY,
    
    // LLM for answer generation
    llmModel: process.env.RAG_LLM_MODEL || 'mistralai/Mistral-7B-Instruct-v0.2',
    llmApiKey: process.env.RAG_LLM_API_KEY || process.env.HUGGINGFACE_API_KEY,
    llmTimeout: parseInt(process.env.RAG_LLM_TIMEOUT) || 60000,
    
    // Retrieval settings
    topK: parseInt(process.env.RAG_TOP_K) || 5,
    minSimilarityScore: parseFloat(process.env.RAG_MIN_SIMILARITY) || 0.3,
    maxContextLength: parseInt(process.env.RAG_MAX_CONTEXT_LENGTH) || 3000,
  },
  
  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  },
  
  // CORS
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // Pagination
  pagination: {
    defaultLimit: 10,
    maxLimit: 100,
  },
  
  // Search
  search: {
    minScore: 0.5,
  },
};
