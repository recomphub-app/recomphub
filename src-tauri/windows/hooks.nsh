; Shelfport was called Black Flag (and before that RecompHUB). The new name installs in a folder of
; its own, so the old copy is removed here, silently, before the new files go in. Only the program
; goes: the library, saves, profiles and installed ports live in AppData under the same id
; (io.github.recomphub) and stay. The old uninstaller only deletes that data when its "delete the
; app data" box is ticked, which never happens in silent mode.

!macro SHELFPORT_REMOVE_OLD NAME
  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${NAME}" "UninstallString"
  ${If} $R0 != ""
    ; "C:\...\uninstall.exe" -> C:\...\uninstall.exe and its folder
    StrCpy $R1 $R0 1
    ${If} $R1 == '"'
      StrCpy $R0 $R0 "" 1
      StrCpy $R0 $R0 -1
    ${EndIf}
    ${GetParent} $R0 $R2
    ${If} ${FileExists} $R0
      ExecWait '"$R0" /S _?=$R2'
      Delete $R0
      RMDir $R2
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro SHELFPORT_REMOVE_OLD "Black Flag"
  !insertmacro SHELFPORT_REMOVE_OLD "RecompHUB"
!macroend
