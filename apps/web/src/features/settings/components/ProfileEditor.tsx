import { useEffect, useState } from 'react';
import { Trash2, UserRound } from 'lucide-react';
import type { Profile } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { Button, Chip, ConfirmDialog, IconButton, Section, TextField, toast } from '../../../ui';
import { deleteProfile, sameProfileName, saveProfile, setLocal, splitProfiles, useCurrentProfile, useProfiles } from '../../../services/settings';

const T = t.settings.profile;

/** Edit the two shared profile names (creates them if missing). */
export function ProfileNames({ onSaved, submitLabel = t.common.save }: { onSaved?: () => void; submitLabel?: string }) {
  const all = useProfiles();
  const current = useCurrentProfile();
  const profiles = all && splitProfiles(all, current?.id).main;
  const [names, setNames] = useState<[string, string]>(['', '']);
  /** Profile ids captured when the form loaded (the live list re-sorts by name). */
  const [ids, setIds] = useState<(string | undefined)[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profiles || loaded) return;
    setNames([profiles[0]?.name ?? '', profiles[1]?.name ?? '']);
    setIds([profiles[0]?.id, profiles[1]?.id]);
    setLoaded(true);
  }, [profiles, loaded]);

  async function save() {
    if (busy) return; // a double tap must not create the profiles twice (U2)
    if (!names[0].trim() || !names[1].trim()) {
      setError(T.nameRequired);
      return;
    }
    if (sameProfileName(names[0], names[1])) {
      setError(T.nameDuplicate);
      return;
    }
    setBusy(true);
    try {
      const next = [...ids];
      for (let i = 0; i < 2; i++) {
        const existing = profiles?.find((p) => p.id === ids[i]);
        if (!existing || existing.name !== names[i]!.trim()) next[i] = (await saveProfile(names[i]!, existing?.id)).id;
      }
      setIds(next);
      toast(T.saved);
      onSaved?.();
    } finally {
      setBusy(false);
    }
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
            setError(undefined);
            setNames((s) => (i === 0 ? [v, s[1]] : [s[0], v]));
          }}
        />
      ))}
      {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      <Button type="submit" once disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}

/** "Wer nutzt dieses Gerät?" – picks the local profile id. */
export function DeviceProfilePicker({ onPicked, confirmChange }: { onPicked?: (id: string) => void; confirmChange?: boolean }) {
  const profiles = useProfiles();
  const current = useCurrentProfile();
  /** Asked before switching away from an existing profile (settings, not the first start). */
  const [asking, setAsking] = useState<Profile>();
  if (!profiles?.length) return null;
  const pick = (p: Profile) => void setLocal('profileId', p.id).then(() => onPicked?.(p.id));
  return (
    <>
    <ConfirmDialog
      open={!!asking}
      title={fmt(T.switchTitle, { name: asking?.name ?? '' })}
      text={fmt(T.switchText, { name: asking?.name ?? '' })}
      confirmLabel={T.switchConfirm}
      onConfirm={() => {
        if (!asking) return;
        const p = asking;
        pick(p);
        toast(fmt(T.switched, { name: p.name }));
      }}
      onClose={() => setAsking(undefined)}
    />
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={T.whoUsesDevice}>
      {profiles.map((p) => (
        <Chip
          key={p.id}
          role="radio"
          aria-checked={current?.id === p.id}
          active={current?.id === p.id}
          className="min-h-11 px-4 text-base"
          onClick={() => {
            if (current?.id === p.id) return;
            if (confirmChange && current) setAsking(p);
            else pick(p);
          }}
        >
          {current?.id !== p.id && <UserRound size={16} aria-hidden />}
          {p.name}
        </Chip>
      ))}
    </div>
    </>
  );
}

/**
 * Profiles beyond the two people (duplicates from a failed first sync on a
 * second device). They can be deleted; the profile of this device cannot.
 */
export function ExtraProfiles() {
  const profiles = useProfiles();
  const current = useCurrentProfile();
  const [confirm, setConfirm] = useState<Profile>();
  const extra = profiles ? splitProfiles(profiles, current?.id).extra : [];
  if (extra.length === 0) return null;
  return (
    <Section title={T.extraTitle}>
      <p className="mb-3 text-muted">{T.extraIntro}</p>
      <ul className="space-y-2">
        {extra.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-card bg-surface py-2 pl-4 pr-2">
            <span className="flex-1 font-semibold">{p.name}</span>
            {current?.id !== p.id && <IconButton icon={Trash2} label={fmt(T.deleteProfile, { name: p.name })} variant="secondary" onClick={() => setConfirm(p)} />}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={!!confirm}
        title={fmt(T.deleteConfirmTitle, { name: confirm?.name ?? '' })}
        text={T.deleteConfirmText}
        confirmLabel={t.common.delete}
        danger
        onConfirm={() => {
          if (confirm) void deleteProfile(confirm.id);
        }}
        onClose={() => setConfirm(undefined)}
      />
    </Section>
  );
}
