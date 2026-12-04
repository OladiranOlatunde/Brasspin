import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { fillCopy } from "@/components/copy/fill-copy";
import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { PlusIcon } from "@/components/icons/plus-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { blankRow, type DeliverableRow } from "./offer-draft";
import { OFFER_LIMITS } from "./offer-limits";
import { MOCK_FORMATS } from "./mock-formats";
import { validateRow } from "./offer-validation";

type DeliverableRowsProps = {
  rows: DeliverableRow[];
  todayIso: string;
  firstInputId: string;
  error?: string;
  showRowErrors: boolean;
  onChange: (rows: DeliverableRow[]) => void;
  onBlur: () => void;
};

function newRow(): DeliverableRow {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
  return blankRow(id);
}

// Each row is a format, a quantity and a due date. The UI soft cap is 5 rows; the hard cap is C-18.
export function DeliverableRows({
  rows,
  todayIso,
  firstInputId,
  error,
  showRowErrors,
  onChange,
  onBlur,
}: DeliverableRowsProps) {
  const listId = `${firstInputId}-formats`;
  const messageId = `${firstInputId}-message`;
  const update = (id: string, patch: Partial<DeliverableRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={messageId}>
      <legend className="text-label text-ink">{copy["ob.deliv.legend"]}</legend>
      <div id={messageId} aria-live="polite">
        {error ? (
          <p className="flex items-start gap-1 text-caption text-disputed">
            <span className="mt-px shrink-0">
              <AlertTriangleIcon size={16} />
            </span>
            {error}
          </p>
        ) : (
          <p className="text-caption text-ink-muted">{copy["ob.deliv.helper"]}</p>
        )}
      </div>
      <datalist id={listId}>
        {MOCK_FORMATS.map((format) => (
          <option key={format} value={format} />
        ))}
      </datalist>
      {rows.map((row, index) => {
        const rowErrors = showRowErrors ? validateRow(row, todayIso) : {};
        const prefix = `${firstInputId}-${row.id}`;
        return (
          <div key={row.id} role="group" aria-label={fillCopy(copy["ob.deliv.row"], { n: index + 1 })} className="flex flex-col gap-3 rounded-lg border border-line p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={index === 0 ? firstInputId : `${prefix}-format`} className="text-label text-ink">
                {copy["ob.deliv.format"]}
              </label>
              <Input
                id={index === 0 ? firstInputId : `${prefix}-format`}
                list={listId}
                invalid={rowErrors.format !== undefined}
                value={row.format}
                onChange={(event) => update(row.id, { format: event.target.value })}
                onBlur={onBlur}
              />
            </div>
            <div className="flex gap-3">
              <div className="flex w-24 flex-col gap-1">
                <label htmlFor={`${prefix}-quantity`} className="text-label text-ink">
                  {copy["ob.deliv.quantity"]}
                </label>
                <Input
                  id={`${prefix}-quantity`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="num"
                  invalid={rowErrors.quantity !== undefined}
                  value={Number.isInteger(row.quantity) ? String(row.quantity) : ""}
                  onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    update(row.id, { quantity: Number.isNaN(parsed) ? 0 : parsed });
                  }}
                  onBlur={onBlur}
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <label htmlFor={`${prefix}-due`} className="text-label text-ink">
                  {copy["ob.deliv.due"]}
                </label>
                <Input
                  id={`${prefix}-due`}
                  type="date"
                  className="num"
                  invalid={rowErrors.dueDate !== undefined}
                  value={row.dueDate}
                  onChange={(event) => update(row.id, { dueDate: event.target.value })}
                  onBlur={onBlur}
                />
              </div>
            </div>
            <p className="text-caption text-ink-muted">{copy["ob.deliv.due.helper"]}</p>
            {rows.length > 1 ? (
              <div>
                <Button variant="ghost" size="sm" onClick={() => onChange(rows.filter((item) => item.id !== row.id))}>
                  {copy["ob.deliv.remove"]}
                </Button>
              </div>
            ) : null}
          </div>
        );
      })}
      {rows.length < OFFER_LIMITS.UI_SOFT_DELIVERABLE_CAP ? (
        <div>
          <Button variant="secondary" onClick={() => onChange([...rows, newRow()])}>
            <PlusIcon size={16} />
            {copy["ob.deliv.add"]}
          </Button>
        </div>
      ) : null}
    </fieldset>
  );
}
