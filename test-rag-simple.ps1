# RAG System Simple Test Script

Write-Host "RAG System Test Suite" -ForegroundColor Cyan
Write-Host "=====================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:5000/api"

# Test 1: Health Check
Write-Host "Test 1: Health Check..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$baseUrl/health" -Method GET
    if ($health.success) {
        Write-Host "[PASS] Server is healthy" -ForegroundColor Green
    }
} catch {
    Write-Host "[FAIL] Health check failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 2: Login
Write-Host "Test 2: Authentication..." -ForegroundColor Yellow
$email = Read-Host "Email"
$password = Read-Host "Password" -AsSecureString
$passwordPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($password))

$loginBody = @{
    email = $email
    password = $passwordPlain
} | ConvertTo-Json

try {
    $loginResponse = Invoke-RestMethod -Uri "$baseUrl/auth/login" -Method POST -Body $loginBody -ContentType "application/json"
    if ($loginResponse.success) {
        $token = $loginResponse.data.token
        Write-Host "[PASS] Login successful" -ForegroundColor Green
        if ($token) {
            Write-Host "Token retrieved successfully" -ForegroundColor Gray
        }
    }
} catch {
    Write-Host "[FAIL] Login failed: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host "Details: $($_.ErrorDetails.Message)" -ForegroundColor Red
    }
    exit 1
}
Write-Host ""

$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "application/json"
}

# Test 3: Embeddings Stats
Write-Host "Test 3: Check Embeddings Statistics..." -ForegroundColor Yellow
try {
    $embStats = Invoke-RestMethod -Uri "$baseUrl/rag/embeddings/stats" -Method GET -Headers $headers
    if ($embStats.success) {
        Write-Host "[PASS] Embeddings stats retrieved" -ForegroundColor Green
        Write-Host "  Total documents: $($embStats.data.total)" -ForegroundColor Gray
        Write-Host "  With embeddings: $($embStats.data.withEmbeddings)" -ForegroundColor Gray
        Write-Host "  Without embeddings: $($embStats.data.withoutEmbeddings)" -ForegroundColor Gray
        Write-Host "  Coverage: $($embStats.data.percentageComplete)%" -ForegroundColor Gray
        
        if ($embStats.data.withoutEmbeddings -gt 0) {
            Write-Host ""
            Write-Host "WARNING: Some documents missing embeddings" -ForegroundColor Yellow
            $rebuild = Read-Host "Generate embeddings now? (y/n)"
            
            if ($rebuild -eq "y" -or $rebuild -eq "Y") {
                Write-Host "Generating embeddings... (this may take a while)" -ForegroundColor Gray
                
                $rebuildBody = @{
                    batchSize = 5
                } | ConvertTo-Json
                
                try {
                    $rebuildResponse = Invoke-RestMethod -Uri "$baseUrl/rag/rebuild-embeddings" -Method POST -Headers $headers -Body $rebuildBody
                    if ($rebuildResponse.success) {
                        Write-Host "[PASS] Embeddings generated" -ForegroundColor Green
                        Write-Host "  Processed: $($rebuildResponse.data.processed)" -ForegroundColor Gray
                        Write-Host "  Succeeded: $($rebuildResponse.data.succeeded)" -ForegroundColor Gray
                        Write-Host "  Failed: $($rebuildResponse.data.failed)" -ForegroundColor Gray
                    }
                } catch {
                    Write-Host "[FAIL] Embeddings generation failed: $($_.Exception.Message)" -ForegroundColor Red
                }
            }
        }
    }
} catch {
    Write-Host "[FAIL] Failed to get embeddings stats: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 4: RAG Stats
Write-Host "Test 4: Get RAG System Statistics..." -ForegroundColor Yellow
try {
    $ragStats = Invoke-RestMethod -Uri "$baseUrl/rag/stats" -Method GET -Headers $headers
    if ($ragStats.success) {
        Write-Host "[PASS] RAG stats retrieved" -ForegroundColor Green
        Write-Host "  Embedding Model: $($ragStats.data.models.embedding)" -ForegroundColor Gray
        Write-Host "  LLM Model: $($ragStats.data.models.llm)" -ForegroundColor Gray
        Write-Host "  Top-K: $($ragStats.data.config.topK)" -ForegroundColor Gray
        Write-Host "  Min Similarity: $($ragStats.data.config.minSimilarityScore)" -ForegroundColor Gray
    }
} catch {
    Write-Host "[FAIL] Failed to get RAG stats: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 5: Ask Question
Write-Host "Test 5: Ask Question (RAG Pipeline)..." -ForegroundColor Yellow
Write-Host ""

$sampleQuestions = @(
    "What is machine learning?",
    "Explain neural networks",
    "What are the main programming paradigms?",
    "Tell me about data structures"
)

Write-Host "Sample questions:" -ForegroundColor Cyan
for ($i = 0; $i -lt $sampleQuestions.Count; $i++) {
    Write-Host "  $($i + 1). $($sampleQuestions[$i])" -ForegroundColor Gray
}
Write-Host "  5. Enter custom question" -ForegroundColor Gray
Write-Host ""

$choice = Read-Host "Select (1-5)"

$question = ""
if ($choice -eq "5") {
    $question = Read-Host "Enter your question"
} elseif ([int]$choice -ge 1 -and [int]$choice -le 4) {
    $question = $sampleQuestions[[int]$choice - 1]
} else {
    $question = $sampleQuestions[0]
}

Write-Host ""
Write-Host "Question: $question" -ForegroundColor Cyan
Write-Host "Processing... (may take 5-15 seconds)" -ForegroundColor Gray

$askBody = @{
    question = $question
    topK = 5
} | ConvertTo-Json

try {
    $askResponse = Invoke-RestMethod -Uri "$baseUrl/rag/ask" -Method POST -Headers $headers -Body $askBody
    if ($askResponse.success) {
        Write-Host ""
        Write-Host "[PASS] Answer generated successfully" -ForegroundColor Green
        Write-Host ""
        Write-Host "=====================================" -ForegroundColor Cyan
        Write-Host "ANSWER:" -ForegroundColor Cyan
        Write-Host "=====================================" -ForegroundColor Cyan
        Write-Host $askResponse.data.answer -ForegroundColor White
        Write-Host ""
        Write-Host "=====================================" -ForegroundColor Cyan
        Write-Host "METADATA:" -ForegroundColor Cyan
        Write-Host "=====================================" -ForegroundColor Cyan
        $confidencePercent = [math]::Round($askResponse.data.confidence * 100, 2)
        Write-Host "Confidence: $confidencePercent%" -ForegroundColor $(if ($askResponse.data.confidence -gt 0.7) { "Green" } elseif ($askResponse.data.confidence -gt 0.4) { "Yellow" } else { "Red" })
        Write-Host "Processing Time: $($askResponse.data.processingTime)ms" -ForegroundColor Gray
        Write-Host "Sources Used: $($askResponse.data.sources.Count)" -ForegroundColor Gray
        Write-Host ""
        
        if ($askResponse.data.sources.Count -gt 0) {
            Write-Host "=====================================" -ForegroundColor Cyan
            Write-Host "SOURCES:" -ForegroundColor Cyan
            Write-Host "=====================================" -ForegroundColor Cyan
            foreach ($source in $askResponse.data.sources) {
                Write-Host ""
                Write-Host "Title: $($source.title)" -ForegroundColor Yellow
                Write-Host "Category: $($source.category)" -ForegroundColor Gray
                $scorePercent = [math]::Round($source.score * 100, 2)
                Write-Host "Similarity: $scorePercent%" -ForegroundColor Gray
                Write-Host "ID: $($source.id)" -ForegroundColor DarkGray
            }
        }
    }
} catch {
    Write-Host "[FAIL] Failed to get answer: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host "Details: $($_.ErrorDetails.Message)" -ForegroundColor Red
    }
}
Write-Host ""

# Continue asking questions
$continue = Read-Host "Ask another question? (y/n)"
while ($continue -eq "y" -or $continue -eq "Y") {
    Write-Host ""
    $newQuestion = Read-Host "Enter your question"
    
    Write-Host ""
    Write-Host "Question: $newQuestion" -ForegroundColor Cyan
    Write-Host "Processing..." -ForegroundColor Gray
    
    $askBody = @{
        question = $newQuestion
        topK = 5
    } | ConvertTo-Json
    
    try {
        $askResponse = Invoke-RestMethod -Uri "$baseUrl/rag/ask" -Method POST -Headers $headers -Body $askBody
        if ($askResponse.success) {
            Write-Host ""
            Write-Host "=====================================" -ForegroundColor Cyan
            Write-Host "ANSWER:" -ForegroundColor Cyan
            Write-Host "=====================================" -ForegroundColor Cyan
            Write-Host $askResponse.data.answer -ForegroundColor White
            Write-Host ""
            $confidencePercent = [math]::Round($askResponse.data.confidence * 100, 2)
            Write-Host "Confidence: $confidencePercent%" -ForegroundColor $(if ($askResponse.data.confidence -gt 0.7) { "Green" } elseif ($askResponse.data.confidence -gt 0.4) { "Yellow" } else { "Red" })
            Write-Host "Sources: $($askResponse.data.sources.Count)" -ForegroundColor Gray
            Write-Host ""
        }
    } catch {
        Write-Host "[FAIL] Failed to get answer: $($_.Exception.Message)" -ForegroundColor Red
    }
    
    $continue = Read-Host "Ask another question? (y/n)"
}

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "Test Suite Completed!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
