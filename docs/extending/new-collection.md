# Neue Datensammlung hinzufügen (inkl. Migration)

Eine „Sammlung“ ist eine Art von Daten, die zwischen den Handys synchronisiert wird
(z. B. `shopping`, `ratings`). Jede Sammlung ist eine Datei `data/<id>.json` im privaten Daten-Repo
und eine Tabelle in der lokalen Datenbank. Der Sync-Mechanismus ist generisch – er muss nicht angepasst werden.

## Neue Sammlung

1. **Modell** in `packages/shared/src/models/` anlegen. Es muss `SyncRecord` erweitern:

   ```ts
   export interface PantryItem extends SyncRecord {
     ingredientId?: string;
     text: string;
   }
   ```

   **Regel:** Jeder Datensatz muss für sich allein mergebar sein. Keine Listen in einem Datensatz,
   die zwei Geräte gleichzeitig ändern könnten – lieber ein Datensatz pro Eintrag. Wenn sinnvoll,
   deterministische IDs verwenden (z. B. `${recipeId}:${profileId}`), damit gleichzeitiges Anlegen keine Duplikate erzeugt.

2. **Registrieren** in `apps/web/src/data/collections.ts`:

   ```ts
   { id: 'pantry', path: 'data/pantry.json', schemaVersion: 1, indexes: 'ingredientId', order: 50 },
   ```

   und `DB_VERSION` um 1 erhöhen (Dexie braucht das, wenn Tabellen dazukommen oder Indizes sich ändern).
   Den Namen auch im Typ `CollectionId` ergänzen.
3. **Repository** in `apps/web/src/repositories/index.ts`: `pantry: new DexieRepository<PantryItem>('pantry')`.
4. **Service** in `apps/web/src/services/<name>.ts` mit Hooks/Aktionen für die UI.
5. Tests, `pnpm check`, committen, Pull Request.

## Schema ändern (Migration)

Wenn sich die Form bestehender Datensätze ändert (z. B. ein Feld umbenannt wird):

1. In `collections.ts` die `schemaVersion` der Sammlung erhöhen (z. B. 1 → 2).
2. Eine Migration ergänzen – sie wandelt einen Datensatz von Version n nach n+1 um und **behält alle anderen Felder**:

   ```ts
   {
     id: 'recipes', path: 'data/recipes.json', schemaVersion: 2,
     migrations: {
       1: (r) => {
         const { oldField, ...rest } = r as Record<string, unknown> & SyncRecord;
         return { ...rest, newField: oldField } as SyncRecord;
       },
     },
   }
   ```

3. Test für die Migration schreiben (alter Datensatz rein → neuer raus, unbekannte Felder bleiben).

Migrationen laufen automatisch beim Laden. Ein Gerät mit älterer App-Version sieht die höhere
`schemaVersion`, schreibt nicht mehr und zeigt „Bitte App aktualisieren“ – so gehen keine Daten verloren.
Neue **optionale** Felder brauchen keine Migration: ältere Geräte behalten unbekannte Felder unverändert.
