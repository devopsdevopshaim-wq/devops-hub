# The real installer on a real Windows (.github/workflows/desktop-test.yml): clicks through its pages as a person does, takes pictures of
# the choice page, and checks what the program then downloads. Run 1 installs little, run 2 (the same file again) adds the big editor.
param([string]$Setup, [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Collections, System.Linq @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class Win {
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p, Each f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder b, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, int m, IntPtr w, StringBuilder l, int f, int t, out IntPtr r);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, int m, IntPtr w, string l, int f, int t, out IntPtr r);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  public struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  public class C { public IntPtr H; public string Kind, Text; public int Id; public bool On; }
  static string Cls(IntPtr h) { var b = new StringBuilder(200); GetClassName(h, b, 200); return b.ToString(); }
  static string Txt(IntPtr h) { var b = new StringBuilder(600); IntPtr r; SendMessageTimeout(h, 0x0D, (IntPtr)600, b, 2, 2000, out r); return b.ToString(); }
  static int Ask(IntPtr h, int m) { IntPtr r; SendMessageTimeout(h, m, IntPtr.Zero, (string)null, 2, 2000, out r); return (int)r; }
  public static List<IntPtr> Dialogs() { var l = new List<IntPtr>(); EnumWindows((h, x) => { if (IsWindowVisible(h) && IsWindowEnabled(h) && Cls(h) == "#32770") l.Add(h); return true; }, IntPtr.Zero); return l; }
  public static List<C> Controls(IntPtr d) { var l = new List<C>(); EnumChildWindows(d, (h, x) => { if (!IsWindowVisible(h)) return true; var k = Cls(h); int s = GetWindowLong(h, -16) & 15;
    if (k == "Button") k = s == 2 || s == 3 ? "Check" : s == 4 || s == 9 ? "Radio" : s == 7 ? "Group" : "Push"; l.Add(new C { H = h, Kind = k, Text = Txt(h), Id = GetDlgCtrlID(h), On = (k == "Check" || k == "Radio") && Ask(h, 0xF0) == 1 }); return true; }, IntPtr.Zero); return l; }
  // as the dialog itself hears a press: works also when the window is not in front
  public static void Press(IntPtr d, C b) { PostMessage(d, 0x111, (IntPtr)b.Id, b.H); }
  public static void Tick(IntPtr h, bool on) { IntPtr r; SendMessageTimeout(h, 0xF1, (IntPtr)(on ? 1 : 0), (string)null, 2, 2000, out r); }
  public static int Pick(IntPtr combo, string t) { IntPtr r; SendMessageTimeout(combo, 0x14D, (IntPtr)(-1), t, 2, 2000, out r); return (int)r; }
}
"@
New-Item -ItemType Directory -Force $Out | Out-Null
$data = "$env:APPDATA\Frame Studio"

# a picture of the window (or the screen), as a file and in the log: the log can be read where the artifact cannot
function Shot($n, $h) {
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $x = 0; $y = 0; $w = $b.Width; $t = $b.Height
  if ($h) { [Win]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 250; $r = New-Object Win+R; [Win]::GetWindowRect($h, [ref]$r) | Out-Null; $x = $r.L; $y = $r.T; $w = $r.Rt - $r.L; $t = $r.B - $r.T }
  try {
    $i = New-Object System.Drawing.Bitmap $w, $t; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($x, $y, 0, 0, $i.Size); $i.Save("$Out\$n.png"); $k = [Math]::Min(1, 760 / $w)
    $s = New-Object System.Drawing.Bitmap $i, ([int]($w * $k)), ([int]($t * $k)); $m = New-Object System.IO.MemoryStream; $s.Save($m, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $e = [Convert]::ToBase64String($m.ToArray()); for ($o = 0; $o -lt $e.Length; $o += 8000) { Write-Host "SHOT $n $($e.Substring($o, [Math]::Min(8000, $e.Length - $o)))" }
  } catch { Write-Host "no picture of $n : $($_.Exception.Message)" }
}

# the whole wizard. $want: the boxes on the page are, in order, magnets ai designer clip booth strips qr frames engine guide
$keys = 'magnets', 'ai', 'designer', 'clip', 'booth', 'strips', 'qr', 'frames', 'engine', 'guide'
function Wizard($name, $want, $lang) {
  $p = Start-Process $Setup -PassThru; $picked = $null; $until = (Get-Date).AddMinutes(4); $last = ''
  while ((Get-Date) -lt $until) {
    Start-Sleep -Milliseconds 600; $ds = [Win]::Dialogs()
    if ($p.HasExited -and -not $ds.Count) { break }
    foreach ($d in $ds) {
      $c = [Win]::Controls($d); $sig = ($c | Where-Object { $_.Text } | ForEach-Object { $_.Text -replace '\s+', ' ' }) -join ' | '
      if (-not $c.Count) { continue }; $new = $sig -ne $last; if ($new) { Write-Host "[$name] $($sig.Substring(0, [Math]::Min(300, $sig.Length)))"; $last = $sig }
      $combo = @($c | Where-Object Kind -eq 'ComboBox'); $boxes = @($c | Where-Object Kind -eq 'Check'); $push = @($c | Where-Object { $_.Kind -eq 'Push' -and [Win]::IsWindowEnabled($_.H) })
      if ($combo.Count) { $n = [Win]::Pick($combo[0].H, $lang); Write-Host "[$name] language $lang = $n"; if ($new) { Shot "$name-0-language" $d } }
      if ($boxes.Count -eq 10 -and -not $picked) {
        $picked = ($boxes | ForEach-Object { [int]$_.On }) -join ''; Shot "$name-1-before" $d
        for ($i = 0; $i -lt 10; $i++) { [Win]::Tick($boxes[$i].H, [bool]$want[$keys[$i]]) }
        Start-Sleep -Milliseconds 500; Shot "$name-2-chosen" $d
      }
      $wizard = @($c | Where-Object Id -eq 1028).Count
      if (-not $combo.Count -and -not $wizard -and $new) { Shot "$name-3-message" $d }
      $go = @($push | Where-Object Id -eq 1); if (-not $go.Count -and -not $wizard) { $go = @($push | Where-Object Id -eq 2) }
      if ($go.Count) { [Win]::Press($d, $go[0]) }
    }
  }
  if (-not $picked) { Shot "$name-4-stuck"; throw "$name : the choice page was not seen" }
  return $picked
}
function Check($ok, $what) { if ($ok) { Write-Host "ok   $what" } else { Write-Host "FAIL $what"; $script:bad++ } }
function Installed { $j = "$data\parts\index.json"; if (Test-Path $j) { @((Get-Content $j -Raw | ConvertFrom-Json).PSObject.Properties.Name) } else { @() } }
function WaitFor([scriptblock]$f, $sec) { $u = (Get-Date).AddSeconds($sec); while ((Get-Date) -lt $u) { if (& $f) { return $true }; Start-Sleep 2 }; return $false }
function Stop-App { Get-Process 'Frame Studio' -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
$bad = 0

# the program reads the live site first, and that is still the version before this one: without it the program shows its own copy
Add-Content "$env:SystemRoot\System32\drivers\etc\hosts" "`r`n127.0.0.1 devopsdevopshaim-wq.github.io"; ipconfig /flushdns | Out-Null
$had = Wizard 'first' @{ ai = 1; booth = 1 } 'עברית'
Check ($had -eq '1111111110') "a new computer: everything ticked but the guide ($had)"
$exe = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter 'Frame Studio.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
Check ([bool]$exe) "installed: $($exe.FullName)"
if (-not (Get-Process 'Frame Studio' -ErrorAction SilentlyContinue)) { Start-Process $exe.FullName }
Check (WaitFor { @(Installed | Where-Object { $_ -like '*models/style/*' }).Count -eq 4 } 120) 'the photo booth styles were downloaded and checked'
Shot 'first-5-program'; $l = Installed
Check (-not @($l | Where-Object { $_ -match 'models/pro|clip/|guide/' }).Count) "nothing that was not ticked ($($l.Count) files)"
Start-Sleep 25; $ai = [int]((Get-ChildItem "$data\local-ai" -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB); Shot 'first-6-later'
Check ($ai -lt 1) "the 5.5GB engine was not downloaded ($ai MB)"
Get-Content "$data\parts.ini"; $mb = [int]((Get-ChildItem $exe.DirectoryName -Recurse | Measure-Object Length -Sum).Sum / 1MB); Write-Host "on the disk: $mb MB"
Set-Content "$data\keep.txt" 'mine'; Stop-App

$had = Wizard 'again' @{ ai = 1; designer = 1 } 'English'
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
