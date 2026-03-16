# RAG System - Individual Test Commands

Run these commands one at a time in PowerShell to test your RAG system.

## Step 1: Test Server Health

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/health" -Method GET
```

Expected: `success: true, message: "Server is healthy"`

---

## Step 2: Login and Get Token

```powershell
$loginBody = @{
    email = "mallelahimavanth@gmail.com"
    password = "YOUR_PASSWORD_HERE"
} | ConvertTo-Json

$loginResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
$token = $loginResponse.data.token
Write-Host "Token obtained: $($token.Substring(0,20))..."
```

Expected: Success message with token

---

## Step 3: Setup Headers (Keep token from Step 2)

```powershell
$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "application/json"
}
```

---

## Step 4: Check Embeddings Statistics

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/rag/embeddings/stats" -Method GET -Headers $headers
```

Expected: Shows total documents, how many have embeddings, coverage percentage

---

## Step 5: Generate Embeddings for All Documents

**IMPORTANT: Run this before asking questions!**

```powershell
$rebuildBody = @{
    batchSize = 5
} | ConvertTo-Json

$rebuildResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/rebuild-embeddings" -Method POST -Headers $headers -Body $rebuildBody
$rebuildResponse | ConvertTo-Json -Depth 10
```

Expected: Shows processed, succeeded, and failed counts. This may take 1-2 minutes.

---

## Step 6: Verify Embeddings Were Generated

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/rag/embeddings/stats" -Method GET -Headers $headers
```

Expected: `withEmbeddings` should equal `total`, `percentageComplete` should be 100%

---

## Step 7: Get RAG System Stats

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/rag/stats" -Method GET -Headers $headers
```

Expected: Shows embedding model, LLM model, configuration

---

## Step 8: Ask Your First Question

```powershell
$askBody = @{
    question = "What is machine learning?"
    topK = 5
} | ConvertTo-Json

$answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $headers -Body $askBody
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "ANSWER:" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host $answer.data.answer -ForegroundColor White
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Confidence: $([math]::Round($answer.data.confidence * 100, 2))%" -ForegroundColor Green
Write-Host "Processing Time: $($answer.data.processingTime)ms" -ForegroundColor Gray
Write-Host "Sources Used: $($answer.data.sources.Count)" -ForegroundColor Gray
```

Expected: Answer based ONLY on your knowledge repository, with confidence score and sources

---

## Step 9: Ask Another Question

```powershell
$askBody = @{
    question = "Explain neural networks"
    topK = 5
} | ConvertTo-Json

$answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $headers -Body $askBody
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "ANSWER:" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host $answer.data.answer -ForegroundColor White
Write-Host "`nConfidence: $([math]::Round($answer.data.confidence * 100, 2))%" -ForegroundColor Green
Write-Host "Sources: $($answer.data.sources.Count)" -ForegroundColor Gray
```

---

## Step 10: Ask Your Own Question

```powershell
# Modify the question below
$askBody = @{
    question = "YOUR QUESTION HERE"
    topK = 5
} | ConvertTo-Json

$answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $headers -Body $askBody
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "ANSWER:" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host $answer.data.answer -ForegroundColor White
Write-Host "`nConfidence: $([math]::Round($answer.data.confidence * 100, 2))%" -ForegroundColor Green
Write-Host "Sources: $($answer.data.sources.Count)" -ForegroundColor Gray
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "SOURCE DETAILS:" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
foreach ($source in $answer.data.sources) {
    Write-Host "`nTitle: $($source.title)" -ForegroundColor Yellow
    Write-Host "Category: $($source.category)" -ForegroundColor Gray
    Write-Host "Similarity: $([math]::Round($source.score * 100, 2))%" -ForegroundColor Gray
}
```

---

## Quick Test (All in One)

If you want to run everything at once after login:

```powershell
# 1. Login first
$loginBody = @{
    email = "mallelahimavanth@gmail.com"
    password = "YOUR_PASSWORD_HERE"
} | ConvertTo-Json
$loginResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
$token = $loginResponse.data.token
$headers = @{ "Authorization" = "Bearer $token"; "Content-Type" = "application/json" }

# 2. Check current embeddings
Write-Host "`n=== Current Embeddings Status ===" -ForegroundColor Cyan
$stats = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/embeddings/stats" -Method GET -Headers $headers
Write-Host "Total: $($stats.data.total), With Embeddings: $($stats.data.withEmbeddings), Coverage: $($stats.data.percentageComplete)%"

# 3. Generate embeddings if needed
if ($stats.data.withoutEmbeddings -gt 0) {
    Write-Host "`n=== Generating Embeddings ===" -ForegroundColor Yellow
    $rebuildBody = @{ batchSize = 5 } | ConvertTo-Json
    $rebuild = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/rebuild-embeddings" -Method POST -Headers $headers -Body $rebuildBody
    Write-Host "Processed: $($rebuild.data.processed), Succeeded: $($rebuild.data.succeeded), Failed: $($rebuild.data.failed)" -ForegroundColor Green
}

# 4. Ask a question
Write-Host "`n=== Asking Question ===" -ForegroundColor Cyan
$askBody = @{ question = "What is machine learning?"; topK = 5 } | ConvertTo-Json
$answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $headers -Body $askBody
Write-Host "`nANSWER:" -ForegroundColor Green
Write-Host $answer.data.answer
Write-Host "`nConfidence: $([math]::Round($answer.data.confidence * 100, 2))%, Sources: $($answer.data.sources.Count), Time: $($answer.data.processingTime)ms" -ForegroundColor Gray
```

---

## Troubleshooting

### Error: "Please provide a question"
- Make sure your question is not empty
- Check the JSON formatting

### Error: "401 Unauthorized"
- Your token expired, run Step 2 again to get a new token

### Error: "No relevant information found"
- Make sure you ran Step 5 to generate embeddings
- Your question might not match any content in your knowledge base
- Try a different question related to your stored knowledge

### Low Confidence Score
- Means the system found some relevant content but isn't very confident
- Try rephrasing your question
- Add more related content to your knowledge base

---

## Notes

- **Token expires after a certain time** - if you get 401 errors, re-login (Step 2)
- **Embeddings generation (Step 5) only needs to run once** - unless you add new knowledge articles
- **For new knowledge articles** - embeddings are automatically generated in the background
- **Rate Limiting**: You can make 20 RAG requests per 15 minutes
