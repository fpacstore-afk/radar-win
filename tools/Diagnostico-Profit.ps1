# Diagnostico local somente leitura. Nao liga RTD, nao abre contas e nao envia ordens.
param([string]$OutputPath = (Join-Path (Get-Location) 'RadarWIN-Profit-diagnostico.json'))
$ErrorActionPreference = 'Stop'
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) {
    throw 'Execute este diagnostico no Windows onde o Profit esta instalado.'
}
$registered = $false
try { $registered = Test-Path 'Registry::HKEY_CLASSES_ROOT\RTDTrading.RTDServer' } catch { }
$profit = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(profit|profitchart)' }).Count -gt 0
$excel = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue).Count -gt 0
$report = [ordered]@{
    SchemaVersion = 1
    GeneratedAtUtc = [DateTime]::UtcNow.ToString('o')
    Windows64Bit = [Environment]::Is64BitOperatingSystem
    PowerShell64Bit = [Environment]::Is64BitProcess
    RtdProgId = 'RTDTrading.RTDServer'
    RtdComponentRegistered = $registered
    ProfitProcessFound = $profit
    ExcelProcessFound = $excel
    CredentialsCollected = $false
    NetworkRequests = 0
    OrdersSent = 0
    Notes = @(
        'Componente registrado nao comprova licenca, conexao, conta Sim ou permissao de redistribuicao.',
        'Conferir no Profit: Arquivo > Exportar em Tempo Real (RTD/DDE).',
        'Nao desabilite protecoes do Windows/Excel para executar este diagnostico.',
        'A ponte WIN ainda precisa de candles 5m reais, volume em quantidade, bid/ask e horarios da fonte.'
    )
}
$report | ConvertTo-Json -Depth 4 | Set-Content -Path $OutputPath -Encoding UTF8
Write-Output ('Relatorio local salvo em: ' + $OutputPath)
Write-Output 'Nenhuma credencial, cotacao ou ordem foi coletada ou transmitida.'
