!macro customInstall
  WriteRegStr SHCTX "Software\Classes\.mwrite\ShellNew" "NullFile" ""
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\.mwrite\ShellNew"
!macroend
