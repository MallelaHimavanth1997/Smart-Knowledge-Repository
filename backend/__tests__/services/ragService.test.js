const ragService = require('../../services/ragService');
const vectorRepository = require('../../repositories/vectorRepository');
const embeddingGenerator = require('../../utils/embeddingGenerator');

// Mock dependencies
jest.mock('../../repositories/vectorRepository');
jest.mock('../../utils/embeddingGenerator');
jest.mock('axios');
const axios = require('axios');

describe('RAGService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('askQuestion', () => {
    it('should return RAG answer with sources', async () => {
      const questionEmbedding = Array(384).fill(0.1);
      const mockDocs = [
        {
          _id: '1',
          title: 'Document 1',
          content: 'This is the content of document 1',
          category: 'Technology',
          score: 0.85,
        },
        {
          _id: '2',
          title: 'Document 2',
          content: 'This is the content of document 2',
          category: 'Science',
          score: 0.75,
        },
      ];

      embeddingGenerator.generateEmbeddings.mockResolvedValue(questionEmbedding);
      embeddingGenerator.getModelName.mockReturnValue('test-embedding-model');
      vectorRepository.vectorSearch.mockResolvedValue(mockDocs);
      
      axios.post.mockResolvedValue({
        data: [{ generated_text: 'This is the answer based on the retrieved documents.' }],
      });

      const result = await ragService.askQuestion('What is technology?');

      expect(result).toHaveProperty('answer');
      expect(result).toHaveProperty('confidence');
      expect(result).toHaveProperty('sources');
      expect(result).toHaveProperty('processingTime');
      expect(result.sources).toHaveLength(2);
      expect(result.sources[0].id).toBe('1');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should return no match message when no documents found', async () => {
      const questionEmbedding = Array(384).fill(0.1);

      embeddingGenerator.generateEmbeddings.mockResolvedValue(questionEmbedding);
      vectorRepository.vectorSearch.mockResolvedValue([]);

      const result = await ragService.askQuestion('Unknown question');

      expect(result.answer).toBe('No matching knowledge found in the repository.');
      expect(result.confidence).toBe(0);
      expect(result.sources).toHaveLength(0);
    });

    it('should filter documents by minimum similarity', async () => {
      const questionEmbedding = Array(384).fill(0.1);
      const mockDocs = [
        {
          _id: '1',
          title: 'Document 1',
          content: 'Content',
          score: 0.2, // Below threshold
        },
      ];

      embeddingGenerator.generateEmbeddings.mockResolvedValue(questionEmbedding);
      vectorRepository.vectorSearch.mockResolvedValue(mockDocs);

      const result = await ragService.askQuestion('Question');

      expect(result.answer).toBe('No matching knowledge found in the repository.');
    });

    it('should respect custom topK parameter', async () => {
      const questionEmbedding = Array(384).fill(0.1);
      
      embeddingGenerator.generateEmbeddings.mockResolvedValue(questionEmbedding);
      vectorRepository.vectorSearch.mockResolvedValue([]);

      await ragService.askQuestion('Question', { topK: 10 });

      expect(vectorRepository.vectorSearch).toHaveBeenCalledWith(
        questionEmbedding,
        10,
        {}
      );
    });
  });

  describe('buildContext', () => {
    it('should build context from multiple documents', () => {
      const docs = [
        {
          title: 'Doc 1',
          category: 'Tech',
          content: 'Content 1',
          aiSummary: 'Summary 1',
        },
        {
          title: 'Doc 2',
          category: 'Science',
          content: 'Content 2',
        },
      ];

      const context = ragService.buildContext(docs);

      expect(context).toContain('Doc 1');
      expect(context).toContain('Doc 2');
      expect(context).toContain('Summary 1');
      expect(context).toContain('Tech');
    });

    it('should truncate context if too long', () => {
      const longContent = 'a'.repeat(5000);
      const docs = [
        {
          title: 'Doc',
          category: 'Cat',
          content: longContent,
        },
      ];

      const context = ragService.buildContext(docs);

      expect(context.length).toBeLessThan(longContent.length);
    });
  });

  describe('calculateConfidence', () => {
    it('should calculate higher confidence for high scores', () => {
      const docs = [
        { score: 0.9 },
        { score: 0.85 },
      ];
      const llmResponse = { generatedText: 'A detailed answer with good length' };

      const confidence = ragService.calculateConfidence(docs, llmResponse);

      expect(confidence).toBeGreaterThan(0.8);
      expect(confidence).toBeLessThanOrEqual(1.0);
    });

    it('should return 0 for empty documents', () => {
      const confidence = ragService.calculateConfidence([], { generatedText: 'text' });

      expect(confidence).toBe(0);
    });

    it('should penalize short answers', () => {
      const docs = [{ score: 0.8 }];
      const shortResponse = { generatedText: 'Short' };
      const longResponse = { generatedText: 'A'.repeat(100) };

      const shortConfidence = ragService.calculateConfidence(docs, shortResponse);
      const longConfidence = ragService.calculateConfidence(docs, longResponse);

      expect(shortConfidence).toBeLessThan(longConfidence);
    });
  });

  describe('constructPrompt', () => {
    it('should include question and context', () => {
      const question = 'What is AI?';
      const context = 'Context about AI';

      const prompt = ragService.constructPrompt(question, context);

      expect(prompt).toContain(question);
      expect(prompt).toContain(context);
      expect(prompt).toContain('ONLY');
    });
  });

  describe('cleanGeneratedText', () => {
    it('should remove instruction artifacts', () => {
      const text = '<s>[INST] instruction [/INST] Generated answer </s>';

      const cleaned = ragService.cleanGeneratedText(text, '');

      expect(cleaned).toBe('Generated answer');
      expect(cleaned).not.toContain('[INST]');
      expect(cleaned).not.toContain('<s>');
    });
  });

  describe('getStats', () => {
    it('should return RAG statistics', async () => {
      embeddingGenerator.getModelName.mockReturnValue('embedding-model');
      vectorRepository.getEmbeddingsStats.mockResolvedValue({
        total: 100,
        withEmbeddings: 80,
        withoutEmbeddings: 20,
        percentageComplete: '80.00',
      });

      const stats = await ragService.getStats();

      expect(stats).toHaveProperty('embeddings');
      expect(stats).toHaveProperty('models');
      expect(stats).toHaveProperty('config');
      expect(stats.embeddings.total).toBe(100);
    });
  });
});
