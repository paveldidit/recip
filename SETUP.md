# reciP einrichten – Schritt für Schritt

Diese Anleitung ist für Menschen ohne Programmierkenntnisse geschrieben. Du klickst dich einmal
durch, danach läuft alles von selbst. Plane insgesamt etwa 45 Minuten ein.

**Was du am Ende hast:**

- die App reciP auf beiden Handys (Android und iPhone), auch offline nutzbar,
- ein **privates** Daten-Repository auf GitHub, über das sich beide Handys abgleichen,
- optional einen kleinen kostenlosen Import-Dienst bei Cloudflare, mit dem du Rezepte per Link importieren kannst,
- optional KI-Funktionen (kostenpflichtig pro Anfrage, siehe 6.5).

Bis auf die optionale KI ist alles kostenlos. Ohne Schritt 3–5 funktioniert die App trotzdem, aber nur auf einem Gerät;
ohne Schritt 6 klappt der Import per Link nicht (manuell eingeben und Screenshots gehen immer).

> **Wichtig:** Der Token (Schritt 4) und der Import-Schlüssel (Schritt 6) sind wie Passwörter.
> Schicke sie niemandem und trage sie nirgends öffentlich ein. Sie werden nur in der App auf
> den beiden Handys gespeichert.
> Eine Übersicht über alle Schlüssel, wo sie liegen und was im Notfall zu tun ist:
> [docs/secrets-and-privacy.md](docs/secrets-and-privacy.md).

---

## Inhalt

1. [Die Pull Requests übernehmen (mergen)](#1-die-pull-requests-übernehmen-mergen)
2. [GitHub Pages aktivieren (App veröffentlichen)](#2-github-pages-aktivieren)
3. [Privates Daten-Repository anlegen](#3-privates-daten-repository-anlegen)
4. [Zugangsschlüssel (Token) erstellen](#4-zugangsschlüssel-token-erstellen)
5. [App auf dem ersten Handy installieren und einrichten](#5-app-auf-dem-ersten-handy-installieren-und-einrichten)
6. [Import-Dienst bei Cloudflare einrichten](#6-import-dienst-bei-cloudflare-einrichten)
7. [Zweites Handy per QR-Code verbinden](#7-zweites-handy-per-qr-code-verbinden)
8. [KptnCook-Favoriten übernehmen](#8-kptncook-favoriten-übernehmen)
9. [Token erneuern](#9-token-erneuern)
10. [Updates, Sicherung und Hilfe](#10-updates-sicherung-und-hilfe)

---

## 1. Die Pull Requests übernehmen (mergen)

Neue Versionen der App kommen als „Pull Request“ in das Code-Repository `recip`.

1. Öffne auf github.com dein Repository **recip** und klicke oben auf **Pull requests**.
2. Klicke auf den obersten offenen Pull Request.
3. Unten erscheint ein grüner Haken („All checks have passed“). Klicke auf **Merge pull request** → **Confirm merge**.
4. Danach wird die App automatisch neu veröffentlicht (dauert 2–3 Minuten).

Wenn statt des grünen Hakens ein rotes Kreuz erscheint: nicht mergen, sondern Bescheid geben.

## 2. GitHub Pages aktivieren

Das musst du nur einmal machen.

1. Im Repository **recip** oben auf **Settings** (Zahnrad) klicken.
2. Links im Menü **Pages** wählen.
3. Unter **Build and deployment** → **Source** die Option **GitHub Actions** auswählen.
4. Oben auf **Actions** klicken. Falls dort ein gelber Hinweis steht, Actions mit **I understand my workflows, go ahead and enable them** erlauben.
5. Unter **Actions** → links **Deploy app to GitHub Pages** → rechts **Run workflow** → **Run workflow** klicken
   (später passiert das bei jedem Merge automatisch).
6. Nach 2–3 Minuten ist die App erreichbar unter
   `https://<dein-github-name>.github.io/recip/`
   (die genaue Adresse steht unter **Settings → Pages** ganz oben).

## 3. Privates Daten-Repository anlegen

Hier liegen später die Rezepte, Bilder und die Einkaufsliste. Das Repository ist **privat**: Sehen kann es nur, wer dein GitHub-Konto oder den Token hat.

1. Auf github.com oben rechts auf **+** → **New repository** klicken.
2. **Repository name:** `recip-data` (ein anderer Name geht auch, du gibst ihn später in der App ein).
3. **Private** auswählen. Ein öffentliches Repository könnte jeder lesen.
4. Den Haken bei **Add a README file** setzen.
5. **Create repository** klicken.

Mehr ist hier nicht zu tun – die App legt die Dateien selbst an.

## 4. Zugangsschlüssel (Token) erstellen

Der Token erlaubt der App, **nur** in `recip-data` zu lesen und zu schreiben. Du brauchst nur einen
Token für beide Handys. Deine Freundin bzw. dein Freund braucht **kein** eigenes GitHub-Konto.

1. Auf github.com oben rechts auf dein Profilbild → **Settings**.
2. Links ganz unten **Developer settings** → **Personal access tokens** → **Fine-grained tokens**.
3. **Generate new token** klicken.
4. **Token name:** z. B. `reciP Handys`.
5. **Expiration:** **Custom** und ein Datum in ca. einem Jahr wählen (länger geht meist nicht).
   Trage dir das Datum in den Kalender ein – dann erneuerst du den Token (siehe [Token erneuern](#9-token-erneuern)).
6. **Repository access:** **Only select repositories** → `recip-data` auswählen.
7. **Permissions** → **Repository permissions** → bei **Contents** auf **Read and write** stellen.
   (**Metadata: Read-only** wird automatisch mit ausgewählt – das ist richtig. Sonst nichts ändern.)
8. Ganz unten **Generate token** klicken.
9. Der Token wird **nur einmal** angezeigt (beginnt mit `github_pat_…`). Kopiere ihn und bewahre ihn
   kurz sicher auf (z. B. im Passwort-Manager). Du gibst ihn gleich in der App ein.

## 5. App auf dem ersten Handy installieren und einrichten

### Android (Chrome)

1. Die App-Adresse aus Schritt 2 in **Chrome** öffnen.
2. Oben rechts auf **⋮** → **App installieren** (oder **Zum Startbildschirm hinzufügen**).
3. reciP erscheint als App-Symbol. Ab jetzt immer über dieses Symbol öffnen.

### iPhone (Safari)

1. Die App-Adresse in **Safari** öffnen (nicht in Chrome oder einer anderen App).
2. Unten auf das **Teilen-Symbol** (Quadrat mit Pfeil nach oben) tippen.
3. **Zum Home-Bildschirm** wählen → **Hinzufügen**.
4. reciP **immer über das Symbol auf dem Home-Bildschirm** öffnen. Wichtig: Safari löscht Daten von
   Webseiten, die man länger nicht besucht hat – bei der installierten App passiert das nicht.

### Erster Start

1. Beim ersten Öffnen begrüßt dich reciP. Tippe auf **Weiter**.
2. Bei **Wie möchtest du starten?** wählst du **Gemeinsame Daten neu einrichten** und trägst ein:
   - **GitHub-Benutzername:** dein GitHub-Name
   - **Name des Daten-Repositorys:** `recip-data`
   - **Zugangsschlüssel (Token):** den Token aus Schritt 4 einfügen
   - Unter **Weitere Einstellungen** steht der **Branch** `main`. So lassen.
3. **Verbindung testen** → es erscheint „Verbindung klappt.“ → **Speichern und synchronisieren**.
   (Steht dort „Achtung: Dieses Repository ist öffentlich!“, stelle `recip-data` auf GitHub unter
   *Settings → General → Danger Zone → Change visibility* auf **Private**.)
4. Bei **Wer nutzt reciP?** beide Namen eintragen, dann bei **Wer nutzt dieses Gerät?** dich auswählen → **Fertig**.
5. Unter **Mehr** steht jetzt „Synchronisiert“.

Du kannst auch **Erstmal nur auf diesem Handy** wählen und den Sync später einrichten:
**Mehr → Einstellungen → Sync einrichten**.

## 6. Import-Dienst bei Cloudflare einrichten

Webseiten wie Chefkoch erlauben es einer App nicht, ihre Seiten direkt zu laden. Deshalb gibt es
einen winzigen Helfer („Worker“) bei Cloudflare. Er speichert nichts und ist kostenlos.

### 6.1 Cloudflare-Konto

1. Auf [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) ein kostenloses Konto anlegen und die E-Mail bestätigen.
2. Links im Menü **Workers & Pages** öffnen. Beim ersten Mal fragt Cloudflare nach einer
   **workers.dev-Subdomain** – einen beliebigen Namen wählen (z. B. deinen Spitznamen) und bestätigen.
3. Die **Account ID** findest du auf der Seite **Workers & Pages** rechts in der Seitenleiste
   (oder in der Adresszeile: `dash.cloudflare.com/<Account-ID>/…`). Kopieren.

### 6.2 API-Token für GitHub

1. In Cloudflare links **Manage Account** → **Account API Tokens** öffnen (oder oben rechts
   Personen-Symbol → **Profile** → **API Tokens**) → **Create Token**.
2. **Token name:** z. B. `recip-github-deploy`.
3. **Permission policies:** die Vorlage **Edit Cloudflare Workers** wählen – nicht „Full account“ oder
   „Write all resources“, die geben viel zu viele Rechte. Fragt Cloudflare nach Konto oder Zonen:
   dein Konto auswählen, bei Zonen **All zones**.
4. **Token expiration:** **No expiration** (bequem) oder **1 year** (dann nach einem Jahr erneuern).
5. **Client IP address filtering:** leer lassen – GitHub nutzt wechselnde Adressen.
6. **Continue to summary** → **Create Token** → Token sofort kopieren (er wird nur einmal angezeigt).

Bricht das Veröffentlichen in 6.3 später mit „Authentication error“ ab, den Token stattdessen über
**Profile → API Tokens** (Personen-Symbol oben rechts) mit derselben Vorlage erstellen.

### 6.3 Geheimnisse in GitHub hinterlegen

1. Im Code-Repository **recip** → **Settings** → links **Secrets and variables** → **Actions**.
2. Dreimal **New repository secret** und jeweils Name + Wert eintragen:

   | Name | Wert |
   |---|---|
   | `CLOUDFLARE_API_TOKEN` | der Token aus 6.2 |
   | `CLOUDFLARE_ACCOUNT_ID` | die Account ID aus 6.1 |
   | `RECIP_KEY` | ein selbst ausgedachter, langer Zufallstext (mind. 30 Zeichen, z. B. aus dem Passwort-Manager). Das ist der **Import-Schlüssel**. |

3. Oben auf **Actions** → links **Deploy import worker to Cloudflare** → **Run workflow**.
4. Nach ca. 1 Minute ist der Dienst online. Die Adresse lautet
   `https://recip-import.<deine-subdomain>.workers.dev`
   (zu sehen in Cloudflare unter **Workers & Pages → recip-import**).

### 6.4 In der App eintragen

**Mehr → Einstellungen → Import-Dienst:** bei **Adresse des Import-Dienstes** die Adresse aus 6.3 und bei
**Schlüssel** den `RECIP_KEY` eintragen → **Verbindung testen** („Import-Dienst erreichbar.“) → speichern.
Das zweite Handy bekommt beides automatisch per QR-Code (Schritt 7) – richte deshalb am besten
erst den Import-Dienst ein und verbinde danach das zweite Handy.

### 6.5 Optional: KI-Funktionen einschalten

Mit einem eigenen Schlüssel für Claude (die KI von Anthropic) bekommt reciP zusätzliche Knöpfe:

- **Mit KI erkennen** beim Import über Fotos und Screenshots (auch bei vielen auf einmal) – liest Rezepte meist genauer als die Erkennung auf dem Handy,
- **Mit KI aufräumen** beim Prüfen eines importierten Rezepts,
- **Rezeptideen von der KI** bei „Was muss weg?“,
- **Ersatz finden** im Rezept (Menü „…“), wenn eine Zutat fehlt.

Ohne Schlüssel bleiben diese Knöpfe einfach unsichtbar – die Texterkennung aus Screenshots funktioniert
auch ohne KI, direkt auf dem Handy. Am besten erst einmal ohne KI ausprobieren. **Kosten:** Anthropic rechnet pro Anfrage ab,
meist wenige Cent (ein Screenshot-Rezept etwa 5–15 Cent, ein Ersatz-Vorschlag unter 1 Cent). Der Import-Dienst erlaubt höchstens
10 KI-Anfragen pro Minute.

1. Auf [platform.claude.com](https://platform.claude.com) ein Konto anlegen, unter **Billing** ein
   kleines Guthaben aufladen (z. B. 5 €) und unter **Limits** ein monatliches Ausgabenlimit setzen.
2. Unter **API Keys** einen neuen Schlüssel erstellen (Name z. B. „reciP“) und kopieren.
3. Im Code-Repository **recip** → **Settings** → **Secrets and variables** → **Actions** →
   **New repository secret**: Name `AI_API_KEY`, Wert = der Schlüssel.
4. **Actions** → **Deploy import worker to Cloudflare** → **Run workflow**.
5. In der App unter **Mehr → Einstellungen → Import-Dienst** steht danach „KI-Funktionen sind aktiv.“
   (eventuell die App einmal schließen und neu öffnen).

Der Schlüssel liegt danach nur im Import-Dienst bei Cloudflare – nicht in der App und nicht auf den Handys.
Was du an die KI schickst (Screenshots, Rezepttexte, Zutaten), verarbeitet Anthropic, um zu antworten.
Ausschalten: Secret `AI_API_KEY` in GitHub löschen und in Cloudflare unter
**Workers & Pages → recip-import → Settings → Variables and Secrets** ebenfalls entfernen.

## 7. Zweites Handy per QR-Code verbinden

1. Auf dem **zweiten** Handy die App installieren (siehe Schritt 5) und öffnen → **Weiter**.
2. Auf dem **ersten** Handy: **Mehr → Einstellungen → Zweites Gerät verbinden → QR-Code anzeigen**.
3. Auf dem **zweiten** Handy **Mit dem anderen Handy verbinden** wählen → **QR-Code scannen** und die Kamera
   auf den Code halten (die App fragt nach Kamera-Erlaubnis).
   Klappt die Kamera nicht: Auf dem ersten Handy **Verbindungstext kopieren**, z. B. per Nachricht
   an dich selbst schicken, und auf dem zweiten Handy bei **Oder Verbindungstext einfügen** einfügen → **Verbinden**.
4. reciP lädt die Daten. Danach auf dem zweiten Handy bei **Wer nutzt dieses Gerät?** die richtige Person auswählen → **Fertig**.
5. Fertig – Rezepte, Einkaufsliste usw. sind jetzt auf beiden Handys.

Der QR-Code enthält den Token und den Import-Schlüssel. Zeige ihn nur auf den beiden Handys, die reciP nutzen sollen.

## 8. KptnCook-Favoriten übernehmen

KptnCook bietet keinen „Alle Favoriten exportieren“-Knopf, und reciP nutzt bewusst **keine**
inoffiziellen Schnittstellen und **keine** KptnCook-Zugangsdaten. Es gibt drei erlaubte Wege:

### Weg A: Link einzeln teilen

1. In der KptnCook-App das Rezept öffnen → oben rechts auf **Teilen** → **reciP** wählen
   (Android) oder **Link kopieren**.
2. Mit kopiertem Link in reciP: **Rezept importieren → Per Link** → **Einfügen**.
3. Bei einem KptnCook-Link ist der Bereich **Screenshots hinzufügen** schon offen. Mach in der KptnCook-App
   Screenshots von den Schritten, die auf der geteilten Seite fehlen (siehe unten), und füge sie dort hinzu.
   Ein geteilter Link startet bei KptnCook deshalb nicht von selbst, du tippst auf **Importieren**.
4. Mit Screenshots lädt reciP den Link, erkennt den Text der Screenshots und zeigt **Zeilen zuordnen**: oben
   grau die Schritte aus dem Link, darunter die Zeilen aus den Screenshots. Zutaten kommen aus dem Link,
   Zutatenzeilen aus den Screenshots stehen auf **Ignorieren**. Unter **Neue Schritte** steht, was angehängt
   wird. Schritte, die schon im Link stehen, werden nicht doppelt übernommen, auch wenn der Screenshot sie
   leicht anders liest. Dann **Rezept speichern**.
5. Das Rezept landet unter **Neu importiert**, mit Screenshots markiert mit **Aus Bildern erkannt – Text prüfen**,
   ohne Screenshots mit **Schritte unvollständig**. Liefert der Link gar keine Rezeptdaten, schlägt die App den
   Screenshot-Import vor (Weg C).

KptnCook-Links lädt reciP nur einzeln, nicht im Stapel über **Mehrere Links / Datei** (siehe
[Datenschutz-Übersicht](docs/secrets-and-privacy.md#rezepte-aus-kptncook)).

Die geteilte KptnCook-Seite enthält Titel, Bild, Portionen, Zeiten, alle Zutaten und nur die **ersten**
Schritte mit Fotos. Der Rest steht nur in der App. Ohne Screenshots übernimmt reciP, was die Seite zeigt, und
markiert das Rezept unter **Neu importiert** mit **Schritte unvollständig**. Die übrigen Schritte trägst du dann im
Editor unter „Zubereitung“ nach. Es reicht, ab dem letzten Schritt der Seite zu fotografieren; ein doppelt
fotografierter Schritt am Übergang stört nicht. Fotos zu den neuen Schritten übernimmt reciP aus den Screenshots
nur, wenn auf den Screenshots genau ein Foto pro Schritt erkannt wird, sonst fügst du sie im Editor hinzu.

### Weg B: Datenauskunft nach DSGVO

Du hast das Recht auf eine Kopie deiner Daten (Art. 15 DSGVO) in einem maschinenlesbaren Format
(Art. 20 DSGVO). Die Kontaktadresse steht in der
[Datenschutzerklärung von KptnCook](https://www.kptncook.com/en/dse). Ein Beispieltext:

> Betreff: Auskunft und Datenkopie nach Art. 15 und Art. 20 DSGVO
>
> Hallo, bitte schickt mir eine Kopie aller zu meinem Konto gespeicherten Daten, insbesondere
> meiner Favoriten-Liste (mit Rezeptnamen und Links bzw. Rezept-IDs), in einem maschinenlesbaren
> Format (z. B. JSON oder CSV). Mein Konto ist mit der E-Mail-Adresse … verknüpft. Danke!

Die Antwort kann bis zu einem Monat dauern. Die Datei zeigt dir, welche Rezepte du gespeichert hattest.
Die Rezepte selbst holst du dann einzeln über Weg A oder C.
Die Datei bitte **nicht** ins Code-Repository legen.

### Weg C: Screenshots

1. In KptnCook das Rezept öffnen und Screenshots machen: Bild + Zutaten + alle Schritte
   (es dürfen sich Bereiche überschneiden, doppelte Zeilen entfernt die App).
2. In reciP: **Rezept importieren → Fotos und Screenshots** (ein Rezept) oder **Viele Fotos und Screenshots**
   (viele Rezepte auf einmal; die App sortiert die Bilder nach Aufnahmezeit in Rezepte, das kannst du korrigieren).
   Auf Android geht auch: Screenshots in Google Fotos auswählen → **Teilen → reciP**.
   Einzelne kopierte Bilder holt **Aus Zwischenablage einfügen**.
3. Die Texterkennung läuft direkt auf dem Handy. Beim ersten Mal lädt sie einmalig Sprachdaten (ca. 10–20 MB, am besten im WLAN).
4. Zutaten und Schritte prüfen. Fürs Rezeptbild das Bild mit dem Foto wählen und auf das Foto tippen;
   den Rahmen kannst du verschieben und an den Ecken größer oder kleiner ziehen. Dann **Ausschnitt übernehmen**
   tippen; darunter erscheint das übernommene Bild mit **Ändern** und **Entfernen**.
   Zeilen mit **Menge prüfen** haben einen unleserlichen Bruch, dort hat reciP ½ eingesetzt. Im Rezept steht
   bei diesen Mengen **Menge geraten**, bis du die Zeile im Editor korrigierst.

Rezepte aus Kochbüchern gehen auf demselben Weg: **Foto aufnehmen** öffnet die Kamera direkt, oder du wählst
vorhandene Fotos. Die Erkennung ist auf Screenshots aus Rezept-Apps ausgelegt; bei fotografierten Seiten
(mehrere Spalten, Schatten, gewölbtes Papier) muss meist mehr von Hand zugeordnet werden.

Alle importierten Rezepte landen zuerst unter **Neu importiert** (**Mehr → Neu importiert**).
Mit **Alle ohne Auffälligkeiten übernehmen** übernimmst du alle unproblematischen Rezepte mit einem Tipp; die übrigen öffnest du einzeln, prüfst sie und tippst auf **Übernehmen**.

## 9. Token erneuern

Wenn reciP meldet „Der Zugangsschlüssel (Token) ist abgelaufen oder ungültig“:

1. Auf github.com → Profilbild → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens**.
2. Den Token `reciP Handys` anklicken → **Regenerate token** → neues Ablaufdatum wählen → **Regenerate token**.
   (Oder einen neuen Token wie in [Schritt 4](#4-zugangsschlüssel-token-erstellen) erstellen.)
3. Neuen Token kopieren.
4. Auf einem Handy: **Mehr → Einstellungen → Sync einrichten** → bei **Zugangsschlüssel (Token)** den neuen Token einfügen → **Verbindung testen** → **Speichern und synchronisieren**.
5. Auf dem anderen Handy genauso – oder dort per QR-Code neu verbinden (Schritt 7).

Es gehen dabei keine Daten verloren: Änderungen werden auf dem Handy gespeichert und übertragen,
sobald der neue Token eingetragen ist.

## 10. Updates, Sicherung und Hilfe

- **Updates:** Wenn eine neue Version veröffentlicht wurde, zeigt reciP unten „Neue Version verfügbar – Neu laden“. Einfach antippen.
- **„Bitte App aktualisieren“:** Das andere Handy hat schon eine neuere Version. Die App neu laden (ggf. schließen und wieder öffnen).
- **Sicherung:** **Mehr → Einstellungen → Daten sichern → Exportieren** speichert alle Daten als Datei. Mit **Importieren** kannst du sie wiederherstellen. Zusätzlich ist das private Daten-Repository selbst eine Sicherung mit kompletter Versionsgeschichte.
- **Speicher:** Unter **Einstellungen → Speicher** siehst du, wie viel Platz reciP belegt, und kannst alle Bilder offline verfügbar machen.
- **Kosten:** GitHub (privates Repository, Pages, Actions) und Cloudflare Workers sind im kostenlosen Umfang mehr als ausreichend. Kosten entstehen nur, wenn du die KI (6.5) einschaltest.
- **Termine im Kalender:** das Ablaufdatum des GitHub-Tokens (Schritt 4) und – falls du in 6.2 „1 year“ gewählt hast – des Cloudflare-Tokens. Läuft der Cloudflare-Token ab, funktioniert der Import-Dienst weiter; nur neue Versionen des Dienstes werden dann nicht mehr veröffentlicht (neuen Token erstellen und das Secret `CLOUDFLARE_API_TOKEN` ersetzen).
- **Ab und zu sichern:** z. B. einmal im Monat **Exportieren** und die Datei an einem sicheren Ort ablegen (nicht im Code-Repository).
