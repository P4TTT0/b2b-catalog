# Ventas 32 agent

A PowerShell script that runs on the distributor's PC and uploads the Ventas 32 data files to the site. It reads, compresses and sends; the server parses and decides, so a change never needs a visit to that PC. It needs nothing installed (Windows PowerShell 5.1).

## Install

1. Copy this folder to the PC, for example `C:\lionel-sync`. Install from that copy, never from the repository clone: `install.ps1` restricts the folder it runs from to SYSTEM and Administrators, which would lock down the clone, including `.git`.
2. Copy `config.example.json` to `config.json` and fill it in:

   | Key | Meaning |
   |-----|---------|
   | `dataDir` | Folder with the `.DBF` files, `C:\shared\VENTAS\US01`. |
   | `files` | Files to upload, each one sent under its base name (`FRGVLP00`). The site needs these four and refuses an upload without any of them: `FRGVLP00.DBF` (prices), `FTGVAR00.DBF` (articles), `FTFFCC00.DBF` (rubros) and `FTFFCCSR.DBF` (subrubros). |
   | `url` | `https://<site>/api/ventas32/sync`. Anything but `https://` is refused, except `localhost` and `127.0.0.1` for development. Empty means dry run: it only logs what it would upload. |
   | `token` | The site's `VENTAS32_SYNC_TOKEN`: at least 32 random bytes. Generate one with `$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)` and set the same value in the host's environment. |

3. From an elevated PowerShell: `powershell -ExecutionPolicy Bypass -File .\install.ps1`. It restricts the whole folder to SYSTEM and Administrators (the token is in it, and the script runs as SYSTEM, so a user must not be able to edit it) and registers the task `Lionel Ventas 32 sync`, which runs as SYSTEM at startup and every 10 minutes. A run that fails is retried by the next one.

## How it works

- It reads each file with a shared lock, so Ventas 32 can stay open. If a file's size or modification time changes while it is being read, the copy may be torn: it logs `file changed while reading, retrying next run` and exits 0 without uploading or saving anything.
- It uploads when the combined SHA-256 changed, or when the last successful upload is over 6 hours old (so the site knows the agent is alive). The hash and the time are saved only after the server answers 2xx; a failure is retried on the next run.
- Each file is gzip-compressed and sent as one field of a `multipart/form-data` POST with `Authorization: Bearer <token>`.
- If the compressed payload is over 4 MB (Vercel caps request bodies at 4.5 MB) it does not upload: it logs `payload N bytes exceeds the 4 MB upload limit` and exits 1, without saving the hash. The real files compress to about 200 KB, so this is only a guard; the admin panel and the stale alert show a sync that stops arriving.
- It logs to `agent.log` (rotated at 1 MB, keeping one `agent.log.old`) and exits 1 on any failure.

## Run by hand and uninstall

- Run once: `powershell -ExecutionPolicy Bypass -File .\sync.ps1`, then read `agent.log`. To force an upload, delete `last-upload.json`.
- Uninstall: `Unregister-ScheduledTask -TaskName 'Lionel Ventas 32 sync' -Confirm:$false`, then delete the folder.
