import { useEffect, useId, useRef, useState } from 'react';
import { newId } from '../../domain/id';
import { createCode } from '../../domain/protocol';
import type { BehaviorCode, CodeGroup, Id, Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { dismissToast, showToast } from '../../state/ui';
import { Button, IconButton, Switch, TextField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { CodeTile, Section } from '../../ui/layout';
import { Menu, type MenuItem } from '../../ui/Menu';
import { KIND_ICONS } from '../../ui/names';
import { CodeFields } from './CodeFields';

export const codeHeaderId = (id: Id) => `codi-${id}`;
export type UpdateProtocol = (change: (p: Protocol) => Partial<Protocol>) => void;

function CodeRow({
  code,
  index,
  protocol,
  open,
  onToggle,
  onChange,
  onRemove,
}: {
  code: BehaviorCode;
  index: number;
  protocol: Protocol;
  open: boolean;
  onToggle: () => void;
  onChange: UpdateProtocol;
  onRemove: () => void;
}) {
  const label = code.name || t('code.unnamed');
  const move = (delta: number) => () => {
    onChange((p) => ({ codes: p.codes.toSpliced(index, 1).toSpliced(index + delta, 0, code) }));
  };
  const actions: MenuItem[] = [];
  if (index > 0) actions.push({ icon: 'arrow_upward', label: t('code.up'), run: move(-1) });
  if (index < protocol.codes.length - 1)
    actions.push({ icon: 'arrow_downward', label: t('code.down'), run: move(1) });
  actions.push({ icon: 'delete', danger: true, label: t('code.delete'), run: onRemove });
  return (
    <li data-open={open}>
      <div className="code-row">
        <button
          type="button"
          id={codeHeaderId(code.id)}
          className="code-header"
          aria-expanded={open}
          onClick={onToggle}
        >
          <CodeTile code={code} />
          <span className="code-name">{label}</span>
          <span className="code-meta">
            <Icon name={KIND_ICONS[code.kind]} />
            {t(`code.kind.${code.kind}`)}
            {code.shortcut && <kbd title={t('code.shortcut')}>{code.shortcut.toUpperCase()}</kbd>}
          </span>
          <Icon name="expand_more" />
        </button>
        <Menu label={t('code.actions', { name: label })} items={actions} />
      </div>
      {open && (
        <CodeFields
          code={code}
          protocol={protocol}
          onChange={(patch) => {
            onChange((p) => ({
              codes: p.codes.map((c) => (c.id === code.id ? { ...c, ...patch } : c)),
            }));
          }}
        />
      )}
    </li>
  );
}

function GroupsSection({ groups, onChange }: { groups: CodeGroup[]; onChange: UpdateProtocol }) {
  const patch = (id: Id, change: Partial<CodeGroup>) => {
    onChange((p) => ({ groups: p.groups.map((g) => (g.id === id ? { ...g, ...change } : g)) }));
  };
  const add = () => {
    const fresh: CodeGroup = { id: newId(), name: '', exclusive: true, exhaustive: false };
    onChange((p) => ({ groups: [...p.groups, fresh] }));
  };
  const hintId = useId();
  const undoToast = useRef(0);
  // «Desfer» actua sobre aquest esborrany: fora de la pantalla ja no tindria efecte segur.
  useEffect(
    () => () => {
      dismissToast(undoToast.current);
    },
    [],
  );
  /** Els codis que hi havia al grup en tornen a formar part en desfer, si no s'han mogut a un altre. */
  const remove = (group: CodeGroup) => {
    const index = groups.findIndex((g) => g.id === group.id);
    let members: Id[] = [];
    onChange((p) => {
      members = p.codes.filter((c) => c.groupId === group.id).map((c) => c.id);
      return {
        groups: p.groups.filter((g) => g.id !== group.id),
        codes: p.codes.map((c) => (c.groupId === group.id ? { ...c, groupId: null } : c)),
      };
    });
    undoToast.current = showToast(
      t('groups.deleted', { name: group.name || t('groups.unnamed') }),
      {
        label: t('common.undo'),
        run: () => {
          onChange((p) => ({
            groups: p.groups.toSpliced(index, 0, group),
            codes: p.codes.map((c) =>
              members.includes(c.id) && c.groupId === null ? { ...c, groupId: group.id } : c,
            ),
          }));
        },
      },
    );
  };
  return (
    <Section
      title={t('groups.title')}
      icon="label"
      actions={
        <Button icon="add" onClick={add}>
          {t('groups.add')}
        </Button>
      }
    >
      <div className="group-intro">
        <p className="muted">{t('groups.text')}</p>
        <ul className="group-hints">
          <li>
            <b>{t('groups.exclusive')}:</b>{' '}
            <span id={`${hintId}-a`}>{t('groups.exclusive.hint')}</span>
          </li>
          <li>
            <b>{t('groups.exhaustive')}:</b>{' '}
            <span id={`${hintId}-b`}>{t('groups.exhaustive.hint')}</span>
          </li>
        </ul>
      </div>
      {groups.length > 0 && (
        <ul className="edit-list">
          {groups.map((g) => (
            <li key={g.id} className="edit-row group-row">
              <div className="row">
                <TextField
                  label={t('groups.name')}
                  value={g.name}
                  onChange={(name) => {
                    patch(g.id, { name });
                  }}
                />
                <div className="group-controls">
                  <div className="group-switches">
                    <Switch
                      label={t('groups.exclusive')}
                      describedBy={`${hintId}-a`}
                      checked={g.exclusive}
                      onChange={(exclusive) => {
                        patch(g.id, { exclusive, exhaustive: exclusive && g.exhaustive });
                      }}
                    />
                    {/* Sempre visible; sense «Només una alhora» no té sentit i ho diu si es toca. */}
                    <Switch
                      label={t('groups.exhaustive')}
                      describedBy={`${hintId}-b`}
                      checked={g.exclusive && g.exhaustive}
                      onChange={(exhaustive) => {
                        patch(g.id, { exhaustive });
                      }}
                      onBlocked={
                        g.exclusive
                          ? undefined
                          : () => {
                              showToast(t('groups.exhaustive.locked'));
                            }
                      }
                    />
                  </div>
                  <IconButton
                    icon="delete"
                    label={t('common.remove', { name: g.name || t('groups.unnamed') })}
                    onClick={() => {
                      remove(g);
                    }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function CodesSection({
  protocol,
  openId,
  onOpen,
  onChange,
  onRemove,
}: {
  protocol: Protocol;
  openId: Id | null;
  onOpen: (id: Id | null) => void;
  onChange: UpdateProtocol;
  onRemove: (code: BehaviorCode) => void;
}) {
  const [name, setName] = useState('');
  const add = () => {
    if (!name.trim()) return;
    onChange((p) => ({ codes: [...p.codes, createCode(name, p.codes, p.method.id)] }));
    setName('');
  };
  return (
    <>
      <Section title={t('protocol.section.codes')} icon="checklist" flush>
        {protocol.codes.length > 0 && (
          <ul className="codes">
            {protocol.codes.map((code, i) => (
              <CodeRow
                key={code.id}
                code={code}
                index={i}
                protocol={protocol}
                open={code.id === openId}
                onToggle={() => {
                  onOpen(code.id === openId ? null : code.id);
                }}
                onChange={onChange}
                onRemove={() => {
                  onRemove(code);
                }}
              />
            ))}
          </ul>
        )}
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <TextField
            label={t('code.new')}
            hint={t('code.new.hint')}
            value={name}
            onChange={setName}
          />
          <Button type="submit" icon="add">
            {t('code.add')}
          </Button>
        </form>
      </Section>
      <GroupsSection groups={protocol.groups} onChange={onChange} />
    </>
  );
}
