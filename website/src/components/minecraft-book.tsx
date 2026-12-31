import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { bookArtwork, bookNext, bookPrevious } from "./book-artwork";

export function MinecraftBook({ title, pages, tabs = [] }: { title: string; pages: ReactNode[]; tabs?: { label: string; page: number }[] }) {
  const [page, setPage] = useState(0);
  const current = Math.min(page, Math.max(0, pages.length - 1));
  const turn = (direction: number) => setPage(Math.max(0, Math.min(pages.length - 1, current + direction)));
  return (
    <div className="book-stage"><section className="minecraft-book" aria-label={`${title} book`} tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault(); turn(event.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      {tabs.length > 0 && <nav className="book-tabs" aria-label="Chapters">{tabs.map((t) => (
        <button key={t.label} type="button" className="book-tab" aria-current={current === t.page} onClick={() => setPage(t.page)}>{t.label}</button>))}</nav>}
      <img src={bookArtwork} alt="" className="minecraft-book-art" draggable={false} />
      <div className="minecraft-book-inner">
        <div className="flex flex-wrap items-center justify-between gap-1 font-mc text-xs sm:text-sm text-book-muted">
          <span>{title}</span>
          <span className="whitespace-nowrap" aria-live="polite">Page {current + 1} of {pages.length}</span>
        </div>
        <div key={current} className="book-page-copy">{pages[current]}</div>
        <div className="flex items-center justify-between">
          <Button variant="ghost" className="book-arrow book-arrow-previous" aria-label="Previous page" title="Previous page" disabled={current === 0} onClick={() => turn(-1)}>
            <img src={bookPrevious} alt="" draggable={false} />
          </Button>
          <span className="font-mc text-sm text-book-muted">{current + 1} / {pages.length}</span>
          <Button variant="ghost" className="book-arrow" aria-label="Next page" title="Next page" disabled={current >= pages.length - 1} onClick={() => turn(1)}>
            <img src={bookNext} alt="" draggable={false} />
          </Button>
        </div>
      </div>
    </section><div className="book-lectern" aria-hidden /></div>
  );
}