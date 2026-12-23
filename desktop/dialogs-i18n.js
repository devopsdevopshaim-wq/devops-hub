// v279: the desktop program's own Windows dialogs (main.js) in the 11 languages of the studio. The language is the one the
// studio shows (preload.js sends <html lang> on every change); before the first page reports it, the language of Windows.
// Folder and file names the program writes (ערוכות, תמונה) are not translated: they are where existing photos already are.
'use strict';

const LANGS = ['he', 'en', 'es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr'];

const STR = {
  appName: { he: 'אופטימוס', en: 'Optimus', es: 'Optimus', pt: 'Optimus', fr: 'Optimus', de: 'Optimus', ar: 'Optimus', zh: 'Optimus', ru: 'Optimus', it: 'Optimus', tr: 'Optimus' },
  exit: { he: 'יציאה', en: 'Exit', es: 'Salir', pt: 'Sair', fr: 'Quitter', de: 'Beenden', ar: 'خروج', zh: '退出', ru: 'Выйти', it: 'Esci', tr: 'Çık' },
  cancel: { he: 'ביטול', en: 'Cancel', es: 'Cancelar', pt: 'Cancelar', fr: 'Annuler', de: 'Abbrechen', ar: 'إلغاء', zh: '取消', ru: 'Отмена', it: 'Annulla', tr: 'İptal' },
  closeQ: { he: 'לסגור את התוכנה?', en: 'Close the program?', es: '¿Cerrar el programa?', pt: 'Fechar o programa?', fr: 'Fermer le programme ?', de: 'Programm schließen?', ar: 'هل تريد إغلاق البرنامج؟', zh: '关闭程序？', ru: 'Закрыть программу?', it: 'Chiudere il programma?', tr: 'Program kapatılsın mı?' },
  closeDetail: {
    he: 'יש תמונות שעוד לא נשמרו. שמירה: כפתור "💾 שמירה" או "שמירת פרויקט".',
    en: 'Some photos are not saved yet. To save them, use the "💾 Save" button.',
    es: 'Hay fotos que aún no se han guardado. Para guardarlas, use el botón "💾 Guardar".',
    pt: 'Há fotos que ainda não foram salvas. Para salvá-las, use o botão "💾 Salvar".',
    fr: 'Certaines photos ne sont pas encore enregistrées. Pour les enregistrer, utilisez le bouton « 💾 Enregistrer ».',
    de: 'Einige Fotos sind noch nicht gespeichert. Zum Speichern die Schaltfläche „💾 Speichern“ verwenden.',
    ar: 'هناك صور لم تُحفظ بعد. لحفظها استخدم زر "💾 حفظ".',
    zh: '有照片尚未保存。请使用“💾 保存”按钮保存。',
    ru: 'Некоторые фото ещё не сохранены. Чтобы сохранить их, нажмите кнопку «💾 Сохранить».',
    it: 'Alcune foto non sono ancora salvate. Per salvarle, usa il pulsante "💾 Salva".',
    tr: 'Henüz kaydedilmemiş fotoğraflar var. Kaydetmek için "💾 Kaydet" düğmesini kullanın.',
  },
  saveFile: { he: 'שמירת קובץ', en: 'Save file', es: 'Guardar archivo', pt: 'Salvar arquivo', fr: 'Enregistrer le fichier', de: 'Datei speichern', ar: 'حفظ الملف', zh: '保存文件', ru: 'Сохранить файл', it: 'Salva file', tr: 'Dosyayı kaydet' },
  pickDriver: { he: 'בחירת קובץ דרייבר', en: 'Choose a driver file', es: 'Elegir un archivo de controlador', pt: 'Escolher um arquivo de driver', fr: 'Choisir un fichier de pilote', de: 'Treiberdatei auswählen', ar: 'اختيار ملف تعريف', zh: '选择驱动程序文件', ru: 'Выбор файла драйвера', it: 'Scegli un file driver', tr: 'Sürücü dosyası seçin' },
  driverFilter: { he: 'דרייבר או התקנה', en: 'Driver or installer', es: 'Controlador o instalador', pt: 'Driver ou instalador', fr: 'Pilote ou programme d\'installation', de: 'Treiber oder Installationsprogramm', ar: 'تعريف أو برنامج تثبيت', zh: '驱动程序或安装程序', ru: 'Драйвер или установщик', it: 'Driver o programma di installazione', tr: 'Sürücü veya kurulum dosyası' },
  remove: { he: 'הסרה', en: 'Uninstall', es: 'Desinstalar', pt: 'Desinstalar', fr: 'Désinstaller', de: 'Deinstallieren', ar: 'إزالة', zh: '卸载', ru: 'Удалить', it: 'Disinstalla', tr: 'Kaldır' },
  removeQ: { he: 'להסיר את אופטימוס מהמחשב?', en: 'Uninstall Optimus from this computer?', es: '¿Desinstalar Optimus de este equipo?', pt: 'Desinstalar o Optimus deste computador?', fr: 'Désinstaller Optimus de cet ordinateur ?', de: 'Optimus von diesem Computer deinstallieren?', ar: 'هل تريد إزالة Optimus من هذا الحاسوب؟', zh: '要从这台电脑卸载 Optimus 吗？', ru: 'Удалить Optimus с этого компьютера?', it: 'Disinstallare Optimus da questo computer?', tr: 'Optimus bu bilgisayardan kaldırılsın mı?' },
  removeDetail: {
    he: 'התוכנה תיסגר ותוכנית ההסרה של Windows תיפתח. תמונות ופרויקטים ששמרתם בתיקיות שלכם לא נמחקים.',
    en: 'The program will close and the Windows uninstaller will open. Photos and projects you saved in your own folders are not deleted.',
    es: 'El programa se cerrará y se abrirá el desinstalador de Windows. Las fotos y proyectos que guardó en sus carpetas no se eliminan.',
    pt: 'O programa será fechado e o desinstalador do Windows será aberto. Fotos e projetos que você salvou nas suas pastas não são excluídos.',
    fr: 'Le programme va se fermer et le programme de désinstallation de Windows va s\'ouvrir. Les photos et projets enregistrés dans vos dossiers ne sont pas supprimés.',
    de: 'Das Programm wird geschlossen und die Windows-Deinstallation geöffnet. Fotos und Projekte in Ihren eigenen Ordnern werden nicht gelöscht.',
    ar: 'سيُغلق البرنامج ويُفتح برنامج الإزالة في Windows. الصور والمشاريع التي حفظتها في مجلداتك لا تُحذف.',
    zh: '程序将关闭，并打开 Windows 卸载程序。您保存在自己文件夹中的照片和项目不会被删除。',
    ru: 'Программа закроется, и откроется удаление программ Windows. Фото и проекты, сохранённые в ваших папках, не удаляются.',
    it: 'Il programma si chiuderà e si aprirà il programma di disinstallazione di Windows. Le foto e i progetti salvati nelle tue cartelle non vengono eliminati.',
    tr: 'Program kapanacak ve Windows kaldırma programı açılacak. Kendi klasörlerinize kaydettiğiniz fotoğraflar ve projeler silinmez.',
  },
  pickSaveDir: { he: 'איפה לשמור את התמונות הערוכות', en: 'Where to save the edited photos', es: 'Dónde guardar las fotos editadas', pt: 'Onde salvar as fotos editadas', fr: 'Où enregistrer les photos retouchées', de: 'Wo die bearbeiteten Fotos gespeichert werden', ar: 'أين تُحفظ الصور المعدّلة', zh: '编辑后的照片保存位置', ru: 'Куда сохранять обработанные фото', it: 'Dove salvare le foto modificate', tr: 'Düzenlenen fotoğraflar nereye kaydedilsin' },
  saveHere: { he: 'שמירה כאן', en: 'Save here', es: 'Guardar aquí', pt: 'Salvar aqui', fr: 'Enregistrer ici', de: 'Hier speichern', ar: 'الحفظ هنا', zh: '保存到这里', ru: 'Сохранить здесь', it: 'Salva qui', tr: 'Buraya kaydet' },
};

// 'he-IL', 'pt_BR', 'zh-Hans-CN' → a language of the list; anything else → English
function norm(l) {
  const s = String(l || '').toLowerCase().replace('_', '-').split('-')[0];
  return LANGS.includes(s) ? s : 'en';
}

let current = 'he';
function setLang(l) { current = norm(l); return current; }
function getLang() { return current; }
// a missing text falls back to English and is reported once, as the studio does
const warned = new Set();
function t(key) {
  const row = STR[key];
  if (!row) throw new Error('dialogs-i18n: unknown key ' + key);
  if (row[current]) return row[current];
  if (!warned.has(key + current)) { warned.add(key + current); console.warn('dialogs-i18n: no ' + current + ' text for ' + key); }
  return row.en;
}

module.exports = { LANGS, STR, norm, setLang, getLang, t };
