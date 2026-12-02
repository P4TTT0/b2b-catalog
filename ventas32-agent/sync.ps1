# Uploads the Ventas 32 files to the site. It only reads, compresses and sends: all parsing happens on the
# server. With an empty "url" in config.json it only logs what it would upload (dry run).
# Compatible with Windows PowerShell 5.1.
$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
$logPath = Join-Path $dir 'agent.log'
# Vercel caps request bodies at 4.5 MB. The real files compress to about 200 KB, so this is only a guard.
$maxPayloadBytes = 4MB
# Uploads again after this long even if nothing changed, so the site can tell the agent is alive.
$heartbeatHours = 6

function Write-Log([string]$message) {
    $line = '{0:yyyy-MM-dd HH:mm:ss} {1}' -f (Get-Date), $message
    try {
        # One previous log is kept: when agent.log passes 1 MB it becomes agent.log.old.
        if ((Test-Path $logPath) -and (Get-Item $logPath).Length -gt 1MB) {
            Move-Item -Path $logPath -Destination "$logPath.old" -Force
        }
        Add-Content -Path $logPath -Value $line
    } catch {
        # A log that cannot be written must not hide what is being reported.
        [Console]::Error.WriteLine($line)
    }
}

# FileShare.ReadWrite lets Ventas 32 keep the file open while we read it. Returns $null when the file changed while it
# was being read (size or modification time), since the copy may be torn: the next run reads it again.
function Read-SharedFile([string]$path) {
    $info = Get-Item $path
    $size = $info.Length
    $modified = $info.LastWriteTimeUtc
    $stream = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
    try {
        $bytes = New-Object byte[] $stream.Length
        $read = 0
        while ($read -lt $bytes.Length) {
            $count = $stream.Read($bytes, $read, $bytes.Length - $read)
            if ($count -le 0) { throw "Could not read $path to the end" }
            $read += $count
        }
    } finally { $stream.Dispose() }
    $info.Refresh()
    if ($info.Length -ne $size -or $info.LastWriteTimeUtc -ne $modified -or $bytes.Length -ne $size) { return $null }
    return , $bytes
}

function Compress-Bytes([byte[]]$bytes) {
    $memory = New-Object IO.MemoryStream
    $gzip = New-Object IO.Compression.GZipStream($memory, [IO.Compression.CompressionMode]::Compress, $true)
    try { $gzip.Write($bytes, 0, $bytes.Length) } finally { $gzip.Dispose() }
    return , $memory.ToArray()
}

function Get-Sha256Hex([byte[]]$bytes) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return -join ($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') }) } finally { $sha.Dispose() }
}

try {
    $config = Get-Content (Join-Path $dir 'config.json') -Raw | ConvertFrom-Json
    if (-not $config.dataDir -or -not $config.files) { throw 'config.json needs dataDir and files' }
    # Separate files so the first real run uploads even if a dry run already saw these files.
    $statePath = Join-Path $dir $(if ($config.url) { 'last-upload.json' } else { 'last-dry-run.json' })

    # The token travels in a header: only over https, except to this same PC while developing.
    if ($config.url) {
        $uri = [Uri]$config.url
        if ($uri.Scheme -ne 'https' -and @('localhost', '127.0.0.1') -notcontains $uri.Host) {
            throw 'url must start with https://'
        }
    }

    $files = [ordered]@{}
    foreach ($file in $config.files) {
        $bytes = Read-SharedFile (Join-Path $config.dataDir $file)
        if ($null -eq $bytes) {
            # Ventas 32 was writing it: nothing is sent and nothing is saved, so the next run starts over.
            Write-Log 'file changed while reading, retrying next run'
            exit 0
        }
        $files[[IO.Path]::GetFileNameWithoutExtension($file)] = $bytes
    }

    $lines = foreach ($name in $files.Keys) { '{0}:{1}' -f $name, (Get-Sha256Hex $files[$name]) }
    $hash = Get-Sha256Hex ([Text.Encoding]::UTF8.GetBytes(($lines -join "`n")))

    if (Test-Path $statePath) {
        try {
            $state = Get-Content $statePath -Raw | ConvertFrom-Json
            $uploadedAt = [DateTime]::Parse($state.uploadedAt, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind)
            if ($state.hash -eq $hash -and ([DateTime]::UtcNow - $uploadedAt).TotalHours -lt $heartbeatHours) { exit 0 }
        } catch {
            # An unreadable state only means uploading again.
        }
    }

    $payload = [ordered]@{}
    $total = 0
    foreach ($name in $files.Keys) {
        $payload[$name] = Compress-Bytes $files[$name]
        $total += $payload[$name].Length
    }
    if ($total -gt $maxPayloadBytes) {
        throw ('payload {0} bytes exceeds the 4 MB upload limit' -f $total)
    }

    if (-not $config.url) {
        Write-Log ('Dry run: would upload {0} files, {1} bytes compressed, sha256 {2}' -f $files.Count, $total, $hash)
    } else {
        Add-Type -AssemblyName System.Net.Http
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $client = New-Object System.Net.Http.HttpClient
        $form = New-Object System.Net.Http.MultipartFormDataContent
        try {
            $client.Timeout = [TimeSpan]::FromSeconds(60)
            $client.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $config.token)
            foreach ($name in $payload.Keys) {
                $part = New-Object System.Net.Http.ByteArrayContent(, $payload[$name])
                $part.Headers.ContentType = New-Object System.Net.Http.Headers.MediaTypeHeaderValue('application/gzip')
                # Quoted by hand: the server's multipart parser rejects the unquoted names that .NET writes by default.
                $part.Headers.ContentDisposition = New-Object System.Net.Http.Headers.ContentDispositionHeaderValue('form-data')
                $part.Headers.ContentDisposition.Name = '"' + $name + '"'
                $part.Headers.ContentDisposition.FileName = '"' + $name + '.gz"'
                $form.Add($part)
            }
            $response = $client.PostAsync($config.url, $form).GetAwaiter().GetResult()
            $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
            if (-not $response.IsSuccessStatusCode) {
                throw ('Server answered {0}: {1}' -f [int]$response.StatusCode, $body.Substring(0, [Math]::Min(300, $body.Length)))
            }
            Write-Log ('Uploaded {0} files, {1} bytes compressed, server answered {2}' -f $files.Count, $total, [int]$response.StatusCode)
        } finally {
            $form.Dispose()
            $client.Dispose()
        }
    }
    # Saved only after success, so a failed upload is retried on the next run.
    @{ hash = $hash; uploadedAt = [DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -Path $statePath
} catch {
    Write-Log ('Error: {0}' -f $_.Exception.Message)
    exit 1
}
