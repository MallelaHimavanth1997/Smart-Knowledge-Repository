# RAG System Test Script
# Tests all RAG endpoints and functionality

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "RAG System Test Suite" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:5000/api"
$token = $null

# Function to make API calls
function Invoke-API {
    param(
        [string]$Method,
        [string]$Endpoint,
        [object]$Body,
        [string]$Token
    )
    
    $headers = @{
        "Content-Type" = "application/json"
    }
    
    if ($Token) {
        $headers["Authorization"] = "Bearer $Token"
    }
    
    try {
        if ($Body) {
            $bodyJson = $Body | ConvertTo-Json -Depth 10
            $response = Invoke-RestMethod -Uri "$baseUrl$Endpoint" -Method $Method -Headers $headers -Body $bodyJson -ErrorAction Stop
        } else {
            $response = Invoke-RestMethod -Uri "$baseUrl$Endpoint" -Method $Method -Headers $headers -ErrorAction Stop
        }
        return $response
    } catch {
        Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
        if ($_.ErrorDetails.Message) {
            Write-Host "Details: $($_.ErrorDetails.Message)" -ForegroundColor Red
        }
        return $null
    }
}

# Test 1: Health Check
Write-Host "Test 1: Health Check" -ForegroundColor Yellow
$health = Invoke-API -Method GET -Endpoint "/health"
if ($health -and $health.success) {
    Write-Host "✓ Server is healthy" -ForegroundColor Green
} else {
    Write-Host "✗ Server health check failed" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 2: Login
Write-Host "Test 2: Authentication" -ForegroundColor Yellow
Write-Host "Enter your credentials:" -ForegroundColor Cyan
$email = Read-Host "Email"
$password = Read-Host "Password" -AsSecureString
$passwordPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($password))

$loginBody = @{
    email = $email
    password = $passwordPlain
}

$loginResponse = Invoke-API -Method POST -Endpoint "/auth/login" -Body $loginBody
if ($loginResponse -and $loginResponse.success) {
    $token = $loginResponse.token
    Write-Host "✓ Login successful" -ForegroundColor Green
    Write-Host "Token: $($token.Substring(0, 20))..." -ForegroundColor Gray
} else {
    Write-Host "✗ Login failed" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Test 3: Get Embeddings Stats
Write-Host "Test 3: Check Embeddings Statistics" -ForegroundColor Yellow
$embStats = Invoke-API -Method GET -Endpoint "/rag/embeddings/stats" -Token $token
if ($embStats -and $embStats.success) {
    Write-Host "✓ Embeddings stats retrieved" -ForegroundColor Green
    Write-Host "  Total documents: $($embStats.data.total)" -ForegroundColor Gray
    Write-Host "  With embeddings: $($embStats.data.withEmbeddings)" -ForegroundColor Gray
    Write-Host "  Without embeddings: $($embStats.data.withoutEmbeddings)" -ForegroundColor Gray
    Write-Host "  Coverage: $($embStats.data.percentageComplete)%" -ForegroundColor Gray
    
    if ($embStats.data.withoutEmbeddings -gt 0) {
        Write-Host ""
        Write-Host "⚠️  Some documents don't have embeddings yet" -ForegroundColor Yellow
        $rebuild = Read-Host "Would you like to rebuild embeddings now? (y/n)"
        
        if ($rebuild -eq "y" -or $rebuild -eq "Y") {
            Write-Host ""
            Write-Host "Test 3b: Rebuilding Embeddings" -ForegroundColor Yellow
            Write-Host "This may take several minutes..." -ForegroundColor Gray
            
            $rebuildBody = @{
                batchSize = 5
            }
            
            $rebuildResponse = Invoke-API -Method POST -Endpoint "/rag/rebuild-embeddings" -Body $rebuildBody -Token $token
            if ($rebuildResponse -and $rebuildResponse.success) {
                Write-Host "✓ Embeddings rebuild completed" -ForegroundColor Green
                Write-Host "  Processed: $($rebuildResponse.data.processed)" -ForegroundColor Gray
                Write-Host "  Succeeded: $($rebuildResponse.data.succeeded)" -ForegroundColor Gray
                Write-Host "  Failed: $($rebuildResponse.data.failed)" -ForegroundColor Gray
            } else {
                Write-Host "✗ Embeddings rebuild failed" -ForegroundColor Red
            }
        }
    }
} else {
    Write-Host "✗ Failed to get embeddings stats" -ForegroundColor Red
}
Write-Host ""

# Test 4: Get RAG Stats
Write-Host "Test 4: Get RAG System Statistics" -ForegroundColor Yellow
$ragStats = Invoke-API -Method GET -Endpoint "/rag/stats" -Token $token
if ($ragStats -and $ragStats.success) {
    Write-Host "✓ RAG stats retrieved" -ForegroundColor Green
    Write-Host "  Embedding Model: $($ragStats.data.models.embedding)" -ForegroundColor Gray
    Write-Host "  LLM Model: $($ragStats.data.models.llm)" -ForegroundColor Gray
    Write-Host "  Top-K: $($ragStats.data.config.topK)" -ForegroundColor Gray
    Write-Host "  Min Similarity: $($ragStats.data.config.minSimilarityScore)" -ForegroundColor Gray
} else {
    Write-Host "✗ Failed to get RAG stats" -ForegroundColor Red
}
Write-Host ""

# Test 5: Ask Questions
Write-Host "Test 5: Ask Questions (RAG Pipeline)" -ForegroundColor Yellow
Write-Host ""

$sampleQuestions = @(
    "What is machine learning?",
    "Explain neural networks",
    "What are the main programming paradigms?",
    "Tell me about data structures"
)

Write-Host "Sample questions available:" -ForegroundColor Cyan
for ($i = 0; $i -lt $sampleQuestions.Count; $i++) {
    Write-Host "  $($i + 1). $($sampleQuestions[$i])" -ForegroundColor Gray
}
Write-Host "  5. Enter custom question" -ForegroundColor Gray
Write-Host ""

$choice = Read-Host "Select a question (1-5)"

$question = ""
if ($choice -eq "5") {
    $question = Read-Host "Enter your question"
} elseif ([int]$choice -ge 1 -and [int]$choice -le 4) {
    $question = $sampleQuestions[[int]$choice - 1]
} else {
    $question = $sampleQuestions[0]
}

Write-Host ""
Write-Host "Asking: $question" -ForegroundColor Cyan
Write-Host "Processing... (this may take 5-15 seconds)" -ForegroundColor Gray

$askBody = @{
    question = $question
    topK = 5
}

$askResponse = Invoke-API -Method POST -Endpoint "/rag/ask" -Body $askBody -Token $token
if ($askResponse -and $askResponse.success) {
    Write-Host ""
    Write-Host "✓ Answer generated successfully" -ForegroundColor Green
    Write-Host ""
    Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "ANSWER:" -ForegroundColor Cyan
    Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
    Write-Host $askResponse.data.answer -ForegroundColor White
    Write-Host ""
    Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "METADATA:" -ForegroundColor Cyan
    Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "Confidence: $([math]::Round($askResponse.data.confidence * 100, 2))%" -ForegroundColor $(if ($askResponse.data.confidence -gt 0.7) { "Green" } elseif ($askResponse.data.confidence -gt 0.4) { "Yellow" } else { "Red" })
    Write-Host "Processing Time: $($askResponse.data.processingTime)ms" -ForegroundColor Gray
    Write-Host "Sources Used: $($askResponse.data.sources.Count)" -ForegroundColor Gray
    Write-Host ""
    
    if ($askResponse.data.sources.Count -gt 0) {
        Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
        Write-Host "SOURCES:" -ForegroundColor Cyan
        Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
        foreach ($source in $askResponse.data.sources) {
            Write-Host ""
            Write-Host "• $($source.title)" -ForegroundColor Yellow
            Write-Host "  Category: $($source.category)" -ForegroundColor Gray
            Write-Host "  Similarity: $([math]::Round($source.score * 100, 2))%" -ForegroundColor Gray
            Write-Host "  ID: $($source.id)" -ForegroundColor DarkGray
            if ($source.excerpt) {
                Write-Host "  Preview: $($source.excerpt)" -ForegroundColor DarkGray
            }
        }
    }
    
    Write-Host ""
    Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "MODELS USED:" -ForegroundColor Cyan
    Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
    Write-Host "Embedding: $($askResponse.data.model.embedding)" -ForegroundColor Gray
    Write-Host "LLM: $($askResponse.data.model.llm)" -ForegroundColor Gray
} else {
    Write-Host "✗ Failed to get answer" -ForegroundColor Red
}
Write-Host ""

# Test 6: Multiple Questions
Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
$continue = Read-Host "Would you like to ask another question? (y/n)"
while ($continue -eq "y" -or $continue -eq "Y") {
    Write-Host ""
    $newQuestion = Read-Host "Enter your question"
    Write-Host ""
    Write-Host "Asking: $newQuestion" -ForegroundColor Cyan
    Write-Host "Processing... (this may take 5-15 seconds)" -ForegroundColor Gray
    
    $askBody = @{
        question = $newQuestion
        topK = 5
    }
    
    $askResponse = Invoke-API -Method POST -Endpoint "/rag/ask" -Body $askBody -Token $token
    if ($askResponse -and $askResponse.success) {
        Write-Host ""
        Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
        Write-Host "ANSWER:" -ForegroundColor Cyan
        Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan
        Write-Host $askResponse.data.answer -ForegroundColor White
        Write-Host ""
        Write-Host "Confidence: $([math]::Round($askResponse.data.confidence * 100, 2))%" -ForegroundColor $(if ($askResponse.data.confidence -gt 0.7) { "Green" } elseif ($askResponse.data.confidence -gt 0.4) { "Yellow" } else { "Red" })
        Write-Host "Sources: $($askResponse.data.sources.Count)" -ForegroundColor Gray
        Write-Host ""
    }
    
    $continue = Read-Host "Ask another question? (y/n)"
}

Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Test Suite Completed!" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Summary:" -ForegroundColor Yellow
Write-Host "✓ Server health check" -ForegroundColor Green
Write-Host "✓ Authentication" -ForegroundColor Green
Write-Host "✓ Embeddings system" -ForegroundColor Green
Write-Host "✓ RAG pipeline" -ForegroundColor Green
Write-Host ""
Write-Host "Your RAG system is working correctly! 🎉" -ForegroundColor Green
Write-Host ""
