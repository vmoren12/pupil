/** Icones de Material Symbols (Outlined, pes 300, grau 0, mida òptica 24), incloses a l'app. */
const files = import.meta.glob<string>('./icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const paths = new Map(
  Object.entries(files).map(([file, svg]) => [
    file.replace(/^.*\/|\.svg$/g, ''),
    / d="([^"]+)"/.exec(svg)?.[1] ?? '',
  ]),
);

export type IconName =
  | 'account_tree'
  | 'add'
  | 'add_comment'
  | 'adjust'
  | 'arrow_back'
  | 'arrow_downward'
  | 'arrow_forward'
  | 'arrow_upward'
  | 'bar_chart'
  | 'block'
  | 'calendar_month'
  | 'chat'
  | 'check'
  | 'check_circle'
  | 'checklist'
  | 'close'
  | 'compare_arrows'
  | 'content_copy'
  | 'contrast'
  | 'conversion_path'
  | 'cycle'
  | 'dark_mode'
  | 'delete'
  | 'description'
  | 'download'
  | 'edit'
  | 'edit_note'
  | 'error'
  | 'expand_more'
  | 'filter_alt'
  | 'flag'
  | 'folder_open'
  | 'grid_on'
  | 'group'
  | 'groups'
  | 'handshake'
  | 'help'
  | 'history'
  | 'home'
  | 'image'
  | 'label'
  | 'library_books'
  | 'light_mode'
  | 'linear_scale'
  | 'lock'
  | 'lock_open'
  | 'menu_book'
  | 'monitoring'
  | 'more_horiz'
  | 'notifications_active'
  | 'pause'
  | 'person'
  | 'play_arrow'
  | 'play_circle'
  | 'print'
  | 'remove'
  | 'restore_from_trash'
  | 'rule'
  | 'search'
  | 'settings'
  | 'shield'
  | 'show_chart'
  | 'stop_circle'
  | 'swap_horiz'
  | 'table'
  | 'timelapse'
  | 'timeline'
  | 'timer'
  | 'touch_app'
  | 'track_changes'
  | 'tune'
  | 'undo'
  | 'upload'
  | 'vibration'
  | 'view_timeline'
  | 'view_week'
  | 'visibility'
  | 'volume_off'
  | 'volume_up'
  | 'warning';

/** Sempre decorativa: el text o l'etiqueta accessible els posa qui la fa servir. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 -960 960 960" aria-hidden="true" focusable="false">
      <path d={paths.get(name)} />
    </svg>
  );
}
