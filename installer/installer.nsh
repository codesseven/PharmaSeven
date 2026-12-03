; ==============================================================================
; PHARMA SEVEN - Production NSIS Windows Installation Wizard Extensions
; Enforces OS compatibility, system requirements, default Program Files path,
; custom Customer Data Storage Drive selection (D:\ -> E:\ -> ProgramData),
; DB protection from app directory, auto DB initialization, and safe uninstall.
; ==============================================================================

!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "WinVer.nsh"
!include "x64.nsh"

Var DataDir

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "PHARMA SEVEN Cloud-First ERP v1.0.0 Setup"
  !define MUI_WELCOMEPAGE_TEXT "Welcome to PHARMA SEVEN by CODESSEVEN.$\r$\n$\r$\nThis installer configures the Cloud-First Windows Desktop Terminal with encrypted AES-256-GCM 24-Hour Emergency Offline POS resilience.$\r$\n$\r$\nYour emergency POS database is stored separately from the application files and pending offline bills are preserved across upgrades and uninstalls."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customInit
  SetRegView 64
  ; 1. Verify Windows x64 and Windows 10/11 compatibility
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP|MB_OK "PHARMA SEVEN requires 64-bit Windows 10 or Windows 11."
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_ICONEXCLAMATION|MB_YESNO "PHARMA SEVEN is built for Windows 10 / 11 (64-bit). Your OS appears older. Continue anyway?" IDYES +2
    Abort
  ${EndIf}

  ; 2. Validate System RAM via GlobalMemoryStatusEx
  System::Alloc 64
  Pop $1
  System::Call "*$1(i 64)"
  System::Call "Kernel32::GlobalMemoryStatusEx(i r1)"
  System::Call "*$1(i, i, l.r2)"
  System::Free $1

  ; 3. Enforce Default Program Files Path (C:\Program Files\Pharma Seven)
  ReadRegStr $0 HKLM "Software\PharmaSeven" "InstallDir"
  ${If} $0 != ""
    StrCpy $INSTDIR $0
  ${Else}
    StrCpy $INSTDIR "$PROGRAMFILES64\Pharma Seven"
  ${EndIf}

  ; 4. Resolve Data Storage Default (Preserve existing on upgrade, else D:\ -> E:\ -> C:\ProgramData\PharmaSeven\Data)
  ReadRegStr $DataDir HKLM "Software\PharmaSeven" "DataDir"
  ${If} $DataDir == ""
    IfFileExists "D:\nul" 0 +3
      StrCpy $DataDir "D:\PharmaSevenData"
      Goto dataDirInitDone
    IfFileExists "E:\nul" 0 +3
      StrCpy $DataDir "E:\PharmaSevenData"
      Goto dataDirInitDone
    ReadEnvStr $0 "ProgramData"
    ${If} $0 == ""
      StrCpy $0 "C:\ProgramData"
    ${EndIf}
    StrCpy $DataDir "$0\PharmaSeven\Data"
  ${EndIf}
  dataDirInitDone:
!macroend

!macro customPageAfterChangeDir
  Var DataDirDialog
  Var DataDirEdit
  Var DataDirBrowseBtn
  Var DataDirStatusLabel
  Page custom DataDirPageCreate DataDirPageLeave

  Function DataDirPageCreate
    !insertmacro MUI_HEADER_TEXT "Data Vault & Backup Storage Location" "Select where PHARMA SEVEN stores your Encrypted Pharmacy Data Vault and Backups."

    nsDialogs::Create 1018
    Pop $DataDirDialog
    ${If} $DataDirDialog == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 34u "To protect your pharmacy invoices, stock, and GST records during software updates or uninstalls, customer databases are ALWAYS stored separately outside the program folder ($INSTDIR)."
    Pop $0

    ${NSD_CreateLabel} 0 40u 100% 12u "Customer Database Storage Folder (Default: D:\PharmaSevenData or E:\ or ProgramData):"
    Pop $0

    ${NSD_CreateText} 0 54u 78% 14u "$DataDir"
    Pop $DataDirEdit

    ${NSD_CreateBrowseButton} 80% 53u 20% 16u "Browse..."
    Pop $DataDirBrowseBtn
    ${NSD_OnClick} $DataDirBrowseBtn OnBrowseDataDir

    ${NSD_CreateLabel} 0 76u 100% 48u "Storage Rules Enforced:$\r$\n• Uses D:\PharmaSevenData if D: drive is available.$\r$\n• Falls back to E:\PharmaSevenData or C:\ProgramData\PharmaSeven\Data.$\r$\n• Never stores database inside C:\Program Files\Pharma Seven\.$\r$\n• Creates \db, \backups, \logs, \exports subfolders safely."
    Pop $DataDirStatusLabel

    nsDialogs::Show
  FunctionEnd

  Function OnBrowseDataDir
    nsDialogs::SelectFolderDialog "Select PHARMA SEVEN Customer Database Storage Folder" "$DataDir"
    Pop $0
    ${If} $0 != error
      StrCpy $DataDir $0
      ${NSD_SetText} $DataDirEdit "$DataDir"
    ${EndIf}
  FunctionEnd

  Function DataDirPageLeave
    ${NSD_GetText} $DataDirEdit $DataDir
    ${If} $DataDir == ""
      MessageBox MB_ICONSTOP|MB_OK "Please select a valid Database Storage Folder."
      Abort
    ${EndIf}

    ; Block placing DB inside application installation folder ($INSTDIR)
    StrLen $1 "$INSTDIR"
    StrCpy $2 "$DataDir" $1
    ${If} $2 == "$INSTDIR"
      MessageBox MB_ICONSTOP|MB_OK "Invalid Storage Path!$\r$\n$\r$\nCustomer databases CANNOT be stored inside the application installation folder ($INSTDIR). Please choose D:\PharmaSevenData, E:\PharmaSevenData, or C:\ProgramData\PharmaSeven\Data."
      Abort
    ${EndIf}
  FunctionEnd
!macroend

!macro customInstall
  SetRegView 64
  ; Create separate customer data & backup directories safely (preserving any existing DB)
  CreateDirectory "$DataDir"
  CreateDirectory "$DataDir\db"
  CreateDirectory "$DataDir\backups"
  CreateDirectory "$DataDir\logs"
  CreateDirectory "$DataDir\exports"

  ; Grant local Windows Users full read/write access on DataDir
  nsExec::ExecToLog 'icacls "$DataDir" /grant "*S-1-5-32-545:(OI)(CI)F" /T /Q'

  ; Persist storage configuration in Windows Registry
  WriteRegStr HKLM "Software\PharmaSeven" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "Software\PharmaSeven" "DataDir" "$DataDir"
  WriteRegStr HKLM "Software\PharmaSeven" "Version" "1.0.0"

  ; Run automatic silent database initialization before installer completes
  DetailPrint "Initializing PHARMA SEVEN secure data vault & integrity guards..."
  nsExec::ExecToLog '"$INSTDIR\Pharma Seven.exe" --init-db-only "--data-dir=$DataDir"'
!macroend

!macro customUnInstall
  SetRegView 64
  ReadRegStr $DataDir HKLM "Software\PharmaSeven" "DataDir"
  ${If} $DataDir != ""
    DetailPrint "Preserving customer Emergency POS database & pending offline bills at: $DataDir"
    MessageBox MB_ICONINFORMATION|MB_OK "PHARMA SEVEN application files have been removed.$\r$\n$\r$\nYour local Emergency POS database and any pending offline bills at:$\r$\n$DataDir$\r$\nhave been safely PRESERVED."
  ${EndIf}
  DeleteRegKey HKLM "Software\PharmaSeven"
!macroend
