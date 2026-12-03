; ==============================================================================
; PHARMA SEVEN - Enterprise Windows Installer Script (Inno Setup)
; A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
; ==============================================================================

#define MyAppName "PharmaSeven"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "CODESSEVEN"
#define MyAppURL "https://pharmaseven.codesseven.com"
#define MyAppExeName "PharmaSeven.exe"

[Setup]
AppId={{8A19B634-1123-45B1-8890-E57A6918820B}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName=C:\PharmaSeven
DisableProgramGroupPage=yes
OutputBaseFilename=PharmaSeven-Setup
Compression=lzma
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
; Main Executable
Source: "..\PharmaSeven.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\package.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\run-pharmaseven.bat"; DestDir: "{app}"; Flags: ignoreversion

; Server & Data
Source: "..\server\*"; DestDir: "{app}\server"; Flags: ignoreversion recursesubdirs createallsubdirs

; Pre-compiled Client Production Assets
Source: "..\client\dist\*"; DestDir: "{app}\client\dist"; Flags: ignoreversion recursesubdirs createallsubdirs

; Node modules if standalone distribution is desired
; Source: "..\node_modules\*"; DestDir: "{app}\node_modules"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
