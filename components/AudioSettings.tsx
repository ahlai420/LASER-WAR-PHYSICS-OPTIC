import React, { useState } from 'react';
import { X, Volume2, VolumeX, Play, FileAudio, Waves } from 'lucide-react';
import {
  getSfxVolume, getMusicVolume, setSfxVolume, setMusicVolume,
  isMuted, setMuted, playLaser, playCrackle, playExplosion, playDice,
  customSfxLoaded, SfxName
} from '../services/audio';

interface Props { onClose: () => void }

const PREVIEWS: { label: string; play: () => void; name?: SfxName }[] = [
  { label: 'Laser',     play: playLaser,     name: 'laser' },
  { label: 'Block hit', play: playCrackle,   name: 'hit' },
  { label: 'Explosion', play: playExplosion, name: 'explosion' },
  { label: 'Dice',      play: playDice }
];

const Slider: React.FC<{
  id: string; label: string; value: number; disabled: boolean; onChange: (v: number) => void;
}> = ({ id, label, value, disabled, onChange }) => (
  <div>
    <div className="flex items-baseline justify-between mb-1.5">
      <label htmlFor={id} className="label-engraved">{label}</label>
      <span className="readout text-[10px] text-brass-2">{Math.round(value * 100)}%</span>
    </div>
    <input
      id={id} type="range" min={0} max={100} value={Math.round(value * 100)} disabled={disabled}
      onChange={e => onChange(Number(e.target.value) / 100)}
      className="w-full accent-[var(--color-brass)] disabled:opacity-25 cursor-pointer"
    />
  </div>
);

/**
 * Audio panel. Effects and music get separate levels because the music track
 * is supplied by the user and should sit under the laser, not fight it.
 * The preview buttons exist so a custom file can be checked without playing a
 * whole turn to trigger it.
 */
export const AudioSettings: React.FC<Props> = ({ onClose }) => {
  const [sfx, setSfx] = useState(getSfxVolume);
  const [music, setMusic] = useState(getMusicVolume);
  const [muted, setMutedLocal] = useState(isMuted);

  const custom = customSfxLoaded();

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog" aria-modal="true" aria-label="Audio" onClick={onClose}>
      <div className="w-full max-w-sm bench-panel" onClick={e => e.stopPropagation()}>
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/8">
          <div className="flex items-center gap-2">
            <Waves size={14} className="text-brass-2" />
            <span className="label-engraved !text-[10px]">Audio</span>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-engrave hover:text-etch">
            <X size={15} />
          </button>
        </header>

        <div className="p-5 space-y-5">
          <button
            onClick={() => { const next = !muted; setMuted(next); setMutedLocal(next); }}
            aria-pressed={muted}
            className="machined bg-rail hover:bg-rail-2 w-full py-2.5 flex items-center justify-center gap-2 rounded-sm"
          >
            {muted ? <VolumeX size={14} className="text-engrave" /> : <Volume2 size={14} className="text-brass-2" />}
            <span className="label-engraved !text-[10px]">Sound is {muted ? 'off' : 'on'}</span>
          </button>

          <Slider id="vol-sfx" label="Effects" value={sfx} disabled={muted}
            onChange={v => { setSfxVolume(v); setSfx(v); }} />
          <Slider id="vol-music" label="Music" value={music} disabled={muted}
            onChange={v => { setMusicVolume(v); setMusic(v); }} />

          <div>
            <div className="label-engraved mb-2">Preview</div>
            <div className="grid grid-cols-2 gap-px bg-rail">
              {PREVIEWS.map(p => {
                const isCustom = p.name ? custom.includes(p.name) : false;
                return (
                  <button key={p.label} onClick={p.play} disabled={muted}
                    className="bg-bench-2 hover:bg-rail py-2.5 px-3 flex items-center justify-between gap-2
                               text-engrave hover:text-etch disabled:opacity-30 transition-colors">
                    <span className="flex items-center gap-1.5">
                      <Play size={10} />
                      <span className="label-engraved !text-[9px] !text-inherit">{p.label}</span>
                    </span>
                    {isCustom && <FileAudio size={10} className="text-brass-2 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[10.5px] text-engrave mt-2 leading-relaxed">
              {custom.length > 0
                ? `${custom.length} custom file${custom.length === 1 ? '' : 's'} loaded, marked with a file icon. The rest are generated.`
                : 'All sounds are generated. Drop files into public/sfx to replace them.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
