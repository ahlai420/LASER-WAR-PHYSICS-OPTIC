import React from 'react';
import { Play, FileText, BookOpen, Atom, Library } from 'lucide-react';
import { Difficulty, GameConfig } from '../types';
import { KillRule } from '../services/gameLogic';
import { CRITICAL_ANGLE_DEG } from '../services/optics';
import { difficultyLabels } from '../state/gameReducer';
import { CREDITS } from '../data/credits';
import { MALAYSIAN_STATES } from '../services/backend';

interface Props {
  nickname: string;
  config: GameConfig;
  killRule: KillRule;
  onNickname: (v: string) => void;
  onConfig: (v: Partial<GameConfig>) => void;
  onKillRule: (r: KillRule) => void;
  onStart: () => void;
  state: string;
  onState: (v: string) => void;
  onOpen: (t: 'STORY' | 'RULES' | 'PHYSICS') => void;
  onBank: () => void;
  error: string | null;
}

const AI_NOTE: Record<Difficulty, string> = {
  DEMO: 'Will not fire a killing shot. For demonstrating combos in front of a class.',
  EASY: 'Moves at random and fires without aiming.',
  NORMAL: 'Traces the beam, but misjudges its aim about four turns in ten.',
  HARD: 'Traces every shot, defends its own core, never fumbles the aim.'
};

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <div>
    <div className="flex items-baseline justify-between mb-1.5">
      <span className="label-engraved">{label}</span>
      {hint && <span className="readout text-[9px] text-engrave">{hint}</span>}
    </div>
    {children}
  </div>
);

export const Lobby: React.FC<Props> = ({
  nickname, config, killRule, state, onNickname, onConfig, onKillRule, onState, onStart, onOpen, onBank, error
}) => (
  <div className="w-full h-full overflow-y-auto flex items-center justify-center p-4">
    <div className="w-full max-w-lg my-auto">

      {/* the hero is the thing the whole game is about */}
      <div className="text-center mb-8">
        <div className="label-engraved mb-3">Tactical optics · 1 v 1</div>
        <h1 className="display-xl text-5xl md:text-6xl text-etch">
          LASER<span className="text-hene"> WAR</span>
        </h1>
        <div className="mt-4 flex items-center justify-center gap-3">
          <div className="h-px w-16 bg-gradient-to-r from-transparent to-brass/50" />
          <span className="readout text-[11px] text-warn">θc = {CRITICAL_ANGLE_DEG.toFixed(2)}°</span>
          <div className="h-px w-16 bg-gradient-to-l from-transparent to-brass/50" />
        </div>
        <p className="label-engraved !tracking-[0.14em] mt-2">The angle that decides everything</p>
      </div>

      <div className="bench-panel p-6 space-y-6">
        <Field label="Your Name">
          <input
            id="callsign" value={nickname} onChange={e => onNickname(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && onStart()} maxLength={16}
            aria-invalid={!!error} placeholder="OPERATOR NAME"
            className="w-full bg-bench-2 border border-rail focus:border-brass px-4 py-3 readout text-brass-2
                       text-base outline-none transition-colors placeholder:text-engrave/50"
          />
          {error && <p className="text-hene text-[11px] mt-2 readout">{error}</p>}
        </Field>

        {/*
         * Required, not optional. Usage is mapped by state, and a skippable
         * field gets skipped -- the map would stay empty. Asking the player
         * directly is also more accurate than an IP lookup, which in Malaysia
         * routes most mobile traffic through central gateways, and it means no
         * personal data is collected at all.
         */}
        <Field label="Negeri / State" hint="required">
          <select
            id="statePicker" value={state} onChange={e => onState(e.target.value)}
            aria-invalid={!!error && !state}
            className="w-full bg-bench-2 border border-rail focus:border-brass px-4 py-3 readout text-brass-2
                       text-base outline-none transition-colors"
          >
            <option value="">— Pilih negeri anda —</option>
            {MALAYSIAN_STATES.map(st => <option key={st} value={st}>{st}</option>)}
          </select>
        </Field>

        <Field label="Difficulty Level" hint={difficultyLabels[config.difficulty]}>
          <div className="grid grid-cols-2 gap-px bg-rail">
            {(['DEMO', 'EASY', 'NORMAL', 'HARD'] as Difficulty[]).map(d => (
              <button key={d} onClick={() => onConfig({ difficulty: d })} aria-pressed={config.difficulty === d}
                className={`py-2.5 transition-colors ${
                  config.difficulty === d ? 'bg-brass text-bench' : 'bg-bench-2 text-engrave hover:text-etch'
                }`}>
                <span className="label-engraved !text-[10px] !text-inherit">{difficultyLabels[d]}</span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-engrave mt-2 leading-relaxed min-h-[2.4em]">{AI_NOTE[config.difficulty]}</p>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Prisms" hint="per side">
            <select value={config.prismCount} onChange={e => onConfig({ prismCount: +e.target.value })}
              className="w-full bg-bench-2 border border-rail text-brass-2 readout px-3 py-2 outline-none focus:border-brass">
              {[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
          <Field label="Beam dumps" hint="per side">
            <select value={config.blockCount} onChange={e => onConfig({ blockCount: +e.target.value })}
              className="w-full bg-bench-2 border border-rail text-brass-2 readout px-3 py-2 outline-none focus:border-brass">
              {[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Damage" hint={killRule === 'classroom' ? 'lesson enforced' : 'true optics'}>
          <div className="grid grid-cols-2 gap-px bg-rail">
            {([['physical', 'Physical'], ['classroom', 'Classroom']] as [KillRule, string][]).map(([r, l]) => (
              <button key={r} onClick={() => onKillRule(r)} aria-pressed={killRule === r}
                className={`py-2 transition-colors ${
                  killRule === r ? 'bg-rail-2 text-brass-2' : 'bg-bench-2 text-engrave hover:text-etch'
                }`}>
                <span className="label-engraved !text-[10px] !text-inherit">{l}</span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-engrave mt-2 leading-relaxed min-h-[2.4em]">
            {killRule === 'physical'
              ? 'Any beam that arrives with power can breach a core, including a lucky refracted one. This is what real optics does.'
              : 'Only a beam still running along a row or column can breach a core. Refraction knocks it off axis and disqualifies the shot.'}
          </p>
        </Field>

        <button onClick={onStart}
          className="w-full py-4 bg-hene/90 hover:bg-hene text-white machined flex items-center justify-center gap-2 transition-colors group">
          <Play size={18} className="group-hover:translate-x-0.5 transition-transform" />
          <span className="display-xl text-lg tracking-[0.2em]">Fight</span>
        </button>

        <div className="grid grid-cols-3 gap-px bg-rail pt-px">
          {([['STORY', 'Story Background', FileText], ['RULES', 'How to Play', BookOpen], ['PHYSICS', 'Optics Theory', Atom]] as const).map(
            ([k, l, Icon]) => (
              <button key={k} onClick={() => onOpen(k)}
                className="bg-bench-2 hover:bg-rail py-3 flex flex-col items-center gap-1.5 text-engrave hover:text-brass-2 transition-colors">
                <Icon size={14} /><span className="label-engraved !text-[9px] !text-inherit">{l}</span>
              </button>
            )
          )}
        </div>

        <button onClick={onBank}
          className="w-full mt-2 py-3 machined bg-rail hover:bg-rail-2 flex items-center justify-center gap-2 transition-colors">
          <Library size={15} className="text-brass-2" />
          <span className="label-engraved !text-[10px] !text-brass-2">Bank Soalan / Question Bank</span>
        </button>
      </div>

      <div className="text-center mt-6 space-y-1">
        <div className="label-engraved !text-[9px]">{CREDITS.role}</div>
        <div className="readout text-[11px] text-etch">{CREDITS.author}</div>
        <div className="label-engraved !text-[8px] !tracking-[0.16em]">{CREDITS.year}</div>
      </div>
    </div>
  </div>
);
