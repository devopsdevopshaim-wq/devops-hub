; Frame Studio installer / uninstaller additions (electron-builder picks up build/installer.nsh).
; The program, or a local-AI run it started, can be left running in the background; then the uninstaller could not
; close it and gave up, so the program could not be removed. Close them by force first (both install and uninstall).
; v278: the installer speaks the 11 languages of the program (package.json nsis.installerLanguages); these are its own two
; messages, one line per language (the numbers are the Windows language ids electron-builder uses). Every language needs a
; line: the build treats a missing one as an error.
LangString fsAskDelete 1037 "למחוק גם את ההגדרות ואת מנוע ה־AI המקומי שהורד (עד 6GB)?$\r$\n(קוד ההפעלה נשאר רשום אצל בעל העסק)"
LangString fsAskDelete 1033 "Also delete the settings and the local AI engine that was downloaded (up to 6GB)?$\r$\n(The activation code stays registered with the software owner.)"
LangString fsAskDelete 3082 "¿Eliminar también la configuración y el motor de IA local descargado (hasta 6 GB)?$\r$\n(El código de activación sigue registrado con el propietario del software.)"
LangString fsAskDelete 1046 "Excluir também as configurações e o mecanismo de IA local baixado (até 6 GB)?$\r$\n(O código de ativação continua registrado com o proprietário do software.)"
LangString fsAskDelete 1036 "Supprimer aussi les paramètres et le moteur d'IA local téléchargé (jusqu'à 6 Go) ?$\r$\n(Le code d'activation reste enregistré auprès du propriétaire du logiciel.)"
LangString fsAskDelete 1031 "Auch die Einstellungen und die heruntergeladene lokale KI-Engine (bis zu 6 GB) löschen?$\r$\n(Der Aktivierungscode bleibt beim Inhaber der Software registriert.)"
LangString fsAskDelete 1025 "هل تريد حذف الإعدادات ومحرك الذكاء الاصطناعي المحلي الذي تم تنزيله أيضًا (حتى 6GB)؟$\r$\n(يبقى رمز التفعيل مسجلًا لدى مالك البرنامج.)"
LangString fsAskDelete 2052 "同时删除设置和已下载的本地 AI 引擎（最多 6GB）？$\r$\n（激活码仍登记在软件所有者处。）"
LangString fsAskDelete 1049 "Удалить также настройки и загруженный локальный ИИ-движок (до 6 ГБ)?$\r$\n(Код активации остаётся зарегистрированным у владельца программы.)"
LangString fsAskDelete 1040 "Eliminare anche le impostazioni e il motore di IA locale scaricato (fino a 6 GB)?$\r$\n(Il codice di attivazione resta registrato presso il proprietario del software.)"
LangString fsAskDelete 1055 "Ayarlar ve indirilen yerel yapay zekâ motoru da (6 GB'a kadar) silinsin mi?$\r$\n(Etkinleştirme kodu yazılım sahibinde kayıtlı kalır.)"
LangString fsAfterInstall 1037 "בסיום ההתקנה אופטימוס ייפתח, יוריד ברקע את מנוע ה־AI המקומי (כ־5.5GB, פעם אחת) ויפעיל אותו.$\r$\nאת ההתקדמות רואים בכרטיס בתחתית המסך ובסמל התוכנה בשורת המשימות, ובסוף מופיעה ההודעה ההתקנה הסתיימה.$\r$\nמהרגע שזה מסתיים, כל עיצובי ה־AI עובדים גם בלי אינטרנט. צריך חיבור לאינטרנט בפתיחה הראשונה."
LangString fsAfterInstall 1033 "When the installation ends, Optimus opens, downloads the local AI engine in the background (about 5.5GB, once) and turns it on.$\r$\nYou can follow the progress on the card at the bottom of the screen and on the program icon in the taskbar; at the end the message Installation complete appears.$\r$\nFrom then on, all AI designs work without internet too. An internet connection is needed the first time it opens."
LangString fsAfterInstall 3082 "Al terminar la instalación, Optimus se abre, descarga en segundo plano el motor de IA local (unos 5,5 GB, una sola vez) y lo activa.$\r$\nEl progreso se ve en la tarjeta de la parte inferior de la pantalla y en el icono del programa en la barra de tareas; al final aparece el mensaje Instalación completada.$\r$\nDesde entonces, todos los diseños con IA funcionan también sin internet. La primera vez que se abre se necesita conexión a internet."
LangString fsAfterInstall 1046 "Ao final da instalação, o Optimus abre, baixa em segundo plano o mecanismo de IA local (cerca de 5,5 GB, uma única vez) e o ativa.$\r$\nO progresso aparece no cartão na parte inferior da tela e no ícone do programa na barra de tarefas; no final aparece a mensagem Instalação concluída.$\r$\nDepois disso, todos os designs com IA funcionam também sem internet. Na primeira abertura é necessária conexão com a internet."
LangString fsAfterInstall 1036 "À la fin de l'installation, Optimus s'ouvre, télécharge en arrière-plan le moteur d'IA local (environ 5,5 Go, une seule fois) et l'active.$\r$\nLa progression s'affiche sur la carte en bas de l'écran et sur l'icône du programme dans la barre des tâches ; à la fin, le message Installation terminée apparaît.$\r$\nEnsuite, tous les designs IA fonctionnent aussi sans internet. Une connexion internet est nécessaire à la première ouverture."
LangString fsAfterInstall 1031 "Nach der Installation öffnet sich Optimus, lädt im Hintergrund die lokale KI-Engine herunter (ca. 5,5 GB, einmalig) und schaltet sie ein.$\r$\nDen Fortschritt sehen Sie auf der Karte unten am Bildschirm und am Programmsymbol in der Taskleiste; am Ende erscheint die Meldung Installation abgeschlossen.$\r$\nDanach funktionieren alle KI-Designs auch ohne Internet. Beim ersten Öffnen ist eine Internetverbindung nötig."
LangString fsAfterInstall 1025 "عند انتهاء التثبيت يفتح Optimus، وينزّل في الخلفية محرك الذكاء الاصطناعي المحلي (نحو 5.5GB، مرة واحدة) ويشغّله.$\r$\nيظهر التقدم في البطاقة أسفل الشاشة وفي أيقونة البرنامج في شريط المهام، وفي النهاية تظهر رسالة اكتمل التثبيت.$\r$\nبعد ذلك تعمل كل تصاميم الذكاء الاصطناعي بدون إنترنت أيضًا. يلزم اتصال بالإنترنت عند الفتح الأول."
LangString fsAfterInstall 2052 "安装完成后，Optimus 会打开，在后台下载本地 AI 引擎（约 5.5GB，仅一次）并启用它。$\r$\n可在屏幕底部的卡片和任务栏中的程序图标上查看进度，完成时会显示“安装完成”消息。$\r$\n此后，所有 AI 设计在没有网络时也能使用。首次打开时需要连接互联网。"
LangString fsAfterInstall 1049 "После установки Optimus откроется, в фоне загрузит локальный ИИ-движок (около 5,5 ГБ, один раз) и включит его.$\r$\nХод загрузки виден на карточке внизу экрана и на значке программы в панели задач; в конце появится сообщение Установка завершена.$\r$\nПосле этого все ИИ-дизайны работают и без интернета. При первом запуске нужно подключение к интернету."
LangString fsAfterInstall 1040 "Al termine dell'installazione Optimus si apre, scarica in background il motore di IA locale (circa 5,5 GB, una sola volta) e lo attiva.$\r$\nL'avanzamento è visibile nella scheda in fondo allo schermo e sull'icona del programma nella barra delle applicazioni; alla fine compare il messaggio Installazione completata.$\r$\nDa quel momento tutti i design IA funzionano anche senza internet. Alla prima apertura serve una connessione a internet."
LangString fsAfterInstall 1055 "Kurulum bitince Optimus açılır, yerel yapay zekâ motorunu arka planda indirir (yaklaşık 5,5 GB, bir kez) ve etkinleştirir.$\r$\nİlerlemeyi ekranın altındaki kartta ve görev çubuğundaki program simgesinde görebilirsiniz; sonunda Kurulum tamamlandı mesajı çıkar.$\r$\nBundan sonra tüm yapay zekâ tasarımları internetsiz de çalışır. İlk açılışta internet bağlantısı gerekir."

!macro customCheckAppRunning
  nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "Frame Studio.exe"`
  Pop $0
  nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "sd-cli.exe"`
  Pop $0
  Sleep 1000
!macroend

; On a real removal (not an update), offer to delete the settings and the local AI engine and models (up to ~6 GB).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION "$(fsAskDelete)" /SD IDYES IDNO fsKeepData
      RMDir /r "$APPDATA\Frame Studio"
      RMDir /r "$LOCALAPPDATA\Frame Studio"
      RMDir /r "$LOCALAPPDATA\frame-studio-desktop-updater"
    fsKeepData:
  ${endIf}
!macroend

; A new installation: say that the program opens at the end and downloads and turns on the local AI engine by itself
; (frame-studio/js/local-ai.js starts the download on the first opening with internet, then checks it with a test picture).
!macro customInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_OK|MB_ICONINFORMATION "$(fsAfterInstall)" /SD IDOK
  ${endIf}
!macroend
