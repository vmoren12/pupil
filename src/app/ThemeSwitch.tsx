import { t } from '../i18n';
import { usePreferences } from '../state/preferences';
import { Segmented } from '../ui/controls';

export function ThemeSwitch({ iconOnly = false }: { iconOnly?: boolean }) {
  const theme = usePreferences((s) => s.theme);
  return (
    <Segmented
      label={t('settings.theme')}
      hideLabel={iconOnly}
      iconOnly={iconOnly}
      value={theme}
      onChange={(value) => {
        usePreferences.setState({ theme: value });
      }}
      options={[
        { value: 'light', label: t('settings.theme.light'), icon: 'light_mode' },
        { value: 'dark', label: t('settings.theme.dark'), icon: 'dark_mode' },
        { value: 'system', label: t('settings.theme.system'), icon: 'contrast' },
      ]}
    />
  );
}
