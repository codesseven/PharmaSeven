// PHARMA SEVEN - Native Windows Desktop Launcher
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Compiles into a single standalone Windows executable: PharmaSeven.exe

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

namespace PharmaSeven
{
    static class Program
    {
        private static Process serverProcess = null;
        private static NotifyIcon trayIcon = null;
        private static Mutex singleInstanceMutex = null;
        private const string MutexName = "PharmaSeven_App_Single_Instance_Mutex";
        private const int AppPort = 5000;
        private const string AppUrl = "http://localhost:5000";

        [STAThread]
        static void Main(string[] args)
        {
            // 1. Single Instance Protection
            bool isFirstInstance;
            singleInstanceMutex = new Mutex(true, MutexName, out isFirstInstance);
            if (!isFirstInstance)
            {
                // Already running, just open app window
                LaunchAppWindow();
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string baseDir = AppDomain.CurrentDomain.BaseDirectory;

            // 2. Start Local Server if not already active
            if (!IsServerRunning(AppPort))
            {
                StartServer(baseDir);
                WaitForServer(AppUrl, 10);
            }

            // 3. Launch Desktop App Window (Edge / Chrome App Mode)
            LaunchAppWindow();

            // 4. Create System Tray Icon
            SetupSystemTray(baseDir);

            // 5. Check Secure Update Server asynchronously in background
            ThreadPool.QueueUserWorkItem(_ => CheckForLauncherUpdates(false));

            // 6. Run message loop
            Application.Run();

            // Cleanup on exit
            Shutdown();
        }

        private static bool IsServerRunning(int port)
        {
            try
            {
                using (var tcp = new TcpClient())
                {
                    var result = tcp.BeginConnect("127.0.0.1", port, null, null);
                    bool success = result.AsyncWaitHandle.WaitOne(300);
                    if (success && tcp.Connected)
                    {
                        tcp.EndConnect(result);
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        private static void StartServer(string baseDir)
        {
            try
            {
                string backendDir = Path.Combine(baseDir, "backend");
                string scriptPath = Path.Combine(backendDir, "dist", "src", "main.js");
                string workingDir = backendDir;
                if (!File.Exists(scriptPath))
                {
                    scriptPath = Path.Combine(baseDir, "server", "index.js");
                    workingDir = baseDir;
                }

                var psi = new ProcessStartInfo
                {
                    FileName = "node.exe",
                    Arguments = "\"" + scriptPath + "\"",
                    WorkingDirectory = workingDir,
                    CreateNoWindow = true,
                    UseShellExecute = false,
                    WindowStyle = ProcessWindowStyle.Hidden
                };

                serverProcess = Process.Start(psi);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Failed to launch PharmaSeven local server:\n" + ex.Message + "\n\nPlease ensure Node.js is installed.",
                    "PharmaSeven Launcher Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static void WaitForServer(string url, int maxSeconds)
        {
            int elapsed = 0;
            while (elapsed < maxSeconds * 10)
            {
                try
                {
                    var req = (HttpWebRequest)WebRequest.Create(url);
                    req.Timeout = 400;
                    req.Method = "GET";
                    using (var res = (HttpWebResponse)req.GetResponse())
                    {
                        if (res.StatusCode == HttpStatusCode.OK) return;
                    }
                }
                catch
                {
                    Thread.Sleep(100);
                    elapsed++;
                }
            }
        }

        private static void LaunchAppWindow()
        {
            string edgePath1 = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
            string edgePath2 = @"C:\Program Files\Microsoft\Edge\Application\msedge.exe";
            string chromePath1 = @"C:\Program Files\Google\Chrome\Application\chrome.exe";
            string chromePath2 = @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe";

            string browserPath = null;
            if (File.Exists(edgePath1)) browserPath = edgePath1;
            else if (File.Exists(edgePath2)) browserPath = edgePath2;
            else if (File.Exists(chromePath1)) browserPath = chromePath1;
            else if (File.Exists(chromePath2)) browserPath = chromePath2;

            if (browserPath != null)
            {
                try
                {
                    // Launch in clean Standalone App Mode (No URL bar, no tabs)
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = browserPath,
                        Arguments = "--app=" + AppUrl + " --window-size=1366,768 --start-maximized",
                        UseShellExecute = true
                    });
                    return;
                }
                catch { }
            }

            // Fallback: Default system browser
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = AppUrl,
                    UseShellExecute = true
                });
            }
            catch { }
        }

        private static void SetupSystemTray(string baseDir)
        {
            trayIcon = new NotifyIcon();
            trayIcon.Text = "PharmaSeven - Enterprise POS & Pharmacy ERP";
            
            // System application icon
            trayIcon.Icon = SystemIcons.Shield;

            var contextMenu = new ContextMenuStrip();
            contextMenu.Items.Add("🚀 Open POS Terminal", null, (s, e) => LaunchAppWindow());
            contextMenu.Items.Add("📁 Open Database & Backups", null, (s, e) => {
                string dataFolder = Path.Combine(baseDir, "server", "data");
                if (Directory.Exists(dataFolder))
                {
                    Process.Start("explorer.exe", "\"" + dataFolder + "\"");
                }
            });
            contextMenu.Items.Add("🔄 Check for Updates", null, (s, e) => ThreadPool.QueueUserWorkItem(_ => CheckForLauncherUpdates(true)));
            contextMenu.Items.Add("🔁 Restart Local Server", null, (s, e) => {
                try
                {
                    if (serverProcess != null && !serverProcess.HasExited)
                    {
                        serverProcess.Kill();
                    }
                }
                catch { }
                StartServer(baseDir);
                WaitForServer(AppUrl, 8);
                LaunchAppWindow();
            });
            contextMenu.Items.Add(new ToolStripSeparator());
            contextMenu.Items.Add("❌ Exit PharmaSeven", null, (s, e) => {
                Shutdown();
                Application.Exit();
            });

            trayIcon.ContextMenuStrip = contextMenu;
            trayIcon.Visible = true;
            trayIcon.DoubleClick += (s, e) => LaunchAppWindow();
        }

        private static void Shutdown()
        {
            try
            {
                if (trayIcon != null)
                {
                    trayIcon.Visible = false;
                    trayIcon.Dispose();
                    trayIcon = null;
                }

                if (serverProcess != null && !serverProcess.HasExited)
                {
                    serverProcess.Kill();
                    serverProcess = null;
                }

                if (singleInstanceMutex != null)
                {
                    singleInstanceMutex.ReleaseMutex();
                    singleInstanceMutex = null;
                }
            }
            catch { }
        }

        private static string ExtractJsonStringField(string json, string field)
        {
            if (string.IsNullOrEmpty(json)) return "";
            string key = "\"" + field + "\":\"";
            int idx = json.IndexOf(key, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return "";
            int start = idx + key.Length;
            int end = json.IndexOf("\"", start, StringComparison.Ordinal);
            return end > start ? json.Substring(start, end - start) : "";
        }

        private static void CheckForLauncherUpdates(bool interactive)
        {
            try
            {
                string checkUrl = AppUrl + "/api/updates/windows/latest?currentVersion=1.0.0&channel=STABLE";
                var req = (HttpWebRequest)WebRequest.Create(checkUrl);
                req.Timeout = 4000;
                req.Method = "GET";
                using (var res = (HttpWebResponse)req.GetResponse())
                using (var reader = new StreamReader(res.GetResponseStream()))
                {
                    string body = reader.ReadToEnd();
                    bool updateAvailable = body.IndexOf("\"updateAvailable\":true", StringComparison.OrdinalIgnoreCase) >= 0;
                    string latestVersion = ExtractJsonStringField(body, "latestVersion");
                    if (updateAvailable && trayIcon != null)
                    {
                        trayIcon.ShowBalloonTip(
                            5000,
                            "PHARMA SEVEN Update Available (v" + latestVersion + ")",
                            "Click inside PHARMA SEVEN Desktop to securely verify & install update v" + latestVersion + ".",
                            ToolTipIcon.Info
                        );
                    }
                    else if (interactive)
                    {
                        MessageBox.Show(
                            "PHARMA SEVEN is up to date (Checked: " + checkUrl + ").",
                            "PHARMA SEVEN Update Status",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Information
                        );
                    }
                }
            }
            catch (Exception ex)
            {
                if (interactive)
                {
                    MessageBox.Show(
                        "Unable to reach update server right now:\n" + ex.Message,
                        "PHARMA SEVEN Update Check",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Warning
                    );
                }
            }
        }
    }
}
