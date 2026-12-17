; Harat CAD installer additions (electron-builder picks up build/installer.nsh).
; Close a running copy first, so an update or removal does not fail on locked files.
!macro customCheckAppRunning
  nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "Harat CAD.exe"`
  Pop $0
  Sleep 800
!macroend

; On a real removal (not an update), offer to delete the settings, tool library and saved project.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION "למחוק גם את ההגדרות, ספריית הכלים והפרויקט השמור במחשב?$\r$\n(קבצים ששמרתם בתיקיות שלכם לא יימחקו)" /SD IDNO IDNO hKeep
      RMDir /r "$APPDATA\Harat CAD"
    hKeep:
  ${endIf}
!macroend
