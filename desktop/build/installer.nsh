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


; v313: the owner chooses what to install. The page writes parts.ini beside the program (customInstall); the program (parts.js) downloads
; the files of what is ticked and the studio hides the rest. Running the installer again shows the choice of now. An update that the
; program started itself skips the page, and nothing changes. The sizes in the texts come from scripts/copy-app.mjs.
LangString fsPkTitle 1037 "מה להתקין?"
LangString fsPkTitle 1033 "What to install?"
LangString fsPkTitle 3082 "¿Qué instalar?"
LangString fsPkTitle 1046 "O que instalar?"
LangString fsPkTitle 1036 "Que faut-il installer ?"
LangString fsPkTitle 1031 "Was soll installiert werden?"
LangString fsPkTitle 1025 "ماذا تريد أن تثبّت؟"
LangString fsPkTitle 2052 "要安装什么？"
LangString fsPkTitle 1049 "Что установить?"
LangString fsPkTitle 1040 "Cosa installare?"
LangString fsPkTitle 1055 "Ne kurulsun?"
LangString fsPkSub 1037 "רק מה שמסומן יופיע בתוכנה ויירד למחשב."
LangString fsPkSub 1033 "Only what is ticked appears in the program and is downloaded."
LangString fsPkSub 3082 "Solo lo marcado aparece en el programa y se descarga."
LangString fsPkSub 1046 "Só o que estiver marcado aparece no programa e é baixado."
LangString fsPkSub 1036 "Seul ce qui est coché apparaît dans le programme et est téléchargé."
LangString fsPkSub 1031 "Nur Angekreuztes erscheint im Programm und wird heruntergeladen."
LangString fsPkSub 1025 "ما تحدده فقط يظهر في البرنامج ويُنزَّل إلى الحاسوب."
LangString fsPkSub 2052 "只有勾选的内容会显示在程序中并下载。"
LangString fsPkSub 1049 "В программе появится и загрузится только отмеченное."
LangString fsPkSub 1040 "Solo ciò che è selezionato appare nel programma e viene scaricato."
LangString fsPkSub 1055 "Yalnızca işaretlenenler programda görünür ve indirilir."
LangString fsPkNote 1037 "טעינת תמונות, הדפסה והגדרות מותקנות תמיד. להוספה או להסרה בהמשך: מפעילים שוב את קובץ ההתקנה הזה, או בתוכנה במסך הבית: מה מותקן."
LangString fsPkNote 1033 "Loading photos, printing and settings are always installed. To add or remove later: run this installer again, or in the program, on the home screen: What is installed."
LangString fsPkNote 3082 "Cargar fotos, imprimir y los ajustes se instalan siempre. Para añadir o quitar más tarde: ejecute de nuevo este instalador o, en el programa, en la pantalla de inicio: Qué está instalado."
LangString fsPkNote 1046 "Carregar fotos, imprimir e configurações são sempre instalados. Para adicionar ou remover depois: execute este instalador de novo ou, no programa, na tela inicial: O que está instalado."
LangString fsPkNote 1036 "L'ouverture des photos, l'impression et les réglages sont toujours installés. Pour ajouter ou retirer plus tard : relancez ce programme d'installation ou, dans le programme, sur l'écran d'accueil : Ce qui est installé."
LangString fsPkNote 1031 "Fotos laden, Drucken und Einstellungen werden immer installiert. Später hinzufügen oder entfernen: dieses Setup erneut starten oder im Programm auf der Startseite: Was ist installiert."
LangString fsPkNote 1025 "تحميل الصور والطباعة والإعدادات تُثبَّت دائمًا. للإضافة أو الإزالة لاحقًا: شغّل ملف التثبيت هذا مرة أخرى، أو من الشاشة الرئيسية في البرنامج: ما المثبَّت."
LangString fsPkNote 2052 "载入照片、打印和设置始终安装。以后要添加或移除：再次运行此安装程序，或在程序主屏幕选择“已安装的内容”。"
LangString fsPkNote 1049 "Загрузка фото, печать и настройки устанавливаются всегда. Добавить или убрать позже: запустите этот установщик снова или на главном экране программы откройте «Что установлено»."
LangString fsPkNote 1040 "Caricamento foto, stampa e impostazioni sono sempre installati. Per aggiungere o togliere in seguito: riavviare questo programma di installazione o, nel programma, nella schermata iniziale: Cosa è installato."
LangString fsPkNote 1055 "Fotoğraf yükleme, yazdırma ve ayarlar her zaman kurulur. Sonradan eklemek veya kaldırmak için: bu kurulumu yeniden çalıştırın ya da programın ana ekranında: Neler kurulu."
LangString fsPk_magnets 1037 "עריכת מגנטים"
LangString fsPk_magnets 1033 "Magnet editing"
LangString fsPk_magnets 3082 "Edición de imanes"
LangString fsPk_magnets 1046 "Edição de ímãs"
LangString fsPk_magnets 1036 "Édition de magnets"
LangString fsPk_magnets 1031 "Magnete bearbeiten"
LangString fsPk_magnets 1025 "تحرير المغناطيسات"
LangString fsPk_magnets 2052 "磁贴编辑"
LangString fsPk_magnets 1049 "Редактор магнитов"
LangString fsPk_magnets 1040 "Modifica magneti"
LangString fsPk_magnets 1055 "Magnet düzenleme"
LangString fsPk_ai 1037 "עיצובי AI"
LangString fsPk_ai 1033 "AI designs"
LangString fsPk_ai 3082 "Diseños con IA"
LangString fsPk_ai 1046 "Designs com IA"
LangString fsPk_ai 1036 "Designs IA"
LangString fsPk_ai 1031 "KI-Designs"
LangString fsPk_ai 1025 "تصاميم الذكاء الاصطناعي"
LangString fsPk_ai 2052 "AI 设计"
LangString fsPk_ai 1049 "ИИ-дизайны"
LangString fsPk_ai 1040 "Design IA"
LangString fsPk_ai 1055 "Yapay zekâ tasarımları"
LangString fsPk_designer 1037 "עורך מוגדל (250MB)"
LangString fsPk_designer 1033 "Big editor (250MB)"
LangString fsPk_designer 3082 "Editor grande (250MB)"
LangString fsPk_designer 1046 "Editor ampliado (250MB)"
LangString fsPk_designer 1036 "Grand éditeur (250 Mo)"
LangString fsPk_designer 1031 "Großer Editor (250MB)"
LangString fsPk_designer 1025 "المحرر الكبير (250MB)"
LangString fsPk_designer 2052 "大编辑器（250MB）"
LangString fsPk_designer 1049 "Большой редактор (250 МБ)"
LangString fsPk_designer 1040 "Editor grande (250MB)"
LangString fsPk_designer 1055 "Büyük düzenleyici (250MB)"
LangString fsPk_clip 1037 "סרטון לאירוע (66MB)"
LangString fsPk_clip 1033 "Event film, Hebrew only (66MB)"
LangString fsPk_clip 3082 "Vídeo del evento, solo hebreo (66MB)"
LangString fsPk_clip 1046 "Vídeo do evento, só hebraico (66MB)"
LangString fsPk_clip 1036 "Film de l'événement, hébreu seul (66 Mo)"
LangString fsPk_clip 1031 "Eventfilm, nur Hebräisch (66MB)"
LangString fsPk_clip 1025 "فيلم المناسبة، بالعبرية فقط (66MB)"
LangString fsPk_clip 2052 "活动影片，仅希伯来语（66MB）"
LangString fsPk_clip 1049 "Фильм события, только иврит (66 МБ)"
LangString fsPk_clip 1040 "Film dell'evento, solo ebraico (66MB)"
LangString fsPk_clip 1055 "Etkinlik filmi, yalnızca İbranice (66MB)"
LangString fsPk_booth 1037 "עמדת צילום וסגנונות (34MB)"
LangString fsPk_booth 1033 "Photo booth and styles (34MB)"
LangString fsPk_booth 3082 "Fotomatón y estilos (34MB)"
LangString fsPk_booth 1046 "Cabine de fotos e estilos (34MB)"
LangString fsPk_booth 1036 "Borne photo et styles (34 Mo)"
LangString fsPk_booth 1031 "Fotobox und Stile (34MB)"
LangString fsPk_booth 1025 "كشك التصوير والأنماط (34MB)"
LangString fsPk_booth 2052 "拍照亭和风格（34MB）"
LangString fsPk_booth 1049 "Фотобудка и стили (34 МБ)"
LangString fsPk_booth 1040 "Photo booth e stili (34MB)"
LangString fsPk_booth 1055 "Fotoğraf kabini ve stiller (34MB)"
LangString fsPk_strips 1037 "סטריפים 7.5x20"
LangString fsPk_strips 1033 "Strips 7.5x20"
LangString fsPk_strips 3082 "Tiras 7.5x20"
LangString fsPk_strips 1046 "Tiras 7.5x20"
LangString fsPk_strips 1036 "Bandes 7.5x20"
LangString fsPk_strips 1031 "Streifen 7.5x20"
LangString fsPk_strips 1025 "شرائط 7.5x20"
LangString fsPk_strips 2052 "照片条 7.5x20"
LangString fsPk_strips 1049 "Стрипы 7.5x20"
LangString fsPk_strips 1040 "Strisce 7.5x20"
LangString fsPk_strips 1055 "Şeritler 7.5x20"
LangString fsPk_qr 1037 "QR לאפליקציה"
LangString fsPk_qr 1033 "App QR code"
LangString fsPk_qr 3082 "QR de la app"
LangString fsPk_qr 1046 "QR do app"
LangString fsPk_qr 1036 "QR de l'application"
LangString fsPk_qr 1031 "App-QR-Code"
LangString fsPk_qr 1025 "رمز QR للتطبيق"
LangString fsPk_qr 2052 "应用二维码"
LangString fsPk_qr 1049 "QR приложения"
LangString fsPk_qr 1040 "QR dell'app"
LangString fsPk_qr 1055 "Uygulama QR kodu"
LangString fsPk_frames 1037 "מסגרות מלקוחות"
LangString fsPk_frames 1033 "Frames from customers"
LangString fsPk_frames 3082 "Marcos de clientes"
LangString fsPk_frames 1046 "Molduras de clientes"
LangString fsPk_frames 1036 "Cadres des clients"
LangString fsPk_frames 1031 "Rahmen von Kunden"
LangString fsPk_frames 1025 "إطارات من الزبائن"
LangString fsPk_frames 2052 "客户相框"
LangString fsPk_frames 1049 "Рамки от клиентов"
LangString fsPk_frames 1040 "Cornici dai clienti"
LangString fsPk_frames 1055 "Müşteri çerçeveleri"
LangString fsPk_engine 1037 "מנוע AI במחשב, בלי אינטרנט (5.5GB)"
LangString fsPk_engine 1033 "AI engine on this computer, offline (5.5GB)"
LangString fsPk_engine 3082 "Motor de IA en el equipo, sin internet (5,5GB)"
LangString fsPk_engine 1046 "Motor de IA no computador, offline (5,5GB)"
LangString fsPk_engine 1036 "Moteur IA sur ce PC, hors ligne (5,5 Go)"
LangString fsPk_engine 1031 "KI-Engine auf dem PC, offline (5,5GB)"
LangString fsPk_engine 1025 "محرك ذكاء اصطناعي محلي دون إنترنت (5.5GB)"
LangString fsPk_engine 2052 "本地 AI 引擎，离线（5.5GB）"
LangString fsPk_engine 1049 "ИИ-движок на ПК, офлайн (5,5 ГБ)"
LangString fsPk_engine 1040 "Motore IA sul PC, offline (5,5GB)"
LangString fsPk_engine 1055 "Yerel yapay zekâ motoru, çevrimdışı (5,5GB)"
LangString fsPk_guide 1037 "מדריך למשתמש בלי אינטרנט (42MB)"
LangString fsPk_guide 1033 "User guide, offline (42MB)"
LangString fsPk_guide 3082 "Guía del usuario sin internet (42MB)"
LangString fsPk_guide 1046 "Guia do usuário offline (42MB)"
LangString fsPk_guide 1036 "Guide d'utilisation hors ligne (42 Mo)"
LangString fsPk_guide 1031 "Handbuch, offline (42MB)"
LangString fsPk_guide 1025 "دليل المستخدم دون إنترنت (42MB)"
LangString fsPk_guide 2052 "离线用户指南（42MB）"
LangString fsPk_guide 1049 "Руководство офлайн (42 МБ)"
LangString fsPk_guide 1040 "Guida utente offline (42MB)"
LangString fsPk_guide 1055 "Çevrimdışı kılavuz (42MB)"
LangString fsPkOne 1037 "בוחרים לפחות מצב עבודה אחד."
LangString fsPkOne 1033 "Choose at least one kind of work."
LangString fsPkOne 3082 "Elija al menos un modo de trabajo."
LangString fsPkOne 1046 "Escolha pelo menos um modo de trabalho."
LangString fsPkOne 1036 "Choisissez au moins un mode de travail."
LangString fsPkOne 1031 "Mindestens einen Arbeitsbereich wählen."
LangString fsPkOne 1025 "اختر نوع عمل واحدًا على الأقل."
LangString fsPkOne 2052 "请至少选择一种工作模式。"
LangString fsPkOne 1049 "Выберите хотя бы один режим работы."
LangString fsPkOne 1040 "Scegliere almeno una modalità di lavoro."
LangString fsPkOne 1055 "En az bir çalışma türü seçin."
LangString fsAfterLight 1037 "בסיום ההתקנה אופטימוס ייפתח ויוריד ברקע רק את מה שסימנת. אפשר לעבוד בינתיים.$\r$\nצריך חיבור לאינטרנט עד שההורדה מסתיימת."
LangString fsAfterLight 1033 "When the installation ends, Optimus opens and downloads in the background only what you ticked. You can work meanwhile.$\r$\nAn internet connection is needed until the download ends."
LangString fsAfterLight 3082 "Al terminar, Optimus se abre y descarga en segundo plano solo lo que marcó. Mientras tanto puede trabajar.$\r$\nSe necesita internet hasta que termine la descarga."
LangString fsAfterLight 1046 "Ao final, o Optimus abre e baixa em segundo plano só o que você marcou. Você já pode trabalhar.$\r$\nÉ necessária internet até o download terminar."
LangString fsAfterLight 1036 "À la fin, Optimus s'ouvre et télécharge en arrière-plan seulement ce que vous avez coché. Vous pouvez travailler pendant ce temps.$\r$\nUne connexion internet est nécessaire jusqu'à la fin du téléchargement."
LangString fsAfterLight 1031 "Danach öffnet sich Optimus und lädt im Hintergrund nur das Angekreuzte. Sie können schon arbeiten.$\r$\nBis zum Ende des Downloads ist Internet nötig."
LangString fsAfterLight 1025 "عند الانتهاء يفتح Optimus وينزّل في الخلفية ما حددته فقط. يمكنك العمل أثناء ذلك.$\r$\nيلزم اتصال بالإنترنت حتى ينتهي التنزيل."
LangString fsAfterLight 2052 "安装完成后 Optimus 会打开，并在后台只下载您勾选的内容，期间可以工作。$\r$\n下载完成前需要连接互联网。"
LangString fsAfterLight 1049 "После установки Optimus откроется и в фоне загрузит только отмеченное. Работать можно сразу.$\r$\nДо конца загрузки нужен интернет."
LangString fsAfterLight 1040 "Al termine Optimus si apre e scarica in background solo ciò che ha selezionato. Intanto si può lavorare.$\r$\nServe internet fino alla fine del download."
LangString fsAfterLight 1055 "Kurulum bitince Optimus açılır ve arka planda yalnızca işaretlediklerinizi indirir. Bu sırada çalışabilirsiniz.$\r$\nİndirme bitene kadar internet gerekir."

!ifndef BUILD_UNINSTALLER
!include nsDialogs.nsh
Var fsPage
Var fsSeen
Var fsY
Var fsH_magnets
Var fsV_magnets
Var fsH_ai
Var fsV_ai
Var fsH_designer
Var fsV_designer
Var fsH_clip
Var fsV_clip
Var fsH_booth
Var fsV_booth
Var fsH_strips
Var fsV_strips
Var fsH_qr
Var fsV_qr
Var fsH_frames
Var fsV_frames
Var fsH_engine
Var fsV_engine
Var fsH_guide
Var fsV_guide

!macro fsBox KEY X Y W DEF
  ${NSD_CreateCheckbox} ${X} ${Y} ${W} 12u "$(fsPk_${KEY})"
  Pop $fsH_${KEY}
  ${if} $fsSeen == "1"
    StrCpy $fsY $fsV_${KEY}
  ${else}
    ReadINIStr $fsY "$APPDATA\Frame Studio\parts.ini" "parts" "${KEY}"
    ${if} $fsY == ""
      StrCpy $fsY "${DEF}"
    ${endif}
  ${endif}
  ${if} $fsY == "1"
    ${NSD_Check} $fsH_${KEY}
  ${endif}
!macroend
!macro fsTake KEY
  ${NSD_GetState} $fsH_${KEY} $fsY
  ${if} $fsY == ${BST_CHECKED}
    StrCpy $fsV_${KEY} "1"
  ${else}
    StrCpy $fsV_${KEY} "0"
  ${endif}
!macroend

; (the functions are written where the page is: ${isUpdated} and $installMode are known only there)
!macro customPageAfterChangeDir
Function fsPickPage
  ${if} ${isUpdated}
    Abort
  ${endif}
  !insertmacro MUI_HEADER_TEXT "$(fsPkTitle)" "$(fsPkSub)"
  nsDialogs::Create 1018
  Pop $fsPage
  ${if} $fsPage == error
    Abort
  ${endif}
  nsDialogs::SetRTL $(^RTL)
  ; the choice is kept in the profile of the person, also when the program is installed for everyone
  SetShellVarContext current
  !insertmacro fsBox magnets 0 2u 145u 1
  !insertmacro fsBox ai 0 17u 145u 1
  !insertmacro fsBox designer 0 32u 145u 1
  !insertmacro fsBox clip 0 47u 145u 1
  !insertmacro fsBox booth 152u 2u 145u 1
  !insertmacro fsBox strips 152u 17u 145u 1
  !insertmacro fsBox qr 152u 32u 145u 1
  !insertmacro fsBox frames 152u 47u 145u 1
  !insertmacro fsBox engine 0 70u 297u 1
  !insertmacro fsBox guide 0 85u 297u 0
  ${if} $installMode == "all"
    SetShellVarContext all
  ${endif}
  ${NSD_CreateLabel} 0 104u 297u 34u "$(fsPkNote)"
  Pop $fsY
  nsDialogs::Show
FunctionEnd

Function fsPickLeave
  !insertmacro fsTake magnets
  !insertmacro fsTake ai
  !insertmacro fsTake designer
  !insertmacro fsTake clip
  !insertmacro fsTake booth
  !insertmacro fsTake strips
  !insertmacro fsTake qr
  !insertmacro fsTake frames
  !insertmacro fsTake engine
  !insertmacro fsTake guide
  ${if} "$fsV_magnets$fsV_ai$fsV_designer$fsV_clip$fsV_booth$fsV_strips$fsV_qr$fsV_frames" == "00000000"
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(fsPkOne)"
    Abort
  ${endif}
  StrCpy $fsSeen "1"
FunctionEnd

  Page custom fsPickPage fsPickLeave
!macroend
!endif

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

; The choice goes beside the program (after the old version was removed), with a stamp so the program knows it is a new one.
; Then say what happens next: with the local AI engine ticked frame-studio/js/local-ai.js downloads it on the first opening,
; without it only the ticked parts come.
!macro customInstall
  ${if} $fsSeen == "1"
    System::Call "kernel32::GetTickCount()i.s"
    Pop $fsY
    WriteINIStr "$INSTDIR\parts.ini" "parts" "stamp" "$fsY"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "magnets" "$fsV_magnets"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "ai" "$fsV_ai"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "designer" "$fsV_designer"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "clip" "$fsV_clip"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "booth" "$fsV_booth"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "strips" "$fsV_strips"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "qr" "$fsV_qr"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "frames" "$fsV_frames"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "engine" "$fsV_engine"
    WriteINIStr "$INSTDIR\parts.ini" "parts" "guide" "$fsV_guide"
    FlushINI "$INSTDIR\parts.ini"
  ${endif}
  ${ifNot} ${isUpdated}
    ${if} $fsV_engine == "0"
      MessageBox MB_OK|MB_ICONINFORMATION "$(fsAfterLight)" /SD IDOK
    ${else}
      MessageBox MB_OK|MB_ICONINFORMATION "$(fsAfterInstall)" /SD IDOK
    ${endif}
  ${endIf}
!macroend
