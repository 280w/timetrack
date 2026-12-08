param(
  [int]$SampleSeconds = 5,
  [int]$ParentPid = 0
)

$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'

Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class TTWin32
{
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowTextW(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

    [StructLayout(LayoutKind.Sequential)]
    public struct LASTINPUTINFO
    {
        public uint cbSize;
        public uint dwTime;
    }
}
'@

$lastInput = New-Object TTWin32+LASTINPUTINFO
$lastInput.cbSize = [System.Runtime.InteropServices.Marshal]::SizeOf($lastInput)
$titleBuffer = New-Object System.Text.StringBuilder 1024

while ($true) {
    if ($ParentPid -gt 0) {
        $parent = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue
        if ($null -eq $parent) { break }
    }

    $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $procName = ''
    $title = ''
    $idleSeconds = -1

    try {
        $hwnd = [TTWin32]::GetForegroundWindow()
        if ($hwnd -ne [IntPtr]::Zero) {
            [void][TTWin32]::GetWindowTextW($hwnd, $titleBuffer, $titleBuffer.Capacity)
            $title = $titleBuffer.ToString()
            $procId = 0
            [void][TTWin32]::GetWindowThreadProcessId($hwnd, [ref]$procId)
            if ($procId -gt 0) {
                $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
                if ($null -ne $p) { $procName = $p.ProcessName }
            }
        }

        [void][TTWin32]::GetLastInputInfo([ref]$lastInput)
        $tick = [int64]([Environment]::TickCount) -band 0xFFFFFFFF
        $last = [int64]$lastInput.dwTime
        $idleMs = ($tick - $last) -band 0xFFFFFFFF
        $idleSeconds = [math]::Round($idleMs / 1000.0, 1)
    } catch {
        $procName = ''
        $title = ''
        $idleSeconds = -1
    }

    $record = [ordered]@{
        ts    = $now
        proc  = $procName
        title = $title
        idle  = $idleSeconds
    }
    [Console]::Out.WriteLine(($record | ConvertTo-Json -Compress))
    [Console]::Out.Flush()
    Start-Sleep -Seconds $SampleSeconds
}
