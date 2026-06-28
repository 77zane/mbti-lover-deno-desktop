using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Windows.Forms;

internal static class MBTILoverLauncher
{
    [STAThread]
    private static int Main(string[] args)
    {
        string appDir = AppDomain.CurrentDomain.BaseDirectory;
        string cefExe = Path.Combine(appDir, "laufey.exe");
        string webviewExe = Path.Combine(appDir, "laufey_webview.exe");
        string backendExe = File.Exists(cefExe) ? cefExe : webviewExe;
        string runtimeDll = Path.Combine(appDir, "MBTI-Lover.dll");

        if (!File.Exists(backendExe) || !File.Exists(runtimeDll))
        {
            MessageBox.Show(
                "MBTI Lover desktop runtime files are missing. Please keep MBTI-Lover.exe, the Laufey backend files, and MBTI-Lover.dll in the same folder.",
                "MBTI Lover",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
            return 1;
        }

        var arguments = new StringBuilder();
        arguments.Append("--runtime ");
        arguments.Append(Quote(runtimeDll));

        foreach (string arg in args)
        {
            arguments.Append(' ');
            arguments.Append(Quote(arg));
        }

        using (var process = Process.Start(new ProcessStartInfo
        {
            FileName = backendExe,
            Arguments = arguments.ToString(),
            WorkingDirectory = appDir,
            UseShellExecute = false,
            CreateNoWindow = true
        }))
        {
            if (process == null) return 1;
            process.WaitForExit();
            return process.ExitCode;
        }
    }

    private static string Quote(string value)
    {
        return "\"" + value.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
    }
}
