import { t } from '../../../i18n';
import { Badge } from '../../../ui';

/** Marks an amount the import guessed (RecipeIngredient.amountUncertain). Stays until the line is corrected. */
export function GuessedMark() {
  return (
    <span className="block">
      <Badge tone="warning" className="mt-0.5">
        {t.recipes.amountGuessed}
      </Badge>
    </span>
  );
}
