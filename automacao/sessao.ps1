<#
.SYNOPSIS
    Roteiro de organização de cada sessão de trabalho: início, meio e fim.

.DESCRIPTION
    inicio    Abre a sessão: confere a estrutura, mostra o estado atual, as últimas decisões e as ferramentas.
    meio      Ponto de controle: lista o que mudou desde o início, roda os testes e lembra das decisões.
    fim       Fecha a sessão: exige estado atual atualizado, decisão registrada (ou -SemDecisoes), testes
              verdes e um resumo, que vai para o diário de sessões.
    decisao   Registra uma nova decisão no topo de documentacao/01_decisoes.md com o próximo número.
    verificar Só confere a estrutura de pastas e os documentos obrigatórios.

.EXAMPLE
    .\automacao\sessao.ps1 inicio -Pedido "Etapa 0: esqueleto Next.js"
    .\automacao\sessao.ps1 meio
    .\automacao\sessao.ps1 decisao -Titulo "ORM Prisma" -Decisao "Usar Prisma" -Motivo "Migrações tipadas"
    .\automacao\sessao.ps1 fim -Resumo "Esqueleto Next.js criado e testes configurados"
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet('inicio', 'meio', 'fim', 'decisao', 'verificar', 'ajuda')]
    [string]$Etapa = 'ajuda',

    [string]$Pedido,        # inicio: o que será feito nesta sessão
    [string]$Resumo,        # fim: uma linha para o diário
    [switch]$SemDecisoes,   # fim: confirma que nenhuma decisão foi tomada
    [switch]$PularTestes,   # meio/fim: não roda os testes da aplicação
    [switch]$Forcar,        # inicio: reabre sessão já aberta / fim: fecha mesmo com pendências

    [string]$Titulo,        # decisao
    [string]$Decisao,       # decisao
    [string]$Motivo,        # decisao
    [string]$Contexto,      # decisao
    [string]$Impacto        # decisao
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

# ---------------------------------------------------------------- caminhos
$Raiz         = Split-Path -Parent $PSScriptRoot
$Doc          = Join-Path $Raiz 'documentacao'
$ArqCentral   = Join-Path $Doc '00_documentacao_central.md'
$ArqDecisoes  = Join-Path $Doc '01_decisoes.md'
$ArqEstado    = Join-Path $Doc '02_estado_atual.md'
$ArqDiario    = Join-Path $Doc '03_diario_de_sessoes.md'
$ArqSessao    = Join-Path $PSScriptRoot '.sessao_atual.json'
$Utf8SemBom   = New-Object Text.UTF8Encoding $false

$PastasObrigatorias = 'documentacao', 'aplicacao', 'infraestrutura', 'testes', 'migracao', 'automacao'
$ItensPermitidosNaRaiz = @(
    'LEIA-ME.md', 'CLAUDE.md', '.cavemanrc', '.gitignore', '.gitattributes', '.editorconfig', '.mcp.json',
    '.claude', '.codex', '.github', '.vscode', '.git', '.serena', '.aicache', '.codegraph'
) + $PastasObrigatorias
$PastasIgnoradas = '\\(node_modules|\.git|\.next|\.codegraph|\.aicache|\.serena|coverage|dist)(\\|$)'

# ---------------------------------------------------------------- utilidades
function Escrever-Titulo([string]$t) { Write-Host ''; Write-Host "=== $t ===" -ForegroundColor Cyan }
function Escrever-Ok([string]$t)     { Write-Host "  [ok]    $t" -ForegroundColor Green }
function Escrever-Aviso([string]$t)  { Write-Host "  [aviso] $t" -ForegroundColor Yellow }
function Escrever-Falha([string]$t)  { Write-Host "  [falha] $t" -ForegroundColor Red }
function Escrever-Info([string]$t)   { Write-Host "  $t" }

function Ler-Texto([string]$p)            { [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8) }
function Gravar-Texto([string]$p, [string]$t) { [IO.File]::WriteAllText($p, $t, $Utf8SemBom) }
function Data-Hoje { (Get-Date).ToString('dd/MM/yyyy') }

function Ler-Sessao {
    if (-not (Test-Path $ArqSessao)) { return $null }
    $s = Get-Content $ArqSessao -Raw -Encoding UTF8 | ConvertFrom-Json
    $s | Add-Member -NotePropertyName InicioData -NotePropertyValue ([datetime]::Parse($s.inicio, [Globalization.CultureInfo]::InvariantCulture)) -Force
    return $s
}

function Gravar-Sessao($obj) {
    $json = [ordered]@{
        inicio               = $obj.inicio
        pedido               = $obj.pedido
        ultimo_ponto_controle = $obj.ultimo_ponto_controle
    } | ConvertTo-Json
    Gravar-Texto $ArqSessao $json
}

function Exigir-Sessao {
    $s = Ler-Sessao
    if (-not $s) {
        Escrever-Falha 'Nenhuma sessão aberta. Rode primeiro: .\automacao\sessao.ps1 inicio -Pedido "..."'
        exit 1
    }
    return $s
}

function Arquivos-Alterados([datetime]$desde) {
    Get-ChildItem -Path $Raiz -Recurse -File -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -notmatch $PastasIgnoradas -and $_.FullName -ne $ArqSessao -and $_.LastWriteTime -gt $desde } |
        Sort-Object LastWriteTime -Descending
}

function Caminho-Relativo([string]$p) { $p.Substring($Raiz.Length + 1) }

function Mostrar-Alterados([datetime]$desde) {
    $alt = @(Arquivos-Alterados $desde)
    Escrever-Titulo "Arquivos alterados desde $($desde.ToString('dd/MM HH:mm')) ($($alt.Count))"
    if ($alt.Count -eq 0) { Escrever-Info '(nenhum)'; return $alt }
    $alt | Select-Object -First 40 | ForEach-Object { Escrever-Info (Caminho-Relativo $_.FullName) }
    if ($alt.Count -gt 40) { Escrever-Info "... e mais $($alt.Count - 40)" }
    return $alt
}

# ---------------------------------------------------------------- verificações
function Verificar-Estrutura {
    Escrever-Titulo 'Estrutura do projeto'
    $problemas = 0
    foreach ($p in $PastasObrigatorias) {
        if (Test-Path (Join-Path $Raiz $p) -PathType Container) { continue }
        Escrever-Falha "pasta obrigatória ausente: $p"; $problemas++
    }
    foreach ($a in $ArqCentral, $ArqDecisoes, $ArqEstado, $ArqDiario) {
        if (-not (Test-Path $a)) { Escrever-Falha "documento obrigatório ausente: $(Caminho-Relativo $a)"; $problemas++ }
    }
    Get-ChildItem -Path $Raiz -Force | Where-Object { $ItensPermitidosNaRaiz -notcontains $_.Name } | ForEach-Object {
        Escrever-Aviso "item fora do padrão na raiz: $($_.Name) (mover para a pasta certa ou registrar decisão)"
    }
    $envs = Get-ChildItem -Path $Raiz -Recurse -File -Force -Filter '.env*' -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -notmatch $PastasIgnoradas -and $_.Name -notmatch '\.(exemplo|example)$' }
    if ($envs) {
        $gi = Join-Path $Raiz '.gitignore'
        $coberto = (Test-Path $gi) -and ((Get-Content $gi -Raw) -match '(?m)^\.env')
        if (-not $coberto) { Escrever-Aviso 'existe arquivo .env e o .gitignore da raiz não o exclui (não abrir nem exibir o conteúdo)' }
    }
    if ($problemas -eq 0) { Escrever-Ok 'pastas e documentos obrigatórios presentes' }
    return $problemas
}

function Mostrar-Ferramentas {
    Escrever-Titulo 'Ferramentas'
    foreach ($f in @(
            @{ n = 'node';   a = '--version' },
            @{ n = 'npm';    a = '--version' },
            @{ n = 'git';    a = '--version' },
            @{ n = 'docker'; a = '--version' })) {
        $cmd = Get-Command $f.n -ErrorAction SilentlyContinue
        if (-not $cmd) { Escrever-Aviso "$($f.n) não encontrado"; continue }
        try { $v = (& $f.n $f.a 2>$null | Select-Object -First 1); Escrever-Ok "$($f.n): $v" }
        catch { Escrever-Aviso "$($f.n): não respondeu" }
    }
    if (-not (Test-Path (Join-Path $Raiz '.git'))) { Escrever-Aviso 'a raiz ainda não é um repositório git' }
}

function Mostrar-Secao([string]$arquivo, [string]$titulo) {
    $linhas = (Ler-Texto $arquivo) -split "`r?`n"
    $dentro = $false
    foreach ($l in $linhas) {
        if ($l -match '^## ') { $dentro = ($l -eq "## $titulo"); continue }
        if ($dentro -and $l.Trim()) { Escrever-Info $l }
    }
}

function Mostrar-Contexto {
    Escrever-Titulo 'Estado atual (documentacao/02_estado_atual.md)'
    Mostrar-Secao $ArqEstado 'Onde estamos'
    Escrever-Titulo 'Próximo passo'
    Mostrar-Secao $ArqEstado 'Próximo passo'
    Escrever-Titulo 'Últimas decisões vigentes (documentacao/01_decisoes.md)'
    $txt = Ler-Texto $ArqDecisoes
    $blocos = [regex]::Matches($txt, '(?ms)^### (D-\d{3}[^\r\n]*)\r?\n(.*?)(?=^### |\z)')
    $mostradas = 0
    foreach ($b in $blocos) {
        if ($b.Groups[2].Value -match 'Situação:\*\*\s*Substituída') { continue }
        Escrever-Info $b.Groups[1].Value
        if (++$mostradas -ge 6) { break }
    }
    $abertas = ([regex]::Matches((Ler-Texto $ArqCentral), '(?m)^\| Q-\d+')).Count
    if ($abertas -gt 0) { Escrever-Aviso "$abertas questões em aberto na documentação central (seção 17)" }
}

function Rodar-Testes {
    $pkg = Join-Path $Raiz 'aplicacao\package.json'
    if ($PularTestes) { Escrever-Aviso 'testes pulados (-PularTestes)'; return $true }
    if (-not (Test-Path $pkg)) { Escrever-Info '(aplicação ainda sem package.json: nada a testar)'; return $true }
    $scripts = (Get-Content $pkg -Raw | ConvertFrom-Json).scripts
    $ok = $true
    foreach ($nome in 'typecheck', 'lint', 'test') {
        if (-not ($scripts.PSObject.Properties.Name -contains $nome)) { continue }
        Escrever-Info "npm run $nome ..."
        Push-Location (Join-Path $Raiz 'aplicacao')
        try { & npm run $nome --silent; $codigo = $LASTEXITCODE } finally { Pop-Location }
        if ($codigo -eq 0) { Escrever-Ok "$nome passou" } else { Escrever-Falha "$nome falhou (código $codigo)"; $ok = $false }
    }
    # Integração (D-031): precisa do PostgreSQL local. Sem ele, só avisa.
    if ($scripts.PSObject.Properties.Name -contains 'test:integracao') {
        $bancoNoAr = $false
        try { $tcp = [System.Net.Sockets.TcpClient]::new(); $bancoNoAr = $tcp.ConnectAsync('127.0.0.1', 5432).Wait(1500); $tcp.Dispose() } catch { }
        if ($bancoNoAr) {
            Escrever-Info 'npm run test:integracao ...'
            Push-Location (Join-Path $Raiz 'aplicacao')
            try { & npm run test:integracao --silent; $codigo = $LASTEXITCODE } finally { Pop-Location }
            if ($codigo -eq 0) { Escrever-Ok 'test:integracao passou' } else { Escrever-Falha "test:integracao falhou (código $codigo)"; $ok = $false }
        } else {
            Escrever-Aviso 'test:integracao pulado: PostgreSQL local fora do ar (docker compose -f infraestrutura/local/docker-compose.yml up -d)'
        }
    }
    return $ok
}

function Auditar-Dependencias {
    # npm audit só das dependências de produção (D-023). Alta/crítica = falha; moderada/baixa = aviso.
    $pkg = Join-Path $Raiz 'aplicacao\package.json'
    if ($PularTestes) { Escrever-Aviso 'auditoria de dependências pulada (-PularTestes)'; return $true }
    if (-not (Test-Path $pkg)) { return $true }
    Push-Location (Join-Path $Raiz 'aplicacao')
    try { $saida = & npm audit --omit=dev --json 2>$null | Out-String } finally { Pop-Location }
    try { $v = ($saida | ConvertFrom-Json).metadata.vulnerabilities }
    catch { Escrever-Aviso 'npm audit não respondeu (sem internet?): auditoria não feita'; return $true }
    if (-not $v) { Escrever-Aviso 'npm audit sem resultado legível: auditoria não feita'; return $true }
    $graves = [int]$v.high + [int]$v.critical
    $leves = [int]$v.moderate + [int]$v.low
    if ($graves -gt 0) { Escrever-Falha "dependências de produção com $graves falha(s) alta(s)/crítica(s): rode 'npm audit --omit=dev' em aplicacao/"; return $false }
    if ($leves -gt 0) { Escrever-Aviso "dependências de produção com $leves falha(s) moderada(s)/baixa(s)" }
    else { Escrever-Ok 'npm audit (produção): nenhuma vulnerabilidade' }
    return $true
}

# ---------------------------------------------------------------- etapas
function Etapa-Inicio {
    $existente = Ler-Sessao
    if ($existente -and -not $Forcar) {
        Escrever-Aviso "Já existe sessão aberta desde $($existente.InicioData.ToString('dd/MM/yyyy HH:mm')) ($($existente.pedido))."
        Escrever-Info 'Feche com "fim" ou reabra com "inicio -Forcar".'
        exit 1
    }
    Write-Host "INÍCIO DA SESSÃO – $(Get-Date -Format 'dd/MM/yyyy HH:mm')" -ForegroundColor Cyan
    $null = Verificar-Estrutura
    Mostrar-Contexto
    Mostrar-Ferramentas
    Gravar-Sessao @{ inicio = (Get-Date).ToString('o'); pedido = $Pedido; ultimo_ponto_controle = $null }
    Escrever-Titulo 'Lembretes'
    Escrever-Info '1. Leia só os documentos ligados ao pedido (documentação central: seção do assunto).'
    Escrever-Info '2. Ambiguidade que afete dados, permissões ou fluxo: perguntar antes de implementar.'
    Escrever-Info '3. Toda escolha relevante: registrar com  .\automacao\sessao.ps1 decisao -Titulo ... -Decisao ...'
    Escrever-Info '4. No meio do trabalho: .\automacao\sessao.ps1 meio   |   Ao terminar: .\automacao\sessao.ps1 fim -Resumo "..."'
    if (-not $Pedido) { Escrever-Aviso 'sessão aberta sem -Pedido (recomendado descrever o objetivo)' }
    Escrever-Ok 'sessão aberta'
}

function Etapa-Meio {
    $s = Exigir-Sessao
    Write-Host "PONTO DE CONTROLE – $(Get-Date -Format 'dd/MM/yyyy HH:mm')  |  pedido: $($s.pedido)" -ForegroundColor Cyan
    $alt = @(Mostrar-Alterados $s.InicioData)
    $null = Verificar-Estrutura
    Escrever-Titulo 'Testes'
    $null = Rodar-Testes
    $null = Auditar-Dependencias
    Escrever-Titulo 'Lembretes'
    $mexeuCodigo = $alt | Where-Object { $_.FullName -notlike "$Doc*" }
    $mexeuDecisoes = $alt | Where-Object { $_.FullName -eq $ArqDecisoes }
    if ($mexeuCodigo -and -not $mexeuDecisoes) { Escrever-Aviso 'houve mudanças fora da documentação e nenhuma decisão registrada ainda: alguma escolha precisa ir para 01_decisoes.md?' }
    Escrever-Info 'O pedido continua o mesmo? Se mudou de assunto, feche esta sessão e abra outra.'
    $s.ultimo_ponto_controle = (Get-Date).ToString('o')
    Gravar-Sessao $s
    Escrever-Ok 'ponto de controle registrado'
}

function Etapa-Fim {
    $s = Exigir-Sessao
    Write-Host "FIM DA SESSÃO – $(Get-Date -Format 'dd/MM/yyyy HH:mm')  |  pedido: $($s.pedido)" -ForegroundColor Cyan
    $alt = @(Mostrar-Alterados $s.InicioData)
    $pendencias = New-Object System.Collections.Generic.List[string]

    if ((Verificar-Estrutura) -gt 0) { $pendencias.Add('estrutura do projeto com falhas') }

    Escrever-Titulo 'Checklist de fechamento'
    if ((Get-Item $ArqEstado).LastWriteTime -gt $s.InicioData) { Escrever-Ok '02_estado_atual.md atualizado' }
    else { Escrever-Falha '02_estado_atual.md não foi atualizado (onde paramos e próximo passo)'; $pendencias.Add('atualizar documentacao/02_estado_atual.md') }

    if ((Get-Item $ArqDecisoes).LastWriteTime -gt $s.InicioData) { Escrever-Ok '01_decisoes.md atualizado' }
    elseif ($SemDecisoes) { Escrever-Ok 'sem decisões nesta sessão (confirmado com -SemDecisoes)' }
    else { Escrever-Falha 'nenhuma decisão registrada'; $pendencias.Add('registrar decisão (sessao.ps1 decisao ...) ou confirmar com -SemDecisoes') }

    Escrever-Titulo 'Testes'
    if (-not (Rodar-Testes)) { $pendencias.Add('testes falhando') }
    if (-not (Auditar-Dependencias)) { $pendencias.Add('vulnerabilidade alta/crítica em dependência de produção') }

    if (-not $Resumo) { $pendencias.Add('informar -Resumo "uma linha do que foi feito"') }

    if ($pendencias.Count -gt 0 -and -not $Forcar) {
        Escrever-Titulo 'Sessão NÃO encerrada – pendências'
        $pendencias | ForEach-Object { Escrever-Falha $_ }
        Escrever-Info 'Resolva e rode "fim" de novo (ou use -Forcar e registre o motivo no estado atual).'
        exit 1
    }

    $linhaResumo = if ($Resumo) { $Resumo } else { '(sem resumo)' }
    if ($pendencias.Count -gt 0) { $linhaResumo += " [encerrada com pendências: $($pendencias -join '; ')]" }
    if ($s.pedido) { $linhaResumo = "$($s.pedido): $linhaResumo" }
    $entrada = "- **$(Data-Hoje)** – $linhaResumo ($($alt.Count) arquivos alterados)"
    $marcador = '<!-- NOVAS SESSÕES ENTRAM LOGO ABAIXO DESTA LINHA -->'
    $diario = Ler-Texto $ArqDiario
    if ($diario.Contains($marcador)) { $diario = $diario.Replace($marcador, "$marcador`n$entrada") }
    else { $diario = $diario.TrimEnd() + "`n$entrada`n" }
    Gravar-Texto $ArqDiario $diario
    Remove-Item $ArqSessao -Force
    Escrever-Ok 'diário atualizado (documentacao/03_diario_de_sessoes.md)'
    Escrever-Ok 'sessão encerrada'
}

function Etapa-Decisao {
    if (-not $Titulo -or -not $Decisao) {
        Escrever-Falha 'Informe ao menos -Titulo e -Decisao (recomendado também -Motivo, -Contexto e -Impacto).'
        exit 1
    }
    $txt = Ler-Texto $ArqDecisoes
    $numeros = [regex]::Matches($txt, '(?m)^### D-(\d{3})') | ForEach-Object { [int]$_.Groups[1].Value }
    $proximo = 1 + (($numeros | Measure-Object -Maximum).Maximum)
    $id = 'D-{0:000}' -f $proximo
    $linhas = @("### $id – $Titulo", "- **Data:** $(Data-Hoje) · **Situação:** Vigente")
    if ($Contexto) { $linhas += "- **Contexto:** $Contexto" }
    $linhas += "- **Decisão:** $Decisao"
    $linhas += "- **Motivo:** $(if ($Motivo) { $Motivo } else { '(a preencher)' })"
    if ($Impacto) { $linhas += "- **Impacto:** $Impacto" }
    $bloco = ($linhas -join "`n")
    $marcador = '<!-- NOVAS DECISÕES ENTRAM LOGO ABAIXO DESTA LINHA -->'
    if (-not $txt.Contains($marcador)) { Escrever-Falha "marcador não encontrado em 01_decisoes.md: $marcador"; exit 1 }
    Gravar-Texto $ArqDecisoes ($txt.Replace($marcador, "$marcador`n`n$bloco"))
    Escrever-Ok "$id registrada: $Titulo"
    if (-not $Motivo) { Escrever-Aviso 'motivo não informado: complete no arquivo' }
    Escrever-Info "Se ela substitui uma decisão anterior, marque a antiga como 'Substituída por $id'."
}

switch ($Etapa) {
    'inicio'    { Etapa-Inicio }
    'meio'      { Etapa-Meio }
    'fim'       { Etapa-Fim }
    'decisao'   { Etapa-Decisao }
    'verificar' { if ((Verificar-Estrutura) -gt 0) { exit 1 } }
    default     { Get-Help $PSCommandPath -Detailed }
}
