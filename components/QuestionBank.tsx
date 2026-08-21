import React, { useEffect, useMemo, useState } from 'react';
import { X, FileText, Image as ImageIcon, Loader2, WifiOff } from 'lucide-react';
import { Question, fetchQuestions } from '../services/backend';

/**
 * Question bank. Files live in the teacher's Drive; this only lists and frames
 * them. If the network is down the panel says so plainly rather than hanging,
 * because the game itself works offline and students should not think it broke.
 */
export const QuestionBank: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [items, setItems] = useState<Question[] | null>(null);
  const [open, setOpen] = useState<Question | null>(null);
  const [category, setCategory] = useState('ALL');

  useEffect(() => {
    let live = true;
    fetchQuestions().then(q => { if (live) setItems(q); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (open) setOpen(null); else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const categories = useMemo(() => {
    if (!items) return [];
    return ['ALL', ...Array.from(new Set(items.map(i => i.category)))];
  }, [items]);

  const shown = useMemo(
    () => (items ?? []).filter(i => category === 'ALL' || i.category === category),
    [items, category]
  );

  return (
    <div className="fixed inset-0 z-[200] bg-black/92 flex items-center justify-center p-3 md:p-8"
      role="dialog" aria-modal="true" aria-label="Bank soalan">
      <div className="bench-panel w-full max-w-4xl max-h-full flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div>
            <div className="label-engraved !text-[9px]">Bank soalan</div>
            <div className="display-xl text-xl text-brass-2">Question Bank</div>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="machined bg-rail hover:bg-rail-2 p-2 rounded-sm">
            <X size={16} />
          </button>
        </div>

        {categories.length > 2 && (
          <div className="flex gap-1 px-4 pt-3 flex-wrap shrink-0">
            {categories.map(c => (
              <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c}
                className={`px-3 py-1 text-[11px] machined ${
                  category === c ? 'bg-brass text-white' : 'bg-rail text-etch hover:bg-rail-2'}`}>
                {c}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 min-h-[220px]">
          {items === null && (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-engrave">
              <Loader2 className="animate-spin" size={22} />
              <span className="label-engraved !text-[9px]">Memuatkan / loading</span>
            </div>
          )}

          {items !== null && shown.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-engrave text-center">
              <WifiOff size={22} />
              <p className="text-[12px] max-w-xs">
                Tiada soalan buat masa ini, atau tiada sambungan internet.<br />
                <span className="text-engrave">No questions yet, or no internet connection.</span>
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {shown.map(q => {
              const pdf = /pdf/i.test(q.type);
              return (
                <button key={q.id} onClick={() => setOpen(q)}
                  className="machined bg-rail hover:bg-rail-2 text-left p-3 flex gap-3 items-start transition-colors">
                  <span className="shrink-0 mt-0.5 text-brass-2">
                    {pdf ? <FileText size={18} /> : <ImageIcon size={18} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] text-etch truncate">{q.title}</span>
                    <span className="label-engraved !text-[8px] block mt-1">{q.category}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-[210] bg-black/95 flex flex-col p-3 md:p-6"
          role="dialog" aria-modal="true" aria-label={open.title}>
          <div className="flex items-center justify-between mb-3 shrink-0">
            <div className="text-[13px] text-brass-2 truncate pr-3">{open.title}</div>
            <button onClick={() => setOpen(null)} aria-label="Tutup"
              className="machined bg-rail hover:bg-rail-2 p-2 rounded-sm shrink-0">
              <X size={16} />
            </button>
          </div>
          {/* Drive's preview endpoint renders both images and PDFs. */}
          <iframe src={open.url} title={open.title}
            className="flex-1 w-full bg-bench-2 border border-rail" allow="autoplay" />
        </div>
      )}
    </div>
  );
};
