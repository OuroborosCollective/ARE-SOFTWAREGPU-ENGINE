# Dauerhafter Export von Lernbeobachtungen

## Vertrag

Der Export ist opt-in. Ab **4.115 noch nicht bestätigten Datensätzen** wird ein
Paket mit genau den **ältesten 1.500** Datensätzen reserviert. Bei genau 4.115
bleiben nach bestätigter Zustellung 2.615 übrig. Erst weitere 1.500 echte
Beobachtungen erfüllen dann erneut die Schwelle. Ein größerer Rückstau wird
in getrennten 1.500er-Paketen verarbeitet, solange die Schwelle erfüllt ist.

Ein schon reserviertes Paket wird nach Neustart oder Übertragungsfehler mit
derselben ID und denselben Bytes wieder aufgenommen. Reservierung ist noch
keine Zustellbestätigung. Der Export löscht weder die kanonischen Samples
noch Modellparameter oder seine eigene Outbox.

Die bestehende Engine bereinigt weiterhin ihren lokalen Sample-Ring auf
4.096 Zeilen. Ohne zusätzliche Erfassung wäre die neue Schwelle von 4.115
unerreichbar. Persistente SQLite-Trigger übernehmen neue Zeilen deshalb
innerhalb derselben Transaktion in eine dauerhafte Outbox, bevor die
bestehende Retention greift. Netzwerkzugriffe und Paketbildung finden
außerhalb des Renderers statt.

## Welche Daten das sind

- `samples`: tatsächliche gespeicherte Aufrufe des lokalen Lerners.
  `matched`, `mismatch`, `candidate-error`, `single` und `observe` bleiben
  verschiedene Ergebnisse. Eine Zeile ist nicht automatisch ein A/B-Paar.
- Coordinate-Refinement: Änderungen des gespeicherten Zustands sind eigene
  Rohereignisse. Reine `rest`-Dekremente und unveränderte Zustände werden
  nicht als neue Ereignisse aufgenommen. Enthaltene Paare können innerhalb
  von `pairs`, `history` und `approval` mehrfach dargestellt sein; diese
  Darstellungen sind keine unabhängigen neuen Messungen.
- Bloom-Gewichte: Neue Einträge und tatsächliche Änderungen von `gain_step`
  sind `bloom_weight_transition`-Ereignisse mit ursprünglichem und neuem Wert.
  Unveränderte UPSERTs zählen nicht erneut. Diese Parameteränderungen sind
  keine zusätzlichen A/B-Messpaare und keine LLM-Gewichte.
- Modelle, vorhandene Refinement-Zustände und zusätzliche gespeicherte
  Qualitätsparameter sind Kontext beziehungsweise Aggregatgewichte. Ein
  Kontextsnapshot erhöht nicht künstlich den Zähler neuer Ereignisse.

Bei der ersten Aktivierung werden vorhandene Samples als historische
Bootstrap-Beobachtungen übernommen. Bereits gelöschte Samples werden nicht
rekonstruiert. Originale Scope-Felder und gespeicherte Implementierungshashes
bleiben erhalten. Die Git-Revision des Exporters wird nicht als Revision
eines alten Writers ausgegeben. Ob ein historischer Auftrag ein Originalasset
oder eine Testfixture verwendet hat, bleibt ohne ursprünglichen Beleg unbekannt.

**Das Dataset enthält keine LLM-Gewichte und keine erfundenen Trainingsantworten.**
Für späteres LLM-Training braucht es eine gesonderte Aufgaben- und
Labeldefinition, Deduplizierung, Quellen-/Versuchstrennung zwischen Training
und Evaluation sowie eine unabhängig geprüfte Holdout-Menge. Fehlgeschlagene
Kandidaten dürfen nicht zu positiven Beispielen umetikettiert werden.

## Aktivierung und Betrieb

Vor Aktivierung eine konsistente SQLite-Backup-Kopie erstellen. Ein bloßes
Kopieren einer gerade beschriebenen DB-Datei ohne WAL berücksichtigt nicht
zwingend alle bestätigten Transaktionen.

```bash
python -m software_gpu.training.learning_export enable --db /persistent/learning-v1.sqlite3
python -m software_gpu.training.export_bridge status --db /persistent/learning-v1.sqlite3
python -m software_gpu.training.export_bridge stage --db /persistent/learning-v1.sqlite3 --output-dir /persistent/export-staging
```

`enable` validiert die bestehende ARE-Datenbank. Es ändert weder die
Lernentscheidungen noch `application_id`/`user_version` des kanonischen
Stores. Eigene Tabellen und Trigger haben einen separaten Versionsvertrag.
Die tatsächlichen Coordinate-Tabellen werden bei Bedarf vor den Triggern
angelegt, damit auch bereits laufende alte Writer beim späteren ersten
Refinement erfasst werden. Das vermeidet einen Quellcodewechsel in den
hashgebundenen Lernpfaden.

Aktivierung gehört vor den Start von Writern einer neuen Datenbank.
Persistente Trigger erfassen neue Schreibvorgänge bereits laufender Writer
in der aktivierten Datenbank. `apply_only`-Leser und abgeschaltetes Lernen
erzeugen weiterhin keine Beobachtungen. Installation, Status und Export
starten keine Renderjobs, um die Schwelle künstlich zu erreichen.

Der [systemd-Timer](../ops/learning-export/are-learning-export-stage.timer)
bereitet Pakete ungefähr minütlich vor. Der Dienst arbeitet ohne Netzwerk,
unter dem Eigentümerkonto der Datenbank und mit beschränkten Ressourcen.
Die bestehenden Renderer-Dienste werden dafür nicht neu gestartet.

## Zustellung und vollständiger Readback

Die konfigurierte Reihenfolge ist:

1. Privates Hugging-Face-Dataset.
2. Privater Google-Drive-Projektordner.
3. Privates Evidenz-Logbuch mit vollständiger JSONL-Datei und Manifest.

Ein Markdown-Eintrag, Dateiname oder Upload-Erfolg ohne die vollständigen
Daten ist kein Ersatz für die Ablage. Das Paket darf erst nach überprüfter
Zustellung an eines dieser Ziele bestätigt werden.

Der lokale Dienst enthält keine Connector-Tokens. Im derzeitigen
Connector-Betrieb führt eine separate ChatGPT-Aufgabe die Zustellung
höchstens stündlich durch. **Die lokale Erfassung ist transaktional, die
externe Zustellung erfolgt beim nächsten erfolgreichen Aufgabenlauf.** Ein
eingetragener Zeitplan beweist noch keine erfolgreiche Hintergrundausführung.

Der Bedienablauf ist im [Betriebsprotokoll](../ops/learning-export/README.md)
beschrieben. Der authentifizierte Operator liest die vollständigen
Zielbytes zurück, vergleicht SHA-256, Länge, 1.500 Zeilen und Identitäten und
ruft erst danach `ack-readback` auf. Der Offline-Validator prüft die Bytes;
die Herkunft der Rücklesung und Privatheit des Ziels bleiben ausdrücklich
Belege des authentifizierten Connectors. Ein selbst gesetztes Boolean ist
keine unabhängige Remote-Verifikation.

JSONL-Shards erhalten stabile Pfade aus Stream-/Batch-ID. Vor einem Write
werden bestehende Dateien gelesen: gleiche Bytes bedeuten Wiederaufnahme,
andere Bytes einen Konflikt. Hugging-Face- und GitHub-Schreibvorgänge werden
an den vorher gelesenen Head gebunden. Bei verlorener Upload-Antwort zuerst
zurücklesen. Nicht blind an ein anderes Ziel weiterschreiben. Bestätigte
Fallback-Pakete werden nicht nochmals als neue Pakete auf Hugging Face
gezählt; eine spätere Spiegelung wäre ein eigener Auftrag.

## Grenzen und Wiederherstellung

Eine Datenbankkopie enthält dieselbe Stream-ID. Identische unveränderte
Kopien können denselben Batch wiederlesen. Zwei unabhängig beschriebene
Kopien oder der Restore eines alten Backups können dagegen kollidierende
IDs mit anderen Bytes erzeugen. Einen solchen Fork nicht parallel
exportieren; am Ziel niemals überschreiben. Vor Wiederaufnahme Source-Lineage
und bereits bestätigte Pakete explizit abgleichen.

Die Outbox bleibt erhalten und wächst. Freien Speicher überwachen. Bei
Schreibfehlern kann die erweiterte SQLite-Transaktion fehlschlagen; die
bestehenden `store_error`/`uncommitted`-Meldungen sind kein Erfassungsnachweis.
Vollständige Pakete oberhalb der Transportgrenze von 64 MiB bleiben offen;
sie werden nicht gekürzt, auf 1.499 Zeilen reduziert oder fälschlich bestätigt.

Das Plugin-/Compose-Beispiel unter `ops/softwaregpu-worker` verwendet ein
temporäres HOME. Dieser Export aktiviert dort nicht stillschweigend einen
neuen produktiven Lerner. Jeder zusätzliche Writer benötigt eine explizite
persistente Datenbank und eigene belegte Einbindung.

## Reproduzierbare lokale Prüfung

```bash
python -m unittest software_gpu.tests.test_learning_export software_gpu.tests.test_learning_export_bridge software_gpu.tests.test_local_learning software_gpu.tests.test_frame_refinement software_gpu.tests.test_refinement_authority -v
python -m tools.verify_learning_export --output /temporary/new-learning-export-evidence
```

Am 4. Dezember 2026 bestanden 69 Tests. Die separate Runtime-Prüfung führte
4.115 tatsächliche CPU-Draws mit einer generierten 24×24-Fixture aus. Jeder
vollständige Farb-/Tiefenbuffer entsprach der Referenz. Bei 4.114 Ereignissen
entstand kein Batch, bei 4.115 genau ein wiederholbar identischer Batch mit
1.500 Zeilen; der ursprüngliche Sample-Ring blieb auf 4.096 begrenzt.
Der Bericht bindet die Quellbytes mit SHA-256 und prüft sie vor und nach dem
Lauf. Das ist ein Erfassungs- und Korrektheitsnachweis, kein Benchmark für
Geschwindigkeit, Produktionsdaten oder externe Zustellung.

Die CI wiederholt diesen Draw-Nachweis auf dem tatsächlichen PR-Head,
vergleicht alle Quellhashes mit originalen Git-Blobs und legt die erzeugte
Fixture-Evidence als Actions-Artefakt ab. Die transportbezogenen Tests
verwenden ausdrücklich isolierte Protokollfixtures. Ein echtes Remote-Ack
benötigt weiterhin den im Betriebsprotokoll beschriebenen Connector-Readback.

## Offizielle Schnittstellenquellen

- [HF: JSONL-Dataset-Struktur und Datenkonfiguration](https://huggingface.co/docs/datasets/repository_structure)
- [HF: Commits, Parent-Commit und privater Repository-Status](https://huggingface.co/docs/huggingface_hub/package_reference/hf_api)
- [HF: revisionsgebundener vollständiger Dateidownload](https://huggingface.co/docs/huggingface_hub/package_reference/file_download)
- [SQLite: Trigger und UPDATE OF](https://sqlite.org/lang_createtrigger.html)
- [SQLite: last_insert_rowid nach Triggerausführung](https://sqlite.org/c3ref/last_insert_rowid.html)
