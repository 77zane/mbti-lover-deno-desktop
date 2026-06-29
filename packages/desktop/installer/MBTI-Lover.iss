; Inno Setup script — wraps the deno-desktop folder build into a Windows installer
; (double-click -> install wizard -> Program Files + Start menu / desktop shortcuts).
; The bundle already contains the icon-bearing MBTI-Lover.exe launcher, so shortcuts
; point straight at it (no parameters / quoting needed).
#define MyAppName "MBTI Lover"
#define MyAppVersion "0.1.0"
#define MyAppPublisher "MBTI Lover"
#define MyAppExe "MBTI-Lover.exe"
; Repo root resolved relative to this .iss file (packages/desktop/installer/),
; so the installer builds on any machine after a fresh clone.
#define Root SourcePath + "..\..\.."

[Setup]
AppId={{8F3A1C2E-4B5D-4E6F-9A7B-1C2D3E4F5A6B}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir={#Root}\dist
OutputBaseFilename=MBTI-Lover-Setup
SetupIconFile={#Root}\packages\desktop\assets\icon.ico
UninstallDisplayIcon={app}\app.ico
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#Root}\dist\MBTI-Lover\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExe}"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExe}"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExe}"; WorkingDir: "{app}"; Description: "{cm:LaunchProgram,{#MyAppName}}"; Flags: nowait postinstall skipifsilent
