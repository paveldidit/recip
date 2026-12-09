# Neuen Filter hinzufügen

Filter stehen in **einer** Registry: `apps/web/src/domain/filters/index.ts`. Die Filterleiste der
Rezeptliste, „Überrasch mich“ und „Was muss weg?“ lesen alle von dort – ein neuer Filter erscheint
also automatisch überall.

## Schritte

1. **Text** in `apps/web/src/i18n/de/filters.ts` ergänzen, z. B. `mealType: 'Mahlzeit'`.
2. **Filter registrieren** in `apps/web/src/domain/filters/index.ts`:

   ```ts
   register<string[]>({
     id: 'mealType',            // englische ID
     label: t.filters.mealType,
     type: 'multi',             // 'toggle' | 'single' | 'multi' | 'range'
     order: 60,                 // Position in der Filterleiste
     options: () => mealTypes.map((m) => ({ value: m.id, label: m.label })),
     isActive: (v) => Array.isArray(v) && v.length > 0,
     predicate: (view, value) => (view.recipe.mealType ?? []).some((m) => value.includes(m)),
     chipLabel: (value) => value.map((id) => mealTypes.find((m) => m.id === id)?.label ?? id).join(', '),
   });
   ```

   - `predicate` bekommt ein `RecipeView` (Rezept + Favorit, Bewertungen, zuletzt gekocht, Sammlungen) und den Filterwert.
   - Braucht der Filter Zusatzdaten (z. B. Zutatenkatalog), stehen sie im `FilterContext` (`ctx.ingredient(id)`, `ctx.cuisines`, `ctx.collections`).
   - Fehlen Daten im Rezept (z. B. Kalorien), zuerst das Feld optional im Modell ergänzen (siehe „Neue Datensammlung“ für Migrationen).

3. **Test** in `apps/web/test/` (Prädikat mit ein paar Beispiel-Rezepten).
4. `pnpm check`, committen, Pull Request.
