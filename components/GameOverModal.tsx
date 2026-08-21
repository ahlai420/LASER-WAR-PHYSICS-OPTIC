import React, { useState } from 'react';
import { Copy, Check, Download, Home, RotateCcw } from 'lucide-react';
import { Owner, GameConfig } from '../types';
import { KillRule, ShotResult, isAxisAligned } from '../services/gameLogic';
import { difficultyLabels } from '../state/gameReducer';
import { CREDITS } from '../data/credits';

interface Props {
  winner: Owner; nickname: string; seconds: number; rounds: number; score: number;
  config: GameConfig; killRule: KillRule; finalShot: ShotResult | null;
  onMenu: () => void; onRetry: () => void;
}

const FIELDS = ['Date', 'Time', 'Player', 'Difficulty', 'Lethality', 'Winner',
  'Duration(s)', 'Rounds', 'Prisms', 'BeamDumps', 'TIR', 'Refractions', 'Power(%)', 'Score'];

export const GameOverModal: React.FC<Props> = ({
  winner, nickname, seconds, rounds, score, config, killRule, finalShot, onMenu, onRetry
}) => {
  const [copied, setCopied] = useState(false);
  const won = winner === Owner.PLAYER;

  const values = [
    new Date().toLocaleDateString(), new Date().toLocaleTimeString(),
    nickname, config.difficulty, killRule, won ? 'PLAYER' : 'AI',
    String(seconds), String(rounds), String(config.prismCount), String(config.blockCount),
    String(finalShot?.tirCount ?? 0), String(finalShot?.refractCount ?? 0),
    finalShot ? (finalShot.intensity * 100).toFixed(1) : '', String(won ? score : 0)
  ];

  const copy = async () => {
    const row = values.join('\t');
    try {
      await navigator.clipboard.writeText(row);
      setCopied(true);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = row; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); setCopied(true); } catch { /* nothing left to try */ }
      document.body.removeChild(ta);
    }
    setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const csv = `${FIELDS.join(',')}\n${values.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `LaserWar_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const stats: [string, string][] = [
    ['Duration', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`],
    ['Rounds', String(rounds)],
    ['Core', difficultyLabels[config.difficulty]],
    ['Score', String(won ? score : 0)]
  ];

  const shot: [string, string][] = finalShot ? [
    ['Reflections', String(finalShot.tirCount)],
    ['Refractions', String(finalShot.refractCount)],
    ['Power on arrival', `${(finalShot.intensity * 100).toFixed(1)}%`],
    ['Final path', isAxisAligned(finalShot.direction, 1e-4) ? 'On axis' : 'Deviated']
  ] : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog" aria-modal="true">
      <div className="w-full max-w-xl bench-panel overflow-y-auto max-h-[92vh]">
        <div className="px-6 pt-6 pb-4 border-b border-white/8">
          <div className="label-engraved">Result</div>
          <h1 className={`display-xl text-5xl md:text-6xl mt-1 ${won ? 'text-ally' : 'text-foe'}`}>
            {won ? 'YOU WIN' : 'YOU LOST'}
          </h1>
          <p className="text-[12px] text-engrave mt-1">
            {won ? 'Their generator is down. Yours held.' : 'Your generator is down.'}
          </p>

          {/*
           * The combo is the thing being taught -- chaining total internal
           * reflections. Burying it in the stats grid wasted it, so a winning
           * shot that carried reflections gets its own announcement.
           */}
          {won && (finalShot?.tirCount ?? 0) > 0 && (
            <div className="mt-4 flex justify-center">
              <div
                className={`combo-stamp inline-flex flex-col items-center px-6 py-3 border-2 ${
                  (finalShot?.tirCount ?? 0) >= 3
                    ? 'border-brass-2 bg-brass/15'
                    : 'border-ally/70 bg-ally/10'
                }`}
              >
                <span className="display-xl text-2xl md:text-3xl text-brass-2 leading-none">
                  {(finalShot?.tirCount ?? 0) >= 3
                    ? `SUPER COMBO ×${finalShot?.tirCount}`
                    : `COMBO ×${finalShot?.tirCount}`}
                </span>
                <span className="label-engraved !text-[9px] mt-1.5">
                  {finalShot?.tirCount} total internal reflection{(finalShot?.tirCount ?? 0) > 1 ? 's' : ''}
                  {(finalShot?.tirCount ?? 0) >= 3 ? ' · score doubled' : ''}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-rail">
          {stats.map(([k, v]) => (
            <div key={k} className="bg-bench-2 px-4 py-3">
              <div className="label-engraved !text-[8px]">{k}</div>
              <div className="readout text-lg text-brass-2 mt-0.5">{v}</div>
            </div>
          ))}
        </div>

        {shot.length > 0 && (
          <div className="px-6 py-4 border-t border-white/8">
            <div className="label-engraved mb-2">Final shot</div>
            <dl className="space-y-1.5">
              {shot.map(([k, v]) => (
                <div key={k} className="flex justify-between items-baseline gap-4">
                  <dt className="text-[12px] text-engrave">{k}</dt>
                  <div className="flex-1 border-b border-dotted border-rail-2 translate-y-[-3px]" />
                  <dd className="readout text-[12px] text-etch">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="px-6 py-4 flex flex-wrap gap-2 border-t border-white/8">
          <button onClick={copy} className="machined bg-rail hover:bg-rail-2 px-3 py-2 flex items-center gap-1.5 rounded-sm">
            {copied ? <Check size={13} className="text-brass-2" /> : <Copy size={13} className="text-engrave" />}
            <span className="label-engraved !text-[9px]">{copied ? 'Copied' : 'Copy row'}</span>
          </button>
          <button onClick={download} className="machined bg-rail hover:bg-rail-2 px-3 py-2 flex items-center gap-1.5 rounded-sm">
            <Download size={13} className="text-engrave" />
            <span className="label-engraved !text-[9px]">Download CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-px bg-rail">
          <button onClick={onMenu} className="bg-bench-2 hover:bg-rail py-4 flex items-center justify-center gap-2 text-engrave hover:text-etch transition-colors">
            <Home size={15} /><span className="label-engraved !text-[10px] !text-inherit">Menu</span>
          </button>
          <button onClick={onRetry} className="bg-hene/85 hover:bg-hene py-4 flex items-center justify-center gap-2 text-white transition-colors">
            <RotateCcw size={15} /><span className="label-engraved !text-[10px] !text-white">Run it again</span>
          </button>
        </div>

        <div className="px-4 py-2 label-engraved !text-[8px] text-center border-t border-white/5">
          Created by {CREDITS.author} · {CREDITS.year}
        </div>
      </div>
    </div>
  );
};
