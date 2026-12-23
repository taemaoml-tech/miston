!macro customInstall
  WriteRegStr SHCTX "Software\Classes\.mgrid\ShellNew" "NullFile" ""
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\.mgrid\ShellNew"
!macroend
