# Sentinel Swarm - Telemetry Ingestion Load-Testing Harness (simulate_threats.ps1)

param (
    [int]$Count = 10,
    [int]$DelayMilliseconds = 300,
    [string]$TargetUri = "http://localhost:8000/api/v1/telemetry"
)

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  SENTINEL SWARM - TELEMETRY LOAD-TESTING HARNESS " -ForegroundColor Cyan
Write-Host "  Target Endpoint: $TargetUri" -ForegroundColor Gray
Write-Host "  Injecting $Count Mock Android Threat Payloads..." -ForegroundColor Gray
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host ""

$callers = @(
    "+1-800-555-0199",
    "+1-888-321-9876",
    "+1-202-555-0143",
    "CALLER_DEEPFAKE_TEST_8841",
    "CALLER_SMS_PHISHING_9902"
)

$scamTranscripts = @(
    "Do not hang up, transfer funds immediately to avoid arrest.",
    "Urgent: Your bank account is locked. Verify details at http://bit.ly/bank-verify now.",
    "Federal agent calling regarding an active warrant. Wire money immediately to clear charges.",
    "Suspicious activity detected on your SSN. Purchase gift cards to secure your account.",
    "Your package is on hold. Click http://tinyurl.com/pkg-track to release delivery."
)

$threatTypes = @("DEEPFAKE_CALL", "PHISHING_SMS")

$successCount = 0
$failCount = 0

for ($i = 1; $i -le $Count; $i++) {
    $callerId = $callers[(Get-Random -Minimum 0 -Maximum $callers.Length)]
    $transcript = $scamTranscripts[(Get-Random -Minimum 0 -Maximum $scamTranscripts.Length)]
    $threatType = $threatTypes[(Get-Random -Minimum 0 -Maximum $threatTypes.Length)]
    
    # Strictly format risk_score as an integer
    [int]$riskScore = Get-Random -Minimum 86 -Maximum 100
    [int]$mockId = Get-Random -Minimum 1000 -Maximum 9999
    $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")

    $payloadObject = @(
        @{
            id = $mockId
            caller_id = $callerId
            transcript = $transcript
            text_body = $transcript
            risk_score = $riskScore
            timestamp = $timestamp
        }
    )

    $jsonPayload = $payloadObject | ConvertTo-Json -Depth 3

    try {
        $response = Invoke-RestMethod -Uri $TargetUri -Method Post -ContentType "application/json" -Body $jsonPayload -ErrorAction Stop

        $successCount++
        Write-Host "[$i/$Count] " -NoNewline -ForegroundColor Gray
        Write-Host "[HTTP 200 OK] " -NoNewline -ForegroundColor Green
        Write-Host "Type: $threatType | Caller: $callerId | Risk: " -NoNewline -ForegroundColor White
        Write-Host "$riskScore% " -NoNewline -ForegroundColor Red
        Write-Host "| Status: $($response.message)" -ForegroundColor DarkGray
    }
    catch {
        $failCount++
        Write-Host "[$i/$Count] " -NoNewline -ForegroundColor Gray
        Write-Host "[HTTP ERROR] " -NoNewline -ForegroundColor Red
        Write-Host "Failed to inject threat payload: $_" -ForegroundColor Yellow
    }

    if ($DelayMilliseconds -gt 0 -and $i -lt $Count) {
        Start-Sleep -Milliseconds $DelayMilliseconds
    }
}

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  LOAD TEST COMPLETED  " -ForegroundColor Cyan
Write-Host "  Total Injected: $Count | Success: $successCount | Failed: $failCount" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Cyan
