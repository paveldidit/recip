import { t } from '../../../i18n';
import { Section } from '../../../ui';
import { DeviceProfilePicker, ExtraProfiles, ProfileNames } from '../components/ProfileEditor';
import { ProfilePictures } from '../components/ProfilePictures';

const T = t.settings.profile;

export default function ProfileSection() {
  return (
    <>
      <Section>
        <p className="text-muted">{T.intro}</p>
      </Section>
      <Section title={T.whoUsesDevice}>
        <DeviceProfilePicker confirmChange />
      </Section>
      <Section title={T.names}>
        <ProfileNames />
      </Section>
      <Section title={T.pictures}>
        <ProfilePictures />
      </Section>
      <ExtraProfiles />
    </>
  );
}
