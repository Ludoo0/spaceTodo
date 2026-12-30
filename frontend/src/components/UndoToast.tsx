import { useT } from "@/i18n";
import { undoDelete, useDeleteStatus } from "@/lib/undoDelete";

/** Offers to undo the latest deletions for a few seconds. */
export default function UndoToast() {
  const t = useT();
  const status = useDeleteStatus();

  return (
    <div className="toast-area" role="status">
      {status.type === "undoable" && (
        <div className="toast">
          <span>{t.undo.deleted(status.count)}</span>
          <button type="button" className="link-btn" onClick={undoDelete}>
            {t.undo.undo}
          </button>
        </div>
      )}
      {status.type === "failed" && <div className="toast">{t.undo.failed}</div>}
    </div>
  );
}
