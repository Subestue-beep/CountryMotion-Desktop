/* Country Motion - languages (self-contained). Settings > Language.
   English (US) / English (UK) change the spelling (Color / Colour).
   The other languages translate the menus, buttons and the Flag editor.
   Anything that has no translation yet simply stays in English.
   To add or fix a translation: edit the table below. Each row is
   [English (US spelling), es, fr, de, ru, uk, pt, it, pl, tr, ja, zh, ko] */
(function(){
"use strict";
const CODES=["en","es","fr","de","ru","uk","pt","it","pl","tr","ja","zh","ko"];
const LANGS=[
 ["en-US","English (US)"],["en-GB","English (UK)"],["es","Español"],["fr","Français"],["de","Deutsch"],["ru","Русский"],["uk","Українська"],
 ["pt","Português (Brasil)"],["it","Italiano"],["pl","Polski"],["tr","Türkçe"],["ja","日本語"],["zh","简体中文"],["ko","한국어"]];
const KEY="cm_lang";

const ROWS=[
/* ---- top bar, timeline, home ---- */
["Home","Inicio","Accueil","Start","Главная","Головна","Início","Home","Start","Ana sayfa","ホーム","主页","홈"],
["Back to home","Volver al inicio","Retour à l'accueil","Zurück zum Start","На главную","На головну","Voltar ao início","Torna alla home","Wróć do ekranu głównego","Ana sayfaya dön","ホームに戻る","返回主页","홈으로 돌아가기"],
["New 2D","Nuevo 2D","Nouveau 2D","Neu 2D","Новый 2D","Новий 2D","Novo 2D","Nuovo 2D","Nowy 2D","Yeni 2D","新規 2D","新建 2D","새 2D"],
["New 3D","Nuevo 3D","Nouveau 3D","Neu 3D","Новый 3D","Новий 3D","Novo 3D","Nuovo 3D","Nowy 3D","Yeni 3D","新規 3D","新建 3D","새 3D"],
["New map","Nuevo mapa","Nouvelle carte","Neue Karte","Новая карта","Нова карта","Novo mapa","Nuova mappa","Nowa mapa","Yeni harita","新規マップ","新建地图","새 지도"],
["Open","Abrir","Ouvrir","Öffnen","Открыть","Відкрити","Abrir","Apri","Otwórz","Aç","開く","打开","열기"],
["Save","Guardar","Enregistrer","Speichern","Сохранить","Зберегти","Salvar","Salva","Zapisz","Kaydet","保存","保存","저장"],
["Saves","Guardados","Sauvegardes","Gespeichert","Сохранения","Збереження","Salvos","Salvataggi","Zapisy","Kayıtlar","保存データ","存档","저장 목록"],
["Download","Descargar","Télécharger","Herunterladen","Скачать","Завантажити","Baixar","Scarica","Pobierz","İndir","ダウンロード","下载","다운로드"],
["Undo","Deshacer","Annuler","Rückgängig","Отменить","Скасувати","Desfazer","Annulla","Cofnij","Geri al","元に戻す","撤销","실행 취소"],
["Redo","Rehacer","Rétablir","Wiederholen","Повторить","Повторити","Refazer","Ripeti","Ponów","Yinele","やり直す","重做","다시 실행"],
["Export video","Exportar vídeo","Exporter la vidéo","Video exportieren","Экспорт видео","Експорт відео","Exportar vídeo","Esporta video","Eksportuj wideo","Videoyu dışa aktar","動画を書き出す","导出视频","동영상 내보내기"],
["Cancel","Cancelar","Annuler","Abbrechen","Отмена","Скасувати","Cancelar","Annulla","Anuluj","İptal","キャンセル","取消","취소"],
["Grid","Cuadrícula","Grille","Raster","Сетка","Сітка","Grade","Griglia","Siatka","Izgara","グリッド","网格","격자"],
["Tutorial","Tutorial","Tutoriel","Anleitung","Обучение","Навчання","Tutorial","Tutorial","Samouczek","Eğitim","チュートリアル","教程","튜토리얼"],
["Replay the tutorial","Repetir el tutorial","Revoir le tutoriel","Anleitung erneut starten","Пройти обучение заново","Пройти навчання знову","Rever o tutorial","Rivedi il tutorial","Odtwórz samouczek ponownie","Eğitimi yeniden oynat","チュートリアルをもう一度見る","重新播放教程","튜토리얼 다시 보기"],
["Settings","Ajustes","Paramètres","Einstellungen","Настройки","Налаштування","Configurações","Impostazioni","Ustawienia","Ayarlar","設定","设置","설정"],
["Ready","Listo","Prêt","Bereit","Готово","Готово","Pronto","Pronto","Gotowe","Hazır","準備完了","就绪","준비됨"],
["Close","Cerrar","Fermer","Schließen","Закрыть","Закрити","Fechar","Chiudi","Zamknij","Kapat","閉じる","关闭","닫기"],
["Library","Biblioteca","Bibliothèque","Bibliothek","Библиотека","Бібліотека","Biblioteca","Libreria","Biblioteka","Kütüphane","ライブラリ","资源库","라이브러리"],
["Inspector","Inspector","Inspecteur","Inspektor","Инспектор","Інспектор","Inspetor","Ispettore","Inspektor","Denetçi","インスペクター","检查器","인스펙터"],
["Timeline","Línea de tiempo","Chronologie","Zeitleiste","Таймлайн","Часова шкала","Linha do tempo","Timeline","Oś czasu","Zaman çizelgesi","タイムライン","时间轴","타임라인"],
["Play","Reproducir","Lire","Abspielen","Играть","Грати","Reproduzir","Riproduci","Odtwórz","Oynat","再生","播放","재생"],
["Loop","Bucle","Boucle","Schleife","Цикл","Цикл","Repetir","Ciclo","Pętla","Döngü","ループ","循环","반복"],
["Auto-key","Fotograma auto","Image clé auto","Auto-Keyframe","Автоключ","Автоключ","Quadro-chave auto","Keyframe auto","Auto-klatka","Otomatik anahtar kare","自動キーフレーム","自动关键帧","자동 키프레임"],
["Free camera","Cámara libre","Caméra libre","Freie Kamera","Свободная камера","Вільна камера","Câmera livre","Camera libera","Wolna kamera","Serbest kamera","フリーカメラ","自由相机","자유 카메라"],
["Camera cut","Corte de cámara","Coupure de caméra","Kameraschnitt","Смена камеры","Зміна камери","Corte de câmera","Taglio di camera","Cięcie kamery","Kamera kesmesi","カメラカット","镜头切换","카메라 컷"],
["Copy","Copiar","Copier","Kopieren","Копировать","Копіювати","Copiar","Copia","Kopiuj","Kopyala","コピー","复制","복사"],
["Paste","Pegar","Coller","Einfügen","Вставить","Вставити","Colar","Incolla","Wklej","Yapıştır","貼り付け","粘贴","붙여넣기"],
["Duplicate","Duplicar","Dupliquer","Duplizieren","Дублировать","Дублювати","Duplicar","Duplica","Duplikuj","Çoğalt","複製","创建副本","복제"],
["Delete","Eliminar","Supprimer","Löschen","Удалить","Видалити","Excluir","Elimina","Usuń","Sil","削除","删除","삭제"],
["Faster","Más rápido","Plus rapide","Schneller","Быстрее","Швидше","Mais rápido","Più veloce","Szybciej","Daha hızlı","速く","更快","더 빠르게"],
["Slower","Más lento","Plus lent","Langsamer","Медленнее","Повільніше","Mais lento","Più lento","Wolniej","Daha yavaş","遅く","更慢","더 느리게"],
["Zoom","Zoom","Zoom","Zoom","Масштаб","Масштаб","Zoom","Zoom","Powiększenie","Yakınlaştırma","ズーム","缩放","확대/축소"],
["Sec","Seg","Sec","Sek","Сек","Сек","Seg","Sec","Sek","Sn","秒","秒","초"],
["Standard","Estándar","Standard","Standard","Стандартное","Стандартна","Padrão","Standard","Standardowa","Standart","標準","标准","표준"],
["High","Alta","Élevée","Hoch","Высокое","Висока","Alta","Alta","Wysoka","Yüksek","高","高","높음"],
["Very high","Muy alta","Très élevée","Sehr hoch","Очень высокое","Дуже висока","Muito alta","Molto alta","Bardzo wysoka","Çok yüksek","非常に高い","很高","매우 높음"],
["Ultra","Ultra","Ultra","Ultra","Ультра","Ультра","Ultra","Ultra","Ultra","Ultra","ウルトラ","超高","울트라"],
["Maximum","Máxima","Maximale","Maximal","Максимум","Максимум","Máxima","Massima","Maksymalna","Maksimum","最大","最高","최대"],
["Project FPS","FPS del proyecto","FPS du projet","Projekt-FPS","FPS проекта","FPS проєкту","FPS do projeto","FPS del progetto","FPS projektu","Proje FPS","プロジェクトFPS","项目帧率","프로젝트 FPS"],
["Export resolution","Resolución de exportación","Résolution d'export","Exportauflösung","Разрешение экспорта","Роздільна здатність експорту","Resolução de exportação","Risoluzione di esportazione","Rozdzielczość eksportu","Dışa aktarma çözünürlüğü","書き出し解像度","导出分辨率","내보내기 해상도"],
["Export frame rate","Fotogramas por segundo de exportación","Fréquence d'images d'export","Export-Bildrate","Частота кадров экспорта","Частота кадрів експорту","Taxa de quadros da exportação","Frame rate di esportazione","Liczba klatek eksportu","Dışa aktarma kare hızı","書き出しフレームレート","导出帧率","내보내기 프레임 속도"],
["Zoom in","Acercar","Zoom avant","Vergrößern","Приблизить","Наблизити","Aproximar","Ingrandisci","Przybliż","Yakınlaştır","拡大","放大","확대"],
["Zoom out","Alejar","Zoom arrière","Verkleinern","Отдалить","Віддалити","Afastar","Riduci","Oddal","Uzaklaştır","縮小","缩小","축소"],
["Sign out","Cerrar sesión","Se déconnecter","Abmelden","Выйти","Вийти","Sair","Esci","Wyloguj","Çıkış yap","ログアウト","退出登录","로그아웃"],
["Loading Studio","Cargando estudio","Chargement du studio","Studio wird geladen","Загрузка студии","Завантаження студії","Carregando estúdio","Caricamento studio","Ładowanie studia","Stüdyo yükleniyor","スタジオを読み込み中","正在加载工作室","스튜디오 불러오는 중"],
["Countryball animation studio","Estudio de animación de countryballs","Studio d'animation de countryballs","Countryball-Animationsstudio","Студия анимации countryball","Студія анімації countryball","Estúdio de animação de countryballs","Studio di animazione di countryball","Studio animacji countryballi","Countryball animasyon stüdyosu","カントリーボール・アニメーションスタジオ","Countryball 动画工作室","컨트리볼 애니메이션 스튜디오"],
["Create new animation","Crear nueva animación","Créer une animation","Neue Animation erstellen","Создать новую анимацию","Створити нову анімацію","Criar nova animação","Crea nuova animazione","Utwórz nową animację","Yeni animasyon oluştur","新しいアニメーションを作成","创建新动画","새 애니메이션 만들기"],
["Saved animations","Animaciones guardadas","Animations enregistrées","Gespeicherte Animationen","Сохранённые анимации","Збережені анімації","Animações salvas","Animazioni salvate","Zapisane animacje","Kayıtlı animasyonlar","保存済みアニメーション","已保存的动画","저장된 애니메이션"],
["Flag editor","Editor de banderas","Éditeur de drapeaux","Flaggeneditor","Редактор флагов","Редактор прапорів","Editor de bandeiras","Editor di bandiere","Edytor flag","Bayrak düzenleyici","国旗エディター","旗帜编辑器","국기 편집기"],
["Update log","Registro de cambios","Journal des mises à jour","Update-Protokoll","Список обновлений","Список оновлень","Registro de atualizações","Registro aggiornamenti","Dziennik zmian","Güncelleme günlüğü","更新履歴","更新日志","업데이트 기록"],
["Feedback/Ideas","Comentarios/Ideas","Avis / Idées","Feedback/Ideen","Отзывы/Идеи","Відгуки/Ідеї","Feedback/Ideias","Feedback/Idee","Opinie/Pomysły","Geri bildirim/Fikirler","フィードバック/アイデア","反馈/建议","피드백/아이디어"],
["Join our Discord","Únete a nuestro Discord","Rejoins notre Discord","Tritt unserem Discord bei","Присоединяйтесь к Discord","Приєднуйтесь до Discord","Entre no nosso Discord","Unisciti al nostro Discord","Dołącz do naszego Discorda","Discord'umuza katıl","Discordに参加","加入我们的 Discord","Discord 참여하기"],
["What are you making?","¿Qué vas a crear?","Que créez-vous ?","Was möchtest du machen?","Что вы создаёте?","Що ви створюєте?","O que você vai criar?","Cosa stai creando?","Co tworzysz?","Ne yapıyorsun?","何を作りますか？","你想制作什么？","무엇을 만드시나요?"],
["Balls, flags, speech bubbles","Bolas, banderas, bocadillos","Balles, drapeaux, bulles","Bälle, Flaggen, Sprechblasen","Шары, флаги, облачка с речью","Кульки, прапори, бульбашки мовлення","Bolas, bandeiras, balões de fala","Palle, bandiere, fumetti","Kule, flagi, dymki","Toplar, bayraklar, konuşma balonları","ボール、国旗、吹き出し","球、旗帜、对话气泡","공, 국기, 말풍선"],
["Terrain, trees and a flying camera","Terreno, árboles y una cámara voladora","Terrain, arbres et caméra volante","Gelände, Bäume und eine Flugkamera","Рельеф, деревья и летающая камера","Рельєф, дерева і літаюча камера","Terreno, árvores e uma câmera voadora","Terreno, alberi e una camera volante","Teren, drzewa i latająca kamera","Arazi, ağaçlar ve uçan kamera","地形、木、フライングカメラ","地形、树木和飞行相机","지형, 나무, 비행 카메라"],
["3D world map","Mapa mundial 3D","Carte du monde 3D","3D-Weltkarte","3D-карта мира","3D-карта світу","Mapa-múndi 3D","Mappa del mondo 3D","Mapa świata 3D","3D dünya haritası","3D世界地図","3D 世界地图","3D 세계 지도"],
["Flat floor, no props, huge map","Suelo plano, sin objetos, mapa enorme","Sol plat, sans accessoires, carte immense","Flacher Boden, keine Requisiten, riesige Karte","Плоский пол, без объектов, огромная карта","Плоска підлога, без об'єктів, величезна карта","Chão plano, sem objetos, mapa enorme","Pavimento piatto, senza oggetti, mappa enorme","Płaska podłoga, bez rekwizytów, ogromna mapa","Düz zemin, nesne yok, dev harita","平らな床、小道具なし、巨大マップ","平坦地面，无道具，超大地图","평평한 바닥, 소품 없음, 거대한 지도"],
["Create new flag","Crear nueva bandera","Créer un drapeau","Neue Flagge erstellen","Создать новый флаг","Створити новий прапор","Criar nova bandeira","Crea nuova bandiera","Utwórz nową flagę","Yeni bayrak oluştur","新しい国旗を作成","创建新旗帜","새 국기 만들기"],
["Draw, paint and design your own","Dibuja, pinta y diseña la tuya","Dessine, peins et crée la tienne","Zeichne, male und gestalte deine eigene","Рисуйте и создавайте свой","Малюйте та створюйте свій","Desenhe, pinte e crie a sua","Disegna, dipingi e crea la tua","Rysuj, maluj i projektuj własną","Kendi bayrağını çiz, boya ve tasarla","自分だけの国旗を描いてデザイン","绘制、上色，设计你自己的旗帜","나만의 국기를 그리고 디자인하세요"],
["Saved flags","Banderas guardadas","Drapeaux enregistrés","Gespeicherte Flaggen","Сохранённые флаги","Збережені прапори","Bandeiras salvas","Bandiere salvate","Zapisane flagi","Kayıtlı bayraklar","保存済みの国旗","已保存的旗帜","저장된 국기"],
["No saved flags yet. Make one and press Save.","Aún no hay banderas guardadas. Crea una y pulsa Guardar.","Aucun drapeau enregistré. Crée-en un et appuie sur Enregistrer.","Noch keine gespeicherten Flaggen. Erstelle eine und drücke Speichern.","Сохранённых флагов пока нет. Создайте флаг и нажмите «Сохранить».","Збережених прапорів поки немає. Створіть прапор і натисніть «Зберегти».","Nenhuma bandeira salva ainda. Crie uma e clique em Salvar.","Nessuna bandiera salvata. Creane una e premi Salva.","Brak zapisanych flag. Stwórz jedną i naciśnij Zapisz.","Henüz kayıtlı bayrak yok. Bir tane yap ve Kaydet'e bas.","保存した国旗はまだありません。作って「保存」を押してください。","还没有保存的旗帜。做一个并点击“保存”。","저장된 국기가 아직 없습니다. 하나 만들고 저장을 누르세요."],
["Back","Atrás","Retour","Zurück","Назад","Назад","Voltar","Indietro","Wstecz","Geri","戻る","返回","뒤로"],
/* ---- settings ---- */
["UI colors","Colores de la interfaz","Couleurs de l'interface","UI-Farben","Цвета интерфейса","Кольори інтерфейсу","Cores da interface","Colori dell'interfaccia","Kolory interfejsu","Arayüz renkleri","UIの色","界面颜色","UI 색상"],
["Default","Predeterminado","Par défaut","Standard","По умолчанию","За замовчуванням","Padrão","Predefinito","Domyślny","Varsayılan","デフォルト","默认","기본값"],
["Dark Black","Negro oscuro","Noir foncé","Dunkelschwarz","Тёмно-чёрный","Темно-чорний","Preto escuro","Nero scuro","Ciemna czerń","Koyu siyah","ダークブラック","深黑","다크 블랙"],
["White","Blanco","Blanc","Weiß","Белый","Білий","Branco","Bianco","Biały","Beyaz","ホワイト","白色","화이트"],
["Light Gray","Gris claro","Gris clair","Hellgrau","Светло-серый","Світло-сірий","Cinza claro","Grigio chiaro","Jasnoszary","Açık gri","ライトグレー","浅灰","라이트 그레이"],
["Free-cam speed","Velocidad de cámara libre","Vitesse de la caméra libre","Freikamera-Tempo","Скорость свободной камеры","Швидкість вільної камери","Velocidade da câmera livre","Velocità camera libera","Prędkość wolnej kamery","Serbest kamera hızı","フリーカメラの速度","自由相机速度","자유 카메라 속도"],
["UI size","Tamaño de la interfaz","Taille de l'interface","UI-Größe","Размер интерфейса","Розмір інтерфейсу","Tamanho da interface","Dimensione interfaccia","Rozmiar interfejsu","Arayüz boyutu","UIサイズ","界面大小","UI 크기"],
["Auto (fits device)","Auto (se adapta al dispositivo)","Auto (s'adapte à l'appareil)","Auto (passt sich dem Gerät an)","Авто (под устройство)","Авто (під пристрій)","Auto (se ajusta ao dispositivo)","Auto (si adatta al dispositivo)","Auto (dopasowane do urządzenia)","Otomatik (cihaza uyar)","自動（デバイスに合わせる）","自动（适应设备）","자동 (기기에 맞춤)"],
["Small","Pequeño","Petit","Klein","Малый","Малий","Pequeno","Piccolo","Mały","Küçük","小","小","작게"],
["Normal","Normal","Normal","Normal","Обычный","Звичайний","Normal","Normale","Normalny","Normal","標準","正常","보통"],
["Large","Grande","Grand","Groß","Большой","Великий","Grande","Grande","Duży","Büyük","大","大","크게"],
["Extra large","Extra grande","Très grand","Extra groß","Очень большой","Дуже великий","Extra grande","Extra large","Bardzo duży","Çok büyük","特大","特大","매우 크게"],
["Ground quality","Calidad del suelo","Qualité du sol","Bodenqualität","Качество земли","Якість землі","Qualidade do solo","Qualità del terreno","Jakość podłoża","Zemin kalitesi","地面の品質","地面质量","지면 품질"],
["Medium","Media","Moyenne","Mittel","Среднее","Середня","Média","Media","Średnia","Orta","中","中","중간"],
["Low (flat, fastest)","Baja (plano, más rápido)","Faible (plat, le plus rapide)","Niedrig (flach, am schnellsten)","Низкое (плоская, быстрее всего)","Низька (плоска, найшвидша)","Baixa (plano, mais rápido)","Bassa (piatto, più veloce)","Niska (płaska, najszybsza)","Düşük (düz, en hızlı)","低（平ら・最速）","低（平坦，最快）","낮음 (평면, 가장 빠름)"],
["Window","Ventana","Fenêtre","Fenster","Окно","Вікно","Janela","Finestra","Okno","Pencere","ウィンドウ","窗口","창"],
["Home screen","Pantalla de inicio","Écran d'accueil","Startbildschirm","Главный экран","Головний екран","Tela inicial","Schermata iniziale","Ekran główny","Ana ekran","ホーム画面","主屏幕","홈 화면"],
["Background","Fondo","Arrière-plan","Hintergrund","Фон","Фон","Plano de fundo","Sfondo","Tło","Arka plan","背景","背景","배경"],
["Ball flag","Bandera de la bola","Drapeau de la balle","Ballflagge","Флаг шара","Прапор кульки","Bandeira da bola","Bandiera della palla","Flaga kuli","Top bayrağı","ボールの国旗","球的旗帜","공 국기"],
["Upload ball image","Subir imagen de la bola","Importer l'image de la balle","Ballbild hochladen","Загрузить изображение шара","Завантажити зображення кульки","Enviar imagem da bola","Carica immagine della palla","Prześlij obraz kuli","Top görseli yükle","ボール画像をアップロード","上传球的图片","공 이미지 업로드"],
["Upload background","Subir fondo","Importer l'arrière-plan","Hintergrund hochladen","Загрузить фон","Завантажити фон","Enviar plano de fundo","Carica sfondo","Prześlij tło","Arka plan yükle","背景をアップロード","上传背景","배경 업로드"],
["Use the flag","Usar la bandera","Utiliser le drapeau","Flagge verwenden","Использовать флаг","Використати прапор","Usar a bandeira","Usa la bandiera","Użyj flagi","Bayrağı kullan","国旗を使う","使用旗帜","국기 사용"],
["Default background","Fondo predeterminado","Arrière-plan par défaut","Standardhintergrund","Фон по умолчанию","Фон за замовчуванням","Plano de fundo padrão","Sfondo predefinito","Domyślne tło","Varsayılan arka plan","デフォルトの背景","默认背景","기본 배경"],
["Menu music","Música del menú","Musique du menu","Menümusik","Музыка в меню","Музика в меню","Música do menu","Musica del menu","Muzyka w menu","Menü müziği","メニューの音楽","菜单音乐","메뉴 음악"],
["Button click & hover sounds","Sonidos al hacer clic y pasar sobre los botones","Sons de clic et de survol des boutons","Klick- und Hover-Sounds der Schaltflächen","Звуки нажатия и наведения на кнопки","Звуки натискання та наведення на кнопки","Sons de clique e de passar o mouse nos botões","Suoni di clic e passaggio sui pulsanti","Dźwięki kliknięcia i najechania na przyciski","Düğme tıklama ve üzerine gelme sesleri","ボタンのクリック音とホバー音","按钮点击和悬停音效","버튼 클릭 및 호버 소리"],
["Pet (a ball that follows your mouse)","Mascota (una bola que sigue tu ratón)","Mascotte (une balle qui suit ta souris)","Haustier (ein Ball, der deiner Maus folgt)","Питомец (шар, который следует за мышью)","Улюбленець (кулька, що слідує за мишею)","Mascote (uma bola que segue seu mouse)","Mascotte (una palla che segue il mouse)","Maskotka (kula podążająca za myszką)","Evcil hayvan (fareni takip eden top)","ペット（マウスを追うボール）","宠物（跟随鼠标的球）","펫 (마우스를 따라오는 공)"],
["Countryball showcase (falling balls)","Vitrina de countryballs (bolas que caen)","Vitrine de countryballs (balles qui tombent)","Countryball-Schaufenster (fallende Bälle)","Витрина countryball (падающие шары)","Вітрина countryball (кульки, що падають)","Vitrine de countryballs (bolas caindo)","Vetrina di countryball (palle che cadono)","Pokaz countryballi (spadające kule)","Countryball vitrini (düşen toplar)","カントリーボール展示（落ちてくるボール）","Countryball 展示（掉落的球）","컨트리볼 전시 (떨어지는 공)"],
["About","Acerca de","À propos","Über","О программе","Про програму","Sobre","Informazioni","O aplikacji","Hakkında","情報","关于","정보"],
["Language","Idioma","Langue","Sprache","Язык","Мова","Idioma","Lingua","Język","Dil","言語","语言","언어"],
["Changes the spelling (Color or Colour) and translates the menus. Anything not translated yet stays in English. Saved on this computer.","Cambia la ortografía (Color o Colour) y traduce los menús. Lo que aún no está traducido sigue en inglés. Se guarda en este equipo.","Change l'orthographe (Color ou Colour) et traduit les menus. Ce qui n'est pas encore traduit reste en anglais. Enregistré sur cet ordinateur.","Ändert die Schreibweise (Color oder Colour) und übersetzt die Menüs. Was noch nicht übersetzt ist, bleibt Englisch. Wird auf diesem Computer gespeichert.","Меняет написание (Color или Colour) и переводит меню. Что ещё не переведено, остаётся на английском. Сохраняется на этом компьютере.","Змінює написання (Color або Colour) і перекладає меню. Що ще не перекладено, залишається англійською. Зберігається на цьому комп'ютері.","Muda a grafia (Color ou Colour) e traduz os menus. O que ainda não foi traduzido continua em inglês. Salvo neste computador.","Cambia l'ortografia (Color o Colour) e traduce i menu. Ciò che non è ancora tradotto resta in inglese. Salvato su questo computer.","Zmienia pisownię (Color lub Colour) i tłumaczy menu. Rzeczy jeszcze nieprzetłumaczone zostają po angielsku. Zapisywane na tym komputerze.","Yazımı (Color veya Colour) değiştirir ve menüleri çevirir. Henüz çevrilmeyenler İngilizce kalır. Bu bilgisayara kaydedilir.","綴り（Color / Colour）を切り替え、メニューを翻訳します。未翻訳の部分は英語のままです。このコンピューターに保存されます。","切换拼写（Color 或 Colour）并翻译菜单。尚未翻译的内容仍显示英文。保存在这台电脑上。","철자(Color 또는 Colour)를 바꾸고 메뉴를 번역합니다. 아직 번역되지 않은 부분은 영어로 남습니다. 이 컴퓨터에 저장됩니다."],
/* ---- flag editor ---- */
["Flag name","Nombre de la bandera","Nom du drapeau","Flaggenname","Название флага","Назва прапора","Nome da bandeira","Nome della bandiera","Nazwa flagi","Bayrak adı","国旗の名前","旗帜名称","국기 이름"],
["Ratio","Proporción","Ratio","Seitenverhältnis","Соотношение","Співвідношення","Proporção","Proporzioni","Proporcje","Oran","比率","比例","비율"],
["Resolution","Resolución","Résolution","Auflösung","Разрешение","Роздільна здатність","Resolução","Risoluzione","Rozdzielczość","Çözünürlük","解像度","分辨率","해상도"],
["Custom...","Personalizado...","Personnalisé...","Benutzerdefiniert...","Своё...","Власне...","Personalizado...","Personalizzato...","Własne...","Özel...","カスタム...","自定义...","사용자 지정..."],
["New","Nuevo","Nouveau","Neu","Новый","Новий","Novo","Nuovo","Nowy","Yeni","新規","新建","새로 만들기"],
["Flags","Banderas","Drapeaux","Flaggen","Флаги","Прапори","Bandeiras","Bandiere","Flagi","Bayraklar","国旗","旗帜","국기"],
["Save file","Guardar archivo","Enregistrer le fichier","Datei speichern","Сохранить в файл","Зберегти у файл","Salvar arquivo","Salva file","Zapisz plik","Dosyayı kaydet","ファイルに保存","保存文件","파일 저장"],
["Open file","Abrir archivo","Ouvrir un fichier","Datei öffnen","Открыть файл","Відкрити файл","Abrir arquivo","Apri file","Otwórz plik","Dosya aç","ファイルを開く","打开文件","파일 열기"],
["Export","Exportar","Exporter","Exportieren","Экспорт","Експорт","Exportar","Esporta","Eksportuj","Dışa aktar","書き出す","导出","내보내기"],
["Shot","Captura","Capture","Screenshot","Снимок","Знімок","Captura","Cattura","Zrzut","Ekran görüntüsü","スクショ","截图","스크린샷"],
["Select","Seleccionar","Sélectionner","Auswählen","Выбрать","Вибрати","Selecionar","Seleziona","Zaznacz","Seç","選択","选择","선택"],
["Brush","Pincel","Pinceau","Pinsel","Кисть","Пензель","Pincel","Pennello","Pędzel","Fırça","ブラシ","画笔","브러시"],
["Eraser","Borrador","Gomme","Radierer","Ластик","Гумка","Borracha","Gomma","Gumka","Silgi","消しゴム","橡皮擦","지우개"],
["Bucket","Bote","Pot","Eimer","Заливка","Заливка","Balde","Secchio","Wiadro","Kova","バケツ","油漆桶","채우기"],
["Spot","Gotero","Pipette","Pipette","Пипетка","Піпетка","Conta-gotas","Contagocce","Zakraplacz","Damlalık","スポイト","取色器","스포이트"],
["Line","Línea","Ligne","Linie","Линия","Лінія","Linha","Linea","Linia","Çizgi","線","直线","선"],
["Color","Color","Couleur","Farbe","Цвет","Колір","Cor","Colore","Kolor","Renk","色","颜色","색상"],
["Flag background","Fondo de la bandera","Fond du drapeau","Flaggenhintergrund","Фон флага","Фон прапора","Fundo da bandeira","Sfondo della bandiera","Tło flagi","Bayrak arka planı","国旗の背景","旗帜背景","국기 배경"],
["Brush / line size","Tamaño de pincel / línea","Taille du pinceau / de la ligne","Pinsel-/Liniengröße","Размер кисти / линии","Розмір пензля / лінії","Tamanho do pincel / linha","Dimensione pennello / linea","Rozmiar pędzla / linii","Fırça / çizgi boyutu","ブラシ/線のサイズ","画笔/线条大小","브러시/선 크기"],
["Opacity","Opacidad","Opacité","Deckkraft","Непрозрачность","Непрозорість","Opacidade","Opacità","Krycie","Opaklık","不透明度","不透明度","불투명도"],
["Fill tolerance","Tolerancia de relleno","Tolérance de remplissage","Fülltoleranz","Допуск заливки","Допуск заливки","Tolerância de preenchimento","Tolleranza di riempimento","Tolerancja wypełnienia","Dolgu toleransı","塗りつぶしの許容値","填充容差","채우기 허용치"],
["Selected","Seleccionado","Sélection","Ausgewählt","Выбрано","Вибрано","Selecionado","Selezionato","Zaznaczone","Seçili","選択中","已选中","선택됨"],
["Nothing selected","Nada seleccionado","Rien de sélectionné","Nichts ausgewählt","Ничего не выбрано","Нічого не вибрано","Nada selecionado","Nessuna selezione","Nic nie zaznaczono","Hiçbir şey seçili değil","何も選択されていません","未选择任何内容","선택된 항목 없음"],
["Front","Al frente","Devant","Vorne","Вперёд","Вперед","Frente","Davanti","Na wierzch","Öne","最前面","置顶","앞으로"],
["Flip ↔","Voltear ↔","Retourner ↔","Spiegeln ↔","Отразить ↔","Віддзеркалити ↔","Inverter ↔","Capovolgi ↔","Odwróć ↔","Çevir ↔","反転 ↔","翻转 ↔","뒤집기 ↔"],
["Flip ↕","Voltear ↕","Retourner ↕","Spiegeln ↕","Отразить ↕","Віддзеркалити ↕","Inverter ↕","Capovolgi ↕","Odwróć ↕","Çevir ↕","反転 ↕","翻转 ↕","뒤집기 ↕"],
["Emblems & shapes","Emblemas y formas","Emblèmes et formes","Embleme & Formen","Эмблемы и фигуры","Емблеми та фігури","Emblemas e formas","Emblemi e forme","Emblematy i kształty","Amblemler ve şekiller","エンブレムと図形","徽章和形状","엠블럼 및 도형"],
["Shapes","Formas","Formes","Formen","Фигуры","Фігури","Formas","Forme","Kształty","Şekiller","図形","形状","도형"],
["Symbols","Símbolos","Symboles","Symbole","Символы","Символи","Símbolos","Simboli","Symbole","Semboller","シンボル","符号","기호"],
["Stars","Estrellas","Étoiles","Sterne","Звёзды","Зірки","Estrelas","Stelle","Gwiazdy","Yıldızlar","星","星星","별"],
["Import","Importar","Importer","Importieren","Импорт","Імпорт","Importar","Importa","Importuj","İçe aktar","インポート","导入","가져오기"],
["Import image (logo, emblem, photo)...","Importar imagen (logotipo, emblema, foto)...","Importer une image (logo, emblème, photo)...","Bild importieren (Logo, Emblem, Foto)...","Импорт изображения (логотип, эмблема, фото)...","Імпорт зображення (логотип, емблема, фото)...","Importar imagem (logo, emblema, foto)...","Importa immagine (logo, emblema, foto)...","Importuj obraz (logo, godło, zdjęcie)...","Görsel içe aktar (logo, amblem, fotoğraf)...","画像をインポート（ロゴ、紋章、写真）...","导入图片（徽标、徽章、照片）...","이미지 가져오기 (로고, 엠블럼, 사진)..."],
["Select: click an item to move/scale/turn it.","Seleccionar: haz clic en un elemento para moverlo, escalarlo o girarlo.","Sélection : clique sur un élément pour le déplacer, le redimensionner ou le faire pivoter.","Auswählen: Klicke ein Element an, um es zu verschieben, zu skalieren oder zu drehen.","Выбор: щёлкните элемент, чтобы переместить, масштабировать или повернуть его.","Вибір: клацніть елемент, щоб перемістити, масштабувати або повернути його.","Selecionar: clique em um item para movê-lo, redimensioná-lo ou girá-lo.","Seleziona: fai clic su un elemento per spostarlo, ridimensionarlo o ruotarlo.","Zaznacz: kliknij element, aby go przesunąć, przeskalować lub obrócić.","Seç: bir öğeye tıklayıp taşı, ölçekle veya döndür.","選択：項目をクリックして移動・拡大縮小・回転します。","选择：点击一个元素来移动、缩放或旋转它。","선택: 항목을 클릭해 이동, 크기 조절, 회전하세요."],
["Brush: drag to paint.","Pincel: arrastra para pintar.","Pinceau : glisse pour peindre.","Pinsel: Ziehen zum Malen.","Кисть: проведите, чтобы рисовать.","Пензель: проведіть, щоб малювати.","Pincel: arraste para pintar.","Pennello: trascina per dipingere.","Pędzel: przeciągnij, aby malować.","Fırça: boyamak için sürükle.","ブラシ：ドラッグして描きます。","画笔：拖动来绘画。","브러시: 드래그해서 그리세요."],
["Eraser: drag to erase paint.","Borrador: arrastra para borrar la pintura.","Gomme : glisse pour effacer la peinture.","Radierer: Ziehen, um Farbe zu löschen.","Ластик: проведите, чтобы стереть рисунок.","Гумка: проведіть, щоб стерти малюнок.","Borracha: arraste para apagar a pintura.","Gomma: trascina per cancellare la pittura.","Gumka: przeciągnij, aby wymazać farbę.","Silgi: boyayı silmek için sürükle.","消しゴム：ドラッグして描いたものを消します。","橡皮擦：拖动来擦除绘制内容。","지우개: 드래그해서 그린 것을 지우세요."],
["Bucket: click an area to fill it.","Bote: haz clic en una zona para rellenarla.","Pot : clique sur une zone pour la remplir.","Eimer: Klicke auf eine Fläche, um sie zu füllen.","Заливка: щёлкните область, чтобы залить её.","Заливка: клацніть область, щоб залити її.","Balde: clique em uma área para preenchê-la.","Secchio: fai clic su un'area per riempirla.","Wiadro: kliknij obszar, aby go wypełnić.","Kova: doldurmak için bir alana tıkla.","バケツ：領域をクリックして塗りつぶします。","油漆桶：点击一个区域来填充。","채우기: 영역을 클릭해 채우세요."],
["Spot: click anywhere to pick that color.","Gotero: haz clic en cualquier punto para tomar ese color.","Pipette : clique n'importe où pour prélever cette couleur.","Pipette: Klicke irgendwo, um diese Farbe aufzunehmen.","Пипетка: щёлкните в любом месте, чтобы взять этот цвет.","Піпетка: клацніть будь-де, щоб узяти цей колір.","Conta-gotas: clique em qualquer lugar para pegar essa cor.","Contagocce: fai clic ovunque per prelevare quel colore.","Zakraplacz: kliknij gdziekolwiek, aby pobrać ten kolor.","Damlalık: o rengi almak için herhangi bir yere tıkla.","スポイト：どこかをクリックしてその色を取得します。","取色器：点击任意位置来拾取该颜色。","스포이트: 아무 곳이나 클릭해 그 색을 가져오세요."],
["Line: drag to draw a straight line (Shift = 15° snap).","Línea: arrastra para trazar una línea recta (Mayús = ángulos de 15°).","Ligne : glisse pour tracer une ligne droite (Maj = angles de 15°).","Linie: Ziehen für eine gerade Linie (Umschalt = 15°-Schritte).","Линия: проведите, чтобы нарисовать прямую (Shift = шаг 15°).","Лінія: проведіть, щоб намалювати пряму (Shift = крок 15°).","Linha: arraste para traçar uma reta (Shift = ângulos de 15°).","Linea: trascina per tracciare una retta (Maiusc = scatti di 15°).","Linia: przeciągnij, aby narysować prostą (Shift = skok 15°).","Çizgi: düz çizgi çizmek için sürükle (Shift = 15° adım).","線：ドラッグして直線を描きます（Shiftで15°ごとにスナップ）。","直线：拖动来绘制直线（按住 Shift 以 15° 吸附）。","선: 드래그해서 직선을 그리세요 (Shift = 15° 단위)."],
["Image added. Drag, scale or turn it.","Imagen añadida. Arrástrala, escálala o gírala.","Image ajoutée. Déplace-la, redimensionne-la ou fais-la pivoter.","Bild hinzugefügt. Verschieben, skalieren oder drehen.","Изображение добавлено. Перетащите, масштабируйте или поверните его.","Зображення додано. Перетягніть, масштабуйте або поверніть його.","Imagem adicionada. Arraste, redimensione ou gire.","Immagine aggiunta. Trascinala, ridimensionala o ruotala.","Dodano obraz. Przeciągnij, przeskaluj lub obróć go.","Görsel eklendi. Sürükle, ölçekle veya döndür.","画像を追加しました。ドラッグ、拡大縮小、回転できます。","图片已添加。可拖动、缩放或旋转。","이미지가 추가되었습니다. 드래그, 크기 조절, 회전할 수 있습니다."],
/* ---- 1.12.0: menu groups, animations screen, eye look ---- */
["Make","Crear","Créer","Erstellen","Создание","Створення","Criar","Crea","Tworzenie","Oluştur","作る","创作","만들기"],
["Learn","Aprender","Apprendre","Lernen","Обучение","Навчання","Aprender","Impara","Nauka","Öğren","学ぶ","学习","배우기"],
["Community","Comunidad","Communauté","Community","Сообщество","Спільнота","Comunidade","Community","Społeczność","Topluluk","コミュニティ","社区","커뮤니티"],
["App","Aplicación","Application","App","Приложение","Застосунок","Aplicativo","App","Aplikacja","Uygulama","アプリ","应用","앱"],
["Open Your Animations","Abrir tus animaciones","Ouvrir vos animations","Deine Animationen öffnen","Открыть ваши анимации","Відкрити ваші анімації","Abrir suas animações","Apri le tue animazioni","Otwórz swoje animacje","Animasyonlarını aç","自分のアニメーションを開く","打开你的动画","내 애니메이션 열기"],
["Your animations","Tus animaciones","Vos animations","Deine Animationen","Ваши анимации","Ваші анімації","Suas animações","Le tue animazioni","Twoje animacje","Animasyonların","あなたのアニメーション","你的动画","내 애니메이션"],
["Eye color","Color de ojos","Couleur des yeux","Augenfarbe","Цвет глаз","Колір очей","Cor dos olhos","Colore degli occhi","Kolor oczu","Göz rengi","目の色","眼睛颜色","눈 색상"],
["Pupils","Pupilas","Pupilles","Pupillen","Зрачки","Зіниці","Pupilas","Pupille","Źrenice","Gözbebekleri","瞳","瞳孔","눈동자"],
["Pupil size","Tamaño de pupila","Taille des pupilles","Pupillengröße","Размер зрачков","Розмір зіниць","Tamanho da pupila","Dimensione pupille","Rozmiar źrenic","Gözbebeği boyutu","瞳のサイズ","瞳孔大小","눈동자 크기"],
["Pupil color","Color de pupila","Couleur des pupilles","Pupillenfarbe","Цвет зрачков","Колір зіниць","Cor da pupila","Colore pupille","Kolor źrenic","Gözbebeği rengi","瞳の色","瞳孔颜色","눈동자 색상"],
["Reset eye look","Restablecer ojos","Réinitialiser les yeux","Augen zurücksetzen","Сбросить вид глаз","Скинути вигляд очей","Redefinir olhos","Ripristina occhi","Zresetuj oczy","Gözleri sıfırla","目をリセット","重置眼睛外观","눈 모양 초기화"],
["fill / outline","relleno / contorno","remplissage / contour","Füllung / Kontur","заливка / контур","заливка / контур","preenchimento / contorno","riempimento / contorno","wypełnienie / kontur","dolgu / çerçeve","塗り / 輪郭","填充 / 轮廓","채우기 / 윤곽선"],
["None","Ninguno","Aucun","Keine","Нет","Немає","Nenhum","Nessuno","Brak","Yok","なし","无","없음"],
["Dot","Punto","Point","Punkt","Точка","Крапка","Ponto","Punto","Kropka","Nokta","ドット","圆点","점"],
["Shiny dot","Punto brillante","Point brillant","Glänzender Punkt","Блестящая точка","Блискуча крапка","Ponto brilhante","Punto lucido","Błyszcząca kropka","Parlak nokta","光るドット","高光圆点","반짝이는 점"],
["Iris","Iris","Iris","Iris","Радужка","Райдужка","Íris","Iride","Tęczówka","İris","虹彩","虹膜","홍채"],
["Cat slit","Rendija de gato","Fente de chat","Katzenschlitz","Кошачий зрачок","Котяча зіниця","Fenda de gato","Fessura da gatto","Kocia szczelina","Kedi gözü","猫目","猫眼竖瞳","고양이 눈"],
/* ---- flag preview ---- */
["Preview","Vista previa","Aperçu","Vorschau","Предпросмотр","Попередній перегляд","Pré-visualizar","Anteprima","Podgląd","Önizleme","プレビュー","预览","미리보기"],
["See this flag on a 2D and a 3D countryball","Ver esta bandera en un countryball 2D y 3D","Voir ce drapeau sur un countryball 2D et 3D","Diese Flagge auf einem 2D- und 3D-Countryball ansehen","Посмотреть этот флаг на 2D- и 3D-шаре","Подивитися цей прапор на 2D та 3D кульці","Ver esta bandeira em uma countryball 2D e 3D","Vedi questa bandiera su una countryball 2D e 3D","Zobacz tę flagę na countryballu 2D i 3D","Bu bayrağı 2D ve 3D countryball üzerinde gör","この国旗を2Dと3Dのカントリーボールで見る","在 2D 和 3D countryball 上查看此旗帜","이 국기를 2D 및 3D 컨트리볼에서 보기"],
["Flag preview","Vista previa de la bandera","Aperçu du drapeau","Flaggenvorschau","Предпросмотр флага","Попередній перегляд прапора","Pré-visualização da bandeira","Anteprima della bandiera","Podgląd flagi","Bayrak önizlemesi","国旗プレビュー","旗帜预览","국기 미리보기"],
["Fit","Ajuste","Ajustement","Anpassung","Подгонка","Підгонка","Ajuste","Adattamento","Dopasowanie","Sığdırma","フィット","适应方式","맞춤"],
["Stretch","Estirar","Étirer","Strecken","Растянуть","Розтягнути","Esticar","Allunga","Rozciągnij","Uzat","引き伸ばし","拉伸","늘이기"],
["Crop","Recortar","Recadrer","Zuschneiden","Обрезать","Обрізати","Cortar","Ritaglia","Przytnij","Kırp","トリミング","裁剪","자르기"],
["Move the mouse over the balls and their eyes follow it. Drag the 3D ball to spin it.","Mueve el ratón sobre las bolas y sus ojos lo seguirán. Arrastra la bola 3D para girarla.","Passe la souris sur les balles et leurs yeux la suivent. Fais glisser la balle 3D pour la faire tourner.","Bewege die Maus über die Bälle, ihre Augen folgen ihr. Ziehe den 3D-Ball, um ihn zu drehen.","Проведите мышью над шарами, и их глаза будут следовать за ней. Перетащите 3D-шар, чтобы повернуть его.","Проведіть мишею над кульками, і їхні очі стежитимуть за нею. Перетягніть 3D-кульку, щоб обертати її.","Passe o mouse sobre as bolas e os olhos delas seguem. Arraste a bola 3D para girá-la.","Muovi il mouse sulle palle e i loro occhi lo seguiranno. Trascina la palla 3D per farla ruotare.","Przesuń myszkę nad kulami, a ich oczy za nią podążą. Przeciągnij kulę 3D, aby ją obrócić.","Fareni toplar üzerinde gezdir, gözleri onu takip eder. 3D topu döndürmek için sürükle.","ボールの上でマウスを動かすと目が追いかけます。3Dボールはドラッグで回せます。","把鼠标移到球上，它们的眼睛会跟着看。拖动 3D 球可以旋转它。","공 위에서 마우스를 움직이면 눈이 따라옵니다. 3D 공을 드래그해 돌려 보세요."],
["3D preview is not available on this device.","La vista previa 3D no está disponible en este dispositivo.","L'aperçu 3D n'est pas disponible sur cet appareil.","Die 3D-Vorschau ist auf diesem Gerät nicht verfügbar.","3D-предпросмотр недоступен на этом устройстве.","3D-попередній перегляд недоступний на цьому пристрої.","A pré-visualização 3D não está disponível neste dispositivo.","L'anteprima 3D non è disponibile su questo dispositivo.","Podgląd 3D nie jest dostępny na tym urządzeniu.","3D önizleme bu cihazda kullanılamıyor.","このデバイスでは3Dプレビューを利用できません。","此设备不支持 3D 预览。","이 기기에서는 3D 미리보기를 사용할 수 없습니다."]
];

/* ---------- spelling: US <-> UK ---------- */
const cs=(m,to)=>m===m.toUpperCase()&&m.length>1?to.toUpperCase():/^[A-Z]/.test(m)?to[0].toUpperCase()+to.slice(1):to;
const mk=(from,to)=>({re:new RegExp(from,"gi"),to});
const TOUS=[mk("colour","color"),mk("grey","gray"),mk("favourite","favorite"),mk("customis","customiz"),mk("behaviour","behavior"),mk("\\bcentre(?=s?\\b)","center")];
const TOUK=[mk("color","colour"),mk("gray","grey"),mk("favorite","favourite"),mk("customiz","customis"),mk("behavior","behaviour"),mk("\\bcenter(?=s?\\b)","centre")];
const QUS=/colour|grey|favourite|customis|behaviour|centre/i,QUK=/color|gray|favorite|customiz|behavior|center/i;
const spell=(s,rules,q)=>{if(!q.test(s))return s;for(const r of rules)s=s.replace(r.re,m=>cs(m,r.to));return s};
const toUS=s=>spell(s,TOUS,QUS),toUK=s=>spell(s,TOUK,QUK);

/* ---------- dictionary ---------- */
const D=new Map();for(const r of ROWS)D.set(r[0],r);
let LANG="en-US",CHOICE="auto";
function detect(){const n=String(navigator.language||"en-US").toLowerCase();
 if(/^en-(gb|au|nz|ie|za|in|sg)/.test(n))return"en-GB";if(n.startsWith("en"))return"en-US";
 const p=n.split("-")[0];return LANGS.some(l=>l[0]==p)?p:"en-US"}
function tx(s){const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s),core=m[2];if(!core)return s;
 const p=/^([^\p{L}\p{N}]*)([\s\S]*)$/u.exec(core),pre=p[1],body=p[2];if(!body)return s;let out;
 if(LANG=="en-GB")out=toUK(body);else if(LANG=="en-US")out=toUS(body);
 else{const r=D.get(toUS(body)),i=CODES.indexOf(LANG);out=r&&i>0&&r[i]?r[i]:body}
 return out===body?s:m[1]+pre+out+m[3]}
/* t(): translate one string (for other scripts that build text on the fly) */
const t=s=>tx(String(s));

/* ---------- walk the page and translate text + tooltips ---------- */
const TN=new WeakMap(),AT=new WeakMap(),ATTRS=["title","placeholder","aria-label"],SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,CANVAS:1,NOSCRIPT:1};
function procText(n){const p=n.parentNode;if(!p)return;
 /* an <option> with no value attribute uses its text as its value, so leave those alone */
 if(p.nodeName=="OPTION"&&!p.hasAttribute("value"))return;
 const cur=n.nodeValue;let r=TN.get(n);if(!r||cur!==r.t){r={o:cur,t:cur};TN.set(n,r)}
 const out=tx(r.o);if(out!==cur){r.t=out;n.nodeValue=out}}
function procAttr(e,a){let m=AT.get(e);if(!m){m={};AT.set(e,m)}const cur=e.getAttribute(a);if(cur==null)return;
 let r=m[a];if(!r||cur!==r.t){r={o:cur,t:cur};m[a]=r}const out=tx(r.o);if(out!==cur){r.t=out;e.setAttribute(a,out)}}
function walk(n,skip){if(n.nodeType==3){skip||procText(n);return}if(n.nodeType!=1&&n.nodeType!=11)return;
 if(n.nodeType==1){if(SKIP[n.tagName])return;if(n.hasAttribute("data-notr"))skip=true;if(!skip)for(const a of ATTRS)n.hasAttribute(a)&&procAttr(n,a)}
 for(let c=n.firstChild;c;c=c.nextSibling)walk(c,skip)}
const inNoTr=n=>{const e=n.nodeType==1?n:n.parentElement;return!!(e&&e.closest&&e.closest("[data-notr]"))};
let obs=null;
function startObs(){if(obs)return;obs=new MutationObserver(list=>{let el=false;
 for(const r of list){
  if(r.type=="characterData"){if(!inNoTr(r.target))procText(r.target)}
  else if(r.type=="attributes"){if(!inNoTr(r.target))procAttr(r.target,r.attributeName)}
  else for(const n of r.addedNodes){el=el||n.nodeType==1;if(!inNoTr(n))walk(n,false)}}
 if(el)injectLang()});
 obs.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS})}
function applyAll(){if(obs)obs.takeRecords();walk(document.body,false);if(obs)obs.takeRecords()}

/* ---------- Settings > Language ---------- */
function injectLang(){const box=document.querySelector("#stm>div");if(!box||box.querySelector("#lsec"))return;
 const sec=document.createElement("div");sec.id="lsec";
 sec.innerHTML=`<h4>Language</h4><div class=r style="align-items:center"><select id=lgs data-notr style="flex:1;min-width:0"><option value=auto${CHOICE=="auto"?" selected":""}>Auto</option>${LANGS.map(l=>`<option value="${l[0]}"${CHOICE==l[0]?" selected":""}>${l[1]}</option>`).join("")}</select></div><p class=h>Changes the spelling (Color or Colour) and translates the menus. Anything not translated yet stays in English. Saved on this computer.</p>`;
 const us=box.querySelector("#usec");us?us.before(sec):box.append(sec);
 sec.querySelector("#lgs").onchange=e=>setLang(e.target.value)}
function setLang(c){CHOICE=c;try{localStorage.setItem(KEY,c)}catch{}
 LANG=c=="auto"?detect():c;document.documentElement.lang=LANG=="en-US"?"en":LANG=="en-GB"?"en-GB":LANG;applyAll()}

/* ---------- start ---------- */
function init(){let c="auto";try{c=localStorage.getItem(KEY)||"auto"}catch{}
 if(c!="auto"&&!LANGS.some(l=>l[0]==c))c="auto";
 CHOICE=c;LANG=c=="auto"?detect():c;document.documentElement.lang=LANG=="en-US"?"en":LANG=="en-GB"?"en-GB":LANG;
 applyAll();startObs();injectLang()}
window.CMLang={t,set:setLang,get:()=>LANG,choice:()=>CHOICE,langs:LANGS};
if(document.body)init();else document.addEventListener("DOMContentLoaded",init);
})();
