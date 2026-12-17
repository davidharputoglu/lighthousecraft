; Options d'installation personnalisées d'Atelier Minecraft.
; Page ajoutée après le choix du dossier d'installation.
; Les choix sont écrits dans %APPDATA%\Atelier Minecraft\installer.ini
; et importés par l'application au premier lancement.

!include nsDialogs.nsh
!include LogicLib.nsh

!define ATELIER_CB_GETCURSEL 0x0147

!ifndef BUILD_UNINSTALLER

Var AtelierDialog
Var AtelierLang
Var AtelierDataDir
Var AtelierDataDirIn
Var AtelierDataBrowse
Var AtelierIfacePort
Var AtelierIfacePortIn
Var AtelierServerPort
Var AtelierServerPortIn
Var AtelierBrowser
Var AtelierBrowserIn
Var AtelierLangIn

!macro customInit
  StrCpy $AtelierLang "fr"
  StrCpy $AtelierDataDir "$APPDATA\Atelier Minecraft\data"
  StrCpy $AtelierIfacePort "8787"
  StrCpy $AtelierServerPort "25565"
  StrCpy $AtelierBrowser ""
!macroend

Function AtelierBrowseData
  Pop $0
  nsDialogs::SelectFolderDialog "Dossier des serveurs Minecraft" "$AtelierDataDir"
  Pop $0
  ${If} $0 != "error"
  ${AndIf} $0 != ""
    StrCpy $AtelierDataDir "$0"
    ${NSD_SetText} $AtelierDataDirIn "$AtelierDataDir"
  ${EndIf}
FunctionEnd

Function AtelierSettingsPage
  nsDialogs::Create 1018
  Pop $AtelierDialog
  ${If} $AtelierDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 18u "Options d'Atelier Minecraft. Vous pourrez les changer plus tard dans les réglages de l'application."
  Pop $0

  ${NSD_CreateLabel} 0 19u 100% 10u "Langue de l'interface :"
  Pop $0
  ${NSD_CreateDropList} 0 30u 100% 70u ""
  Pop $AtelierLangIn
  ${NSD_CB_AddString} $AtelierLangIn "Français"
  ${NSD_CB_AddString} $AtelierLangIn "English"
  ${NSD_CB_AddString} $AtelierLangIn "Italiano"
  ${NSD_CB_AddString} $AtelierLangIn "Português"
  ${NSD_CB_AddString} $AtelierLangIn "Español"
  ${NSD_CB_AddString} $AtelierLangIn "Türkçe"
  ${NSD_CB_AddString} $AtelierLangIn "العربية"
  ${If} $AtelierLang == "en"
    ${NSD_CB_SelectString} $AtelierLangIn "English"
  ${ElseIf} $AtelierLang == "it"
    ${NSD_CB_SelectString} $AtelierLangIn "Italiano"
  ${ElseIf} $AtelierLang == "pt"
    ${NSD_CB_SelectString} $AtelierLangIn "Português"
  ${ElseIf} $AtelierLang == "es"
    ${NSD_CB_SelectString} $AtelierLangIn "Español"
  ${ElseIf} $AtelierLang == "tr"
    ${NSD_CB_SelectString} $AtelierLangIn "Türkçe"
  ${ElseIf} $AtelierLang == "ar"
    ${NSD_CB_SelectString} $AtelierLangIn "العربية"
  ${Else}
    ${NSD_CB_SelectString} $AtelierLangIn "Français"
  ${EndIf}

  ${NSD_CreateLabel} 0 47u 100% 10u "Dossier des serveurs Minecraft :"
  Pop $0
  ${NSD_CreateText} 0 58u 72% 12u "$AtelierDataDir"
  Pop $AtelierDataDirIn
  ${NSD_CreateButton} 74% 58u 26% 12u "Parcourir..."
  Pop $AtelierDataBrowse
  ${NSD_OnClick} $AtelierDataBrowse AtelierBrowseData

  ${NSD_CreateLabel} 0 75u 100% 10u "Port de l'interface dans le navigateur (1024 à 65535) :"
  Pop $0
  ${NSD_CreateNumber} 0 86u 30% 12u "$AtelierIfacePort"
  Pop $AtelierIfacePortIn

  ${NSD_CreateLabel} 0 102u 100% 10u "Port proposé pour les nouveaux serveurs Minecraft (1 à 65535) :"
  Pop $0
  ${NSD_CreateNumber} 0 113u 30% 12u "$AtelierServerPort"
  Pop $AtelierServerPortIn

  ${NSD_CreateLabel} 0 129u 100% 10u "Nom personnalisé pour le navigateur (exemple : popo.com) :"
  Pop $0
  ${NSD_CreateText} 0 140u 100% 12u "$AtelierBrowser"
  Pop $AtelierBrowserIn

  nsDialogs::Show
FunctionEnd

Function AtelierSettingsLeave
  ${NSD_GetText} $AtelierDataDirIn $AtelierDataDir
  ${NSD_GetText} $AtelierIfacePortIn $AtelierIfacePort
  ${NSD_GetText} $AtelierServerPortIn $AtelierServerPort
  ${NSD_GetText} $AtelierBrowserIn $AtelierBrowser

  StrCpy $0 "fr"
  SendMessage $AtelierLangIn ${ATELIER_CB_GETCURSEL} 0 0 $1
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
  StrCpy $AtelierLang $0

  ${If} $AtelierDataDir == ""
    StrCpy $AtelierDataDir "$APPDATA\Atelier Minecraft\data"
  ${EndIf}
  ${If} $AtelierIfacePort == ""
    StrCpy $AtelierIfacePort "8787"
  ${EndIf}
  ${If} $AtelierServerPort == ""
    StrCpy $AtelierServerPort "25565"
  ${EndIf}

  IntOp $0 $AtelierIfacePort + 0
  ${If} $0 < 1024
  ${OrIf} $0 > 65535
    MessageBox MB_ICONEXCLAMATION|MB_OK "Le port de l'interface doit être entre 1024 et 65535."
    Abort
  ${EndIf}

  IntOp $0 $AtelierServerPort + 0
  ${If} $0 < 1
  ${OrIf} $0 > 65535
    MessageBox MB_ICONEXCLAMATION|MB_OK "Le port des serveurs Minecraft doit être entre 1 et 65535."
    Abort
  ${EndIf}
FunctionEnd

!macro customPageAfterChangeDir
  Page custom AtelierSettingsPage AtelierSettingsLeave
!macroend

!macro customInstall
  CreateDirectory "$APPDATA\Atelier Minecraft"
  Delete "$APPDATA\Atelier Minecraft\installer.ini"
  WriteINIStr "$APPDATA\Atelier Minecraft\installer.ini" "settings" "language" "$AtelierLang"
  WriteINIStr "$APPDATA\Atelier Minecraft\installer.ini" "settings" "dataDir" "$AtelierDataDir"
  WriteINIStr "$APPDATA\Atelier Minecraft\installer.ini" "settings" "port" "$AtelierIfacePort"
  WriteINIStr "$APPDATA\Atelier Minecraft\installer.ini" "settings" "defaultServerPort" "$AtelierServerPort"
  WriteINIStr "$APPDATA\Atelier Minecraft\installer.ini" "settings" "browserName" "$AtelierBrowser"
!macroend

!endif

!macro customUnInstall
  Delete "$APPDATA\Atelier Minecraft\installer.ini"
!macroend
