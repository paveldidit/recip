import { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus } from 'lucide-react';
import { t } from '../../../i18n';
import { Badge, Button, IconButton, Section, Sheet, TextField, iconByName, toast } from '../../../ui';
import { saveCuisine, useCuisines, type CuisineSetting } from '../../../services/settings';

const T = t.settings.cuisines;

function slugify(label: string): string {
  return label
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function LabelSheet({ title, initial, onSave, onClose }: { title: string; initial: string; onSave: (label: string) => Promise<void>; onClose: () => void }) {
  const [label, setLabel] = useState(initial);
  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      footer={
        <Button
          block
          disabled={!label.trim()}
          onClick={() =>
            void onSave(label.trim()).then(() => {
              toast(T.saved);
              onClose();
            })
          }
        >
          {t.common.save}
        </Button>
      }
    >
      <TextField label={T.newLabel} value={label} onChange={(e) => setLabel(e.target.value)} autoFocus />
    </Sheet>
  );
}

export default function CuisinesSection() {
  const list = useCuisines(true);
  const [editing, setEditing] = useState<CuisineSetting>();
  const [adding, setAdding] = useState(false);

  async function add(label: string) {
    const base = slugify(label) || 'cuisine';
    const ids = new Set((list ?? []).map((c) => c.id));
    let id = base;
    for (let i = 2; ids.has(id); i++) id = `${base}-${i}`;
    await saveCuisine({ id, label });
  }

  return (
    <>
      <Section>
        <p className="text-muted">{T.intro}</p>
      </Section>
      <Section>
        <ul className="divide-y divide-divider">
          {(list ?? []).map((c) => {
            const Icon = iconByName(c.icon);
            return (
              <li key={c.id} className="flex min-h-14 items-center gap-3 py-1">
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
                  <Icon size={20} aria-hidden />
                </span>
                <span className={c.hidden ? 'flex-1 text-muted line-through' : 'flex-1 font-semibold'}>{c.label}</span>
                {c.hidden && <Badge tone="neutral">{T.hidden}</Badge>}
                <IconButton icon={Pencil} label={`${T.rename}: ${c.label}`} onClick={() => setEditing(c)} />
                <IconButton
                  icon={c.hidden ? Eye : EyeOff}
                  label={`${c.hidden ? T.show : T.hide}: ${c.label}`}
                  onClick={() => void saveCuisine({ id: c.id, label: c.label, hidden: !c.hidden })}
                />
              </li>
            );
          })}
        </ul>
        <Button variant="secondary" icon={Plus} className="mt-3" onClick={() => setAdding(true)}>
          {T.add}
        </Button>
      </Section>
      {editing && (
        <LabelSheet
          title={T.rename}
          initial={editing.label}
          onSave={(label) => saveCuisine({ id: editing.id, label, ...(editing.hidden ? { hidden: true } : {}) })}
          onClose={() => setEditing(undefined)}
        />
      )}
      {adding && <LabelSheet title={T.add} initial="" onSave={add} onClose={() => setAdding(false)} />}
    </>
  );
}
