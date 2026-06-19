import { useEffect, useState, type ReactNode, type RefObject } from "react";

export const VIRTUAL_ROW_HEIGHT = 56;
export const FKKO_ROW_HEIGHT = 72;
const OVERSCAN = 8;

interface VisibleRange {
  start: number;
  end: number;
}

interface VirtualTableBodyProps {
  rowCount: number;
  colSpan: number;
  scrollRef: RefObject<HTMLDivElement | null>;
  rowHeight?: number;
  children: (start: number, end: number) => ReactNode;
}

/** Виртуальный tbody — только видимые строки, без постраничного вывода. */
export function VirtualTableBody({
  rowCount,
  colSpan,
  scrollRef,
  rowHeight = FKKO_ROW_HEIGHT,
  children,
}: VirtualTableBodyProps) {
  const [range, setRange] = useState<VisibleRange>({ start: 0, end: 30 });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let frame = 0;

    const measure = () => {
      const viewport = el.clientHeight || 400;
      const scrollTop = el.scrollTop;
      const start = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN);
      const visible = Math.ceil(viewport / rowHeight) + OVERSCAN * 2;
      const end = Math.min(rowCount, start + visible);
      setRange((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    measure();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
    };
  }, [rowCount, rowHeight, scrollRef]);

  const padTop = range.start * rowHeight;
  const padBottom = Math.max(0, (rowCount - range.end) * rowHeight);

  return (
    <tbody>
      {padTop > 0 && (
        <tr aria-hidden="true">
          <td colSpan={colSpan} style={{ height: padTop, padding: 0, border: "none", lineHeight: 0 }} />
        </tr>
      )}
      {children(range.start, range.end)}
      {padBottom > 0 && (
        <tr aria-hidden="true">
          <td colSpan={colSpan} style={{ height: padBottom, padding: 0, border: "none", lineHeight: 0 }} />
        </tr>
      )}
    </tbody>
  );
}
