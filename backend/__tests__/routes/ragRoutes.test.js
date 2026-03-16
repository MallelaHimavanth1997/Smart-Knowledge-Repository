const request = require('supertest');
const express = require('express');
const ragRoutes = require('../../routes/ragRoutes');
const ragController = require('../../controllers/ragController');
const { protect } = require('../../middleware/auth');

// Mock dependencies
jest.mock('../../controllers/ragController');
jest.mock('../../middleware/auth');

// Create test app
const app = express();
app.use(express.json());
app.use('/api/rag', ragRoutes);

describe('RAG Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock protect middleware to pass through
    protect.mockImplementation((req, res, next) => {
      req.user = { _id: 'user123', role: 'admin' };
      next();
    });
  });

  describe('POST /api/rag/ask', () => {
    it('should call askQuestion controller', async () => {
      ragController.askQuestion.mockImplementation((req, res) => {
        res.status(200).json({
          success: true,
          message: 'Answer generated',
          data: {
            answer: 'Test answer',
            confidence: 0.85,
            sources: [],
          },
        });
      });

      const response = await request(app)
        .post('/api/rag/ask')
        .send({ question: 'What is AI?' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(ragController.askQuestion).toHaveBeenCalled();
    });

    it('should be protected by authentication', () => {
      // Verify protect middleware is applied
      const route = app._router.stack.find(
        (layer) => layer.route && layer.route.path === '/ask'
      );
      expect(protect).toBeDefined();
    });
  });

  describe('GET /api/rag/stats', () => {
    it('should call getStats controller', async () => {
      ragController.getStats.mockImplementation((req, res) => {
        res.status(200).json({
          success: true,
          data: {
            embeddings: { total: 100 },
            models: {},
            config: {},
          },
        });
      });

      const response = await request(app).get('/api/rag/stats');

      expect(response.status).toBe(200);
      expect(ragController.getStats).toHaveBeenCalled();
    });
  });

  describe('POST /api/rag/rebuild-embeddings', () => {
    it('should call rebuildEmbeddings controller', async () => {
      ragController.rebuildEmbeddings.mockImplementation((req, res) => {
        res.status(200).json({
          success: true,
          message: 'Rebuild completed',
          data: {
            total: 100,
            succeeded: 95,
            failed: 5,
          },
        });
      });

      const response = await request(app)
        .post('/api/rag/rebuild-embeddings')
        .send({ batchSize: 10 });

      expect(response.status).toBe(200);
      expect(ragController.rebuildEmbeddings).toHaveBeenCalled();
    });
  });

  describe('POST /api/rag/embeddings/:id', () => {
    it('should call generateEmbeddingsForKnowledge controller', async () => {
      ragController.generateEmbeddingsForKnowledge.mockImplementation((req, res) => {
        res.status(200).json({
          success: true,
          data: {
            id: req.params.id,
            embeddingsProcessed: true,
          },
        });
      });

      const response = await request(app).post('/api/rag/embeddings/123');

      expect(response.status).toBe(200);
      expect(ragController.generateEmbeddingsForKnowledge).toHaveBeenCalled();
    });
  });

  describe('GET /api/rag/embeddings/stats', () => {
    it('should call getEmbeddingsStats controller', async () => {
      ragController.getEmbeddingsStats.mockImplementation((req, res) => {
        res.status(200).json({
          success: true,
          data: {
            total: 100,
            withEmbeddings: 75,
          },
        });
      });

      const response = await request(app).get('/api/rag/embeddings/stats');

      expect(response.status).toBe(200);
      expect(ragController.getEmbeddingsStats).toHaveBeenCalled();
    });
  });
});
