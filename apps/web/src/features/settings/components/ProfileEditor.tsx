import { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import { Button, Chip, TextField, toast } from '../../../ui';
import { saveProfile, setLocal, useCurrentProfile, useProfiles } from '../../../services/settings';

const T = t.settings.profile;

/** Edit the two shared profile names (creates them if missing). */
export function ProfileNames({ onSaved, submitLabel = t.common.save }: { onSaved?: () => void; submitLabel?: string }) {
  const profiles = useProfiles();
  const [names, setNames] = useState<[string, string]>(['', '']);
  /** Profile ids captured when the form loaded (the live list re-sorts by name). */
  const [ids, setIds] = useState<(string | undefined)[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!profiles || loaded) return;
    setNames([profiles[0]?.name ?? '', profiles[1]?.name ?? '']);
    setIds([profiles[0]?.id, profiles[1]?.id]);
    setLoaded(true);
  }, [profiles, loaded]);

  async function save() {
    if (!names[0].trim() || !names[1].trim()) {
      setError(true);
      return;
    }
    const next = [...ids];
    for (let i = 0; i < 2; i++) {
      const existing = profiles?.find((p) => p.id === ids[i]);
      if (!existing || existing.name !== names[i]!.trim()) next[i] = (await saveProfile(names[i]!, existing?.id)).id;
    }
    setIds(next);
    toast(T.saved);
    onSaved?.();
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {names.map((n, i) => (
        <TextField
          key={i}
          label={fmt(T.nameLabel, { n: i + 1 })}
          placeholder={t.onboarding.namePlaceholder}
          value={n}
          autoComplete="off"
          onChange={(e) => {
            const v = e.target.value;
            setError(false);
            setNames((s) => (i === 0 ? [v, s[1]] : [s[0], v]));
          }}
        />
      ))}
      {error && <p className="text-sm font-semibold text-danger">{T.nameRequired}</p>}
      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}

/** "Wer nutzt dieses Gerät?" – picks the local profile id. */
export function DeviceProfilePicker({ onPicked }: { onPicked?: (id: string) => void }) {
  const profiles = useProfiles();
  const current = useCurrentProfile();
  if (!profiles?.length) return null;
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={T.whoUsesDevice}>
      {profiles.map((p) => (
        <Chip
          key={p.id}
          role="radio"
          aria-checked={current?.id === p.id}
          active={current?.id === p.id}
          className="min-h-11 px-4 text-base"
          onClick={() => {
            void setLocal('profileId', p.id).then(() => onPicked?.(p.id));
          }}
        >
          {current?.id !== p.id && <UserRound size={16} aria-hidden />}
          {p.name}
        </Chip>
      ))}
    </div>
  );
}
