# Neues Feature-Modul hinzufügen

Ein Feature (z. B. später „Wochenplan“ oder „Vorrat“) ist ein Ordner unter
`apps/web/src/features/<name>/` mit einem **Manifest**. Router und Navigation werden aus den Manifesten erzeugt.

## Schritte

1. **Ordner** `apps/web/src/features/meal-plan/` anlegen.
2. **Texte** in `apps/web/src/i18n/de/meal-plan.ts` anlegen und in `apps/web/src/i18n/de.ts` einbinden.
3. **Seite(n)** als React-Komponenten mit `export default` (z. B. `MealPlanPage.tsx`). Bausteine aus `apps/web/src/ui`
   verwenden (Page, PageHeader, Button, Chip, Sheet …) und nur Token-Farben (`bg-surface`, `text-muted`, `bg-accent` …).
   Daten nur über `services/` lesen und schreiben.
4. **Manifest** `manifest.ts`:

   ```ts
   import { lazy } from 'react';
   import { CalendarDays } from 'lucide-react';
   import type { FeatureManifest } from '../../app/feature';
   import { t } from '../../i18n';

   export const mealPlanFeature: FeatureManifest = {
     id: 'meal-plan',
     collections: ['mealPlan'],
     nav: [{ label: t.nav.mealPlan, icon: CalendarDays, path: '/meal-plan', order: 15, placement: 'more' }],
     routes: [{ path: '/meal-plan', component: lazy(() => import('./MealPlanPage')) }],
   };
   ```

   - `placement: 'main'` = untere Leiste (dort sind schon 5 Einträge – lieber `'more'`).
   - Nur für `'more'`, alles optional (Nr. 175): `tone` (`'accent'`, `'highlight'` oder `'warning'`) ist die
     Farbe des runden Symbols, `useBadge` ein Hook, der eine Zahl für die Plakette liefert (bei 0 keine
     Plakette; `badgeLabel` sagt Screenreadern, was die Zahl bedeutet, Nr. 258), `compact: true` macht eine halbe Karte ohne rundes Symbol (wie Einstellungen und Hilfe).
   - `fullscreen: true` an einer Route blendet die Navigation aus.
   - `settingsSection` fügt optional einen Abschnitt in den Einstellungen hinzu.
5. **Eintragen** in `apps/web/src/features/index.ts`.
6. Braucht das Feature eine neue Datensammlung: siehe `new-collection.md`.
7. Tests, `pnpm check`, committen, Pull Request.
