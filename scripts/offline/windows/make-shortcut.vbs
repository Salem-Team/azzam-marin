' Puts "Azzam Marine" on the desktop and in the Start menu; it opens the app window silently.
Set sh = CreateObject("WScript.Shell")
dir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
For Each place In Array(sh.SpecialFolders("Desktop"), sh.SpecialFolders("Programs"))
  Set s = sh.CreateShortcut(place & "\Azzam Marine.lnk")
  s.TargetPath = sh.ExpandEnvironmentStrings("%WINDIR%\System32\wscript.exe")
  s.Arguments = """" & dir & "\Azzam.vbs"""
  s.WorkingDirectory = dir
  s.IconLocation = dir & "\app\public\favicon.ico"
  s.Save
Next
