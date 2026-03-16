const embeddingGenerator = require('../../utils/embeddingGenerator');

// Mock axios
jest.mock('axios');
const axios = require('axios');

describe('EmbeddingGenerator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateEmbeddings', () => {
    it('should generate embeddings for single text', async () => {
      const mockEmbedding = Array(384).fill(0.1);
      axios.post.mockResolvedValue({
        data: [mockEmbedding],
      });

      const result = await embeddingGenerator.generateEmbeddings('test text');

      expect(result).toEqual(mockEmbedding);
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('should generate embeddings for multiple texts', async () => {
      const mockEmbeddings = [
        Array(384).fill(0.1),
        Array(384).fill(0.2),
      ];
      axios.post.mockResolvedValue({
        data: mockEmbeddings,
      });

      const result = await embeddingGenerator.generateEmbeddings(['text1', 'text2']);

      expect(result).toEqual(mockEmbeddings);
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('should throw error for empty text', async () => {
      await expect(embeddingGenerator.generateEmbeddings('')).rejects.toThrow(
        'Text is required for embedding generation'
      );
    });

    it('should retry on 503 error', async () => {
      const mockEmbedding = Array(384).fill(0.1);
      
      axios.post
        .mockRejectedValueOnce({ response: { status: 503 } })
        .mockResolvedValueOnce({ data: [mockEmbedding] });

      const result = await embeddingGenerator.generateEmbeddings('test');

      expect(result).toEqual(mockEmbedding);
      expect(axios.post).toHaveBeenCalledTimes(2);
    });
  });

  describe('generateKnowledgeEmbeddings', () => {
    it('should combine title, description, and content', async () => {
      const mockEmbedding = Array(384).fill(0.1);
      axios.post.mockResolvedValue({ data: [mockEmbedding] });

      const knowledge = {
        _id: '123',
        title: 'Test Title',
        description: 'Test Description',
        content: 'Test Content',
      };

      const result = await embeddingGenerator.generateKnowledgeEmbeddings(knowledge);

      expect(result).toEqual(mockEmbedding);
      
      const calledInput = axios.post.mock.calls[0][1].inputs[0];
      expect(calledInput).toContain('Test Title');
      expect(calledInput).toContain('Test Description');
      expect(calledInput).toContain('Test Content');
    });

    it('should truncate long content', async () => {
      const mockEmbedding = Array(384).fill(0.1);
      axios.post.mockResolvedValue({ data: [mockEmbedding] });

      const longContent = 'a'.repeat(3000);
      const knowledge = {
        title: 'Test',
        content: longContent,
      };

      await embeddingGenerator.generateKnowledgeEmbeddings(knowledge);

      const calledInput = axios.post.mock.calls[0][1].inputs[0];
      expect(calledInput.length).toBeLessThan(longContent.length);
    });
  });

  describe('cosineSimilarity', () => {
    it('should calculate correct similarity for identical vectors', () => {
      const vec1 = [1, 2, 3];
      const vec2 = [1, 2, 3];

      const similarity = embeddingGenerator.cosineSimilarity(vec1, vec2);

      expect(similarity).toBeCloseTo(1.0);
    });

    it('should calculate correct similarity for orthogonal vectors', () => {
      const vec1 = [1, 0, 0];
      const vec2 = [0, 1, 0];

      const similarity = embeddingGenerator.cosineSimilarity(vec1, vec2);

      expect(similarity).toBeCloseTo(0.0);
    });

    it('should throw error for vectors of different lengths', () => {
      const vec1 = [1, 2];
      const vec2 = [1, 2, 3];

      expect(() => embeddingGenerator.cosineSimilarity(vec1, vec2)).toThrow(
        'Vectors must have the same length'
      );
    });
  });

  describe('getEmbeddingDimension', () => {
    it('should return correct dimension', () => {
      expect(embeddingGenerator.getEmbeddingDimension()).toBe(384);
    });
  });

  describe('getModelName', () => {
    it('should return model name', () => {
      const modelName = embeddingGenerator.getModelName();
      expect(typeof modelName).toBe('string');
      expect(modelName.length).toBeGreaterThan(0);
    });
  });
});
