using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Runtime.InteropServices;

internal static class Program
{
    private const int SampleSeconds = 5;
    private const int IdleSeconds = 300;

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextW(IntPtr hWnd, StringBuilder text, int maxCount);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

    [DllImport("user32.dll")]
    private static extern bool GetLastInputInfo(ref LASTINPUTINFO info);

    [StructLayout(LayoutKind.Sequential)]
    private struct LASTINPUTINFO
    {
        public uint cbSize;
        public uint dwTime;
    }

    private static string _baseDir;
    private static string _samplesPath;
    private static string _statusPath;
    private static string _logPath;

    [STAThread]
    private static void Main(string[] args)
    {
        bool created;
        using (Mutex mutex = new Mutex(true, "Local\\TimeTrackCollector", out created))
        {
            if (!created) return;

            _baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string dataDir = Path.Combine(_baseDir, "data");
            Directory.CreateDirectory(dataDir);
            _samplesPath = Path.Combine(dataDir, "samples.jsonl");
            _statusPath = Path.Combine(dataDir, "status.txt");
            _logPath = Path.Combine(dataDir, "collector.log");

            Log("collector started");
            WriteStatus("starting");

            LASTINPUTINFO lastInput = new LASTINPUTINFO();
            lastInput.cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO));
            StringBuilder titleBuffer = new StringBuilder(1024);

            while (true)
            {
                try
                {
                    if (IsPausedByDsh())
                    {
                        WriteStatus("paused by DSH");
                        Thread.Sleep(2000);
                        continue;
                    }

                    long now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                    string proc = "";
                    string title = "";
                    double idle = -1;

                    IntPtr hwnd = GetForegroundWindow();
                    if (hwnd != IntPtr.Zero)
                    {
                        titleBuffer.Length = 0;
                        GetWindowTextW(hwnd, titleBuffer, titleBuffer.Capacity);
                        title = titleBuffer.ToString();

                        uint processId;
                        GetWindowThreadProcessId(hwnd, out processId);
                        if (processId > 0)
                        {
                            try
                            {
                                Process process = Process.GetProcessById((int)processId);
                                proc = process.ProcessName;
                            }
                            catch
                            {
                                proc = "";
                            }
                        }
                    }

                    try
                    {
                        GetLastInputInfo(ref lastInput);
                        long tick = (long)(Environment.TickCount & 0xFFFFFFFF);
                        long last = (long)lastInput.dwTime;
                        long idleMs = (tick - last) & 0xFFFFFFFF;
                        idle = Math.Round(idleMs / 1000.0, 1);
                    }
                    catch
                    {
                        idle = -1;
                    }

                    string line = "{\"ts\":" + now
                        + ",\"proc\":\"" + Json(proc)
                        + "\",\"title\":\"" + Json(title)
                        + "\",\"idle\":" + (idle < 0 ? "-1" : idle.ToString(System.Globalization.CultureInfo.InvariantCulture))
                        + "}";
                    AppendLine(_samplesPath, line);
                    WriteStatus("running | " + proc + " | idle=" + idle + "s");
                }
                catch (Exception error)
                {
                    Log("sample failed: " + error.Message);
                    WriteStatus("error: " + error.Message);
                }

                Thread.Sleep(SampleSeconds * 1000);
            }
        }
    }

    private static bool IsPausedByDsh()
    {
        string flag = Path.Combine(_baseDir, "active.flag");
        if (!File.Exists(flag)) return false;
        try
        {
            string text = File.ReadAllText(flag).Trim();
            int pid;
            if (int.TryParse(text, out pid) && pid > 0)
            {
                try
                {
                    Process.GetProcessById(pid);
                    return true;
                }
                catch
                {
                    // DSH is gone; a stale flag should not pause collection forever
                    return false;
                }
            }
        }
        catch
        {
            return false;
        }
        return false;
    }

    private static void AppendLine(string path, string line)
    {
        using (FileStream stream = new FileStream(path, FileMode.Append, FileAccess.Write, FileShare.ReadWrite))
        using (StreamWriter writer = new StreamWriter(stream, new UTF8Encoding(false)))
        {
            writer.WriteLine(line);
        }
    }

    private static void WriteStatus(string text)
    {
        try
        {
            File.WriteAllText(_statusPath, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " | " + text + Environment.NewLine, new UTF8Encoding(false));
        }
        catch
        {
            // status is informational only
        }
    }

    private static void Log(string message)
    {
        try
        {
            File.AppendAllText(_logPath,
                DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + message + Environment.NewLine,
                new UTF8Encoding(false));
        }
        catch
        {
            // never crash because logging failed
        }
    }

    private static string Json(string value)
    {
        if (value == null) return "";
        StringBuilder builder = new StringBuilder(value.Length + 8);
        foreach (char ch in value)
        {
            switch (ch)
            {
                case '\\': builder.Append("\\\\"); break;
                case '"': builder.Append("\\\""); break;
                case '\n': builder.Append("\\n"); break;
                case '\r': builder.Append("\\r"); break;
                case '\t': builder.Append("\\t"); break;
                default:
                    if (ch < 32) builder.Append("\\u").Append(((int)ch).ToString("x4"));
                    else builder.Append(ch);
                    break;
            }
        }
        return builder.ToString();
    }
}
