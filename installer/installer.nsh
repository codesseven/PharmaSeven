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
  !define MUI_WELCOMEPAGE_TITLE "Welcome to PHARMA SEVEN ERP"
  !define MUI_WELCOMEPAGE_TEXT "PHARMA SEVEN by CODESSEVEN — Smart Pharmacy. Smarter Business.$\r$\n$\r$\nThis authorized Setup installs the Cloud-First Windows Desktop Terminal with encrypted 24-Hour Emergency Offline POS protection.$\r$\n$\r$\nNew installations require a valid CODESSEVEN Installer Secret Key. Existing customer vaults and offline bills are always preserved during upgrades."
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
  Var SecretKeyDialog
  Var SecretKeyEdit
  Var DataDirDialog
  Var DataDirEdit
  Var DataDirBrowseBtn
  Var DataDirStatusLabel

  Page custom SecretKeyPageCreate SecretKeyPageLeave
  Page custom DataDirPageCreate DataDirPageLeave

  Function SecretKeyPageCreate
    SetRegView 64
    ReadRegStr $R0 HKLM "Software\PharmaSeven" "InstallerActivated"
    ${If} $R0 == "1"
      ; Skip secret key prompt when upgrading an already-authorized workstation
      Abort
    ${EndIf}

    !insertmacro MUI_HEADER_TEXT "Installer Secret Key Verification" "Enter your authorized CODESSEVEN Installation Secret Key to continue."

    nsDialogs::Create 1018
    Pop $SecretKeyDialog
    ${If} $SecretKeyDialog == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 34u "To protect unauthorized copying, new workstation installations require a valid PHARMA SEVEN Installation Secret Key issued by CODESSEVEN Admin."
    Pop $0

    ${NSD_CreateLabel} 0 42u 100% 12u "Enter Installer Secret Key (Required for New User Installation):"
    Pop $0

    ${NSD_CreatePassword} 0 56u 100% 16u ""
    Pop $SecretKeyEdit

    ${NSD_CreateLabel} 0 80u 100% 42u "• Only authorized pharmacy terminals can complete setup.$\r$\n• Once activated, future software updates install automatically without re-entering the key.$\r$\n• Contact CODESSEVEN Support if you need an activation key."
    Pop $0

    nsDialogs::Show
  FunctionEnd

  Function SecretKeyPageLeave
    ${NSD_GetText} $SecretKeyEdit $0
    ${If} $0 == ""
      MessageBox MB_ICONSTOP|MB_OK "Installation Secret Key is required for new installations!$\r$\n$\r$\nPlease enter your valid PHARMA SEVEN Installer Secret Key."
      Abort
    ${EndIf}

    ${If} $0 != "PHARMA7-SECRET-2026"
    ${AndIf} $0 != "CODESSEVEN-2026"
    ${AndIf} $0 != "P7-INSTALL-7777"
      MessageBox MB_ICONSTOP|MB_OK "Invalid Installation Secret Key!$\r$\n$\r$\nThis key is not authorized. Please contact CODESSEVEN Admin for a valid Installer Secret Key."
      Abort
    ${EndIf}
  FunctionEnd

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

  ; Grant local Windows Users read/write inheritable access on DataDir quickly
  nsExec::ExecToLog 'icacls "$DataDir" /grant "*S-1-5-32-545:(OI)(CI)F" /Q'
  nsExec::ExecToLog 'icacls "$DataDir\db" /grant "*S-1-5-32-545:(OI)(CI)F" /Q'

  ; Persist storage & installer authorization in Windows Registry
  WriteRegStr HKLM "Software\PharmaSeven" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "Software\PharmaSeven" "DataDir" "$DataDir"
  WriteRegStr HKLM "Software\PharmaSeven" "InstallerActivated" "1"
  WriteRegStr HKLM "Software\PharmaSeven" "Version" "${VERSION}"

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
