const vectorRepository = require('../../repositories/vectorRepository');
const Knowledge = require('../../models/Knowledge');
const embeddingGenerator = require('../../utils/embeddingGenerator');

// Mock dependencies
jest.mock('../../models/Knowledge');
jest.mock('../../utils/embeddingGenerator');

describe('VectorRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('storeEmbeddings', () => {
    it('should store embeddings for knowledge', async () => {
      const mockEmbedding = Array(384).fill(0.1);
      const mockKnowledge = {
        _id: '123',
        title: 'Test',
        embeddings: mockEmbedding,
        embeddingsProcessed: true,
      };

      embeddingGenerator.getModelName.mockReturnValue('test-model');
      Knowledge.findByIdAndUpdate.mockResolvedValue(mockKnowledge);

      const result = await vectorRepository.storeEmbeddings('123', mockEmbedding);

      expect(result).toEqual(mockKnowledge);
      expect(Knowledge.findByIdAndUpdate).toHaveBeenCalledWith(
        '123',
        {
          embeddings: mockEmbedding,
          embeddingsModel: 'test-model',
          embeddingsProcessed: true,
        },
        { new: true }
      );
    });

    it('should throw error if knowledge not found', async () => {
      Knowledge.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        vectorRepository.storeEmbeddings('999', [])
      ).rejects.toThrow('Knowledge not found');
    });
  });

  describe('manualVectorSearch', () => {
    it('should find similar documents using cosine similarity', async () => {
      const queryEmbedding = Array(384).fill(0.5);
      const mockDocs = [
        {
          _id: '1',
          title: 'Doc 1',
          embeddings: Array(384).fill(0.5),
          content: 'Content 1',
        },
        {
          _id: '2',
          title: 'Doc 2',
          embeddings: Array(384).fill(0.1),
          content: 'Content 2',
        },
      ];

      Knowledge.find.mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockDocs),
        }),
      });

      embeddingGenerator.cosineSimilarity
        .mockReturnValueOnce(1.0)
        .mockReturnValueOnce(0.5);

      const results = await vectorRepository.manualVectorSearch(queryEmbedding, 2);

      expect(results).toHaveLength(2);
      expect(results[0].score).toBeGreaterThan(results[1].score);
      expect(results[0]._id).toBe('1');
    });

    it('should return empty array if no documents with embeddings', async () => {
      Knowledge.find.mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
      });

      const results = await vectorRepository.manualVectorSearch([], 5);

      expect(results).toEqual([]);
    });
  });

  describe('generateAndStoreEmbeddings', () => {
    it('should generate and store embeddings', async () => {
      const mockKnowledge = {
        _id: '123',
        title: 'Test',
        content: 'Content',
      };
      const mockEmbedding = Array(384).fill(0.1);

      Knowledge.findById.mockResolvedValue(mockKnowledge);
      embeddingGenerator.generateKnowledgeEmbeddings.mockResolvedValue(mockEmbedding);
      embeddingGenerator.getModelName.mockReturnValue('test-model');
      Knowledge.findByIdAndUpdate.mockResolvedValue({ ...mockKnowledge, embeddings: mockEmbedding });

      const result = await vectorRepository.generateAndStoreEmbeddings('123');

      expect(embeddingGenerator.generateKnowledgeEmbeddings).toHaveBeenCalledWith(mockKnowledge);
      expect(Knowledge.findByIdAndUpdate).toHaveBeenCalled();
      expect(result.embeddings).toEqual(mockEmbedding);
    });

    it('should throw error if knowledge not found', async () => {
      Knowledge.findById.mockResolvedValue(null);

      await expect(
        vectorRepository.generateAndStoreEmbeddings('999')
      ).rejects.toThrow('Knowledge not found');
    });
  });

  describe('getEmbeddingsStats', () => {
    it('should return correct statistics', async () => {
      Knowledge.countDocuments
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(75);  // with embeddings

      const stats = await vectorRepository.getEmbeddingsStats();

      expect(stats).toEqual({
        total: 100,
        withEmbeddings: 75,
        withoutEmbeddings: 25,
        percentageComplete: '75.00',
      });
    });

    it('should handle zero documents', async () => {
      Knowledge.countDocuments.mockResolvedValue(0);

      const stats = await vectorRepository.getEmbeddingsStats();

      expect(stats.percentageComplete).toBe(0);
    });
  });

  describe('deleteEmbeddings', () => {
    it('should delete embeddings', async () => {
      const mockKnowledge = {
        _id: '123',
        embeddings: null,
        embeddingsProcessed: false,
      };

      Knowledge.findByIdAndUpdate.mockResolvedValue(mockKnowledge);

      const result = await vectorRepository.deleteEmbeddings('123');

      expect(Knowledge.findByIdAndUpdate).toHaveBeenCalledWith(
        '123',
        {
          embeddings: null,
          embeddingsModel: null,
          embeddingsProcessed: false,
        },
        { new: true }
      );
      expect(result.embeddingsProcessed).toBe(false);
    });
  });
});
