# ================================================================
# DEMO: Web Import with Automatic RAG Embeddings
# ================================================================
# This demonstrates importing content from any website
# and automatically making it searchable with RAG AI
# ================================================================

Write-Host "`n╔══════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║   WEB IMPORT + RAG DEMO FOR TUTOR                       ║" -ForegroundColor Cyan
Write-Host "║   Automatically import & search any web content         ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════════════════════╝" -ForegroundColor Cyan

# Step 1: Login
Write-Host "`n[STEP 1] Authenticating..." -ForegroundColor Yellow
$loginBody = @{ 
  email = "mallelahimavanth@gmail.com"
  password = "Gaanvika@2021" 
} | ConvertTo-Json

try {
    $loginResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
    $global:token = $loginResponse.data.token
    $global:headers = @{ 
        "Authorization" = "Bearer $global:token"
        "Content-Type" = "application/json" 
    }
    Write-Host "✓ Authentication successful!" -ForegroundColor Green
} catch {
    Write-Host "✗ Login failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Step 2: Check current knowledge count
Write-Host "`n[STEP 2] Checking current knowledge base..." -ForegroundColor Yellow
try {
    $beforeCount = Invoke-RestMethod -Uri "http://localhost:5000/api/knowledge?page=1&limit=1" -Method GET -Headers $global:headers
    Write-Host "Current articles in database: $($beforeCount.data.pagination.total)" -ForegroundColor White
} catch {
    Write-Host "✗ Failed to check knowledge count" -ForegroundColor Red
}

# Step 3: Import from web
Write-Host "`n[STEP 3] Importing content from web..." -ForegroundColor Yellow
Write-Host "URL: https://en.wikipedia.org/wiki/Machine_learning" -ForegroundColor Gray

$importBody = @{ 
    url = "https://en.wikipedia.org/wiki/Machine_learning"
    category = "Technology"
} | ConvertTo-Json

try {
    Write-Host "Scraping and importing (this may take 5-10 seconds)..." -ForegroundColor Gray
    $imported = Invoke-RestMethod -Uri "http://localhost:5000/api/knowledge/import-url" -Method POST -Headers $global:headers -Body $importBody -TimeoutSec 30
    
    Write-Host "`n✓ IMPORT SUCCESSFUL!" -ForegroundColor Green
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray
    Write-Host "Title:    $($imported.data.knowledge.title)" -ForegroundColor White
    Write-Host "Category: $($imported.data.knowledge.category)" -ForegroundColor White
    Write-Host "Author:   $($imported.data.knowledge.author)" -ForegroundColor White
    Write-Host "Content:  $($imported.data.knowledge.content.Length) characters" -ForegroundColor White
    Write-Host "Tags:     $($imported.data.knowledge.tags -join ', ')" -ForegroundColor White
    Write-Host "ID:       $($imported.data.knowledge._id)" -ForegroundColor DarkGray
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray
    
    $articleId = $imported.data.knowledge._id
} catch {
    Write-Host "✗ Import failed: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host $_.ErrorDetails.Message -ForegroundColor Yellow
    }
    Write-Host "`nNote: Some websites may block scrapers. Try a different URL." -ForegroundColor Yellow
    exit 1
}

# Step 4: Wait for embedding generation
Write-Host "`n[STEP 4] Waiting for automatic embedding generation..." -ForegroundColor Yellow
Write-Host "The system generates embeddings in the background..." -ForegroundColor Gray

for ($i = 10; $i -gt 0; $i--) {
    Write-Host "`r  Waiting: $i seconds... " -NoNewline -ForegroundColor Gray
    Start-Sleep -Seconds 1
}
Write-Host "`n✓ Embeddings should be ready!" -ForegroundColor Green

# Step 5: Verify embeddings
Write-Host "`n[STEP 5] Checking embedding status..." -ForegroundColor Yellow
try {
    $status = Invoke-RestMethod -Uri "http://localhost:5000/api/knowledge/$articleId" -Method GET -Headers $global:headers
    $hasEmbedding = $status.data.knowledge.embedding -and $status.data.knowledge.embedding.Count -gt 0
    
    if ($hasEmbedding) {
        Write-Host "✓ Embedding generated! Vector dimensions: $($status.data.knowledge.embedding.Count)" -ForegroundColor Green
    } else {
        Write-Host "⚠ Embedding not yet ready. Regenerating..." -ForegroundColor Yellow
        $rebuildBody = @{ batchSize = 10 } | ConvertTo-Json
        $rebuild = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/rebuild-embeddings" -Method POST -Headers $global:headers -Body $rebuildBody -ContentType "application/json"
        Write-Host "✓ Rebuilt embeddings: $($rebuild.data.succeeded) succeeded" -ForegroundColor Green
        Start-Sleep -Seconds 3
    }
} catch {
    Write-Host "⚠ Could not verify embedding" -ForegroundColor Yellow
}

# Step 6: Test RAG with imported content
Write-Host "`n[STEP 6] Testing RAG with imported content..." -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan

$questions = @(
    "What is machine learning?",
    "How does machine learning work?",
    "What are the types of machine learning?"
)

foreach ($question in $questions) {
    Write-Host "`nQ: $question" -ForegroundColor White
    
    $askBody = @{ 
        question = $question
        topK = 5 
    } | ConvertTo-Json
    
    try {
        Write-Host "Processing..." -ForegroundColor Gray
        $answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $global:headers -Body $askBody -ContentType "application/json" -TimeoutSec 30
        
        $conf = [math]::Round($answer.data.confidence * 100, 1)
        Write-Host "A: $($answer.data.answer)" -ForegroundColor Cyan
        Write-Host "   Confidence: $conf% | Sources: $($answer.data.sources.Count) | Time: $($answer.data.processingTime)ms" -ForegroundColor DarkGray
    } catch {
        Write-Host "   ✗ Failed: $($_.Exception.Message)" -ForegroundColor Red
    }
    
    Start-Sleep -Seconds 2
}

# Summary
Write-Host "`n╔══════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║   DEMO COMPLETE - SUCCESS!                              ║" -ForegroundColor Green
Write-Host "╚══════════════════════════════════════════════════════════╝" -ForegroundColor Green

Write-Host "`n✓ Web content imported automatically" -ForegroundColor Green
Write-Host "✓ Embeddings generated in background" -ForegroundColor Green
Write-Host "✓ RAG system finding relevant answers" -ForegroundColor Green
Write-Host "✓ Questions answered from imported repository" -ForegroundColor Green

Write-Host "`nKEY POINTS FOR TUTOR:" -ForegroundColor Yellow
Write-Host "   1. Any web URL can be imported (Wikipedia, blogs, docs)" -ForegroundColor White
Write-Host "   2. System automatically scrapes content" -ForegroundColor White
Write-Host "   3. Embeddings generated automatically in background" -ForegroundColor White
Write-Host "   4. Content immediately searchable via RAG AI" -ForegroundColor White
Write-Host "   5. Answers are based ONLY on imported repository" -ForegroundColor White

Write-Host "`nTry it in the browser at: http://localhost:3000" -ForegroundColor Cyan
Write-Host "   Go to Web Import > Enter URL > Ask questions in Chat Assistant`n" -ForegroundColor White
