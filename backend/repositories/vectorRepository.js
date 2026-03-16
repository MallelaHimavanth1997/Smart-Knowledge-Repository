const Knowledge = require('../models/Knowledge');
const logger = require('../config/logger');
const embeddingGenerator = require('../utils/embeddingGenerator');

/**
 * Vector Repository
 * Data access layer for vector operations and semantic search
 */
class VectorRepository {
  constructor() {
    this.vectorIndexName = 'vector_index';
    this.embeddingDimension = embeddingGenerator.getEmbeddingDimension();
  }

  /**
   * Store embeddings for a knowledge article
   * @param {String} knowledgeId - Knowledge document ID
   * @param {Array<Number>} embeddings - Vector embeddings
   * @returns {Promise<Knowledge>}
   */
  async storeEmbeddings(knowledgeId, embeddings) {
    try {
      const knowledge = await Knowledge.findByIdAndUpdate(
        knowledgeId,
        {
          embeddings: embeddings,
          embeddingsModel: embeddingGenerator.getModelName(),
          embeddingsProcessed: true,
        },
        { new: true }
      );

      if (!knowledge) {
        throw new Error('Knowledge not found');
      }

      logger.info(`Stored embeddings for knowledge: ${knowledgeId}`);
      return knowledge;
    } catch (error) {
      logger.error(`Error storing embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Perform vector similarity search using MongoDB Atlas Vector Search
   * Note: This requires MongoDB Atlas with vector search index configured
   * @param {Array<Number>} queryEmbedding - Query vector
   * @param {Number} limit - Number of results to return
   * @param {Object} filter - Additional filters
   * @returns {Promise<Array>}
   */
  async vectorSearch(queryEmbedding, limit = 5, filter = {}) {
    try {
      logger.info(`Performing vector search with limit: ${limit}`);

      // For MongoDB Atlas Vector Search, use aggregation pipeline
      // Note: Requires Atlas Search index with vector field configured
      const pipeline = [
        {
          $search: {
            index: this.vectorIndexName,
            knnBeta: {
              vector: queryEmbedding,
              path: 'embeddings',
              k: limit,
            },
          },
        },
        {
          $addFields: {
            score: { $meta: 'searchScore' },
          },
        },
        {
          $match: {
            embeddingsProcessed: true,
            ...filter,
          },
        },
        {
          $project: {
            title: 1,
            content: 1,
            description: 1,
            category: 1,
            tags: 1,
            author: 1,
            aiSummary: 1,
            createdAt: 1,
            score: 1,
          },
        },
        {
          $limit: limit,
        },
      ];

      let results;
      
      try {
        // Try Atlas Vector Search first
        results = await Knowledge.aggregate(pipeline);
        logger.info(`Vector search returned ${results.length} results`);
      } catch (error) {
        // Fallback to manual cosine similarity if Atlas Vector Search is not available
        if (error.message.includes('$search') || error.message.includes('index')) {
          logger.warn(
            'Atlas Vector Search not available, falling back to manual similarity search'
          );
          results = await this.manualVectorSearch(queryEmbedding, limit, filter);
        } else {
          throw error;
        }
      }

      return results;
    } catch (error) {
      logger.error(`Error performing vector search: ${error.message}`);
      throw error;
    }
  }

  /**
   * Manual vector search using cosine similarity (fallback method)
   * @param {Array<Number>} queryEmbedding - Query vector
   * @param {Number} limit - Number of results to return
   * @param {Object} filter - Additional filters
   * @returns {Promise<Array>}
   */
  async manualVectorSearch(queryEmbedding, limit = 5, filter = {}) {
    try {
      logger.info('Using manual vector search with cosine similarity');

      // Fetch all documents with embeddings
      const documents = await Knowledge.find({
        embeddingsProcessed: true,
        embeddings: { $exists: true, $ne: null },
        ...filter,
      })
        .select('+embeddings')
        .lean();

      if (documents.length === 0) {
        logger.warn('No documents with embeddings found');
        return [];
      }

      // Calculate similarity for each document
      const results = documents.map((doc) => {
        const similarity = embeddingGenerator.cosineSimilarity(
          queryEmbedding,
          doc.embeddings
        );
        
        return {
          _id: doc._id,
          title: doc.title,
          content: doc.content,
          description: doc.description,
          category: doc.category,
          tags: doc.tags,
          author: doc.author,
          aiSummary: doc.aiSummary,
          createdAt: doc.createdAt,
          score: similarity,
        };
      });

      // Sort by similarity score (descending) and limit
      results.sort((a, b) => b.score - a.score);
      const topResults = results.slice(0, limit);

      logger.info(`Manual vector search returned ${topResults.length} results`);
      return topResults;
    } catch (error) {
      logger.error(`Error in manual vector search: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate and store embeddings for a knowledge article
   * @param {String} knowledgeId - Knowledge document ID
   * @returns {Promise<Knowledge>}
   */
  async generateAndStoreEmbeddings(knowledgeId) {
    try {
      const knowledge = await Knowledge.findById(knowledgeId);
      
      if (!knowledge) {
        throw new Error('Knowledge not found');
      }

      logger.info(`Generating embeddings for knowledge: ${knowledgeId}`);

      // Generate embeddings
      const embeddings = await embeddingGenerator.generateKnowledgeEmbeddings(knowledge);

      // Store embeddings
      const updatedKnowledge = await this.storeEmbeddings(knowledgeId, embeddings);

      return updatedKnowledge;
    } catch (error) {
      logger.error(`Error generating and storing embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Rebuild embeddings for all knowledge articles
   * @param {Object} options - Options for rebuild
   * @returns {Promise<Object>}
   */
  async rebuildAllEmbeddings(options = {}) {
    try {
      const { batchSize = 10, filter = {} } = options;
      
      logger.info('Starting embeddings rebuild for all knowledge articles');

      const totalCount = await Knowledge.countDocuments(filter);
      logger.info(`Total documents to process: ${totalCount}`);

      let processed = 0;
      let succeeded = 0;
      let failed = 0;
      const errors = [];

      // Process in batches
      for (let skip = 0; skip < totalCount; skip += batchSize) {
        const batch = await Knowledge.find(filter)
          .skip(skip)
          .limit(batchSize)
          .select('_id title content description')
          .lean();

        logger.info(`Processing batch: ${skip + 1} to ${skip + batch.length}`);

        // Process batch in parallel
        const promises = batch.map(async (knowledge) => {
          try {
            await this.generateAndStoreEmbeddings(knowledge._id);
            succeeded++;
          } catch (error) {
            failed++;
            errors.push({
              knowledgeId: knowledge._id,
              error: error.message,
            });
            logger.error(`Failed to process knowledge ${knowledge._id}: ${error.message}`);
          }
        });

        await Promise.all(promises);
        processed += batch.length;

        logger.info(`Progress: ${processed}/${totalCount} (${succeeded} succeeded, ${failed} failed)`);
      }

      const result = {
        total: totalCount,
        processed,
        succeeded,
        failed,
        errors: errors.slice(0, 10), // Return first 10 errors
      };

      logger.info(`Embeddings rebuild completed: ${JSON.stringify(result)}`);
      return result;
    } catch (error) {
      logger.error(`Error rebuilding embeddings: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get count of documents with embeddings
   * @returns {Promise<Object>}
   */
  async getEmbeddingsStats() {
    try {
      const total = await Knowledge.countDocuments();
      const withEmbeddings = await Knowledge.countDocuments({
        embeddingsProcessed: true,
      });
      const withoutEmbeddings = total - withEmbeddings;

      return {
        total,
        withEmbeddings,
        withoutEmbeddings,
        percentageComplete: total > 0 ? ((withEmbeddings / total) * 100).toFixed(2) : 0,
      };
    } catch (error) {
      logger.error(`Error getting embeddings stats: ${error.message}`);
      throw error;
    }
  }

  /**
   * Delete embeddings for a knowledge article
   * @param {String} knowledgeId - Knowledge document ID
   * @returns {Promise<Knowledge>}
   */
  async deleteEmbeddings(knowledgeId) {
    try {
      const knowledge = await Knowledge.findByIdAndUpdate(
        knowledgeId,
        {
          embeddings: null,
          embeddingsModel: null,
          embeddingsProcessed: false,
        },
        { new: true }
      );

      if (!knowledge) {
        throw new Error('Knowledge not found');
      }

      logger.info(`Deleted embeddings for knowledge: ${knowledgeId}`);
      return knowledge;
    } catch (error) {
      logger.error(`Error deleting embeddings: ${error.message}`);
      throw error;
    }
  }
}

// Export singleton instance
module.exports = new VectorRepository();
