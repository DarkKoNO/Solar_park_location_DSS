# Minimal local web server for the IHSI 2027 web app (folder web\), no installation needed:
# Windows PowerShell 5.1 + .NET only. Started by start_web.bat. Listens on 127.0.0.1 only.
# The app cannot be opened by double-clicking index.html (file:// blocks ES modules and data loading).
param([int]$Port = 8765, [string]$Query = "", [switch]$NoBrowser)

$ErrorActionPreference = "Stop"
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "web"))
if (-not (Test-Path (Join-Path $root "index.html"))) { Write-Host "web\index.html not found next to this script." -ForegroundColor Red; exit 1 }

$mime = @{
  ".html" = "text/html; charset=utf-8"; ".htm" = "text/html; charset=utf-8"
  ".js" = "text/javascript; charset=utf-8"; ".mjs" = "text/javascript; charset=utf-8"
  ".css" = "text/css; charset=utf-8"; ".json" = "application/json; charset=utf-8"
  ".md" = "text/markdown; charset=utf-8"; ".txt" = "text/plain; charset=utf-8"; ".csv" = "text/csv; charset=utf-8"
  ".svg" = "image/svg+xml"; ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg"
  ".gif" = "image/gif"; ".ico" = "image/x-icon"; ".webp" = "image/webp"; ".pdf" = "application/pdf"
  ".woff" = "font/woff"; ".woff2" = "font/woff2"
}

# first free port from $Port upwards
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  try { $listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $p); $listener.Start(); $Port = $p; break }
  catch { $listener = $null }
}
if (-not $listener) { Write-Host "No free port in $Port..$($Port + 19)." -ForegroundColor Red; exit 1 }

$url = "http://localhost:$Port/$Query"
Write-Host ""
Write-Host "  IHSI 2027 - Solar park location DSS" -ForegroundColor Cyan
Write-Host "  App:  $url"
Write-Host "  Views: ?view=1 ... 8, Czech: &lang=cs, local data copy: ?data=local"
Write-Host "  Closing this window stops the server."
Write-Host ""
if (-not $NoBrowser) { Start-Process $url }

function Send-Response($stream, [int]$code, [string]$status, [string]$type, [byte[]]$body, [string]$path) {
  $len = if ($body) { $body.Length } else { 0 }
  $head = "HTTP/1.1 $code $status`r`nContent-Type: $type`r`nContent-Length: $len`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length)
  if ($len) { $stream.Write($body, 0, $len) }
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 5000
      $stream = $client.GetStream()
      $reader = New-Object IO.StreamReader($stream, [Text.Encoding]::ASCII, $false, 8192, $true)
      $line = $reader.ReadLine()
      while ($true) { $h = $reader.ReadLine(); if ($null -eq $h -or $h -eq "") { break } }   # skip headers
      if (-not $line) { continue }
      $parts = $line.Split(" ")
      $method = $parts[0]
      $target = ($parts[1] -split "[?#]")[0]
      $rel = [Uri]::UnescapeDataString($target).TrimStart("/").Replace("/", "\")
      if ($rel -eq "") { $rel = "index.html" }
      $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if ((Test-Path $full -PathType Container)) { $full = Join-Path $full "index.html" }
      if ($method -ne "GET" -and $method -ne "HEAD") {
        Send-Response $stream 405 "Method Not Allowed" "text/plain" ([Text.Encoding]::ASCII.GetBytes("405")) $rel
      } elseif (-not $full.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $full -PathType Leaf)) {
        Send-Response $stream 404 "Not Found" "text/plain" ([Text.Encoding]::ASCII.GetBytes("404 Not Found")) $rel
        Write-Host "404 $target" -ForegroundColor DarkYellow
      } else {
        $ext = [IO.Path]::GetExtension($full).ToLower()
        $type = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
        $body = [IO.File]::ReadAllBytes($full)
        if ($method -eq "HEAD") {
          $hb = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 200 OK`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n")
          $stream.Write($hb, 0, $hb.Length)
        } else { Send-Response $stream 200 "OK" $type $body $rel }
      }
      $stream.Flush()
    } catch {
      # a closed or aborted browser connection is not an error worth stopping for
    } finally { $client.Close() }
  }
} finally { $listener.Stop() }
