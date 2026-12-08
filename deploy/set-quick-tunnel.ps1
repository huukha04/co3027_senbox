[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$PublicUrl,
  [string]$ConfigPath = (Join-Path $PSScriptRoot 'private\app.env'),
  [switch]$Rebuild
)

$ErrorActionPreference = 'Stop'

try {
  $uri = [Uri]$PublicUrl
} catch {
  throw 'Provide the HTTPS URL printed by cloudflared.'
}

if ($uri.Scheme -ne 'https' -or
    $uri.Host -notmatch '^[a-z0-9-]+\.trycloudflare\.com$' -or
    !$uri.IsDefaultPort -or
    $uri.AbsolutePath -ne '/' -or $uri.Query -or $uri.Fragment -or $uri.UserInfo) {
  throw 'PublicUrl must be an origin such as https://random-words.trycloudflare.com.'
}

$ConfigPath = [IO.Path]::GetFullPath($ConfigPath)
if (!(Test-Path -LiteralPath $ConfigPath -PathType Leaf)) {
  throw "Private app config not found: $ConfigPath. Create it with deploy/prepare_production.py first."
}
if ((Get-Item -LiteralPath $ConfigPath).Attributes -band [IO.FileAttributes]::ReparsePoint) {
  throw 'Refusing to edit a symbolic link or reparse point.'
}

$lines = [IO.File]::ReadAllLines($ConfigPath, [Text.Encoding]::UTF8)
$values = @{}
$seen = @{}
foreach ($line in $lines) {
  if ($line -match '^([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
    $name = $Matches[1]
    if ($seen.ContainsKey($name)) {
      throw "Duplicate environment key in app.env: $name"
    }
    $seen[$name] = $true
    $values[$name] = $Matches[2]
  }
}

$origin = $uri.GetLeftPart([UriPartial]::Authority).TrimEnd('/')
$updates = [ordered]@{
  APP_PUBLIC_URL = $origin
  APP_CORS_ORIGINS = $origin
  APP_ALLOWED_HOSTS = "$($uri.Host),127.0.0.1,localhost"
  PAYOS_RETURN_URL = "$origin/payment/return"
  PAYOS_CANCEL_URL = "$origin/payment/return"
  PAYOS_WEBHOOK_URL = "$origin/api/payments/payos/webhook"
}

$hasGoogleClientId = ![string]::IsNullOrWhiteSpace($values['APP_GOOGLE_CLIENT_ID'])
$hasGoogleClientSecret = ![string]::IsNullOrWhiteSpace($values['APP_GOOGLE_CLIENT_SECRET'])
if ($hasGoogleClientId -ne $hasGoogleClientSecret) {
  throw 'Configure both Google client ID and secret before updating the Google callback.'
}
if ($hasGoogleClientId) {
  $updates['APP_GOOGLE_REDIRECT_URI'] = "$origin/api/auth/google/callback"
} elseif ($values.ContainsKey('APP_GOOGLE_REDIRECT_URI')) {
  $updates['APP_GOOGLE_REDIRECT_URI'] = ''
}

$updatedLines = [Collections.Generic.List[string]]::new()
$written = @{}
foreach ($line in $lines) {
  if ($line -match '^([A-Za-z_][A-Za-z0-9_]*)=(.*)$' -and $updates.Contains($Matches[1])) {
    $name = $Matches[1]
    $updatedLines.Add("$name=$($updates[$name])")
    $written[$name] = $true
  } else {
    $updatedLines.Add($line)
  }
}
foreach ($name in $updates.Keys) {
  if (!$written.ContainsKey($name)) {
    $updatedLines.Add("$name=$($updates[$name])")
  }
}

$temporary = Join-Path (Split-Path -Parent $ConfigPath) ('.app.env.' + [Guid]::NewGuid().ToString('N') + '.tmp')
$backup = Join-Path (Split-Path -Parent $ConfigPath) ('.app.env.' + [Guid]::NewGuid().ToString('N') + '.bak')
$utf8NoBom = New-Object System.Text.UTF8Encoding -ArgumentList $false
try {
  [IO.File]::WriteAllLines($temporary, $updatedLines, $utf8NoBom)
  [IO.File]::Replace($temporary, $ConfigPath, $backup)
} finally {
  if (Test-Path -LiteralPath $temporary) {
    Remove-Item -LiteralPath $temporary -Force
  }
  if (Test-Path -LiteralPath $backup) {
    Remove-Item -LiteralPath $backup -Force
  }
}

Write-Output "Updated public origin and callback URLs to $origin. Existing secret values were preserved."
Write-Output "Google redirect URI (if configured): $origin/api/auth/google/callback"
Write-Output "PayOS webhook URI: $origin/api/payments/payos/webhook"

if ($Rebuild) {
  $repositoryRoot = Split-Path -Parent $PSScriptRoot
  Push-Location $repositoryRoot
  try {
    & docker compose --env-file $ConfigPath -f docker-compose.yml -f compose.production.yml up -d --build
    if ($LASTEXITCODE -ne 0) {
      throw "Docker Compose failed with exit code $LASTEXITCODE."
    }
  } finally {
    Pop-Location
  }
}
