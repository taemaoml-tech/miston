!macro customInstall
  WriteRegStr SHCTX "Software\Classes\.mwrite\ShellNew" "NullFile" ""
  WriteRegStr SHCTX "Software\Classes\.mgrid\ShellNew" "NullFile" ""
  WriteRegStr SHCTX "Software\Classes\.mpresent\ShellNew" "NullFile" ""
!macroend

!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\.mwrite\ShellNew"
  DeleteRegKey SHCTX "Software\Classes\.mgrid\ShellNew"
  DeleteRegKey SHCTX "Software\Classes\.mpresent\ShellNew"
!macroend
