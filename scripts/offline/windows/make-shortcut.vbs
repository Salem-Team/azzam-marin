Set sh = CreateObject("WScript.Shell")
dir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
Set s = sh.CreateShortcut(sh.SpecialFolders("Desktop") & "\Azzam Marine.lnk")
s.TargetPath = dir & "\Azzam.bat"
s.WorkingDirectory = dir
s.IconLocation = dir & "\app\public\favicon.ico"
s.WindowStyle = 7
s.Save
