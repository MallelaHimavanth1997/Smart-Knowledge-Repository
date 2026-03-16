const ragService = require('../services/ragService');
const vectorRepository = require('../repositories/vectorRepository');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');

/**
 * RAG Controller - Handles Q&A using vector-based knowledge repository
 */

/**
 * @desc    Ask a question and get RAG-based answer
 * @route   POST /api/rag/ask
 * @access  Private
 */
exports.askQuestion = asyncHandler(async (req, res, next) => {
  const { question, topK, filter } = req.body;

  // Validation
  if (!question || question.trim().length === 0) {
    throw new AppError('Please provide a question', 400);
  }

  if (question.length > 1000) {
    throw new AppError('Question is too long. Maximum 1000 characters', 400);
  }

  // Log RAG query
  logger.info(`RAG query from user ${req.user._id}: "${question}"`);

  // Prepare options
  const options = {
    topK: topK && parseInt(topK) > 0 ? parseInt(topK) : undefined,
    filter: filter || {},
  };

  // Get answer from RAG service
  const result = await ragService.askQuestion(question, options);

  return ApiResponse.success(
    res,
    200,
    'Answer generated successfully',
    result
  );
});

/**
 * @desc    Get RAG system statistics
 * @route   GET /api/rag/stats
 * @access  Private
 */
exports.getStats = asyncHandler(async (req, res, next) => {
  const stats = await ragService.getStats();

  return ApiResponse.success(
    res,
    200,
    'RAG statistics retrieved successfully',
    stats
  );
});

/**
 * @desc    Rebuild embeddings for all knowledge articles
 * @route   POST /api/rag/rebuild-embeddings
 * @access  Private (Admin only)
 */
exports.rebuildEmbeddings = asyncHandler(async (req, res, next) => {
  // Check if user is admin
  if (!req.user.role || req.user.role !== 'admin') {
    throw new AppError('Access denied. Admin only.', 403);
  }

  logger.info(`Admin ${req.user._id} initiated embeddings rebuild`);

  const { batchSize, filter } = req.body;

  const options = {
    batchSize: batchSize && parseInt(batchSize) > 0 ? parseInt(batchSize) : 10,
    filter: filter || {},
  };

  // Start rebuild process
  const result = await vectorRepository.rebuildAllEmbeddings(options);

  return ApiResponse.success(
    res,
    200,
    'Embeddings rebuild completed',
    result
  );
});

/**
 * @desc    Generate embeddings for a-specific knowledge article
 * @route   POST /api/rag/embeddings/:id
 * @access  Private (Admin only)
 */
exports.generateEmbeddingsForKnowledge = asyncHandler(async (req, res, next) => {
  // Check if user is admin
  if (!req.user.role || req.user.role !== 'admin') {
    throw new AppError('Access denied. Admin only.', 403);
  }

  const { id } = req.params;

  if (!id) {
    throw new AppError('Knowledge ID is required', 400);
  }

  logger.info(`Generating embeddings for knowledge ${id}`);

  const result = await vectorRepository.generateAndStoreEmbeddings(id);

  return ApiResponse.success(
    res,
    200,
    'Embeddings generated successfully',
    {
      id: result._id,
      title: result.title,
      embeddingsProcessed: result.embeddingsProcessed,
      embeddingsModel: result.embeddingsModel,
    }
  );
});

/**
 * @desc    Get embeddings statistics
 * @route   GET /api/rag/embeddings/stats
 * @access  Private
 */
exports.getEmbeddingsStats = asyncHandler(async (req, res, next) => {
  const stats = await vectorRepository.getEmbeddingsStats();

  return ApiResponse.success(
    res,
    200,
    'Embeddings statistics retrieved successfully',
    stats
  );
});
