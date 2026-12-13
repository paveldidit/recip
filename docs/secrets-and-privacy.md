# Schlüssel, Tokens und Datenschutz – die Übersicht

Hier steht, **welche** Geheimnisse es bei reciP gibt, **wo** sie liegen, **wer** sie sieht und was
im Notfall zu tun ist. Die Schlüssel selbst stehen hier natürlich **nicht** – die gehören nur in
deinen Passwort-Manager.

> **Grundregel:** Kein Schlüssel und kein Token gehört in eine E-Mail, einen Chat mit anderen,
> ein GitHub-Issue, einen Screenshot oder in dieses (öffentliche) Code-Repository.

---

## 1. Alle Schlüssel und Tokens auf einen Blick

| Was | Wofür | Wo gespeichert | Wer kann es sehen | Läuft ab? |
|---|---|---|---|---|
| **GitHub-Token** `reciP Handys` (beginnt mit `github_pat_…`) | Die App liest und schreibt deine Daten im privaten Repository `recip-data` | In der App auf beiden Handys; im QR-Code / Verbindungstext (Schritt 7); dein Passwort-Manager | Nur du und die zweite Person, die die App nutzt. GitHub zeigt ihn nach dem Erstellen nie wieder an | Ja, nach dem gewählten Datum (ca. 1 Jahr) |
| **Import-Schlüssel** `RECIP_KEY` | Nur deine App darf den Import-Dienst benutzen | GitHub-Secret im Code-Repository `recip`; im Import-Dienst bei Cloudflare; in der App auf beiden Handys; im QR-Code; dein Passwort-Manager | Du und die zweite Person. GitHub und Cloudflare zeigen ihn nach dem Speichern nicht mehr an | Nein |
| **Cloudflare-API-Token** `CLOUDFLARE_API_TOKEN` | GitHub darf damit neue Versionen des Import-Dienstes veröffentlichen | Nur als GitHub-Secret im Code-Repository `recip` | Niemand (auch du nicht mehr). In Cloudflare unter **API Tokens** siehst du nur, *dass* es ihn gibt | Je nach Wahl in Schritt 6.2: nie oder nach 1 Jahr |
| **Cloudflare Account ID** `CLOUDFLARE_ACCOUNT_ID` | Sagt GitHub, in welches Cloudflare-Konto veröffentlicht wird | GitHub-Secret | Kein echtes Geheimnis, aber trotzdem nicht veröffentlichen | Nein |
| **KI-Schlüssel** `AI_API_KEY` (optional, nur nach Schritt 6.5) | Der Import-Dienst darf Claude benutzen – **kostet Geld** | GitHub-Secret; im Import-Dienst bei Cloudflare. **Nicht** in der App | Niemand. In der Anthropic-Konsole siehst du nur den Namen | Nein (in der Anthropic-Konsole löschbar) |
| **Login GitHub** | Dein Konto mit beiden Repositories | Dein Passwort-Manager | Nur du | – |
| **Login Cloudflare** | Dein Konto mit dem Import-Dienst | Dein Passwort-Manager | Nur du | – |
| **Login Anthropic** (optional) | Konto für die KI, mit Guthaben | Dein Passwort-Manager | Nur du | – |

**Tipp:** Schalte bei GitHub, Cloudflare und ggf. Anthropic die **Zwei-Faktor-Anmeldung** ein
(jeweils in den Konto-Einstellungen unter *Security* bzw. *Sicherheit*). Wer dein GitHub- oder
Cloudflare-Passwort hat, kommt sonst an alles oben heran.

### Was davon wäre schlimm, wenn es jemand Fremdes bekommt?

- **GitHub-Token:** Die Person könnte deine Rezepte, Bilder, Einkaufsliste und Notizen lesen und
  ändern – aber **nur** in `recip-data`, nicht in anderen Repositories und nicht in deinem Konto.
- **Import-Schlüssel:** Die Person könnte deinen Import-Dienst benutzen (Rezepte von Webseiten
  laden, ggf. KI-Anfragen auf deine Kosten). An deine Daten kommt sie damit **nicht**.
- **Cloudflare-API-Token:** Die Person könnte Worker in deinem Cloudflare-Konto ändern.
- **KI-Schlüssel:** Die Person könnte auf deine Kosten die KI benutzen (begrenzt durch dein
  Ausgabenlimit bei Anthropic).

---

## 2. Wo liegen deine Daten?

| Ort | Was liegt dort | Wer kann es sehen |
|---|---|---|
| **Deine Handys** (in der App) | Alle Rezepte, Bilder, Einkaufsliste, Bewertungen, Notizen, Profilnamen; dazu GitHub-Token und Import-Schlüssel | Wer ein entsperrtes Handy in der Hand hat |
| **Privates Daten-Repository** `recip-data` auf GitHub | Rezepte, Bilder, Einkaufsliste, Bewertungen, Notizen, Profilnamen, „Heute gekocht“-Verlauf – mit kompletter Versionsgeschichte | Nur du (und wen du dort ausdrücklich einlädst) – solange es **Private** ist |
| **Öffentliches Code-Repository** `recip` | Nur der App-Code. Keine Rezepte, Bilder, Namen oder Schlüssel – das prüft eine automatische Kontrolle bei jeder Änderung | Alle im Internet |
| **App-Adresse** auf GitHub Pages | Nur die (leere) App. Deine Daten sind dort nicht | Alle im Internet |
| **Import-Dienst** bei Cloudflare | Speichert **nichts**. Er lädt nur die Rezeptseite, die du importieren willst, und gibt das Ergebnis an die App zurück. Beim Prüfwerkzeug (Einstellungen → Entwickler) gibt er nur den Aufbau der Seite zurück, keinen Inhalt | – |
| **Sicherungsdatei** (Einstellungen → Daten sichern → Exportieren) | Alle Rezepte und Daten wie im Daten-Repository – aber **keine** Schlüssel und keinen Token | Wer die Datei hat. Gut aufbewahren, nicht ins Code-Repository legen |
| **Anthropic** (nur mit KI, nur beim Antippen eines KI-Knopfs) | Was für diese eine Anfrage nötig ist: Screenshots, Rezepttext oder Zutaten | Anthropic verarbeitet es, um zu antworten |
| **KptnCook-Datenauskunft** (falls angefordert, Schritt 8 B) | Deine Favoritenliste bei KptnCook | Nur du – nach dem Import löschen oder privat ablegen, nie ins Code-Repository |

**Gut zu wissen:**

- Die **Adresse deines Import-Dienstes** (`https://recip-import.<deine-subdomain>.workers.dev`)
  enthält deine Cloudflare-Subdomain – oft ein Name. Sie ist kein Geheimnis im engeren Sinn
  (ohne Import-Schlüssel kann niemand den Dienst benutzen), aber du musst sie auch nirgends veröffentlichen.
- Die **App-Adresse** enthält deinen GitHub-Benutzernamen. Der ist auf GitHub ohnehin öffentlich.
- Beim Import per Link sieht die Rezeptseite nur Cloudflare als Besucher, nicht dein Handy.

### Rezepte aus KptnCook

Für KptnCook gelten diese Regeln (`DECISIONS.md` Nr. 131–134):

- reciP liest nur, was ein geteilter KptnCook-Link ohnehin öffentlich zeigt. Es meldet sich nicht an,
  nutzt keine inoffizielle Schnittstelle der App und umgeht keine Bezahlschranke.
- Nur einzelne Rezepte, die du selbst importierst. Kein Abruf vieler Rezepte auf einmal. Im Import mit
  mehreren Links werden KptnCook-Links deshalb nur aufgelistet, nicht geladen.
- Nur für dich privat. Importierte Rezepte liegen wie alle anderen im privaten Daten-Repository
  `recip-data`. Gib sie nicht weiter und veröffentliche sie nicht.
- Im öffentlichen Code-Repository `recip` steht nichts von KptnCook: keine Rezepttexte, Schritte, Bilder,
  Seiten, Rezeptlinks oder Bildadressen. Testdaten sind erfunden. Die automatische Kontrolle
  (`pnpm check:privacy`) meldet KptnCook-Adressen in Testdaten.
- Das Prüfwerkzeug (Einstellungen → Entwickler) zeigt nur den Aufbau einer Seite, keine Inhalte. Das
  Ergebnis darfst du in einen Chat mit dem Entwickler geben, aber nicht ins Code-Repository legen.

---

## 3. Der QR-Code und der Verbindungstext

Der QR-Code bzw. Verbindungstext aus Schritt 7 enthält **GitHub-Token und Import-Schlüssel**.

- Nur auf deinen eigenen Handys anzeigen.
- Hast du den Verbindungstext per Nachricht an dich selbst geschickt: die Nachricht danach löschen.
- Nicht fotografieren und nicht als Screenshot aufheben.

---

## 4. Was tun, wenn …

### … ein Handy verloren geht oder gestohlen wird

1. **GitHub-Token erneuern** ([SETUP.md, Schritt 9](../SETUP.md#9-token-erneuern)) – dann
   funktioniert der alte Token auf dem verlorenen Handy nicht mehr.
2. **Import-Schlüssel ändern:** im Code-Repository **recip** → **Settings** → **Secrets and variables**
   → **Actions** → `RECIP_KEY` → **Update** → neuen Zufallstext eintragen. Danach **Actions** →
   **Deploy import worker to Cloudflare** → **Run workflow**.
3. Auf dem verbliebenen Handy beides neu eintragen (Einstellungen → Sync einrichten bzw. Import-Dienst)
   und das neue Handy per QR-Code verbinden.

Deine Daten gehen dabei nicht verloren – sie liegen im Daten-Repository.

### … ein Schlüssel oder Token versehentlich öffentlich wurde

(z. B. in einem Chat, einem Screenshot, einem GitHub-Issue oder im Code-Repository)

| Was | Sofort tun |
|---|---|
| GitHub-Token | Auf github.com → Profilbild → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → Token **löschen** oder **Regenerate**. Neuen Token auf beiden Handys eintragen |
| Import-Schlüssel | Wie oben bei „Handy verloren“, Schritt 2 und 3 |
| Cloudflare-API-Token | In Cloudflare unter **API Tokens** → Token **Roll** (neu erzeugen) oder löschen und neu erstellen ([SETUP.md, 6.2](../SETUP.md#62-api-token-für-github)), dann das Secret `CLOUDFLARE_API_TOKEN` in GitHub ersetzen |
| KI-Schlüssel | In der Anthropic-Konsole unter **API Keys** löschen, neuen erstellen, Secret `AI_API_KEY` ersetzen, Workflow neu starten |

Stand er im Code-Repository: Der Schlüssel bleibt in der Versionsgeschichte sichtbar, auch wenn du
die Datei wieder änderst. **Deshalb immer erneuern** – Löschen allein reicht nicht.

### … das Daten-Repository versehentlich öffentlich ist

In `recip-data` → **Settings** → **General** → ganz unten **Danger Zone** → **Change visibility** →
**Private**. Die App warnt auch selbst beim Verbindungstest, wenn das Repository öffentlich ist.

### … ein Token abläuft

- **GitHub-Token:** Die App meldet „Der Zugangsschlüssel (Token) ist abgelaufen oder ungültig“.
  Erneuern wie in [SETUP.md, Schritt 9](../SETUP.md#9-token-erneuern). Bis dahin wird nur nicht
  abgeglichen – nichts geht verloren.
- **Cloudflare-API-Token:** Der Import-Dienst läuft einfach weiter. Nur neue Versionen des Dienstes
  werden nicht mehr veröffentlicht (die Aktion auf GitHub zeigt dann ein rotes Kreuz). Neuen Token
  erstellen und das Secret `CLOUDFLARE_API_TOKEN` ersetzen.

---

## 5. Vorlage für deinen Passwort-Manager

Lege dort einen Eintrag „reciP“ an und kopiere diese Vorlage hinein. Die Werte trägst du **nur
dort** ein – nicht in diese Datei.

```
reciP – Zugänge

App-Adresse:              https://…github.io/recip/
Daten-Repository:         recip-data (privat)
Import-Dienst-Adresse:    https://recip-import.….workers.dev

GitHub-Token (reciP Handys):    github_pat_…
  erstellt am:                  …
  läuft ab am:                  …   (Kalender-Erinnerung gesetzt? ja/nein)

Import-Schlüssel (RECIP_KEY):   …

Cloudflare-API-Token:           (nur in GitHub hinterlegt, nicht nötig zu speichern)
  läuft ab am:                  nie / …

KI-Schlüssel (AI_API_KEY):      (optional, nur in GitHub hinterlegt)
  Ausgabenlimit Anthropic:      … € pro Monat

Zwei-Faktor-Anmeldung an:       GitHub ja/nein · Cloudflare ja/nein · Anthropic ja/nein
```

Den Cloudflare-API-Token und den KI-Schlüssel musst du nicht aufheben: Wenn du sie je wieder
brauchst, erstellst du einfach neue und ersetzt das Secret in GitHub.
