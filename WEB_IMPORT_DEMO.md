# Web Import Feature - Automatically Generate RAG Embeddings

## How It Works

When you import content from any website, the system automatically:
1. ✅ Scrapes the content from the URL
2. ✅ Creates a knowledge article in the database
3. ✅ **Automatically generates embeddings** (in background)
4. ✅ Makes it searchable in the RAG Chat Assistant

## Test It Now

### Option 1: Using PowerShell (Quick Test)

```powershell
# Step 1: Login and get token
$loginBody = @{ 
  email = "mallelahimavanth@gmail.com"
  password = "Gaanvika@2021" 
} | ConvertTo-Json

$loginResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
$token = $loginResponse.data.token
$headers = @{ 
  "Authorization" = "Bearer $token"
  "Content-Type" = "application/json" 
}

# Step 2: Import article from a website
$importBody = @{ 
  url = "https://en.wikipedia.org/wiki/Artificial_intelligence"
  category = "Technology"
} | ConvertTo-Json

Write-Host "`nImporting content from website..." -ForegroundColor Yellow
$imported = Invoke-RestMethod -Uri "http://localhost:5000/api/knowledge/import-url" -Method POST -Headers $headers -Body $importBody

Write-Host "✓ Imported: $($imported.data.knowledge.title)" -ForegroundColor Green
Write-Host "  Category: $($imported.data.knowledge.category)" -ForegroundColor White
Write-Host "  Content length: $($imported.data.knowledge.content.Length) characters" -ForegroundColor White

# Step 3: Wait for embedding generation (background process)
Write-Host "`nWaiting 10 seconds for embedding generation..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

# Step 4: Ask a question about the imported content
$askBody = @{ 
  question = "What is artificial intelligence?"
  topK = 5 
} | ConvertTo-Json

Write-Host "`nAsking question about imported content..." -ForegroundColor Cyan
$answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $headers -Body $askBody

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "ANSWER:" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host $answer.data.answer -ForegroundColor White
Write-Host "`nConfidence: $([math]::Round($answer.data.confidence * 100, 1))%" -ForegroundColor Green
Write-Host "Sources: $($answer.data.sources.Count)" -ForegroundColor White
Write-Host "Time: $($answer.data.processingTime)ms" -ForegroundColor Gray
```

### Option 2: Using Frontend (Visual Interface)

1. **Open Browser**: Navigate to [http://localhost:3000](http://localhost:3000)

2. **Login** with:
   - Email: `mallelahimavanth@gmail.com`
   - Password: `Gaanvika@2021`

3. **Go to Web Import Page**:
   - Click "Web Import" in the navigation menu

4. **Import Content**:
   - Enter any article URL (e.g., Wikipedia, Medium, blog post)
   - Select category
   - Click "Import"
   - Wait 5-10 seconds for embedding generation

5. **Test RAG Chat**:
   - Go to "Chat Assistant" page
   - Ask a question about the content you just imported
   - Get AI-generated answers from your imported repository!

## Supported URLs

The web scraper works with most websites:
- ✅ Wikipedia articles
- ✅ Blog posts
- ✅ News articles  
- ✅ Documentation sites
- ✅ Medium articles
- ✅ Technical documentation

## How Embeddings Work Automatically

When you import or create knowledge:

```javascript
// In knowledgeService.js
async createKnowledge(knowledgeData) {
  // 1. Create the knowledge article
  const knowledge = await knowledgeRepository.create(knowledgeData);

  // 2. Automatically generate embeddings in background
  this.generateEmbeddings(knowledge._id).catch((error) => {
    logger.error(`Background embedding generation failed`);
  });

  return knowledge;
}
```

**This means**: Every new knowledge article (imported or manually created) automatically gets embeddings for RAG search!

## API Endpoints

### Import from URL
```http
POST /api/knowledge/import-url
Authorization: Bearer <token>
Content-Type: application/json

{
  "url": "https://example.com/article",
  "category": "Technology"
}
```

### Preview URL (without saving)
```http
POST /api/knowledge/preview-url
Authorization: Bearer <token>
Content-Type: application/json

{
  "url": "https://example.com/article"
}
```

### Ask RAG Question
```http
POST /api/rag/ask
Authorization: Bearer <token>
Content-Type: application/json

{
  "question": "Your question here",
  "topK": 5
}
```

## Troubleshooting

**Q: I imported content but RAG doesn't find it**
- Wait 10-15 seconds after import (embeddings generate in background)
- Check embedding status: `GET /api/rag/embeddings/status`
- Manually rebuild if needed: `POST /api/rag/rebuild-embeddings`

**Q: Import fails**
- Ensure the URL is accessible
- Some sites may block web scrapers
- Check backend logs for detailed errors

**Q: Embeddings not generating**
- Check Hugging Face API key is valid
- Verify backend server is running
- Check backend logs: `backend/logs/`

## Demo for Your Tutor

**Show complete workflow**:
1. Login to the application
2. Import an article from Wikipedia or any technical blog
3. Wait a few seconds
4. Go to Chat Assistant
5. Ask questions about the imported content
6. Get accurate AI-generated answers based on YOUR repository!

This demonstrates:
- ✅ Web scraping capability
- ✅ Automatic content import
- ✅ Background embedding generation
- ✅ RAG-based question answering
- ✅ Full stack integration (Frontend + Backend + AI)
