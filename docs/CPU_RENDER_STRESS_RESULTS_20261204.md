# CPU-Rendering und GLB-Stress: Integrationsnachweise vom 4. Dezember 2026

## Stand und Quellen

Gemessener Code-Commit: `f6b5d8e3126ccea030d2826c79e6666dae1ae34e`,
auf Basis von `3dcc069a903127f769ed93d5d2f3312e1b3e4d2b`.
Integration: [PR #376](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/pull/376).
Die folgenden Werte stammen aus tatsächlich ausgeführten Programmen dieses
Commits; Dokumentations- und CI-Vertragskorrekturen werden separat integriert.

Der [Hosted-Messlauf 47342200095](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/47342200095)
hat die drei Benchmarkprogramme und den Quellen-Readback erfolgreich ausgeführt.
Das [Originalartefakt 15846066750](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/47342200095/artifacts/15846066750)
wurde heruntergeladen, sein ZIP-SHA-256 unabhängig nachgerechnet und die JSON-Daten
gegen die originalen Git-Blobs nachgeprüft. Ein zweiter Lauf erfolgte über Sovott v2
in einem isolierten, sauberen VPS-Checkout derselben Revision. Die ursprünglichen RED/GREEN-Logs sind im privaten Projektjournal verzeichnet.
Das vollständige VPS-Roharchiv bleibt an den Arbeitsorten erhalten: Sein Upload
in ein weiteres Repository wurde durch die automatische Freigabeprüfung abgelehnt.
Private Modelldateien wurden nicht in das öffentliche Repository übernommen.

| Original | SHA-256 |
|---|---|
| Hosted-ZIP | `6ac4324a3b59c2cb879061feec172b8d6cc809e2173b5b9d693ff737f8e2c7f6` |
| Hosted Tile-Matrix | `d2e134277984f465ab25b8c44b8350c05217a31d03281663b52a20cc35cbb16b` |
| Hosted Asset-Pipeline | `264535d54d8c5397f967db5ed85bdc36aa795ecdee5598d05b5439376f81fdda` |
| Hosted getrennter Lasttest | `1666960035138816bc194e8cd4f02c2ffe4ad8883bcd9060e390e2b213491afe` |
| VPS-ZIP | `1c81d026e6176da36beed5544ffed7a556d6a7529431b80af726eaa16fbdee52` |
| VPS Tile-Matrix | `1b785fcfb0a9c09076eb8a51b5988d77b34a5a8101654d0f7cabb01038e9e986` |
| VPS Asset-Pipeline | `71db532cff0b1aa5ddd267793e249c6ea32246e1729d792bcfc32325f166664b` |
| VPS getrennter Lasttest | `3803c41a456982e241f4920eb29117aefe218a5dd1e4d0c29d5fc0ca58b080de` |

## Tatsächliche Lasten und Ergebnisse

Der erste VPS-Lauf verwendete Python 3.10.12/NumPy 2.2.6. Er war ein
zusätzlicher beobachteter Lauf außerhalb des deklarierten Python-3.11/3.12-
Supportbereichs; er ersetzt kein unterstütztes Plattform-Gate. Die korrigierte
Messstrecke wird auf dem VPS in einer isolierten Python-3.11-Umgebung ausgeführt.

**Grenze des ersten Laufs:** Die Revision oben protokolliert noch nicht den
Lernerzustand der Python-Matrix und des Kugel-Lasttests. Bei einer vorhandenen
lokalen Default-Lerndatenbank könnte zusätzliche Lernarbeit in der Zeit enthalten
sein. Die ursprünglichen Python-Zeiten bleiben reale Beobachtungen, sind jedoch
kein abgeschlossener Nachweis fester Policies. Die nachfolgende Korrektur weist
solche Renderer vor dem ersten Draw ab, verhindert das Anlegen expliziter
Lerndatenbanken und prüft tatsächliche SQLite-Zustände in realen Gegenproben.
Die aktuelle CI erzwingt `ARE_LEARNING_DB=off`, prüft
`learning_enabled=false` und wiederholt die gesamte Messstrecke am jeweiligen
exakten Head. Die daraus entstehenden Artefakte sind über PR #376 erreichbar. Die hier getrennt ausgewiesene native GLB-Pipeline mit expliziter
Workerzahl verwendet diesen Python-Lernpfad nicht.

Beide Umgebungen prüften drei deterministische Szenen mit Workern 1/2/4/8 und
Tilegrößen 8/16/32/64: **48 Konfigurationen × acht bestehende Render-Modi ×
15 gemessene Draws = 5.760 vollständige CPU-Draws je Umgebung**, zusätzlich Warmups.
Alle Modus-/Replay-Bytes und alle konfigurationsübergreifenden Farb-/Tiefenhashes
stimmten pro Szene überein. Framebuffer-Clear und Datei-I/O liegen bei dieser
Matrix außerhalb der Zeitmessung.

Der große Assetfall verwendet einen generierten, tatsächlich importierten GLB:
521.896 Bytes, 14.641 Vertices, 28.800 Dreiecke, SHA-256
`ea431deb58591b20002fdded72f317e8ea49abec8b332718635ab77fe868b11a`.
Je Umgebung liefen 15 vollständige geprüfte Pipeline-Aufrufe mit frischem nativen
Prozess. RGBA, aufgelöster Farbbuffer und Float32-Tiefe waren bei jedem Replay und
auch zwischen den beiden Hosts hashgleich. Der native Rasterizer meldete im
ersten Hosted-Sample 10.430 tatsächliche Sample-Schreibvorgänge.

| Messung, jeweils Millisekunden | Hosted: Xeon 6975P-C | VPS: EPYC 9354P |
|---|---:|---:|
| Geprüfter Pipeline-Aufruf, Median | 80,522 | 116,171 |
| Geprüfter Pipeline-Aufruf, p95 | 82,334 | 128,807 |
| Warmer nativer Baseline-Gesamtframe, Median | 7,571 | 11,046 |
| Warmer nativer Candidate-Gesamtframe, Median | 8,796 | 11,804 |

Auflösung 64×64, vier native Worker, Tilegröße 32, Diagnoseprofil, 15 Beobachtungen.
Die geprüfte Pipeline umfasst Import, Encoding, Prozessstart, serielle Referenz,
drei Warmups, Baseline/Candidate, Decode und Readback. **80,522 beziehungsweise
116,171 ms sind daher keine einzelnen End-to-End-Frame-Latenzen.** Compilerzeit
liegt außerhalb der Trials. Die Candidate-Framezeit liegt in beiden Läufen über
der jeweiligen Baseline; eine automatische Policy-Aktivierung wäre daraus nicht
begründbar. Die Hostwerte sind keine kontrollierte Hardwarevergleichsstudie.

Die Tile-Matrix zeigt ebenfalls szenenabhängige Kosten. Beispiel bei Tilegröße 32
im Hosted-Lauf: große überdeckende Flächen benötigen mit einem Worker im Modus
`tiles` im Median 23,927 ms und im bestehenden Modus `batch-first` 3,937 ms.
Bei vier Workern sind es 29,730 beziehungsweise 10,310 ms. Das sind Beobachtungen
bereits vorhandener Modi derselben Revision, kein Beschleunigungsnachweis dieser
Integration. Die kleinen und geclusterten Fälle erreichen teils keine Batch-Schwelle;
die Plan-Counter weisen das aus. Kandidatenzahlen pro Tile/Gruppe sind keine
gemessenen Cachemisses oder Worker-Ausführungszeiten.

Zusätzlich liefen je Umgebung sechs GEMM-Laststufen und vier vollständige
Clear-plus-Draw-Stufen mit jeweils 15 Messungen. Die erzeugte Kugel besitzt nach
der Reparatur drei unabhängige Achsen und Einheitsradius. Ihre dokumentierten
degenerierten Polflächen werden nicht als zusätzliche sichtbare Geometrie gezählt.

## Kausale Regressionen und offene Grenzen

Nach dem Learner-Review bestanden **58/58** integrierte fokussierte Fälle.
Die neuen Gegenproben verwenden echte temporäre SQLite-Dateien und Renderer:
vorhandene Default-DB, explizite vorhandene/fehlende DB sowie explizites `off`.
Abgelehnte Läufe führen keinen Benchmark-Draw aus, erzeugen keine fehlende
explizite Datenbank, erhalten Lern-Samples/Modelle/Schema und schließen ihre
Executors. Bei `off` bleiben 15 tatsächliche Replay-Draws möglich.

Die vollständige lokale Suite lief mit **1.147 Tests in 419,136 Sekunden**
erfolgreich durch; **56 Fälle waren ausdrücklich übersprungen**, unter anderem
optionale Plattform-/Compilerpfade. Das tatsächlich instrumentierte Coverage-Gate
meldete **64,3 % Gesamtabdeckung, alle 19 Dateigrenzen erfüllt**. Hosted-Linux-/
Windows- und LLVM-Pfade werden zusätzlich im abschließenden PR-Head geprüft.

Die integrierten 49 fokussierten Tests bestanden lokal und auf dem VPS. Nachgewiesene
Fehler vor den Änderungen waren die flache sin/sin-Kugel, numerisch offene Naht,
widersprüchliche Quellhashfelder und durch Git-Replacement-Refs unterschiebbare
Commit-Quellen. Der Comparator akzeptiert nun originale Git-Inhalte und trennt
diese Quellenprüfung weiterhin von einer nicht authentifizierten Laufzeitbehauptung.

Ein unabhängiger Review fand außerdem eine zu schwache Matrix-Prüfung in der
ersten Workflow-Fassung:48 duplizierte Zeilen konnten 48 unterschiedliche Zellen
vortäuschen. Drei Negativfälle reproduzierten den Fehler. Der korrigierte Block
prüft das exakte kartesische Produkt, die Modusnamen und Auflösung; vier Prüfungen
mit der echten vollständigen Matrix und den drei gezielten Receipt-Mutationen
bestanden. Das heruntergeladene erste CI-Artefakt erfüllt auch diesen strengeren
Vertrag. Die abschließende CI führt den korrigierten Block erneut aus.

Drei zusätzliche VPS-Tests führten reale native Animationsframes, bis zu zwölf
Skinning-Einflüsse, STEP/SLERP-Abtastung, dynamisches Clipping und Worker-Parität
aus. Sie verwenden ausdrücklich generierte Fixtures. Sie belegen keine allgemeine
Fidelity großer animierter Fremdmodelle.

Sieben bereits vorhandene VPS-GLBs mit je fünf Primitives wurden unverändert durch
den tatsächlichen Importer geprüft und jeweils mit `MODEL_MESH_SUBSET` abgewiesen.
Dies ist Evidence für die erhaltene Admission-Grenze, kein erfolgreicher Render-
oder Qualitätsnachweis dieser Modelle. FBX und allgemeine externe glTF-Ressourcen
wurden nicht neu implementiert.

Der Dateicache war unkontrolliert. Native Child-Peak-RSS, Hardware-Cachecounter,
Display-Präsentation und Hardware-GPU-Arbeit wurden nicht gemessen. Zwei Hosts mit
derselben Implementierung sind eine Wiederholungsprüfung, keine unabhängige
Reimplementierung. Die Tests verändern weder den deterministischen Simulationskern
noch den bestehenden Tickvertrag. Vollständige finale PR-/Merge-CI ist über den
verlinkten PR und dessen exakte Revision separat nachzulesen.

Das [Messprotokoll](CPU_RENDER_STRESS_EVIDENCE.md) enthält Aufrufe, Formatwechsel,
Quellbindung und die getrennten Messgrenzen der Werkzeuge.
