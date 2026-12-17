; Options d'installation personnalisées de LighthouseCraft.
; Page ajoutée après le choix du dossier d'installation.
; Les choix sont écrits dans %APPDATA%\LighthouseCraft\installer.ini
; et importés par l'application au premier lancement.

!include nsDialogs.nsh
!include LogicLib.nsh

!define LIGHTHOUSE_CB_GETCURSEL 0x0147

!ifndef BUILD_UNINSTALLER

Var LighthouseDialog
Var LighthouseLang
Var LighthouseDataDir
Var LighthouseDataDirIn
Var LighthouseDataBrowse
Var LighthouseIfacePort
Var LighthouseIfacePortIn
Var LighthouseServerPort
Var LighthouseServerPortIn
Var LighthouseBrowser
Var LighthouseBrowserIn
Var LighthouseLangIn

!macro customInit
  StrCpy $LighthouseLang "fr"
  StrCpy $LighthouseDataDir "$APPDATA\LighthouseCraft\data"
  StrCpy $LighthouseIfacePort "8787"
  StrCpy $LighthouseServerPort "25565"
  StrCpy $LighthouseBrowser ""
!macroend

Function LighthouseBrowseData
  Pop $0
  nsDialogs::SelectFolderDialog "Dossier des serveurs Minecraft" "$LighthouseDataDir"
  Pop $0
  ${If} $0 != "error"
  ${AndIf} $0 != ""
    StrCpy $LighthouseDataDir "$0"
    ${NSD_SetText} $LighthouseDataDirIn "$LighthouseDataDir"
  ${EndIf}
FunctionEnd

Function LighthouseSettingsPage
  nsDialogs::Create 1018
  Pop $LighthouseDialog
  ${If} $LighthouseDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 18u "Options de LighthouseCraft. Vous pourrez les changer plus tard dans les réglages de l'application."
  Pop $0

  ${NSD_CreateLabel} 0 19u 100% 10u "Langue de l'interface :"
  Pop $0
  ${NSD_CreateDropList} 0 30u 100% 70u ""
  Pop $LighthouseLangIn
  ${NSD_CB_AddString} $LighthouseLangIn "Français"
  ${NSD_CB_AddString} $LighthouseLangIn "English"
  ${NSD_CB_AddString} $LighthouseLangIn "Italiano"
  ${NSD_CB_AddString} $LighthouseLangIn "Português"
  ${NSD_CB_AddString} $LighthouseLangIn "Español"
  ${NSD_CB_AddString} $LighthouseLangIn "Türkçe"
  ${NSD_CB_AddString} $LighthouseLangIn "العربية"
  ${If} $LighthouseLang == "en"
    ${NSD_CB_SelectString} $LighthouseLangIn "English"
  ${ElseIf} $LighthouseLang == "it"
    ${NSD_CB_SelectString} $LighthouseLangIn "Italiano"
  ${ElseIf} $LighthouseLang == "pt"
    ${NSD_CB_SelectString} $LighthouseLangIn "Português"
  ${ElseIf} $LighthouseLang == "es"
    ${NSD_CB_SelectString} $LighthouseLangIn "Español"
  ${ElseIf} $LighthouseLang == "tr"
    ${NSD_CB_SelectString} $LighthouseLangIn "Türkçe"
  ${ElseIf} $LighthouseLang == "ar"
    ${NSD_CB_SelectString} $LighthouseLangIn "العربية"
  ${Else}
    ${NSD_CB_SelectString} $LighthouseLangIn "Français"
  ${EndIf}

  ${NSD_CreateLabel} 0 47u 100% 10u "Dossier des serveurs Minecraft :"
  Pop $0
  ${NSD_CreateText} 0 58u 72% 12u "$LighthouseDataDir"
  Pop $LighthouseDataDirIn
  ${NSD_CreateButton} 74% 58u 26% 12u "Parcourir..."
  Pop $LighthouseDataBrowse
  ${NSD_OnClick} $LighthouseDataBrowse LighthouseBrowseData

  ${NSD_CreateLabel} 0 75u 100% 10u "Port de l'interface dans le navigateur (1024 à 65535) :"
  Pop $0
  ${NSD_CreateNumber} 0 86u 30% 12u "$LighthouseIfacePort"
  Pop $LighthouseIfacePortIn

  ${NSD_CreateLabel} 0 102u 100% 10u "Port proposé pour les nouveaux serveurs Minecraft (1 à 65535) :"
  Pop $0
  ${NSD_CreateNumber} 0 113u 30% 12u "$LighthouseServerPort"
  Pop $LighthouseServerPortIn

  ${NSD_CreateLabel} 0 129u 100% 10u "Nom personnalisé pour le navigateur (exemple : popo.com) :"
  Pop $0
  ${NSD_CreateText} 0 140u 100% 12u "$LighthouseBrowser"
  Pop $LighthouseBrowserIn

  nsDialogs::Show
FunctionEnd

Function LighthouseSettingsLeave
  ${NSD_GetText} $LighthouseDataDirIn $LighthouseDataDir
  ${NSD_GetText} $LighthouseIfacePortIn $LighthouseIfacePort
  ${NSD_GetText} $LighthouseServerPortIn $LighthouseServerPort
  ${NSD_GetText} $LighthouseBrowserIn $LighthouseBrowser

  StrCpy $0 "fr"
  SendMessage $LighthouseLangIn ${LIGHTHOUSE_CB_GETCURSEL} 0 0 $1
  ${If} $1 == 1
    StrCpy $0 "en"
  ${ElseIf} $1 == 2
    StrCpy $0 "it"
  ${ElseIf} $1 == 3
    StrCpy $0 "pt"
  ${ElseIf} $1 == 4
    StrCpy $0 "es"
  ${ElseIf} $1 == 5
    StrCpy $0 "tr"
  ${ElseIf} $1 == 6
    StrCpy $0 "ar"
  ${EndIf}
  StrCpy $LighthouseLang $0

  ${If} $LighthouseDataDir == ""
    StrCpy $LighthouseDataDir "$APPDATA\LighthouseCraft\data"
  ${EndIf}
  ${If} $LighthouseIfacePort == ""
    StrCpy $LighthouseIfacePort "8787"
  ${EndIf}
  ${If} $LighthouseServerPort == ""
    StrCpy $LighthouseServerPort "25565"
  ${EndIf}

  IntOp $0 $LighthouseIfacePort + 0
  ${If} $0 < 1024
  ${OrIf} $0 > 65535
    MessageBox MB_ICONEXCLAMATION|MB_OK "Le port de l'interface doit être entre 1024 et 65535."
    Abort
  ${EndIf}

  IntOp $0 $LighthouseServerPort + 0
  ${If} $0 < 1
  ${OrIf} $0 > 65535
    MessageBox MB_ICONEXCLAMATION|MB_OK "Le port des serveurs Minecraft doit être entre 1 et 65535."
    Abort
  ${EndIf}
FunctionEnd

!macro customPageAfterChangeDir
  Page custom LighthouseSettingsPage LighthouseSettingsLeave
!macroend

!macro customInstall
  CreateDirectory "$APPDATA\LighthouseCraft"
  Delete "$APPDATA\LighthouseCraft\installer.ini"
  WriteINIStr "$APPDATA\LighthouseCraft\installer.ini" "settings" "language" "$LighthouseLang"
  WriteINIStr "$APPDATA\LighthouseCraft\installer.ini" "settings" "dataDir" "$LighthouseDataDir"
  WriteINIStr "$APPDATA\LighthouseCraft\installer.ini" "settings" "port" "$LighthouseIfacePort"
  WriteINIStr "$APPDATA\LighthouseCraft\installer.ini" "settings" "defaultServerPort" "$LighthouseServerPort"
  WriteINIStr "$APPDATA\LighthouseCraft\installer.ini" "settings" "browserName" "$LighthouseBrowser"
!macroend

!endif

!macro customUnInstall
  Delete "$APPDATA\LighthouseCraft\installer.ini"
!macroend
