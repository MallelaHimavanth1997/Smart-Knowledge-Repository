import api from '../config/api';

/**
 * RAG Service - Q&A using knowledge repository
 */

const ragService = {
  /**
   * Ask a question and get answer from knowledge repository
   */
  askQuestion: async (question, userId = null) => {
    try {
      const response = await api.post('/rag/ask', {
        question,
        userId
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  /**
   * Get suggested questions
   */
  getSuggestions: async (limit = 5) => {
    try {
      const response = await api.get('/rag/suggestions', {
        params: { limit }
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  /**
   * Search knowledge repository (retrieval only)
   */
  retrieveKnowledge: async (query, limit = 5) => {
    try {
      const response = await api.post('/rag/retrieve', {
        query,
        limit
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  }
};

export default ragService;
