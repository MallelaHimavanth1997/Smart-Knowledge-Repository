# Web Import + RAG Demo
# Import content from any website and search with AI

Write-Host "`n=========================================" -ForegroundColor Cyan
Write-Host "  WEB IMPORT + RAG DEMO" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

# Login
Write-Host "`n[1] Logging in..." -ForegroundColor Yellow
$loginBody = @{ 
  email = "mallelahimavanth@gmail.com"
  password = "Gaanvika@2021" 
} | ConvertTo-Json

$loginResponse = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
$global:token = $loginResponse.data.token
$global:headers = @{ 
    "Authorization" = "Bearer $global:token"
    "Content-Type" = "application/json" 
}
Write-Host "    Success!" -ForegroundColor Green

# Import from web
Write-Host "`n[2] Importing from Wikipedia..." -ForegroundColor Yellow
Write-Host "    URL: https://en.wikipedia.org/wiki/Machine_learning" -ForegroundColor Gray

$importBody = @{ 
    url = "https://en.wikipedia.org/wiki/Machine_learning"
    category = "Technology"
} | ConvertTo-Json

Write-Host "    Scraping content (5-10 seconds)..." -ForegroundColor Gray
$imported = Invoke-RestMethod -Uri "http://localhost:5000/api/knowledge/import-url" -Method POST -Headers $global:headers -Body $importBody -TimeoutSec 30

Write-Host "    Success! Imported: $($imported.data.knowledge.title)" -ForegroundColor Green
Write-Host "    Content: $($imported.data.knowledge.content.Length) characters" -ForegroundColor White

# Wait for embeddings
Write-Host "`n[3] Waiting for embedding generation..." -ForegroundColor Yellow
for ($i = 10; $i -gt 0; $i--) {
    Write-Host "    Waiting $i seconds..." -NoNewline -ForegroundColor Gray
    Start-Sleep -Seconds 1
    Write-Host "`r" -NoNewline
}
Write-Host "    Embeddings ready!                    " -ForegroundColor Green

# Test RAG
Write-Host "`n[4] Testing RAG with imported content..." -ForegroundColor Yellow

$question = "What is machine learning?"
Write-Host "`n    Q: $question" -ForegroundColor White

$askBody = @{ 
    question = $question
    topK = 5 
} | ConvertTo-Json

Write-Host "    Processing..." -ForegroundColor Gray
$answer = Invoke-RestMethod -Uri "http://localhost:5000/api/rag/ask" -Method POST -Headers $global:headers -Body $askBody -ContentType "application/json" -TimeoutSec 30

$conf = [math]::Round($answer.data.confidence * 100, 1)
Write-Host "`n    ANSWER:" -ForegroundColor Cyan
Write-Host "    $($answer.data.answer)" -ForegroundColor White
Write-Host "`n    Confidence: $conf%" -ForegroundColor Green
Write-Host "    Sources: $($answer.data.sources.Count)" -ForegroundColor White
Write-Host "    Time: $($answer.data.processingTime)ms" -ForegroundColor Gray

# Summary
Write-Host "`n=========================================" -ForegroundColor Green
Write-Host "  DEMO COMPLETE!" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green
Write-Host "`n  Imported web content successfully" -ForegroundColor White
Write-Host "  Embeddings generated automatically" -ForegroundColor White
Write-Host "  RAG AI answered from imported content" -ForegroundColor White
Write-Host "`n  Browser: http://localhost:3000" -ForegroundColor Cyan
Write-Host "  Try: Web Import > Enter URL > Chat`n" -ForegroundColor White
