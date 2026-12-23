# Codex command environment

This project requires Node.js 26.15.1. Before running `node`, `npm`, `npx`, or a package script through Codex's PowerShell command tool, prepend the installed Node directory in that same command invocation:

```powershell
$env:PATH = 'D:\nvm\v26.15.1;' + $env:PATH
node -v
```

The expected version is `v26.15.1`. The NVM shim does not resolve this version in Codex's command environment, even though it works in the user's interactive terminal. Use `D:\nvm\v26.15.1\npm.cmd` if PowerShell selects `npm.ps1` or the shim unexpectedly.
