param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('install', 'chain', 'deploy', 'start', 'test', 'compile', 'next:build', 'next:check-types', 'next:lint')]
  [string]$Task
)

$ErrorActionPreference = 'Stop'

if (-not ('CertRegistry.ShortPath' -as [type])) {
  Add-Type -Namespace CertRegistry -Name ShortPath -MemberDefinition '[System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet=System.Runtime.InteropServices.CharSet.Unicode, SetLastError=true)] public static extern uint GetShortPathName(string longPath, System.Text.StringBuilder shortPath, uint bufferLength);'
}

$buffer = [System.Text.StringBuilder]::new(1024)
$length = [CertRegistry.ShortPath]::GetShortPathName($PSScriptRoot, $buffer, [uint32]$buffer.Capacity)
if ($length -eq 0 -or $length -ge $buffer.Capacity) {
  throw 'Could not determine the short path to the project.'
}

$shortPath = $buffer.ToString()
if ($shortPath -match '[^\x00-\x7F]') {
  throw 'The project has no ASCII short path. Move it to a path with Latin characters.'
}

$command = 'cd /d "' + $shortPath + '" && node .yarn\releases\yarn-4.18.1.cjs ' + $Task
& cmd.exe /d /c $command
if ($LASTEXITCODE -ne 0) {
  throw "Yarn task '$Task' failed with exit code $LASTEXITCODE."
}
