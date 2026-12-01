param(
  [int]$DurationSeconds = 130,
  [int]$RatePerSecond = 40,
  [ValidateRange(1,3)][int]$RunNumber = 1,
  [string]$EnvironmentFile = (Join-Path $env:TEMP 'pasa-t32-audit.env')
)

$ErrorActionPreference = 'Stop'
if ($DurationSeconds -lt 60 -or $RatePerSecond -lt 1) { throw 'Duración o tasa no válidas para el ciclo de retención.' }
if (-not (Test-Path -LiteralPath $EnvironmentFile -PathType Leaf)) { throw 'No se encontró el archivo sintético de variables Compose.' }
$workspace = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$override = Join-Path $env:TEMP 'pasa-t32-compose.override.yaml'
if (-not (Test-Path -LiteralPath $override -PathType Leaf)) { throw 'No se encontró el override temporal del ensayo aislado.' }
$cookiePath = Join-Path $env:TEMP 'pasa-t32-retention-owner.cookie'
$stdoutPath = Join-Path $env:TEMP 'pasa-t32-retention-bench.log'
$stderrPath = Join-Path $env:TEMP 'pasa-t32-retention-bench.err'
$runTag = 'r' + $RunNumber
$samplesPath = Join-Path $workspace "docs/evidencia/t32/recursos-retencion-exportacion-$runTag.csv"
$compose = @('--env-file', $EnvironmentFile, '-f', (Join-Path $workspace 'compose.example.yaml'), '-f', $override, '-p', 'pasa-t32-bench')
$readyUrl = 'http://127.0.0.1:3303/api/v1/health/ready'
$process = $null

function Invoke-BenchSql([string]$Sql) {
  $command = 'psql -XAt -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "' + $Sql + '"'
  $output = docker exec pasa-t32-bench-db-1 sh -c $command
  if ($LASTEXITCODE -ne 0) { throw 'Falló la consulta aislada de preparación o comprobación.' }
  return ($output | Select-Object -Last 1).Trim()
}

try {
  docker compose @compose down -v | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo retirar el stack aislado anterior.' }
  docker compose @compose up -d --build db mailpit api
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar el stack aislado.' }
  $ready = $false
  for ($i = 0; $i -lt 90; $i++) {
    try { if ((Invoke-WebRequest -Uri $readyUrl -TimeoutSec 2).StatusCode -eq 200) { $ready = $true; break } } catch {}
    Start-Sleep -Seconds 2
  }
  if (-not $ready) { docker compose @compose logs --tail 80 api; throw 'La API del stack aislado no quedó lista.' }

  $env:PERF_ACCOUNT_COUNT = '1'
  $env:PERF_CARDS_PER_ACCOUNT = '4'
  $env:PERF_HANDOFFS_PER_ACCOUNT = '1'
  $env:PERF_DURATION_SECONDS = '1'
  $env:PERF_RATE_PER_SECOND = '1'
  $env:PERF_RUN_COUNT = '1'
  $env:PERF_CAPTURE_OWNER_SESSION_PATH = $cookiePath
  node scripts/performance/user-flow-bench.mjs | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el fixture sintético del propietario.' }
  Remove-Item Env:PERF_ACCOUNT_COUNT, Env:PERF_CARDS_PER_ACCOUNT, Env:PERF_HANDOFFS_PER_ACCOUNT, Env:PERF_DURATION_SECONDS, Env:PERF_RATE_PER_SECOND, Env:PERF_RUN_COUNT, Env:PERF_CAPTURE_OWNER_SESSION_PATH -ErrorAction SilentlyContinue

  Set-Content -LiteralPath $samplesPath -Value 'timestamp_utc,api_cpu,api_memory,db_cpu,db_memory,expired_challenges,queued_photos' -Encoding utf8NoBOM
  $env:PERF_SESSION_FILE = $cookiePath
  $env:PERF_DURATION_SECONDS = [string]$DurationSeconds
  $env:PERF_RATE_PER_SECOND = [string]$RatePerSecond
  $env:PERF_MAX_CONCURRENCY = '40'
  $env:PERF_RUN_NUMBER = [string]$RunNumber
  $process = Start-Process -FilePath 'node' -ArgumentList @('scripts/performance/retention-concurrency-bench.mjs') -WorkingDirectory $workspace -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
  $readyLine = $null
  for ($i = 0; $i -lt 90 -and -not $process.HasExited; $i++) {
    $readyLine = Get-Content -LiteralPath $stdoutPath -ErrorAction SilentlyContinue | Where-Object { $_.StartsWith('{"kind":"ready"') } | Select-Object -First 1
    if ($readyLine) { break }
    Start-Sleep -Milliseconds 500
  }
  if (-not $readyLine) { if (Test-Path $stderrPath) { Get-Content -LiteralPath $stderrPath }; throw 'El generador no validó el fixture y las fotos antes de cargar.' }
  $readyData = $readyLine | ConvertFrom-Json
  if ($readyData.cardId -notmatch '^[0-9a-f-]{36}$' -or $readyData.photoId -notmatch '^[0-9a-f-]{36}$') { throw 'El fixture devolvió identificadores inválidos.' }

  $photoId = $readyData.photoId
  $cardId = $readyData.cardId
  $seedSql = "BEGIN; UPDATE card_photos SET photo_id = photo_id WHERE card_id = '$cardId'; DELETE FROM card_photos WHERE card_id = '$cardId'; INSERT INTO photo_purge_queue (photo_id) VALUES ('$photoId') ON CONFLICT (photo_id) DO NOTHING; INSERT INTO registration_challenges (id,email,code_digest,key_id,expires_at) SELECT gen_random_uuid(),'expired-' || gen_random_uuid() || '@example.invalid',repeat('a',64),'bench',clock_timestamp()-interval '1 day' FROM generate_series(1,500); COMMIT;"
  Invoke-BenchSql $seedSql | Out-Null
  $initialCount = [int](Invoke-BenchSql 'SELECT count(*) FROM registration_challenges WHERE email LIKE ''expired-%@example.invalid'';')
  if ($initialCount -ne 500) { throw "Se esperaba preparar 500 registros sintéticos vencidos; se encontraron $initialCount." }

  $deadline = [DateTime]::UtcNow.AddSeconds($DurationSeconds)
  $observedQueuedSample = $false
  $observedDrainedSample = $false
  while (-not $process.HasExited) {
    $stamp = [DateTime]::UtcNow.ToString('o')
    $stats = docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' pasa-t32-bench-api-1 pasa-t32-bench-db-1
    if ($LASTEXITCODE -ne 0) { throw 'No se pudieron leer los recursos del stack aislado.' }
    $counts = (Invoke-BenchSql "SELECT (SELECT count(*) FROM registration_challenges WHERE email LIKE 'expired-%@example.invalid') || ',' || (SELECT count(*) FROM photo_purge_queue WHERE photo_id = '$photoId');") -split ','
    if ([int]$counts[1] -eq 1) { $observedQueuedSample = $true }
    if ([int]$counts[0] -eq 0 -and [int]$counts[1] -eq 0) { $observedDrainedSample = $true }
    $api = $stats | Where-Object { $_.StartsWith('pasa-t32-bench-api-1,') } | Select-Object -First 1
    $db = $stats | Where-Object { $_.StartsWith('pasa-t32-bench-db-1,') } | Select-Object -First 1
    if ($api -and $db) {
      $apiParts = $api -split ','; $dbParts = $db -split ','
      Add-Content -LiteralPath $samplesPath -Value ('{0},{1},{2},{3},{4},{5},{6}' -f $stamp,$apiParts[1],$apiParts[2],$dbParts[1],$dbParts[2],$counts[0],$counts[1]) -Encoding utf8NoBOM
    }
    $process.Refresh()
    if (-not $process.HasExited -and [DateTime]::UtcNow -ge $deadline) { Start-Sleep -Seconds 1 }
    else { Start-Sleep -Seconds 5 }
  }
  $process.WaitForExit()
  if ($process.ExitCode -ne 0) { Get-Content -LiteralPath $stderrPath; throw "El generador acabó con código $($process.ExitCode)." }
  $resultLine = Get-Content -LiteralPath $stdoutPath | Where-Object { $_.StartsWith('{"kind":"retention-export-concurrency"') } | Select-Object -Last 1
  if (-not $resultLine) { throw 'No se encontró el agregado de la medición concurrente.' }
  $result = $resultLine | ConvertFrom-Json
  $remaining = [int](Invoke-BenchSql 'SELECT count(*) FROM registration_challenges WHERE email LIKE ''expired-%@example.invalid'';')
  $queued = [int](Invoke-BenchSql "SELECT count(*) FROM photo_purge_queue WHERE photo_id = '$photoId';")
  if ($remaining -ne 0 -or $queued -ne 0) { throw "La retención no terminó ambos trabajos: quedan $remaining registros y $queued fotos en cola." }
  if ($result.observed.missedStarts -ne 0 -or $result.observed.maximumInFlight -lt 2 -or (($result.operations | Measure-Object -Property errors -Sum).Sum -ne 0)) { throw 'La carga tuvo inicios perdidos, no alcanzó dos solicitudes simultáneas o devolvió errores inesperados.' }
  if (-not $observedQueuedSample -or -not $observedDrainedSample) { throw 'El muestreo no capturó ambos estados de la cola de purga.' }
  $expectedRoutes = @('GET /handoffs/summary','GET /cards','GET /exports/account.json','GET /exports/cards/:id.pdf','GET /exports/handoffs/:id.pdf','GET foto activa','GET foto retirada durante purga')
  foreach ($route in $expectedRoutes) {
    $operation = $result.operations | Where-Object route -eq $route | Select-Object -First 1
    if (-not $operation -or $operation.requests -lt 1) { throw "La operación $route no tuvo muestras." }
  }
  $orphan = $result.operations | Where-Object route -eq 'GET foto retirada durante purga'
  if (-not $orphan.statusCodes.'404') { throw 'No se observó la denegación 404 de la foto retirada.' }
  if ($result.runNumber -ne $RunNumber) { throw 'El número de repetición del resultado no coincide.' }
  Set-Content -LiteralPath (Join-Path $workspace "docs/evidencia/t32/retencion-exportacion-concurrencia-$runTag.ndjson") -Value $resultLine -Encoding utf8NoBOM
  Write-Output "Repetición $RunNumber completada: $($result.observed.completed) solicitudes; 500 registros vencidos eliminados; foto retirada procesada; 0 errores y 0 inicios perdidos."
  Write-Output "Resultados: docs/evidencia/t32/retencion-exportacion-concurrencia-$runTag.ndjson"
  Write-Output "Recursos: docs/evidencia/t32/recursos-retencion-exportacion-$runTag.csv"
} finally {
  Remove-Item Env:PERF_SESSION_FILE, Env:PERF_DURATION_SECONDS, Env:PERF_RATE_PER_SECOND, Env:PERF_MAX_CONCURRENCY, Env:PERF_RUN_NUMBER -ErrorAction SilentlyContinue
  Remove-Item Env:PERF_ACCOUNT_COUNT, Env:PERF_CARDS_PER_ACCOUNT, Env:PERF_HANDOFFS_PER_ACCOUNT, Env:PERF_RUN_COUNT, Env:PERF_CAPTURE_OWNER_SESSION_PATH -ErrorAction SilentlyContinue
  if ($process -and -not $process.HasExited) { Stop-Process -Id $process.Id -Force }
  Remove-Item -LiteralPath $cookiePath -ErrorAction SilentlyContinue
  docker compose @compose down -v | Out-Null
}
