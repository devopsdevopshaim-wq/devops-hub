# The real installer on a real Windows (.github/workflows/desktop-test.yml): clicks through its pages as a person does, takes pictures of
# the choice page, and checks what the program then downloads. Run 1 installs little, run 2 (the same file again) adds the big editor.
param([string]$Setup, [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
$A = [System.Windows.Automation.AutomationElement]; $T = [System.Windows.Automation.TreeScope]; $any = [System.Windows.Automation.Condition]::TrueCondition
New-Item -ItemType Directory -Force $Out | Out-Null
$data = "$env:APPDATA\Frame Studio"; $dir = "$env:LOCALAPPDATA\Programs\frame-studio-desktop"

function Shot($n) { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$Out\$n.png"); $g.Dispose(); $i.Dispose() }
# every control of the installer's windows (its class is always #32770)
function Controls { foreach ($w in $A::RootElement.FindAll($T::Children, $any)) { try { if ($w.Current.ClassName -eq '#32770') { foreach ($c in $w.FindAll($T::Descendants, $any)) { $c } } } catch { } } }
function Kind($c) { $c.Current.ControlType.ProgrammaticName -replace 'ControlType\.', '' }
function Press($c) { $c.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke() }
function Boxes { @(Controls | Where-Object { (Kind $_) -eq 'CheckBox' }) }
function IsOn($c) { $c.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Current.ToggleState -eq 'On' }

# the whole wizard. $want: the order of the boxes on the page is magnets ai designer clip booth strips qr frames engine guide
$keys = 'magnets', 'ai', 'designer', 'clip', 'booth', 'strips', 'qr', 'frames', 'engine', 'guide'
function Wizard($name, $want, $lang) {
  $p = Start-Process $Setup -PassThru; $seen = @{}; $picked = $null; $until = (Get-Date).AddMinutes(6); $last = ''
  while ((Get-Date) -lt $until) {
    Start-Sleep -Milliseconds 700
    if ($p.HasExited -and $picked) { break }
    $c = @(Controls); if (-not $c.Count) { continue }
    $sig = ($c | ForEach-Object { try { $_.Current.Name } catch { '' } }) -join '|'
    if ($sig -ne $last) { Write-Host "[$name] $($sig.Substring(0, [Math]::Min(260, $sig.Length)))"; $last = $sig }
    $boxes = @($c | Where-Object { (Kind $_) -eq 'CheckBox' })
    $combo = @($c | Where-Object { (Kind $_) -eq 'ComboBox' })
    $buttons = @($c | Where-Object { (Kind $_) -eq 'Button' -and $_.Current.IsEnabled })
    $radio = @($c | Where-Object { (Kind $_) -eq 'RadioButton' })
    try {
      if ($combo.Count -and -not $seen.lang) {      # the language question
        $seen.lang = 1; $combo[0].SetFocus(); [System.Windows.Forms.SendKeys]::SendWait($lang); Start-Sleep -Milliseconds 400; Shot "$name-0-language"; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}'); continue
      }
      if ($boxes.Count -ge 10) {
        $had = ($boxes | ForEach-Object { [int](IsOn $_) }) -join ''; Shot "$name-1-before"
        for ($i = 0; $i -lt 10; $i++) { if ((IsOn $boxes[$i]) -ne [bool]$want[$keys[$i]]) { $boxes[$i].GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Toggle() } }
        Start-Sleep -Milliseconds 300; Shot "$name-2-chosen"; $picked = $had
      }
      foreach ($r in $radio) { if (-not $seen.agree -and $r.Current.AutomationId -eq '1034') { $r.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern).Select(); $seen.agree = 1 } }
      # a message box has an OK button (id 2 or 1) and no "next" button of the wizard (id 1 with a cancel beside it)
      $next = @($buttons | Where-Object { $_.Current.AutomationId -eq '1' }); $ok = @($buttons | Where-Object { $_.Current.AutomationId -eq '2' -and $_.Current.Name -match 'OK|אישור' })
      if ($ok.Count) { Shot "$name-3-message"; Press $ok[0] } elseif ($next.Count) { Press $next[0] }
    } catch { Write-Host "[$name] $($_.Exception.Message)" }
  }
  Shot "$name-4-end"; if (-not $picked) { throw "$name : the choice page was not seen" }
  return $picked
}
function Check($ok, $what) { if ($ok) { Write-Host "ok   $what" } else { Write-Host "FAIL $what"; $script:bad++ } }
function Installed { $j = "$data\parts\index.json"; if (Test-Path $j) { @((Get-Content $j -Raw | ConvertFrom-Json).PSObject.Properties.Name) } else { @() } }
function WaitFor([scriptblock]$f, $sec) { $u = (Get-Date).AddSeconds($sec); while ((Get-Date) -lt $u) { if (& $f) { return $true }; Start-Sleep 2 }; return $false }
function Stop-App { Get-Process 'Frame Studio' -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
$bad = 0

$had = Wizard 'first' @{ ai = 1; booth = 1 } 'H'
Check ($had -eq '1111111110') "a new computer: everything ticked but the guide ($had)"
$exe = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter 'Frame Studio.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
Check ([bool]$exe) "installed: $($exe.FullName)"
if (-not (Get-Process 'Frame Studio' -ErrorAction SilentlyContinue)) { Start-Process $exe.FullName }
Check (WaitFor { @(Installed | Where-Object { $_ -like '*models/style/*' }).Count -eq 4 } 120) 'the photo booth styles were downloaded and checked'
Shot 'first-5-program'; $l = Installed
Check (-not @($l | Where-Object { $_ -match 'models/pro|clip/|guide/' }).Count) "nothing that was not ticked ($($l.Count) files)"
Check (-not (Test-Path "$data\local-ai\models")) 'the 5.5GB engine was not downloaded'
Get-Content "$data\parts.ini"; $mb = [int]((Get-ChildItem $exe.DirectoryName -Recurse | Measure-Object Length -Sum).Sum / 1MB); Write-Host "on the disk: $mb MB"
Set-Content "$data\keep.txt" 'mine'; Stop-App

$had = Wizard 'again' @{ ai = 1; designer = 1 } 'E'
Check ($had -eq '0100100000') "the same file again shows the choice of now ($had)"
if (-not (Get-Process 'Frame Studio' -ErrorAction SilentlyContinue)) { Start-Process $exe.FullName }
Check (WaitFor { @(Installed | Where-Object { $_ -like '*models/pro/*' }).Count -eq 3 } 240) 'the big editor was added'
Check (-not @(Installed | Where-Object { $_ -match 'models/style' }).Count) 'the booth, no longer ticked, was removed'
Check (Test-Path "$data\keep.txt") 'the settings folder was kept'
Shot 'again-5-program'; Stop-App

# an update the program starts by itself: no pages, nothing changes
$ini = Get-Content "$data\parts.ini" -Raw; $u = Start-Process $Setup -ArgumentList '--updated', '/S' -PassThru; $u.WaitForExit(180000) | Out-Null; Stop-App
Check ((Get-Content "$data\parts.ini" -Raw) -eq $ini) 'an update keeps the choice'; Check (@(Installed | Where-Object { $_ -like '*models/pro/*' }).Count -eq 3) 'an update keeps the files'
if ($bad) { throw "$bad checks failed" }
