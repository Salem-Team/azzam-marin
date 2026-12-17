' Run every 5 minutes by the "Azzam Marine server" scheduled task (install.bat).
' The watchdog in run-server.bat restarts the server within seconds; if the server is still
' down a minute later the watchdog itself is gone (seen after a low-memory crash), so start it again.
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
dir = fs.GetParentFolderName(WScript.ScriptFullName)
flag = sh.ExpandEnvironmentStrings("%TEMP%") & "\azzam-stop.flag"

If fs.FileExists(flag) Or IsUp() Then WScript.Quit 0
WScript.Sleep 60000
If fs.FileExists(flag) Or IsUp() Then WScript.Quit 0

On Error Resume Next
If Not fs.FolderExists(dir & "\logs") Then fs.CreateFolder dir & "\logs"
Set f = fs.OpenTextFile(dir & "\logs\server.log", 8, True)
f.WriteLine "[" & Now & "] 5-minute check: server and watchdog were down, starting them"
f.Close
On Error GoTo 0
sh.Run """" & dir & "\run-server.bat""", 0, False

Function IsUp()
  IsUp = False
  On Error Resume Next
  Set h = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  h.setTimeouts 1000, 1000, 3000, 3000
  h.Open "GET", "http://127.0.0.1:3456/api/health", False
  h.Send
  If Err.Number = 0 Then IsUp = (h.Status = 200)
End Function
