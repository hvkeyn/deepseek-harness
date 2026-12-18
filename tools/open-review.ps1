# Run Open Code Review in delegation mode and print a review plan.
#
#   pwsh tools/open-review.ps1                      # workspace changes
#   pwsh tools/open-review.ps1 -From main           # branch against main
#   pwsh tools/open-review.ps1 -Commit abc123       # one commit
#   pwsh tools/open-review.ps1 -Install             # install the CLI first
#
# Prints the reviewable files and the rule groups, then the git commands the
# reviewer runs. It never calls a model by itself.
[CmdletBinding()]
param(
  [string]$From,
  [string]$To,
  [string]$Commit,
  [string[]]$Exclude,
  [switch]$Install,
  [int]$MaxFiles = 20
)

$ErrorActionPreference = 'Stop'

function Find-Ocr {
  $command = Get-Command ocr -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  return $null
}

if ($Install) {
  Write-Host 'Installing @alibaba-group/open-code-review globally...'
  npm install -g @alibaba-group/open-code-review
}

$ocr = Find-Ocr
if (-not $ocr) {
  Write-Host 'ocr is not installed. Run: npm install -g @alibaba-group/open-code-review'
  Write-Host 'or: powershell -File install.ps1 (Windows) / bash install.sh (Linux/macOS)'
  exit 2
}

$version = (& ocr --version) -join ' '
Write-Host "ocr: $version"

$scope = @()
if ($From) { $scope += @('--from', $From) }
if ($To) { $scope += @('--to', $To) }
if ($Commit) { $scope += @('--commit', $Commit) }
if ($Exclude) { $scope += @('--exclude', ($Exclude -join ',')) }

$previewJson = & ocr delegate preview @scope --format json 2>&1 | Out-String
try { $preview = $previewJson | ConvertFrom-Json } catch {
  Write-Host $previewJson
  throw 'ocr delegate preview did not return JSON'
}

Write-Host "mode: $($preview.mode)"
if ($preview.merge_base) { Write-Host "merge_base: $($preview.merge_base)" }
Write-Host "reviewable: $($preview.reviewable_count)  excluded: $($preview.excluded_count)"

$files = @($preview.reviewable_files)
if ($files.Count -eq 0) {
  Write-Host 'Nothing to review in this scope.'
  exit 0
}

$shown = $files | Select-Object -First $MaxFiles
Write-Host ''
Write-Host 'Files (path, status, +ins/-del):'
foreach ($file in $shown) {
  Write-Host ("  {0}  {1}  +{2}/-{3}" -f $file.path, $file.status, $file.insertions, $file.deletions)
}
if ($files.Count -gt $shown.Count) { Write-Host "  ... and $($files.Count - $shown.Count) more" }

$paths = $shown | ForEach-Object { $_.path }
$ruleJson = & ocr delegate rule @scope --format json @paths 2>&1 | Out-String
$groups = @()
try { $groups = @(($ruleJson | ConvertFrom-Json).groups) } catch { Write-Host $ruleJson }
Write-Host ''
Write-Host "rule groups: $($groups.Count)"
foreach ($group in $groups) {
  $name = if ($group.pattern) { $group.pattern } elseif ($group.path) { $group.path } else { '(default)' }
  Write-Host ("  {0}: {1} file(s)" -f $name, @($group.files).Count)
}

Write-Host ''
Write-Host 'Next: read each diff, then judge against the rule groups.'
if ($preview.mode -eq 'range' -and $preview.merge_base) {
  Write-Host ("  git --no-pager diff --no-ext-diff --no-textconv --no-color {0}..{1} -- `"<path>`"" -f $preview.merge_base, $preview.to)
} elseif ($preview.mode -eq 'commit') {
  Write-Host ("  git --no-pager show --no-ext-diff --no-textconv --no-color {0} -- `"<path>`"" -f $preview.commit)
} else {
  Write-Host '  git --no-pager diff --no-ext-diff --no-textconv --no-color HEAD -- "<path>"   # plus reading new files whole'
}
