<#
.SYNOPSIS
  Copia las credenciales actuales de ~/.aws/credentials a los secretos del repositorio GitHub.

.DESCRIPTION
  Las credenciales de AWS Academy caducan cada sesion, asi que hay que repetir esto cada vez
  que se inicia el lab y se quiera desplegar desde GitHub Actions.
  Requiere GitHub CLI (gh) autenticado: gh auth login

.EXAMPLE
  .\scripts\set-github-secrets.ps1 -Repo usuario/finlogix-devsecops
#>
param(
    [Parameter(Mandatory = $true)] [string] $Repo
)

$credFile = Join-Path $HOME ".aws\credentials"
if (-not (Test-Path $credFile)) { Write-Host "No existe $credFile. Ejecuta primero aws-academy-creds.ps1" -ForegroundColor Red; exit 1 }

$content = Get-Content $credFile -Raw
function Get-Val($key) {
    if ($content -match "(?m)^\s*$key\s*=\s*(.+)$") { return $Matches[1].Trim() }
    return $null
}

$ak = Get-Val "aws_access_key_id"
$sk = Get-Val "aws_secret_access_key"
$st = Get-Val "aws_session_token"
if (-not $ak -or -not $sk -or -not $st) { Write-Host "Faltan valores en el archivo de credenciales." -ForegroundColor Red; exit 1 }

# Los valores se pasan por stdin, no como argumento: asi no quedan visibles en la lista de
# procesos ni en el historial de la consola.
$ak | gh secret set AWS_ACCESS_KEY_ID     --repo $Repo --env aws-academy
$sk | gh secret set AWS_SECRET_ACCESS_KEY --repo $Repo --env aws-academy
$st | gh secret set AWS_SESSION_TOKEN     --repo $Repo --env aws-academy

Write-Host "Secretos actualizados en el environment 'aws-academy' de $Repo" -ForegroundColor Green
