import { Monitor, Moon, Sun } from 'lucide-react';
import { t } from '../../../i18n';
import { Chip, Section, Toggle } from '../../../ui';
import { setLocal, useLocalSetting } from '../../../services/settings';
import { setThemePreference, useThemePreference, type ThemePreference } from '../../../services/theme';

const T = t.settings.display;
const options: { id: ThemePreference; icon: typeof Sun }[] = [
  { id: 'light', icon: Sun },
  { id: 'dark', icon: Moon },
  { id: 'system', icon: Monitor },
];

export default function DisplaySection() {
  const theme = useThemePreference();
  const german = useLocalSetting('germanIngredients');

  return (
    <>
      <Section title={T.theme}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={T.theme}>
          {options.map(({ id, icon: Icon }) => (
            <Chip key={id} role="radio" aria-checked={theme === id} aria-pressed={undefined} active={theme === id} className="min-h-11" onClick={() => setThemePreference(id)}>
              {theme !== id && <Icon size={16} aria-hidden />}
              {T.themes[id]}
            </Chip>
          ))}
        </div>
        <p className="meta mt-2">{T.themeHint}</p>
      </Section>
      <Section>
        <Toggle checked={german !== false} label={T.germanIngredients} description={T.germanIngredientsHint} onChange={(on) => void setLocal('germanIngredients', on)} />
      </Section>
    </>
  );
}
