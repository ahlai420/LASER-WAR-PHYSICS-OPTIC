import React, { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { STORY, RULES, PHYSICS, Card } from '../data/story';
import { CREDITS } from '../data/credits';

export type BriefingTab = 'STORY' | 'RULES' | 'PHYSICS';

/*
 * Artwork is plain files in public/art. Replace a file, keep the name, and the
 * panel picks it up -- no code change needed. See public/art/README.txt.
 */
const DECKS: Record<BriefingTab, { cards: Card[]; label: string; sub: string; art: string }> = {
  STORY:   { cards: STORY,   label: 'Story Background', sub: 'How you got here',       art: '/art/story-background.jpg' },
  RULES:   { cards: RULES,   label: 'How to Play',      sub: 'How a turn works',       art: '/art/how-to-play.jpg' },
  PHYSICS: { cards: PHYSICS, label: 'Optics Theory',    sub: 'Why the glass matters',  art: '/art/optics-theory.jpg' }
};

export const Briefing: React.FC<{ tab: BriefingTab; onClose: () => void }> = ({ tab, onClose }) => {
  const [lang, setLang] = useState<'en' | 'bm'>('en');
  const [i, setI] = useState(0);
  const [deck, setDeck] = useState<BriefingTab>(tab);

  const { cards, label, sub, art } = DECKS[deck];
  const card = cards[Math.min(i, cards.length - 1)];

  useEffect(() => { setI(0); }, [deck]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI(v => Math.min(cards.length - 1, v + 1));
      if (e.key === 'ArrowLeft') setI(v => Math.max(0, v - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cards.length, onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div className="w-full max-w-2xl bench-panel flex flex-col max-h-[92vh] overflow-hidden"
        onClick={e => e.stopPropagation()}>

        <header className="flex items-stretch border-b border-white/8 shrink-0">
          {(Object.keys(DECKS) as BriefingTab[]).map(k => (
            <button key={k} onClick={() => setDeck(k)}
              className={`px-4 py-3 transition-colors border-b-2 ${
                deck === k ? 'border-brass text-brass-2 bg-white/[0.03]' : 'border-transparent text-engrave hover:text-etch'
              }`}>
              <span className="label-engraved !text-[10px] !text-inherit">{DECKS[k].label}</span>
            </button>
          ))}
          <div className="flex-1" />
          <div className="flex items-center gap-1 pr-2">
            {(['en', 'bm'] as const).map(l => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
                className={`px-2 py-1 readout text-[10px] rounded-sm transition-colors ${
                  lang === l ? 'bg-brass text-bench' : 'text-engrave hover:text-etch'
                }`}>{l.toUpperCase()}</button>
            ))}
            <button onClick={onClose} aria-label="Close" className="p-2 text-engrave hover:text-etch">
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="overflow-y-auto">
          {/* Hero plate: the commissioned artwork, with any diagram laid over it. */}
          <div className="relative aspect-[400/218] bg-bench-2 border-b border-white/8 overflow-hidden">
            <img
              src={art}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover"
              style={{ filter: 'saturate(0.92) contrast(1.04)' }}
            />
            {/* scrim so engraved type stays readable over the painting */}
            <div className="absolute inset-0 bg-gradient-to-t from-bench-2 via-bench-2/25 to-transparent" />
            <div className="absolute inset-0 ring-1 ring-inset ring-white/8" />

            {card.art && <div className="absolute inset-0">{card.art}</div>}

            {card.caption && (
              <div className="absolute bottom-2 left-3 label-engraved !text-[9px] bg-bench-2/80 px-2 py-0.5">
                {card.caption}
              </div>
            )}
          </div>

          <div className="p-6 md:p-8">
            <div className="label-engraved mb-2">{sub}</div>
            <h2 className="display-xl text-2xl md:text-3xl text-brass-2 mb-4">{card[lang].title}</h2>
            <p className="text-etch leading-relaxed text-[15px] max-w-prose">{card[lang].text}</p>
          </div>
        </div>

        <footer className="flex items-center justify-between px-4 py-3 border-t border-white/8 shrink-0 bg-bench-2/60">
          <button onClick={() => setI(v => Math.max(0, v - 1))} disabled={i === 0}
            className="machined bg-rail disabled:opacity-25 px-3 py-1.5 flex items-center gap-1 rounded-sm">
            <ChevronLeft size={13} /><span className="label-engraved !text-[9px] !text-etch">Back</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              {cards.map((_, n) => (
                <button key={n} onClick={() => setI(n)} aria-label={`Card ${n + 1}`}
                  className={`h-1 transition-all rounded-full ${n === i ? 'w-5 bg-brass-2' : 'w-1.5 bg-engrave/50 hover:bg-engrave'}`} />
              ))}
            </div>
            <span className="readout text-[10px] text-engrave">{i + 1}/{cards.length}</span>
          </div>

          <button onClick={() => setI(v => Math.min(cards.length - 1, v + 1))} disabled={i === cards.length - 1}
            className="machined bg-rail disabled:opacity-25 px-3 py-1.5 flex items-center gap-1 rounded-sm">
            <span className="label-engraved !text-[9px] !text-etch">Next</span><ChevronRight size={13} />
          </button>
        </footer>

        <div className="px-4 py-2 border-t border-white/5 label-engraved !text-[8px] text-center shrink-0">
          Created by {CREDITS.author}
        </div>
      </div>
    </div>
  );
};
