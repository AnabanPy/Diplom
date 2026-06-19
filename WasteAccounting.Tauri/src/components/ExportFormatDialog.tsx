import { FileSpreadsheet, FileText, FileType } from "lucide-react";

import { Dialog } from "./ClassifyDialog";
import { Button } from "./ui/button";
import type { ExportFormat } from "../lib/exportReport";

interface ExportFormatDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (format: ExportFormat) => void;
}

const FORMATS: { id: ExportFormat; label: string; hint: string; icon: typeof FileSpreadsheet }[] = [
  { id: "excel", label: "Excel", hint: "Таблица .xlsx", icon: FileSpreadsheet },
  { id: "word", label: "Word", hint: "Документ .doc", icon: FileType },
  { id: "pdf", label: "PDF", hint: "Документ .pdf", icon: FileText },
];

export function ExportFormatDialog({ open, onClose, onSelect }: ExportFormatDialogProps) {
  return (
    <Dialog
      open={open}
      title="Формат экспорта"
      description="Выберите, в каком виде сохранить данные"
      onClose={onClose}
      widthClass="max-w-md"
    >
      <div className="grid gap-2">
        {FORMATS.map(({ id, label, hint, icon: Icon }) => (
          <Button
            key={id}
            variant="secondary"
            className="h-auto justify-start gap-3 px-4 py-3 text-left"
            onClick={() => {
              onSelect(id);
              onClose();
            }}
          >
            <Icon className="size-5 shrink-0 text-ref-violet" />
            <span>
              <span className="block font-semibold text-ref-heading">{label}</span>
              <span className="block text-sm font-normal text-ref-muted">{hint}</span>
            </span>
          </Button>
        ))}
      </div>
    </Dialog>
  );
}
