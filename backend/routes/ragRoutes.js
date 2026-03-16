const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const ragController = require('../controllers/ragController');
const { protect } = require('../middleware/auth');

/**
 * RAG Routes - Vector-based Q&A using knowledge repository
 */

// Rate limiting for RAG endpoints (more restrictive due to AI costs)
const ragLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 requests per 15 minutes
  message: 'Too many RAG requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting to all RAG routes
router.use(ragLimiter);

// Protected routes - require authentication
router.post('/ask', protect, ragController.askQuestion);
router.get('/stats', protect, ragController.getStats);
router.get('/embeddings/stats', protect, ragController.getEmbeddingsStats);

// Admin-only routes - require authentication and admin role
router.post('/rebuild-embeddings', protect, ragController.rebuildEmbeddings);
router.post('/embeddings/:id', protect, ragController.generateEmbeddingsForKnowledge);

module.exports = router;
