"use client";

import { useAppRouter } from "@/lib/use-app-router";
import { Spinner } from "@/components/spinner";
import { useEffect, useRef, useState } from "react";
import { reportReasons } from "@/lib/community-rules";
import { call } from "./api";

/** A quiet "⋯" menu: edit, delete and flag live here so the page stays uncluttered. */
export function ItemMenu({
  targetType,
  targetId,
  canDelete,
  canFlag,
  deleteUrl,
  onEdit,
  afterDelete,
  compact = false,
}: {
  targetType: "post" | "answer" | "comment";
  targetId: string;
  canDelete: boolean;
  canFlag: boolean;
  deleteUrl: string;
  onEdit?: () => void;
  afterDelete?: string;
  compact?: boolean;
}) {
  const router = useAppRouter();
  const [open, setOpen] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!canDelete && !canFlag && !onEdit) return null;

  async function remove() {
    setOpen(false);
    setRemoving(true);
    try {
      await call(deleteUrl, "DELETE");
      if (afterDelete) router.push(afterDelete);
      else router.refresh();
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setRemoving(false);
    }
  }

  async function flag(reason: string) {
    setOpen(false);
    setFlagging(false);
    try {
      await call("/api/community/report", "POST", { targetType, targetId, reason });
      setNote("Thanks. A moderator will take a look.");
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setFlagging(false);
          setNote(null);
        }}
        className={`rounded-md text-ink-500 hover:bg-ink-50 hover:text-ink-900 ${compact ? "px-1.5 text-sm opacity-0 group-hover:opacity-100 focus:opacity-100" : "px-2 py-1"}`}
      >
        ⋯
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-lg border border-ink-100 bg-white py-1 text-sm shadow-lg">
          {!flagging ? (
            <>
              {onEdit && (
                <MenuItem
                  onClick={() => {
                    setOpen(false);
                    onEdit();
                  }}
                >
                  Edit
                </MenuItem>
              )}
              {canDelete && <DeleteItem onConfirm={remove} />}
              {canFlag && <MenuItem onClick={() => setFlagging(true)}>Flag for a moderator</MenuItem>}
            </>
          ) : (
            <>
              <p className="px-3 py-1.5 text-xs font-semibold text-ink-500">Why should a moderator look?</p>
              {reportReasons.map((r) => (
                <MenuItem key={r} onClick={() => flag(r)}>
                  {r}
                </MenuItem>
              ))}
            </>
          )}
        </div>
      )}
      {(removing || router.pending) && (
        <p role="status" className="absolute right-0 z-20 mt-1 flex w-56 items-center gap-2 rounded-md bg-ink-900 px-3 py-2 text-xs text-white shadow-lg">
          <Spinner /> Deleting…
        </p>
      )}
      {note && (
        <p role="status" className="absolute right-0 z-20 mt-1 w-56 rounded-md bg-ink-900 px-3 py-2 text-xs text-white shadow-lg">
          {note}
          <button type="button" className="ml-2 underline" onClick={() => setNote(null)}>
            OK
          </button>
        </p>
      )}
    </div>
  );
}

function MenuItem({ children, onClick, danger = false }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={`block w-full px-3 py-1.5 text-left hover:bg-ink-50 ${danger ? "text-rose-700" : "text-ink-700"}`}>
      {children}
    </button>
  );
}

/** Two-step confirm inside the menu instead of a browser dialog. */
function DeleteItem({ onConfirm }: { onConfirm: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <MenuItem danger onClick={onConfirm}>
      Yes, delete it
    </MenuItem>
  ) : (
    <MenuItem danger onClick={() => setSure(true)}>
      Delete
    </MenuItem>
  );
}
