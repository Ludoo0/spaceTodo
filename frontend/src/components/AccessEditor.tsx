import { useId } from "react";
import { useT } from "@/i18n";
import type { AccessRights, McpAccess, Space } from "@/types";

const MODES: McpAccess["mode"][] = ["all", "selected"];
const NO_RIGHTS: AccessRights = { read: false, write: false };

/** Writing needs reading, so each switch takes the other one along. */
function toggle(
  rights: AccessRights,
  right: keyof AccessRights,
  on: boolean,
): AccessRights {
  if (right === "read") return { read: on, write: on && rights.write };
  return { read: rights.read || on, write: on };
}

/** Which spaces an AI assistant may read and change. */
export default function AccessEditor({
  access,
  spaces,
  canWrite,
  disabled = false,
  onChange,
}: {
  access: McpAccess;
  spaces: Space[];
  /** false: the assistant is signed in read-only */
  canWrite: boolean;
  disabled?: boolean;
  onChange: (access: McpAccess) => void;
}) {
  const t = useT();
  const id = useId();

  function setSpace(spaceId: string, rights: AccessRights) {
    onChange({
      ...access,
      spaces: [
        ...access.spaces.filter((s) => s.id !== spaceId),
        { id: spaceId, ...rights },
      ],
    });
  }

  const rows = [
    {
      key: "inbox",
      name: t.kinds.inbox,
      color: null,
      rights: access.inbox,
      save: (inbox: AccessRights) => onChange({ ...access, inbox }),
    },
    ...spaces.map((space) => ({
      key: space.id,
      name: space.name,
      color: space.color,
      rights: access.spaces.find((s) => s.id === space.id) ?? NO_RIGHTS,
      save: (rights: AccessRights) => setSpace(space.id, rights),
    })),
  ];
  const nothing = rows.every((row) => !row.rights.read);

  return (
    <div className="access-editor">
      <fieldset className="connect-scopes" disabled={disabled}>
        <legend>{t.access.legend}</legend>
        {MODES.map((mode) => (
          <label key={mode}>
            <input
              type="radio"
              name={`${id}-mode`}
              checked={access.mode === mode}
              onChange={() => onChange({ ...access, mode })}
            />
            {t.access.modes[mode]}
          </label>
        ))}
      </fieldset>

      {access.mode === "selected" && (
        <>
          <ul className="access-list">
            <li className="access-row access-head" aria-hidden="true">
              <span />
              <span>{t.access.read}</span>
              <span>{t.access.write}</span>
            </li>
            {rows.map((row) => (
              <li key={row.key} className="access-row">
                <span className="access-name">
                  <span
                    className="access-dot"
                    style={row.color ? { background: row.color } : undefined}
                  />
                  {row.name}
                </span>
                {(["read", "write"] as const).map((right) => {
                  const on =
                    row.rights[right] && (right === "read" || canWrite);
                  return (
                    <label key={right} className="access-switch">
                      <input
                        type="checkbox"
                        role="switch"
                        aria-checked={on}
                        aria-label={t.access.switchLabel(row.name, right)}
                        checked={on}
                        disabled={disabled || (right === "write" && !canWrite)}
                        onChange={(e) =>
                          row.save(toggle(row.rights, right, e.target.checked))
                        }
                      />
                    </label>
                  );
                })}
              </li>
            ))}
          </ul>
          <p className="access-note" aria-live="polite">
            {nothing ? t.access.nothing : t.access.newSpaces}
          </p>
        </>
      )}
    </div>
  );
}
