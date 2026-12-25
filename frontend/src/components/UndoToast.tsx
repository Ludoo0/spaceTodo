import { undoDelete, useDeleteStatus } from "@/lib/undoDelete";

/** Offers to undo the latest deletions for a few seconds. */
export default function UndoToast() {
  const status = useDeleteStatus();

  return (
    <div className="toast-area" role="status">
      {status.type === "undoable" && (
        <div className="toast">
          <span>
            {status.count === 1
              ? "Eintrag gelöscht"
              : `${status.count} Einträge gelöscht`}
          </span>
          <button type="button" className="link-btn" onClick={undoDelete}>
            Rückgängig
          </button>
        </div>
      )}
      {status.type === "failed" && (
        <div className="toast">Löschen fehlgeschlagen</div>
      )}
    </div>
  );
}
