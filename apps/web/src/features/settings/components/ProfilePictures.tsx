import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import type { Profile } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { Avatar, Button, Sheet, toast } from '../../../ui';
import { CropTool, type CropToolHandle, type PickedImage } from '../../../ui/CropTool';
import { removeProfileImage, setProfileImage, useProfileImage } from '../../../services/profile-images';
import { splitProfiles, useCurrentProfile, useProfiles } from '../../../services/settings';

const T = t.settings.profile;

/**
 * Profile pictures for both people (decision 172). Only on this phone: each phone may have its own
 * pictures, nothing is synced or backed up. Picked from the gallery or the camera, cut out square.
 */
export function ProfilePictures() {
  const all = useProfiles();
  const current = useCurrentProfile();
  const profiles = all ? splitProfiles(all, current?.id).main : [];
  const [editing, setEditing] = useState<{ profile: Profile; image: PickedImage }>();

  if (profiles.length === 0) return null;
  return (
    <>
      <p className="mb-3 text-muted">{T.picturesHint}</p>
      <ul className="space-y-2">
        {profiles.map((p) => (
          <PictureRow key={p.id} profile={p} onPicked={(file) => setEditing({ profile: p, image: { id: p.id, file, url: URL.createObjectURL(file) } })} />
        ))}
      </ul>
      {editing && <CropSheet key={editing.image.url} profile={editing.profile} image={editing.image} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function PictureRow({ profile, onPicked }: { profile: Profile; onPicked: (file: File) => void }) {
  const hasImage = !!useProfileImage(profile.id);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) onPicked(f);
  };
  return (
    <li className="rounded-card bg-surface p-3" data-testid={`profile-picture-${profile.id}`}>
      <div className="flex items-center gap-3">
        <Avatar profileId={profile.id} size={56} />
        <span className="min-w-0 flex-1 font-semibold break-words">{profile.name}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={ImagePlus} aria-label={fmt(T.pictureChooseFor, { name: profile.name })} onClick={() => gallery.current?.click()}>
          {T.pictureChoose}
        </Button>
        <Button variant="secondary" size="sm" icon={Camera} aria-label={fmt(T.pictureCameraFor, { name: profile.name })} onClick={() => camera.current?.click()}>
          {T.pictureCamera}
        </Button>
        {hasImage && (
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            aria-label={fmt(T.pictureRemoveFor, { name: profile.name })}
            onClick={() => void removeProfileImage(profile.id).then(() => toast(T.pictureRemoved))}
          >
            {T.pictureRemove}
          </Button>
        )}
      </div>
      <input ref={gallery} type="file" accept="image/*" hidden data-testid={`profile-picture-file-${profile.id}`} onChange={onFile} />
      {/* front camera: a picture of oneself */}
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={onFile} />
    </li>
  );
}

function CropSheet({ profile, image, onClose }: { profile: Profile; image: PickedImage; onClose: () => void }) {
  const crop = useRef<CropToolHandle>(null);
  const [cut, setCut] = useState<Blob>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(image.url), [image.url]);

  async function save() {
    setBusy(true);
    setFailed(false);
    try {
      const blob = (await crop.current?.applyPending()) ?? cut ?? image.file;
      await setProfileImage(profile.id, blob);
      toast(T.pictureSaved);
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={fmt(T.pictureSheetTitle, { name: profile.name })}
      footer={
        <div className="flex flex-col gap-2 pb-1">
          {failed && (
            <p role="alert" className="text-sm text-danger">
              {T.pictureFailed}
            </p>
          )}
          <Button block disabled={busy} onClick={() => void save()}>
            {T.pictureSave}
          </Button>
        </div>
      }
    >
      <CropTool
        ref={crop}
        images={[image]}
        value={cut}
        onChange={(b) => setCut(b)}
        ratio={1}
        frameOnly
        labels={{ cropTitle: T.pictureCropTitle, cropHint: T.pictureCropHint, cropArea: T.pictureCropArea }}
      />
    </Sheet>
  );
}
