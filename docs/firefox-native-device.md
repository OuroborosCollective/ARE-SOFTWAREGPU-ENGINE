# Lokales ARE-Rendergerät für das Firefox-Add-on

## Zweck und Plattformgrenze

Der native Gerätepfad verbindet eine Erweiterungsseite mit dem vorhandenen
ARE-C++-Rasterizer auf demselben Rechner. Die Erweiterung übermittelt begrenzte
Geometrie- und Kameraaufträge; der lokale Host führt den CPU-Draw aus und gibt
echte RGBA-Bytes und Herkunftsdaten zurück. Die Seite prüft die empfangenen Bytes
und die Canvas-Rücklesung. Das Geräteobjekt beschreibt diese
Anwendungsschnittstelle.

Firefox Native Messaging ist eine Kommunikation zwischen einer Erweiterung und
einem getrennt installierten nativen Programm. Firefox installiert oder verwaltet
dieses Programm nicht. Der Host benötigt ein Manifest mit einer expliziten
`allowed_extensions`-Liste; die Erweiterung benötigt die Berechtigung
`nativeMessaging`. Die Kommunikation verwendet JSON über die Standardein- und
Standardausgabe des gestarteten Programms. [Mozilla Native Messaging][native]

Eine WebExtension registriert darüber keinen neuen WebGPU-Adapter, keinen
Vulkan-ICD und keinen Grafiktreiber für andere Programme. `GPU.requestAdapter()`
bittet den Browser um einen verfügbaren Adapter; die Auswahl trifft der Browser.
Der ARE-Host zeichnet seine eigenen Aufträge. Die vorhandenen
WebGL-/WebGPU-Diagnosen bleiben eigenständige Prüfungen des Browserpfads.
[Mozilla GPU.requestAdapter][adapter]

| Umgebung | Passender Integrationspfad |
| --- | --- |
| Firefox Desktop unter Linux | Erweiterung und separat bereitgestellter lokaler Native-Messaging-Host. |
| Firefox Desktop unter Windows | Derselbe Nachrichtenvertrag; ausführbarer Host und Registrierung im Benutzerbereich benötigen einen eigenen nachgewiesenen Windows-Build. |
| Firefox auf Android | Gewöhnliche AMO-Erweiterungen haben keinen Zugriff auf `connectNative` oder `sendNativeMessage`. Der Desktop-Host kann dort nicht installiert werden. |
| Eigene Android-App mit GeckoView | Eingebettete privilegierte Erweiterung mit `geckoViewAddons`, `MessageDelegate` und JNI. Dieser Pfad liegt getrennt unter `android/geckoview-prototype/`. |

Der hier hinzugefügte Hostbuilder implementiert derzeit Linux. Windows- und
macOS-Hostpakete gehören nicht zu diesem Build. Dass Mozilla Native Messaging
auf einer Plattform anbietet, belegt noch keine dort lauffähige ARE-Bibliothek.

Die Android-Grenze steht in Mozillas Browser-Kompatibilitätsdaten. Für GeckoView
beschreibt Mozilla den eingebetteten Erweiterungs- und Delegate-Pfad ausdrücklich;
ein Desktop-Native-Manifest wird dort nicht verwendet. Eine ARM64-Kompilierung
allein belegt noch keine Ausführung auf einem Androidgerät.
[Mozilla-Kompatibilitätsdaten][compat] · [GeckoView-Erweiterungen][geckoview]

## Architektur und Wahrheitsebenen

Der vorhandene native Einstieg ist
`software_gpu.drivers.native_bridge.AREDriverBridge`. Er lädt eine anhand ihres
SHA-256 geprüfte native Bibliothek, prüft die ABI und führt über
`are_driver_draw_v1` den vorhandenen Rasterpfad aus. Seine Fähigkeiten deklarieren
`cpu-software` und `packed-vertex-color`. SPIR-V, Vulkan-ICD und WSI werden von
dieser Bridge nicht zugesagt.

Der Host verwendet diese geprüfte Bridge. Die Meshvorbereitung, die
Kameramatrizen und das feste Vertexlicht laufen in Python/NumPy; die
Fragmentrasterisierung und Tiefenprüfung laufen im bestehenden nativen
ARE-Rasterizer. Texturen, PBR-Materialien, Shaderprogramme und beliebige
Engine-Szenen gehören nicht zu diesem Vertrag. Die vorgegebene Kugel hat 672
Vertices und 1.216 Dreiecke; das Architekturmodell hat 72 Vertices und 108
Dreiecke. Ein
vorberechnetes Referenzbild, eine JavaScript-Nachzeichnung oder eine ersatzweise
erzeugte Erfolgsmeldung erfüllen diesen Vertrag nicht. Erwartungswerte in Tests
werden ausschließlich zur Prüfung tatsächlich ausgegebener Bytes verwendet.

Firefox stellt die zurückgegebenen Pixel anschließend in seiner eigenen
Canvas- und Kompositor-Pipeline dar. Ein nativer CPU-Draw ist daher keine
Aussage, dass jeder Vorgang der gesamten Browseroberfläche auf der CPU läuft.

| Beleg | Was er aussagt |
| --- | --- |
| Build-Receipt | Welche Quellbytes, welcher Compiler und welche Binärdatei zum lokalen Host gehören. |
| Geprüfter realer Hostprozess mit Renderantwort | Der begrenzte Auftrag wurde durch den bezeichneten nativen Pfad verarbeitet. Eine reine `describe`-Antwort enthält noch keinen Draw. |
| RGBA-SHA-256 | Integrität der vom Host ausgegebenen konkreten Pixelbytes. |
| Canvas-SHA-256 | Die Erweiterungsseite hat dieselben Pixelbytes tatsächlich in ihre Canvas geschrieben und zurückgelesen. |
| Wiederholung | Derselbe validierte Auftrag erzeugt unter derselben nachgewiesenen Umgebung dieselben Ausgabe-Bytes. |
| Browser-Runtime-Receipt | Bindung zwischen tatsächlicher Firefox-Version, Erweiterungs-XPI, Hostinstallation, Auftrag, Pixeln und UI-Ablauf. |

Ein vom Host lediglich mitgeteilter Quell-SHA ist keine unabhängige Attestierung.
Die Herkunftsprüfung beginnt bei den tatsächlich gebauten und installierten
Dateien. Launcher, Python-Interpreter, Standardbibliothek, dynamische
Systembibliotheken und Betriebssystem bleiben lokale
Vertrauensvoraussetzungen. Wer den Launcher mit denselben Benutzerrechten
ersetzen kann, kann auch eigene Antworten erzeugen; selbst berichtete Hashes
verhindern das nicht. Uncommittete Änderungen müssen als solche ausgewiesen und über ihre
konkreten Dateihashes gebunden werden. Der historische AMO-Nachweis für 1.2.55
bleibt unverändert; eine lokale Erweiterung dieses Pfads erhält dadurch weder
Mozilla-Genehmigung noch eine nachträgliche Runtime-Abnahme.

## Nachrichten- und Berechtigungsgrenzen

Native Messaging verwendet vor jedem UTF-8-JSON-Dokument eine vorzeichenlose
32-Bit-Länge in nativer Byteordnung. Mozilla begrenzt eine Nachricht vom Host an
Firefox auf 1 MiB. Der Host muss deutlich kleinere eigene Eingabe- und
Arbeitsbudgets prüfen, bevor Speicher allokiert oder die native Bibliothek
aufgerufen wird. Ein unkomprimierter RGBA-Frame benötigt vier Bytes pro Pixel;
Base64 vergrößert die Nutzdaten zusätzlich. [Mozilla-Protokoll][native]

Zum Gerätevertrag gehören genaue Feldmengen, endliche numerische Werte,
begrenzte Ganzzahlen und Dimensionen sowie eine definierte Eingabe-Darstellung
für Prüfsummen. Eine JSON-Serialisierung in Python und JavaScript darf ohne
festgelegte Normalisierung nicht als bytegleich vorausgesetzt werden. Doppelte
Feldnamen, abgeschnittene Nachrichten und ungültige Längen werden abgewiesen.

Der Gerätevertrag heißt `are.firefox-native-device.v1`; der Hostname ist
`space.arelogic.softwaregpu`. `describe` nennt Geräteidentität und Grenzen.
`render` enthält eine positive Auftrags-ID sowie `payload` als exakten
JSON-String. Dieser String trägt Dimensionen, Mesh, Kamera und Frameindex.
`request_sha256` bindet die UTF-8-Bytes dieses empfangenen Strings. Er ist kein
Hash einer späteren Python-Neuserialisierung. Kamerawinkel werden in Radiant
übertragen; optionale Vertexfarben liegen je Kanal im Bereich 0 bis 1.
`mesh.positions` enthält XYZ-Tripel und `mesh.triangles` nullbasierte
Indextripel. Die Seite normalisiert importierte Geometrie auf ihre gemeinsame
Ausdehnung. Der Host akzeptiert Koordinaten nur im Bereich −10 bis 10.
Der Frameindex ist ausschließlich Auftragsmetadatum; er verändert weder
Kamera noch Geometrie und ist keine Simulationsuhr.

| Eingabe- oder Arbeitsgrenze | Obergrenze |
| --- | --- |
| Native-Messaging-Anfrage einschließlich Hülle | 512 KiB UTF-8 |
| Bildbreite und Bildhöhe | jeweils 256 Pixel |
| Meshpositionen | 4.096 |
| Meshdreiecke | 8.192 |
| Konservatives Produkt aus Breite, Höhe und Eingabedreiecken | 134.217.728 |
| Kandidaten der vorbereiteten Bildschirm-Bounding-Boxes | 16.777.216 |
| OBJ-Datei in der Erweiterung | 256 KiB |

Beide Arbeitsgrenzen gelten zusätzlich zur jeweiligen Anzahlgrenze. Ein Mesh
mit zulässiger Vertex- und Dreieckszahl kann deshalb für eine gewählte Auflösung
abgewiesen werden. Ein solcher Auftrag wird nicht durch Reduzieren der Prüfung
oder durch einen Ersatzrenderer als erfolgreich ausgegeben.
Jeder zugelassene Auftrag startet einen eigenen überwachten Worker mit
8 Sekunden CPU-Budget, 12 Sekunden Laufzeitgrenze und 1 GiB Adressraumgrenze.
Diese Grenzen sind Zulassungs- und Abbruchbedingungen, keine Zusage einer
interaktiven Bildrate. Im Renderpfad wird nicht erneut kompiliert.

Neben **Connect & allow local rendering** steht sichtbar, welche Daten an den
installierten lokalen Host gehen: numerische Geometrie und Farben, Kamera,
Bildgröße und Framenummer. Der Klick erlaubt diese lokale Übertragung während
der Verbindung; Änderungen an Modell und Ansicht erzeugen weitere Aufträge.
**Disconnect** beendet die Übertragung. Die Aufträge bleiben im Arbeitsspeicher;
ein PNG- oder Evidence-Export ist eine gesondert ausgelöste lokale Datei.
Browserdiagnosen bleiben ohne diese Verbindung verfügbar.

Die Erweiterung fordert die optionale `nativeMessaging`-Berechtigung beim
betreffenden Benutzerklick an. Ablehnung bleibt ein nicht verfügbarer Gerätepfad.
Die Anfrage benötigt eine Benutzeraktion; die Berechtigung muss vorher im
Manifest als optional deklariert sein. [Mozilla permissions.request][permission]

Aufträge dürfen keine beliebigen ausführbaren Programme, Dateipfade oder
Downloadadressen auswählen. Eine vom Benutzer ausgewählte Modelldatei wird im
Browser eingelesen und als begrenzte Geometrie übertragen. Material- oder
Texturreferenzen werden dadurch nicht automatisch geladen. Öffentliche Webseiten
erhalten weder Content-Script-Zugriff auf den Host noch eine externe
Nachrichtenbrücke.

Die einzige für den Host zugelassene Erweiterungs-ID ist
`are-softwaregpu-diagnostics@arelogic.space`. Falls die Erweiterung intern zwischen
Seite und Hintergrund vermittelt, müssen Absender-ID und vollständige erwartete
Erweiterungsseiten-URL geprüft werden. Der Host verwendet seine Standardausgabe
nur für gerahmte Protokollantworten; Diagnosemeldungen gehören auf Standardfehler.
Firefox übergibt dem Host den vollständigen Manifestpfad und anschließend die
aufrufende Erweiterungs-ID als Argumente. Der Host prüft diese Werte gegen seinen
Vertrag. Ein lokal gestarteter Prozess kann solche Argumente selbst angeben;
der Argumentvergleich ist keine unabhängige Authentifizierung von Firefox.

## Fehler, Lebensdauer und Darstellung

Pro Verbindung ist nur ein begrenzter Renderauftrag gleichzeitig aktiv.
Antworten müssen zum angeforderten Auftrag und zur geprüften Geräteidentität
passen. Nicht angeforderte, doppelte, veraltete oder zu große Antworten erzeugen
keinen erfolgreichen UI-Zustand. Ein Fehler oder eine getrennte Verbindung
beendet den aktuellen Auftragsstatus; ein weiterhin sichtbares älteres Bild
bleibt ausdrücklich das letzte bestätigte Bild.

Vor einer Erfolgsmeldung müssen Dimensionen, Datenlänge, Base64-Darstellung,
RGBA-Hash und Canvas-Rücklesung zusammenpassen. CPU-Zeitmessungen beschreiben den
gemessenen Lauf; sie dürfen weder das Ergebnis der Simulation steuern noch als
Leistungsversprechen gegenüber einer Hardware-GPU ausgegeben werden.

`connectNative` hält den Host für die Verbindung am Leben. Das Trennen des Ports
beendet dessen Lebensdauer; Firefox behandelt auch zugehörige Kindprozesse beim
Schließen. Ein Host soll keine losgelösten Hintergrunddienste anlegen.
[Mozilla Host-Lebensdauer][native]

## Erforderliche reale Prüfungen

Die Integration benötigt einen echten Hostprozess mit Mozilla-Nachrichtenrahmung
und der realen, geprüften ARE-Bibliothek. Mindestens zwei unterschiedliche
Geometrie- oder Kameraaufträge müssen unterschiedliche erwartete Ausgaben
erzeugen; die Wiederholung eines Auftrags muss identische Bytes liefern. Ein
falscher Binärhash muss vor dem Laden scheitern, und abgewiesene Eingaben dürfen
keinen nativen Draw auslösen. Abgeschnittene Längen, übergroße Dokumente,
ungültige JSON-Zahlen und nicht erlaubte Absender gehören an dieselbe reale
Prozessgrenze.

Ein zusätzlicher Firefox-Lauf prüft die echte Berechtigungsaktion, Hostsuche,
Portverbindung, Draw-Antwort, Canvas-Rücklesung und Export. Ein reiner
Hostprozesstest ersetzt diesen Browserlauf nicht. Für Android ist die tatsächliche
GeckoView-/JNI-Ausführung ein eigener Nachweis; Desktop-Ergebnisse werden nicht
auf Android übertragen.

Die gezielten Prüfungen lassen sich aus dem Checkout starten:

```bash
python software_gpu/tests/test_firefox_native_host.py
node --test tools/firefox-addon-tests/mesh.test.mjs tools/firefox-addon-tests/native-device.test.mjs
```

Der Python-Test baut eine echte Bibliothek und spricht mit tatsächlichen
Hostprozessen. Manipulationsfälle ändern ausschließlich getrennte Kopien des
Testbuilds. Die JavaScript-Prüfungen verwenden ausdrücklich synthetische
Protokollfixtures für Validierung und asynchrone Zustandsfehler; sie sind kein
Native- oder Browser-Runtime-Nachweis.

Der zusätzliche Browserlauf benötigt eine vorhandene Firefox-Installation mit
geprüftem Datei-Inventar und erwartetem Build-ID-Wert. Er läuft unter einem
unprivilegierten Benutzer:

```bash
python tools/firefox_native_runtime.py \
  --package /absoluter/are-addon/are-softwaregpu-diagnostics-0.1.0.xpi \
  --install-receipt /absoluter/firefox-install-receipt.json \
  --host-manifest /absoluter/are-host/space.arelogic.softwaregpu.json \
  --output-dir /absoluter/neuer/are-browser-test
```

Der Harness legt Browserprofile und eine Native-Messaging-Registrierung nur im
neuen Testverzeichnis an. Sein Fall ohne registrierten Host muss sichtbar
scheitern; der eigentliche Gerätefall muss echte Antworten und tatsächliche
Canvasbytes prüfen. Ein `passed` gehört immer zum konkreten Receipt, dessen
Dateihashes und dessen Plattform; diese Anleitung ist selbst kein bestandener
Testlauf.

## Lokaler Build und Bereitstellung

Der Build benötigt Linux, Python 3.11 oder 3.12, eine im Buildinterpreter
verfügbare NumPy-Installation und einen C++17-Compiler. Er wird aus dem geprüften
Repository-Checkout gestartet. Das Ziel muss ein neues oder leeres Verzeichnis
außerhalb des Checkouts sein:

```bash
python tools/build_firefox_native_host.py --output-dir /absoluter/neuer/are-host
```

Das Ergebnis ist ein bereitgestelltes Hostverzeichnis. Es enthält den
ausführbaren Launcher `run-host`, das Manifest
`space.arelogic.softwaregpu.json`, einen Quellsnapshot, die native Bibliothek
mit Buildnachweis und die benötigten NumPy-Dateien. Die Build-Receipts binden die
konkreten Dateien. Unter `licenses/` liegen außerdem die unveränderten
Projektbedingungen mit Required Notice sowie sämtliche installierten
NumPy-Lizenzdateien, einschließlich der vorhandenen Bedingungen für gebündelte
OpenBLAS-/LAPACK- und GCC-Laufzeitbibliotheken. Der Build verweigert ein
bereitgestelltes Ergebnis, wenn erforderliche Lizenzdateien oder die zu den
gebündelten Bibliotheken gehörenden Lizenzabschnitte fehlen.
Die vom Build erzeugten Installationshinweise beschreiben die
Registrierung; der Build registriert den Host nicht automatisch bei Firefox.
Der Build kopiert die benutzten NumPy-Dateien und hält den absoluten
Interpreterpfad fest. Das Ergebnis ist damit ein lokaler, an diese Umgebung
gebundener Build und kein universell portables Distributionspaket.

Der Builder benötigt Git-Metadaten. Für einen Release-Nachweis wird ein sauberer
Checkout des exakt angegebenen öffentlichen Commits verwendet. Wer stattdessen
das vollständige Reviewer-Quell-ZIP entpackt, initialisiert darin gemäß den
[Reviewer-Anweisungen](firefox-addon-amo-listing.md) ein eigenes lokales
Git-Repository. Dessen Build-Receipt nennt bewusst den neuen lokalen
Review-Commit. Dieser SHA ist nicht die kanonische Release-Revision; die
Quell-Dateihashes bleiben mit dem Release-Nachweis vergleichbar. Ein fehlender
Git-Ursprung wird nicht durch einen erfundenen Commit ersetzt.

Unter Linux sucht Firefox benutzerspezifische Native-Manifeste unter
`~/.mozilla/native-messaging-hosts/`. Erst eine bewusst vorgenommene Registrierung
des erzeugten Manifests macht den Host auffindbar. Der Manifestpfad zum Launcher
muss dessen tatsächlichem absoluten Ort entsprechen. Das gesamte Hostverzeichnis
gehört deshalb an einen festen Ort, bevor es registriert wird. Die Registrierung
ist eine getrennte lokale Installationshandlung. [Mozilla Native Manifests][manifests]

Die lokale Erweiterung wird separat gebaut:

```bash
python tools/package_firefox_addon.py --output-dir /absoluter/neuer/are-addon
```

Die XPI enthält die Erweiterungsdateien; der native Host wird separat
bereitgestellt. Für die Entwicklung kann die XPI in Desktop Firefox ab Version
142 über `about:debugging` → „Dieser Firefox“ → „Temporäres Add-on laden“
geladen werden. Die temporäre Installation endet beim Browserneustart.
[Mozilla: temporäre Installation][temporary]
Der Paketbuild signiert und veröffentlicht nichts; die vorhandene
Entwicklungsversion `0.1.0` ist keine neue Store-Freigabe.

Nach Installation der lokal gebauten Erweiterung führt deren Toolbaraktion ins
Render Studio. Vor jeder Berechtigungs- oder Hostanfrage prüft die Seite
`browser.runtime.getPlatformInfo()`. Unter Android oder auf anderen nicht
unterstützten Plattformen sowie bei fehlgeschlagener Plattformprüfung bleibt die
Verbindungsschaltfläche deaktiviert, es wird keine Companion-Installation empfohlen
und die Browserdiagnose bleibt nutzbar; ein künftiger ARE-Android-Browser ist eine
eigene Anwendung. Unter Desktop-Linux wird der lokale Renderer per Benutzerklick
verbunden, ein bereitgestelltes Modell oder eine triangulierte OBJ-Datei gewählt und
die Ansicht gerendert. Ein fehlender Host, eine verweigerte Berechtigung und eine
nicht unterstützte Plattform bleiben sichtbare Fehlerzustände. Die Exportfunktionen
werden erst für ein tatsächlich geprüftes Bild freigegeben.

## Primärquellen

Die folgenden Mozilla-Quellen wurden am 5. Dezember 2026 geprüft:

- [Native Messaging: Installation, Protokoll und Lebensdauer][native]
- [Native Manifests: erlaubte Erweiterungen und Registrierungsorte][manifests]
- [Optionale Berechtigung per Benutzeraktion anfordern][permission]
- [WebGPU-Adapter werden vom Browser ausgewählt][adapter]
- [Browser-Kompatibilitätsdaten für runtime.connectNative und sendNativeMessage][compat]
- [Privilegierte Erweiterungen und Native Messaging in GeckoView][geckoview]
- [Firefox-Renderingarchitektur][rendering]
- [Temporäre Installation einer Entwicklungserweiterung][temporary]

[native]: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Native_messaging
[manifests]: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Native_manifests
[permission]: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/permissions/request
[adapter]: https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter
[compat]: https://github.com/mdn/browser-compat-data/blob/main/webextensions/api/runtime.json
[geckoview]: https://firefox-source-docs.mozilla.org/mobile/android/geckoview/consumer/web-extensions.html
[rendering]: https://firefox-source-docs.mozilla.org/gfx/RenderingOverview.html
[temporary]: https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/
