import type { CaseUnit, CodeKind, MethodId, SubjectRole, Valence } from '../domain/types';
import type { IconName } from './Icon';

/** Una icona per a cada concepte, la mateixa a tota l'app. */
export const METHOD_ICONS: Record<MethodId, IconName> = {
  mixed: 'view_timeline',
  event: 'touch_app',
  duration: 'timelapse',
  momentary: 'notifications_active',
  partialInterval: 'rule',
  wholeInterval: 'view_week',
  plaCheck: 'groups',
  scan: 'grid_on',
  focalRotation: 'cycle',
  comparison: 'compare_arrows',
  abc: 'account_tree',
  abcNarrative: 'edit_note',
  rating: 'linear_scale',
};
export const UNIT_ICONS: Record<CaseUnit, IconName> = {
  student: 'person',
  group: 'group',
  class: 'groups',
};
export const KIND_ICONS: Record<CodeKind, IconName> = { point: 'adjust', state: 'timer' };
export const VALENCE_ICONS: Record<Valence, IconName> = {
  problem: 'flag',
  alternative: 'swap_horiz',
  neutral: 'remove',
};
export const ROLE_ICONS: Record<SubjectRole, IconName> = {
  focal: 'track_changes',
  comparison: 'compare_arrows',
  group: 'group',
};
