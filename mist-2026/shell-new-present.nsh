!macro customInstall
  WriteRegStr SHCTX "Software\Classes\.mpresent\ShellNew" "NullFile" ""
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\.mpresent\ShellNew"
!macroend
