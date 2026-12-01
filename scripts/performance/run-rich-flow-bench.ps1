param(
  [int]$Repetitions = 3,
  [string]$EnvironmentFile = (Join-Path $env:TEMP 'pasa-t32-audit.env')
)

$ErrorActionPreference = 'Stop'
if ($Repetitions -lt 1) { throw 'Repetitions debe ser al menos 1.' }
if (-not (Test-Path -LiteralPath $EnvironmentFile -PathType Leaf)) { throw 'No se encontró el archivo sintético de variables Compose.' }

$workspace = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$override = Join-Path $env:TEMP 'pasa-t32-compose.override.yaml'
if (-not (Test-Path -LiteralPath $override -PathType Leaf)) { throw 'No se encontró el override temporal del ensayo aislado.' }
$compose = @('--env-file', $EnvironmentFile, '-f', (Join-Path $workspace 'compose.example.yaml'), '-f', $override, '-p', 'pasa-t32-bench')
$probeSql = 'SELECT application_name, state, wait_event_type, wait_event, count(*), COALESCE(max(extract(epoch FROM clock_timestamp() - xact_start)),0), COALESCE(max(extract(epoch FROM clock_timestamp() - query_start)) FILTER (WHERE state = ''active''),0) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() GROUP BY application_name,state,wait_event_type,wait_event'
$probeCommand = 'psql -XAt -F "," -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "' + $probeSql + '"'
$apiUrl = 'http://127.0.0.1:3303/api/v1/health/ready'

try {
  $env:PERF_FULL_FLOW = '1'
  $env:PERF_ACCOUNT_COUNT = '100'
  $env:PERF_CARDS_PER_ACCOUNT = '10'
  $env:PERF_HANDOFFS_PER_ACCOUNT = '5'
  $env:PERF_RUN_COUNT = '1'
  $env:PERF_DURATION_SECONDS = '600'
  $env:PERF_WARMUP_SECONDS = '120'
  $env:PERF_RATE_PER_SECOND = '10'
  $env:PERF_MAX_CONCURRENCY = '50'

  for ($run = 1; $run -le $Repetitions; $run++) {
    Write-Output "Preparando repetición rica $run/$Repetitions con volumen nuevo."
    docker compose @compose down -v | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo retirar el stack aislado anterior.' }
    docker compose @compose up -d db mailpit api
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar el stack aislado.' }

    $ready = $false
    for ($i = 0; $i -lt 90; $i++) {
      try {
        $response = Invoke-WebRequest -Uri $apiUrl -TimeoutSec 2
        if ($response.StatusCode -eq 200) { $ready = $true; break }
      } catch {}
      Start-Sleep -Seconds 2
    }
    if (-not $ready) { docker compose @compose logs --tail 80 api; throw 'La API del stack aislado no quedó lista.' }

    $tag = 'r' + $run
    $stdoutPath = Join-Path $env:TEMP "pasa-t32-richflow-$tag.log"
    $stderrPath = Join-Path $env:TEMP "pasa-t32-richflow-$tag.err"
    $resourcePath = Join-Path $workspace "docs/evidencia/t32/recursos-auth-rich-$tag.csv"
    $activityPath = Join-Path $workspace "docs/evidencia/t32/esperas-db-rich-$tag.csv"
    Set-Content -LiteralPath $resourcePath -Value 'timestamp_utc,container,cpu,memory' -Encoding utf8NoBOM
    Set-Content -LiteralPath $activityPath -Value 'timestamp_utc,application_name,state,wait_event_type,wait_event,connections,max_xact_age_seconds,max_query_age_seconds' -Encoding utf8NoBOM

    $process = Start-Process -FilePath 'node' -ArgumentList @('scripts/performance/user-flow-bench.mjs') -WorkingDirectory $workspace -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
    $lastProgress = [DateTime]::UtcNow
    while (-not $process.HasExited) {
      $sampleTime = [DateTime]::UtcNow.ToString('o')
      $resourceSamples = docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' pasa-t32-bench-api-1 pasa-t32-bench-db-1 2>$null
      foreach ($line in $resourceSamples) { Add-Content -LiteralPath $resourcePath -Value "$sampleTime,$line" -Encoding utf8NoBOM }
      $databaseSamples = docker exec pasa-t32-bench-db-1 sh -c $probeCommand 2>$null
      foreach ($line in $databaseSamples) { Add-Content -LiteralPath $activityPath -Value "$sampleTime,$line" -Encoding utf8NoBOM }
      $process.Refresh()
      if (-not $process.HasExited -and ([DateTime]::UtcNow - $lastProgress).TotalSeconds -ge 60) {
        Write-Output "Repetición $run/$Repetitions en marcha; recursos y esperas DB muestreados cada seis segundos."
        $lastProgress = [DateTime]::UtcNow
      }
      Start-Sleep -Seconds 6
    }
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { Get-Content -LiteralPath $stderrPath; Get-Content -LiteralPath $stdoutPath; throw "La repetición rica $run terminó con código $($process.ExitCode)." }

    $jsonLine = Get-Content -LiteralPath $stdoutPath | Where-Object { $_.StartsWith('{"runNumber"') } | Select-Object -Last 1
    if (-not $jsonLine) { Get-Content -LiteralPath $stdoutPath; throw "No se encontró resultado NDJSON en repetición $run." }
    $result = $jsonLine | ConvertFrom-Json
    $expectedCounts = @(3600, 900, 600, 600, 300)
    $totalErrors = ($result.operations | Measure-Object -Property errors -Sum).Sum
    if ($result.observed.completed -ne 6000 -or $result.observed.missedStarts -ne 0 -or $totalErrors -ne 0) {
      throw "La repetición $run no cumplió el volumen y los errores esperados."
    }
    for ($i = 0; $i -lt 5; $i++) {
      if ($result.operations[$i].requests -ne $expectedCounts[$i]) { throw "Conteo inesperado en la ruta $i de la repetición $run." }
    }

    $rawPath = Join-Path $workspace "docs/evidencia/t32/autenticadas-fullflow-rich-$tag.ndjson"
    Set-Content -LiteralPath $rawPath -Value $jsonLine -Encoding utf8NoBOM
    Write-Output "Repetición rica $run/$Repetitions completada: $($result.observed.completed) solicitudes, 0 errores, 0 inicios perdidos, p95 vista previa $($result.operations[2].p95Ms) ms, publicación $($result.operations[4].p95Ms) ms."
  }
} finally {
  Remove-Item Env:PERF_FULL_FLOW, Env:PERF_ACCOUNT_COUNT, Env:PERF_CARDS_PER_ACCOUNT, Env:PERF_HANDOFFS_PER_ACCOUNT, Env:PERF_RUN_COUNT, Env:PERF_DURATION_SECONDS, Env:PERF_WARMUP_SECONDS, Env:PERF_RATE_PER_SECOND, Env:PERF_MAX_CONCURRENCY -ErrorAction SilentlyContinue
  docker compose @compose down -v | Out-Null
}
