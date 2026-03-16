# Quick Start: RAG System Setup

## Prerequisites
- Node.js installed
- MongoDB running
- Hugging Face account with API key

## 5-Minute Setup

### 1. Install Dependencies (30 seconds)
```bash
cd backend
npm install
```

### 2. Configure Environment (1 minute)
Create `backend/.env` file:
```bash
# Required
MONGODB_URI=mongodb://localhost:27017/smart-knowledge-repo
HUGGINGFACE_API_KEY=hf_your_api_key_here

# Optional (defaults are fine)
RAG_EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
RAG_LLM_MODEL=mistralai/Mistral-7B-Instruct-v0.2
RAG_TOP_K=5
RAG_MIN_SIMILARITY=0.3
```

Get API key: https://huggingface.co/settings/tokens

### 3. Start Server (10 seconds)
```bash
npm run dev
```

### 4. Generate Embeddings (3-5 minutes)

**Option A: Using curl**
```bash
# Login first
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "your_email", "password": "your_password"}'

# Copy the token, then:
curl -X POST http://localhost:5000/api/rag/rebuild-embeddings \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{"batchSize": 10}'
```

**Option B: Using Postman/Insomnia**
1. POST to `/api/auth/login` → Get token
2. POST to `/api/rag/rebuild-embeddings`
   - Headers: `Authorization: Bearer YOUR_TOKEN`
   - Body: `{"batchSize": 10}`

### 5. Ask Questions! (immediate)
```bash
curl -X POST http://localhost:5000/api/rag/ask \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{"question": "What is machine learning?"}'
```

## Verify Installation

### Check Embeddings Coverage
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:5000/api/rag/embeddings/stats
```

Expected response:
```json
{
  "total": 100,
  "withEmbeddings": 100,
  "percentageComplete": "100.00"
}
```

### Check RAG Stats
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:5000/api/rag/stats
```

## Test the System

Try these sample questions:
- "What is machine learning?"
- "Explain neural networks"
- "How does supervised learning work?"
- "What are the types of AI?"

## Troubleshooting

### No matching knowledge found
→ Run embeddings rebuild (Step 4)

### API errors
→ Check Hugging Face API key in .env
→ Check your API limits at https://huggingface.co/settings/limits

### Slow responses
→ Normal! First request takes 10-30 seconds (model loading)
→ Subsequent requests: 3-10 seconds

## Next Steps

1. **Read the full guide:** See `RAG_VECTOR_GUIDE.md`
2. **Run tests:** `npm test`
3. **Monitor performance:** Check logs in `backend/logs/`
4. **Production setup:** Configure MongoDB Atlas Vector Search

## Support

- Full documentation: `RAG_VECTOR_GUIDE.md`
- API reference: Inside `RAG_VECTOR_GUIDE.md`
- Summary: `RAG_SUMMARY.md`
- Environment: `backend/.env.example`

## Success! 🎉

You now have:
✅ Vector embeddings for semantic search
✅ AI-powered question answering
✅ Automatic embedding generation
✅ Admin controls
✅ Full security

Ask away! 🚀
