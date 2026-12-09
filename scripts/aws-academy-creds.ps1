<#
.SYNOPSIS
  Carga en el perfil local de AWS CLI las credenciales temporales de AWS Academy.

.DESCRIPTION
  En el Learner Lab: boton "AWS Details" -> "Show" junto a "AWS CLI". Copiar el bloque
  completo (desde [default] hasta aws_session_token=...) y pegarlo cuando el script lo pida.
  El script escribe ~/.aws/credentials con ese bloque y fija la region us-east-1.

.EXAMPLE
  .\scripts\aws-academy-creds.ps1
#>

$awsDir = Join-Path $HOME ".aws"
if (-not (Test-Path $awsDir)) { New-Item -ItemType Directory -Path $awsDir | Out-Null }

Write-Host "Pega el bloque de credenciales de AWS Academy. Termina con una linea vacia." -ForegroundColor Cyan
$lines = @()
while ($true) {
    $l = Read-Host
    if ([string]::IsNullOrWhiteSpace($l)) { break }
    $lines += $l
}

if (-not ($lines -join "`n" -match "aws_session_token")) {
    Write-Host "No se detecto aws_session_token. Revisa que copiaste el bloque completo." -ForegroundColor Red
    exit 1
}

$credFile = Join-Path $awsDir "credentials"
Set-Content -Path $credFile -Value ($lines -join "`n") -Encoding ascii

$configFile = Join-Path $awsDir "config"
Set-Content -Path $configFile -Value "[default]`nregion = us-east-1`noutput = json" -Encoding ascii

Write-Host "Credenciales guardadas en $credFile" -ForegroundColor Green
aws sts get-caller-identity
