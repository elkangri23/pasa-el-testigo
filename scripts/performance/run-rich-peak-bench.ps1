param(
  [int]$AccountCount = 100,
  [int]$BaselineSeconds = 20,
  [int]$RampSeconds = 120,
  [int]$PeakRate = 30,
  [int]$PeakSeconds = 180,
  [int]$RecoverySeconds = 120,
  [int]$WarmupSeconds = 120,
  [int]$HandoffsPerAccount = 15,
  [switch]$ThroughEdge,
  [switch]$VerifyWaitAttribution,
  [string]$ArtifactTag = '',
  [string]$EnvironmentFile = (Join-Path $env:TEMP 'pasa-t32-audit.env')
)

$ErrorActionPreference = 'Stop'
if ($AccountCount -lt 1 -or $BaselineSeconds -lt 20 -or $BaselineSeconds % 2 -ne 0 -or $RampSeconds -lt 6 -or $RampSeconds % 6 -ne 0 -or $PeakRate -lt 11 -or $PeakSeconds -lt 1 -or $RecoverySeconds -lt 1 -or $WarmupSeconds -lt 0 -or $HandoffsPerAccount -lt 10) {
  throw 'Parámetros de perfil completo/pico no válidos.'
}
if (-not (Test-Path -LiteralPath $EnvironmentFile -PathType Leaf)) { throw 'No se encontró el archivo sintético de variables Compose.' }
if ($ArtifactTag -and $ArtifactTag -notmatch '^[a-z0-9-]{1,32}$') { throw 'ArtifactTag solo admite letras minúsculas, números y guiones (1–32 caracteres).' }

$workspace = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$override = Join-Path $env:TEMP 'pasa-t32-compose.override.yaml'
if (-not (Test-Path -LiteralPath $override -PathType Leaf)) { throw 'No se encontró el override temporal del ensayo aislado.' }
$compose = @('--env-file', $EnvironmentFile, '-f', (Join-Path $workspace 'compose.example.yaml'), '-f', $override, '-f', (Join-Path $workspace 'compose.audit.example.yaml'))
$services = @('db', 'mailpit', 'api')
$resourceContainers = @('pasa-t32-bench-api-1', 'pasa-t32-bench-db-1')
if ($ThroughEdge) {
  $compose += @('-f', (Join-Path $workspace 'compose.performance-limited.example.yaml'))
  $env:EDGE_PORT = '3304'
  $services += 'edge'
  $resourceContainers += 'pasa-t32-bench-edge-1'
}
$compose += @('-p', 'pasa-t32-bench')
$apiUrl = 'http://127.0.0.1:3303/api/v1/health/ready'
$probeSql = 'SELECT application_name, CASE WHEN state = ''active'' THEN COALESCE(substring(query FROM ''/\*t32:([A-Za-z0-9_.@-]+)\*/''), ''sin_atribucion'') ELSE ''no_aplica'' END, state, wait_event_type, wait_event, count(*), COALESCE(max(extract(epoch FROM clock_timestamp() - xact_start)),0), COALESCE(max(extract(epoch FROM clock_timestamp() - query_start)) FILTER (WHERE state = ''active''),0) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() GROUP BY application_name,CASE WHEN state = ''active'' THEN COALESCE(substring(query FROM ''/\*t32:([A-Za-z0-9_.@-]+)\*/''), ''sin_atribucion'') ELSE ''no_aplica'' END,state,wait_event_type,wait_event'
$probeCommand = 'psql -XAt -F "," -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "' + $probeSql + '"'
$stdoutPath = Join-Path $env:TEMP 'pasa-t32-rich-peak.log'
$stderrPath = Join-Path $env:TEMP 'pasa-t32-rich-peak.err'
$profileTag = if ($ArtifactTag) { $ArtifactTag } elseif ($ThroughEdge) { 'edge-limitado' } else { 'rich-peak' }
$resourcePath = Join-Path $workspace "docs/evidencia/t32/recursos-auth-$profileTag.csv"
$activityPath = Join-Path $workspace "docs/evidencia/t32/esperas-db-$profileTag.csv"
$attributionPath = Join-Path $workspace "docs/evidencia/t32/db-query-attribution-$profileTag.json"
$rawPath = Join-Path $workspace "docs/evidencia/t32/pico-fullflow-$profileTag.ndjson"
$waitProbePath = Join-Path $workspace "docs/evidencia/t32/db-wait-attribution-probe-$profileTag.json"
$process = $null

try {
  $env:PERF_FULL_FLOW = '1'
  $env:PERF_ACCOUNT_COUNT = [string]$AccountCount
  $env:PERF_CARDS_PER_ACCOUNT = [string]($HandoffsPerAccount * 2)
  $env:PERF_HANDOFFS_PER_ACCOUNT = [string]$HandoffsPerAccount
  $env:PERF_RUN_COUNT = '1'
  $env:PERF_DURATION_SECONDS = [string]$BaselineSeconds
  $env:PERF_WARMUP_SECONDS = [string]$WarmupSeconds
  $env:PERF_RATE_PER_SECOND = '10'
  $env:PERF_MAX_CONCURRENCY = '50'
  $env:PERF_PEAK_RAMP_SECONDS = [string]$RampSeconds
  $env:PERF_PEAK_RATE_PER_SECOND = [string]$PeakRate
  $env:PERF_PEAK_DURATION_SECONDS = [string]$PeakSeconds
  $env:PERF_RECOVERY_SECONDS = [string]$RecoverySeconds
  if ($ThroughEdge) {
    $env:PERF_BASE_URL = 'http://127.0.0.1:3304/api/v1'
    $env:PERF_SETUP_BASE_URL = 'http://127.0.0.1:3303/api/v1'
  }

  docker compose @compose down -v | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo retirar el stack aislado anterior.' }
  docker compose @compose up -d --build @services
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar el stack aislado.' }
  $ready = $false
  for ($i = 0; $i -lt 90; $i++) {
    try { if ((Invoke-WebRequest -Uri $apiUrl -TimeoutSec 2).StatusCode -eq 200) { $ready = $true; break } } catch {}
    Start-Sleep -Seconds 2
  }
  if (-not $ready) { docker compose @compose logs --tail 80 api; throw 'La API del stack aislado no quedó lista.' }
  if ($ThroughEdge) {
    $edgeReady = $false
    for ($i = 0; $i -lt 30; $i++) {
      try { if ((Invoke-WebRequest -Uri 'http://127.0.0.1:3304/api/v1/accounts/google/availability' -TimeoutSec 2).StatusCode -eq 200) { $edgeReady = $true; break } } catch {}
      Start-Sleep -Seconds 2
    }
    if (-not $edgeReady) { docker compose @compose logs --tail 80 edge; throw 'El proxy Nginx del ensayo aislado no quedó listo.' }
  }
  if ($VerifyWaitAttribution) {
    $probeOutput = docker compose @compose exec -T api node scripts/performance/verify-db-wait-attribution.mjs
    if ($LASTEXITCODE -ne 0) { $probeOutput; throw 'La sonda local no pudo asociar la espera PostgreSQL con la operación controlada.' }
    $probeLine = $probeOutput | Where-Object { $_.StartsWith('{"kind":"database-wait-attribution-probe"') } | Select-Object -Last 1
    if (-not $probeLine) { $probeOutput; throw 'La sonda local no emitió su resultado agregado.' }
    $probeResult = $probeLine | ConvertFrom-Json
    if (-not ($probeResult.waitEvents | Where-Object { $_.operation -eq 'T32WaitProbe.run@controlled' -and $_.waitEventType -eq 'Timeout' -and $_.waitEvent -eq 'PgSleep' })) {
      throw 'La etiqueta de operación no coincidió con el evento Timeout/PgSleep esperado.'
    }
    Set-Content -LiteralPath $waitProbePath -Value ($probeResult | ConvertTo-Json -Depth 5) -Encoding utf8NoBOM
  }

  Set-Content -LiteralPath $resourcePath -Value 'timestamp_utc,container,cpu,memory' -Encoding utf8NoBOM
  Set-Content -LiteralPath $activityPath -Value 'timestamp_utc,application_name,operation,state,wait_event_type,wait_event,connections,max_xact_age_seconds,max_query_age_seconds' -Encoding utf8NoBOM
  $process = Start-Process -FilePath 'node' -ArgumentList @('scripts/performance/user-flow-bench.mjs') -WorkingDirectory $workspace -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
  $lastProgress = [DateTime]::UtcNow
  while (-not $process.HasExited) {
    $sampleTime = [DateTime]::UtcNow.ToString('o')
    $resourceSamples = docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' @resourceContainers 2>$null
    foreach ($line in $resourceSamples) { Add-Content -LiteralPath $resourcePath -Value "$sampleTime,$line" -Encoding utf8NoBOM }
    $databaseSamples = docker exec pasa-t32-bench-db-1 sh -c $probeCommand 2>$null
    foreach ($line in $databaseSamples) { Add-Content -LiteralPath $activityPath -Value "$sampleTime,$line" -Encoding utf8NoBOM }
    $process.Refresh()
    if (-not $process.HasExited -and ([DateTime]::UtcNow - $lastProgress).TotalSeconds -ge 60) {
      Write-Output 'Perfil completo de pico en marcha; recursos y esperas DB muestreados cada seis segundos.'
      $lastProgress = [DateTime]::UtcNow
    }
    Start-Sleep -Seconds 6
  }
  $process.WaitForExit()
  if ($process.ExitCode -ne 0) { Get-Content -LiteralPath $stderrPath; Get-Content -LiteralPath $stdoutPath; throw "El perfil completo de pico terminó con código $($process.ExitCode)." }

  $lines = @(Get-Content -LiteralPath $stdoutPath | Where-Object { $_.StartsWith('{"runNumber"') })
  if ($lines.Count -lt 3) { Get-Content -LiteralPath $stdoutPath; throw 'No se encontraron fases de pico completas en la salida del generador.' }
  Set-Content -LiteralPath $rawPath -Value $lines -Encoding utf8NoBOM
  $phaseResults = @($lines | ForEach-Object { $_ | ConvertFrom-Json })
  $peakPhases = @($phaseResults | Where-Object { $_.runNumber -like 'pico-*' })
  if ($peakPhases.Count -ne ($RampSeconds / 6 + 2)) { throw "Se esperaban $($RampSeconds / 6 + 2) fases de rampa/pico/recuperación y se encontraron $($peakPhases.Count)." }
  foreach ($result in $phaseResults) {
    $expectedTotal = $result.plannedSeconds * $result.plannedRatePerSecond
    if ($result.observed.completed -ne $expectedTotal -or $result.observed.missedStarts -ne 0 -or (($result.operations | Measure-Object -Property errors -Sum).Sum -ne 0)) {
      $failedRoutes = @($result.operations | Where-Object { $_.errors -gt 0 } | ForEach-Object { "$($_.route):$($_.failures | ConvertTo-Json -Compress)" }) -join '; '
      throw "La fase $($result.runNumber) no cumplió volumen, errores e inicios esperados. Fallos: $failedRoutes"
    }
  }
  docker compose @compose stop api | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo detener la API para recoger las métricas de atribución.' }
  $attributionLine = docker compose @compose logs --no-color --no-log-prefix api | Where-Object { $_.Contains('"kind":"database-query-attribution"') } | Select-Object -Last 1
  if (-not $attributionLine) { throw 'La API no emitió el resumen de atribución DB al cerrar.' }
  $attribution = $attributionLine | ConvertFrom-Json
  if ($attribution.kind -ne 'database-query-attribution' -or -not $attribution.operations) { throw 'El resumen de atribución DB no tiene el formato esperado.' }
  if ($VerifyWaitAttribution) {
    $attribution.operations = @($attribution.operations | Where-Object { $_.operation -ne 'T32WaitProbe.run@controlled' })
  }
  Set-Content -LiteralPath $attributionPath -Value ($attribution | ConvertTo-Json -Depth 6) -Encoding utf8NoBOM
  Write-Output "Perfil completo de pico completado: $($phaseResults.Count) fases, $($peakPhases.Count) de rampa/pico/recuperación, cero errores e inicios perdidos."
} finally {
  Remove-Item Env:PERF_FULL_FLOW, Env:PERF_ACCOUNT_COUNT, Env:PERF_CARDS_PER_ACCOUNT, Env:PERF_HANDOFFS_PER_ACCOUNT, Env:PERF_RUN_COUNT, Env:PERF_DURATION_SECONDS, Env:PERF_WARMUP_SECONDS, Env:PERF_RATE_PER_SECOND, Env:PERF_MAX_CONCURRENCY, Env:PERF_PEAK_RAMP_SECONDS, Env:PERF_PEAK_RATE_PER_SECOND, Env:PERF_PEAK_DURATION_SECONDS, Env:PERF_RECOVERY_SECONDS -ErrorAction SilentlyContinue
  Remove-Item Env:PERF_BASE_URL, Env:PERF_SETUP_BASE_URL, Env:EDGE_PORT -ErrorAction SilentlyContinue
  docker compose @compose down -v | Out-Null
}
