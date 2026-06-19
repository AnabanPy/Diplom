import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { Button } from "./ui/button";
import { cn } from "../lib/utils";

interface DialogProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
}

export function Dialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  widthClass = "max-w-lg",
}: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="dialog-overlay absolute inset-0 backdrop-blur-[3px]"
        aria-label="Закрыть"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
          className={cn(
          "dialog-panel relative z-10 w-full rounded-2xl border border-ref-card-border bg-ref-workspace",
          widthClass,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-ref-card-border px-5 py-4">
          <div>
            <h2 className="text-xl font-bold text-ref-heading">{title}</h2>
            {description && <p className="mt-1 text-base text-ref-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ref-muted transition hover:bg-ref-card hover:text-ref-heading"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-ref-card-border px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

const HAZARD_OPTIONS = [
  { value: 1, label: "I — чрезвычайно опасные" },
  { value: 2, label: "II — высокой опасности" },
  { value: 3, label: "III — умеренной опасности" },
  { value: 4, label: "IV — малоопасные" },
  { value: 5, label: "V — практически неопасные" },
];

function hazardLabel(hazardClass?: number | null): string {
  const opt = HAZARD_OPTIONS.find((o) => o.value === hazardClass);
  if (opt) return opt.label;
  if (hazardClass != null && hazardClass >= 1 && hazardClass <= 5) {
    return `Класс ${hazardClass}`;
  }
  return "—";
}

interface ClassifyDialogProps {
  open: boolean;
  batch: { code?: string; name?: string; fkko_code?: string; hazard_class?: number } | null;
  onClose: () => void;
  onConfirm: (hazardClass: number, note: string) => void;
}

export function ClassifyDialog({ open, batch, onClose, onConfirm }: ClassifyDialogProps) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const hazardClass = batch?.hazard_class;
  const fixedHazard =
    hazardClass != null && hazardClass >= 1 && hazardClass <= 5 ? hazardClass : null;

  useEffect(() => {
    if (!open) return;
    setNote("");
    setError("");
  }, [open, batch]);

  function handleConfirm() {
    if (fixedHazard == null) {
      setError("У партии не указан класс опасности");
      return;
    }
    if (note.trim().length < 3) {
      setError("Заключение — минимум 3 символа");
      return;
    }
    onConfirm(fixedHazard, note.trim());
  }

  return (
    <Dialog
      open={open}
      title="Классификация партии"
      description="Подтвердите класс опасности по справочнику ФККО и укажите заключение"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={handleConfirm}>Подтвердить</Button>
        </>
      }
    >
      {batch && (
        <div className="mb-4 rounded-xl bg-ref-card px-4 py-3 text-base">
          <p className="font-semibold text-ref-heading">{batch.code} — {batch.name}</p>
          <p className="mt-1 text-ref-muted">ФККО: {batch.fkko_code || "—"}</p>
        </div>
      )}
      {error && (
        <p className="alert-error mb-3 rounded-xl px-3 py-2 text-base">{error}</p>
      )}
      <div className="mb-3 space-y-1.5 text-base">
        <span className="font-medium text-ref-heading">Класс опасности</span>
        <p className="rounded-xl border border-ref-card-border bg-ref-card px-4 py-3 text-ref-heading">
          {hazardLabel(fixedHazard ?? batch?.hazard_class)}
        </p>
        <p className="text-sm text-ref-muted">Класс задаётся при регистрации по коду ФККО и не изменяется.</p>
      </div>
      <label className="block space-y-1.5 text-base">
        <span className="font-medium text-ref-heading">Заключение</span>
        <textarea
          className="input-ref min-h-[96px] resize-y py-2"
          placeholder="Опишите результаты классификации..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
    </Dialog>
  );
}

interface RejectDialogProps {
  open: boolean;
  batch: { code?: string; name?: string; fkko_code?: string } | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export function RejectDialog({ open, batch, onClose, onConfirm }: RejectDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError("");
  }, [open, batch]);

  function handleConfirm() {
    if (reason.trim().length < 3) {
      setError("Причина отклонения — минимум 3 символа");
      return;
    }
    onConfirm(reason.trim());
  }

  return (
    <Dialog
      open={open}
      title="Отклонение партии"
      description="Укажите причину отклонения"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="danger" onClick={handleConfirm}>
            Отклонить
          </Button>
        </>
      }
    >
      {batch && (
        <div className="mb-4 rounded-xl bg-ref-card px-4 py-3 text-base">
          <p className="font-semibold text-ref-heading">{batch.code} — {batch.name}</p>
          <p className="mt-1 text-ref-muted">ФККО: {batch.fkko_code || "—"}</p>
        </div>
      )}
      {error && (
        <p className="alert-error mb-3 rounded-xl px-3 py-2 text-base">{error}</p>
      )}
      <label className="block space-y-1.5 text-base">
        <span className="font-medium text-ref-heading">Причина</span>
        <textarea
          className="input-ref min-h-[96px] resize-y py-2"
          placeholder="Почему партия отклонена..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
    </Dialog>
  );
}
