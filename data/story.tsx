import React from 'react';
import { CRITICAL_ANGLE_DEG } from '../services/optics';

/**
 * Story and teaching content, EN + BM.
 *
 * The four story scenes are hand-drawn SVG rather than raster art: crisp at any
 * size, a few kB each, themeable from the CSS tokens, and animatable. The style
 * deliberately shifts at scene three, from cinematic silhouette to an optics
 * manual diagram — that is the point where the story hands over to the physics.
 */

export interface Bilingual { title: string; text: string }
export interface Card {
  en: Bilingual;
  bm: Bilingual;
  art?: React.ReactNode;
  caption?: string;
}

const Sky: React.FC<{ children?: React.ReactNode; tint?: string }> = ({ children, tint = '#2A1512' }) => (
  <svg viewBox="0 0 400 240" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={tint} />
        <stop offset="70%" stopColor="#0C0E11" />
      </linearGradient>
      <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
    </defs>
    <rect width="400" height="240" fill="url(#sky)" />
    {children}
  </svg>
);

const SceneWar = (
  <Sky>
    {/* burning haze */}
    <ellipse cx="120" cy="150" rx="90" ry="40" fill="#FF6A2A" opacity="0.22" filter="url(#soft)" />
    <ellipse cx="300" cy="160" rx="70" ry="30" fill="#FF2D1F" opacity="0.16" filter="url(#soft)" />
    {/* far skyline */}
    <g fill="#1A1D22">
      <rect x="10" y="120" width="26" height="80" /><rect x="44" y="100" width="18" height="100" />
      <rect x="70" y="132" width="30" height="68" /><rect x="108" y="88" width="22" height="112" />
      <rect x="138" y="118" width="16" height="82" /><rect x="330" y="104" width="24" height="96" />
      <rect x="360" y="126" width="30" height="74" />
    </g>
    {/* near skyline, broken */}
    <g fill="#0F1216">
      <path d="M170,200 L170,96 L186,96 L186,78 L206,78 L206,200 Z" />
      <path d="M216,200 L216,110 L232,104 L248,116 L248,200 Z" />
      <path d="M258,200 L258,90 L276,90 L276,120 L292,120 L292,200 Z" />
    </g>
    {/* smoke columns */}
    {[186, 232, 276].map((x, i) => (
      <path key={x} d={`M${x},96 C${x - 8},70 ${x + 10},52 ${x - 4},20`} stroke="#2B2F36"
        strokeWidth={6 - i} fill="none" opacity="0.6" filter="url(#soft)" />
    ))}
    {/* laser fire across the sky */}
    <line x1="0" y1="60" x2="400" y2="34" stroke="#FF2D1F" strokeWidth="1.2" opacity="0.55" />
    <line x1="0" y1="60" x2="400" y2="34" stroke="#FFD9D4" strokeWidth="0.4" opacity="0.9" />
    {/* the tank, foreground */}
    <g fill="#05060700" stroke="#3A4049" strokeWidth="2">
      <path d="M120,214 L120,206 L136,206 L142,196 L206,196 L212,206 L246,206 L246,214 Z" fill="#0A0B0D" />
      <rect x="158" y="182" width="44" height="16" rx="3" fill="#0A0B0D" />
      <line x1="202" y1="188" x2="268" y2="176" strokeWidth="4" />
    </g>
    <circle cx="268" cy="176" r="4" fill="#FF2D1F" />
    {[132, 152, 172, 192, 212, 232].map(x => (
      <circle key={x} cx={x} cy={210} r="6" fill="#0F1216" stroke="#2B2F36" strokeWidth="1.5" />
    ))}
    <rect x="0" y="216" width="400" height="24" fill="#07080A" />
  </Sky>
);

const SceneAmbush = (
  <Sky tint="#101C22">
    {/* shattered skylight, cold light */}
    <path d="M60,0 L120,0 L96,64 L52,52 Z" fill="#58C6E8" opacity="0.10" />
    <path d="M240,0 L310,0 L296,58 L232,48 Z" fill="#58C6E8" opacity="0.07" />
    {/* factory structure */}
    <g stroke="#232830" strokeWidth="2" fill="none">
      <path d="M0,60 L400,60" /><path d="M40,60 L40,200" /><path d="M360,60 L360,200" />
      <path d="M0,36 L200,10 L400,36" />
    </g>
    {/* racks, one collapsed */}
    <g stroke="#2B2F36" strokeWidth="2.5" fill="none">
      <path d="M70,196 L70,120 L150,120 L150,196" /><path d="M70,158 L150,158" />
      <path d="M250,196 L262,128 L340,140 L332,196" /><path d="M256,164 L336,170" />
    </g>
    {/* prisms spilled on the floor */}
    {[[96, 186, 12], [126, 190, -28], [176, 192, 8], [206, 186, 40], [292, 190, -14], [232, 194, 62]].map(([x, y, r], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
        <polygon points="0,0 0,-16 16,0" fill="#A8E4D9" fillOpacity="0.14"
          stroke="#A8E4D9" strokeOpacity="0.5" strokeWidth="1.4" />
      </g>
    ))}
    {/* wrecked tank, smoking */}
    <g>
      <path d="M120,196 L128,180 L188,178 L196,196 Z" fill="#0A0B0D" stroke="#2B2F36" strokeWidth="2" />
      <line x1="186" y1="184" x2="228" y2="200" stroke="#3A4049" strokeWidth="4" />
      <path d="M150,178 C142,150 162,140 152,112" stroke="#2B2F36" strokeWidth="7" fill="none"
        opacity="0.7" filter="url(#soft)" />
      <circle cx="150" cy="186" r="10" fill="#FF6A2A" opacity="0.35" filter="url(#soft)" />
    </g>
    {/* incoming tracers */}
    <line x1="400" y1="96" x2="210" y2="176" stroke="#FF2D1F" strokeWidth="1" opacity="0.5" />
    <line x1="400" y1="120" x2="250" y2="182" stroke="#FF2D1F" strokeWidth="0.8" opacity="0.35" />
    <rect x="0" y="196" width="400" height="44" fill="#07080A" />
  </Sky>
);

/**
 * Scene three is the pivot: the art stops being cinematic and becomes a page
 * from an optics manual, because from here on the story IS the physics.
 */
const SceneTIR = (
  <svg viewBox="0 0 400 240" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
    <rect width="400" height="240" fill="#0C0E11" />
    {/* graph paper */}
    <g stroke="#1A1D22" strokeWidth="0.5">
      {Array.from({ length: 20 }, (_, i) => <line key={`v${i}`} x1={i * 20} y1="0" x2={i * 20} y2="240" />)}
      {Array.from({ length: 12 }, (_, i) => <line key={`h${i}`} x1="0" y1={i * 20} x2="400" y2={i * 20} />)}
    </g>

    {/* the prism, large and centred */}
    <g transform="translate(150 60)">
      <polygon points="0,120 0,0 120,120" fill="#A8E4D9" fillOpacity="0.10"
        stroke="#A8E4D9" strokeOpacity="0.65" strokeWidth="2" />
      {/* legs, the faces to strike */}
      <line x1="0" y1="120" x2="0" y2="0" stroke="#EAF7F3" strokeWidth="2.4" strokeOpacity="0.6" />
      <line x1="0" y1="120" x2="120" y2="120" stroke="#EAF7F3" strokeWidth="2.4" strokeOpacity="0.6" />
      {/* hypotenuse */}
      <line x1="0" y1="0" x2="120" y2="120" stroke="#58C6E8" strokeWidth="2.6" strokeOpacity="0.75" />

      {/* normal at the TIR point */}
      <line x1="60" y1="60" x2="96" y2="24" stroke="#6F7681" strokeWidth="1" strokeDasharray="3 3" />
      <text x="100" y="22" fill="#6F7681" style={{ font: '400 9px var(--font-data)' }}>normal</text>

      {/* incoming beam, up through the bottom leg */}
      <line x1="60" y1="190" x2="60" y2="60" stroke="#FF2D1F" strokeWidth="3" strokeOpacity="0.5" />
      <line x1="60" y1="190" x2="60" y2="60" stroke="#FFD9D4" strokeWidth="1" />
      {/* reflected beam, exactly 90 degrees out through the left leg */}
      <line x1="60" y1="60" x2="-70" y2="60" stroke="#FF2D1F" strokeWidth="3" strokeOpacity="0.5" />
      <line x1="60" y1="60" x2="-70" y2="60" stroke="#FFD9D4" strokeWidth="1" />
      <polygon points="-70,60 -60,56 -60,64" fill="#FFD9D4" />

      {/* the right angle it turns through */}
      <path d="M60,84 A24,24 0 0 1 36,60" fill="none" stroke="#B08D57" strokeWidth="1.2" />
      <text x="26" y="88" fill="#D8B87F" style={{ font: '600 11px var(--font-display)', letterSpacing: '1px' }}>90°</text>

      {/* incidence angle against the normal */}
      <path d="M60,96 A36,36 0 0 0 85,35" fill="none" stroke="#E8A33D" strokeWidth="1" strokeDasharray="2 2" />
      <text x="88" y="72" fill="#E8A33D" style={{ font: '400 10px var(--font-data)' }}>45°</text>
      <circle cx="60" cy="60" r="3.5" fill="#FFF4F2" />
    </g>

    {/* the inequality that decides everything */}
    <g transform="translate(20 200)">
      <text fill="#9BA3AE" style={{ font: '400 12px var(--font-data)' }}>
        45.00° &gt; θc {CRITICAL_ANGLE_DEG.toFixed(2)}°
      </text>
      <text y="18" fill="#E8A33D" style={{ font: '600 11px var(--font-display)', letterSpacing: '1.6px' }}>
        TOTAL INTERNAL REFLECTION — 100% OF THE LIGHT TURNS
      </text>
    </g>
    <text x="380" y="26" textAnchor="end" fill="#6F7681" style={{ font: '400 9px var(--font-data)' }}>
      BK7 · n = 1.50
    </text>
  </svg>
);

const SceneMission = (
  <svg viewBox="0 0 400 240" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
    <rect width="400" height="240" fill="#14161A" />
    {/* breadboard, seen from above */}
    <g>
      {Array.from({ length: 13 }, (_, i) =>
        Array.from({ length: 8 }, (_, j) => (
          <circle key={`${i}-${j}`} cx={20 + i * 30} cy={22 + j * 28} r="2" fill="#000" opacity="0.55" />
        ))
      )}
    </g>
    <rect x="8" y="8" width="384" height="224" fill="none" stroke="#2B2F36" strokeWidth="2" />
    <line x1="8" y1="120" x2="392" y2="120" stroke="#B08D57" strokeOpacity="0.18" strokeWidth="1" />

    {/* two cores facing each other */}
    {[{ x: 60, y: 40, c: '#FF2D1F', l: 'HOSTILE' }, { x: 330, y: 196, c: '#4ADE80', l: 'YOURS' }].map(k => (
      <g key={k.l}>
        <rect x={k.x - 20} y={k.y - 16} width="40" height="32" rx="3" fill="#171A1F" stroke="#3A4049" strokeWidth="2" />
        <circle cx={k.x} cy={k.y} r="9" fill={k.c} opacity="0.75" />
        <circle cx={k.x} cy={k.y} r="3" fill="#fff" opacity="0.9" />
        <text x={k.x} y={k.y + 30} textAnchor="middle" fill="#6F7681"
          style={{ font: '600 8px var(--font-display)', letterSpacing: '1.4px' }}>{k.l}</text>
      </g>
    ))}

    {/* prisms and the route through them */}
    {[[200, 196, 0], [200, 100, 270], [120, 100, 180]].map(([x, y, r], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
        <polygon points="-18,18 -18,-18 18,18" fill="#A8E4D9" fillOpacity="0.12"
          stroke="#A8E4D9" strokeOpacity="0.55" strokeWidth="1.6" />
      </g>
    ))}
    <polyline points="330,180 330,196" stroke="none" />
    <g stroke="#FF2D1F" strokeWidth="2.4" strokeOpacity="0.5" fill="none">
      <polyline points="330,196 200,196 200,100 120,100 60,100 60,56" />
    </g>
    <g stroke="#FFD9D4" strokeWidth="0.8" fill="none">
      <polyline points="330,196 200,196 200,100 120,100 60,100 60,56" />
    </g>
    {[[200, 196], [200, 100], [120, 100]].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="4" fill="none" stroke="#FF2D1F" strokeWidth="1" />
    ))}
    <text x="20" y="228" fill="#6F7681" style={{ font: '400 9px var(--font-data)' }}>
      3 reflections · on axis · full power
    </text>
  </svg>
);

export const STORY: Card[] = [
  {
    en: { title: 'THE WAR', text: 'The year is 2050 and the third world war is in its fourth month. You drive a tank fitted with a high-output laser cannon, and you have never lost an engagement.' },
    bm: { title: 'PERANG', text: 'Tahun 2050, bulan keempat Perang Dunia Ketiga. Anda memandu kereta kebal yang dilengkapi meriam laser berkuasa tinggi, dan anda belum pernah kalah dalam sebarang pertempuran.' },
    art: SceneWar,
    caption: 'Sector 7 — 04:12'
  },
  {
    en: { title: 'THE AMBUSH', text: 'Then came the prism factory. Your squad was gone in ninety seconds. You are alone, your cannon is intact, and the floor is covered in optical glass.' },
    bm: { title: 'SERANGAN HENDAP', text: 'Kemudian tibalah kilang prisma itu. Skuad anda musnah dalam sembilan puluh saat. Anda tinggal seorang, meriam anda masih berfungsi, dan lantai dipenuhi kaca optik.' },
    art: SceneAmbush,
    caption: 'Prism works, level B — sole survivor'
  },
  {
    en: { title: 'THE PRISM', text: 'A mirror loses light on every bounce. Strike the flat face of a 45-45-90 prism and the beam meets the long face at 45°, past the critical angle, so every last photon turns through exactly a right angle. Not a weapon on the floor — a weapon in the geometry.' },
    bm: { title: 'PRISMA', text: 'Cermin kehilangan cahaya pada setiap pantulan. Tembak permukaan rata prisma 45-45-90 dan pancaran menemui permukaan panjang pada 45°, melebihi sudut kritikal, jadi setiap foton berpaling tepat satu sudut tegak. Bukan senjata di atas lantai — senjata dalam geometri.' },
    art: SceneTIR,
    caption: `Critical angle θc = ${CRITICAL_ANGLE_DEG.toFixed(2)}° for n = 1.50`
  },
  {
    en: { title: 'THE MISSION', text: 'Two generators, one bench, one shot per turn. Route your beam through the glass and breach theirs before they find yours.' },
    bm: { title: 'MISI', text: 'Dua penjana kuasa, satu meja optik, satu tembakan setiap pusingan. Salurkan pancaran anda melalui kaca dan hancurkan penjana mereka sebelum mereka menemui penjana anda.' },
    art: SceneMission,
    caption: 'Engagement plan'
  }
];

export const RULES: Card[] = [
  {
    en: { title: 'THE TURN', text: 'Roll for 1 to 3 action points. Spend them to move a piece that many squares, or to reset a prism angle for 1 point. Then aim and fire once.' },
    bm: { title: 'PUSINGAN', text: 'Baling untuk 1 hingga 3 mata tindakan. Guna untuk menggerakkan kepingan sebanyak petak itu, atau menetapkan semula sudut prisma dengan 1 mata. Kemudian bidik dan tembak sekali.' }
  },
  {
    en: { title: 'AIMING IS FREE', text: 'Before firing you may slide your laser head along your home row, once per turn, at no cost in action points. Always aim before you fire.' },
    bm: { title: 'MEMBIDIK ADALAH PERCUMA', text: 'Sebelum menembak, anda boleh menggerakkan kepala laser di barisan pangkalan anda, sekali setiap pusingan, tanpa kos mata tindakan. Sentiasa bidik sebelum menembak.' }
  },
  {
    en: { title: 'THE GLASS IS SHARED', text: 'Prisms and beam dumps belong to no one. Either side may move them, and either side may turn a prism. Every angle you set is an angle your opponent can use.' },
    bm: { title: 'KACA ADALAH MILIK BERSAMA', text: 'Prisma dan pelupus pancaran tidak dimiliki sesiapa. Mana-mana pihak boleh menggerakkannya, dan mana-mana pihak boleh memutar prisma. Setiap sudut yang anda tetapkan boleh digunakan oleh lawan anda.' }
  },
  {
    en: { title: 'BEAM DUMPS', text: 'A beam dump absorbs two hits. It cracks on the first and fails on the second. Park one in front of your core.' },
    bm: { title: 'PELUPUS PANCARAN', text: 'Pelupus pancaran menyerap dua tembakan. Ia retak pada yang pertama dan musnah pada yang kedua. Letakkan satu di hadapan teras anda.' }
  },
  {
    en: { title: 'SCORING', text: 'A direct hit scores 50. Each total internal reflection on the way in raises it: 100, then 200, then 3 or more reflections doubles the total. Refractions score nothing.' },
    bm: { title: 'PEMARKAHAN', text: 'Tembakan terus memberi 50. Setiap pantulan dalam penuh menaikkannya: 100, kemudian 200, dan 3 pantulan atau lebih menggandakan jumlah. Pembiasan tidak diberi markah.' }
  }
];

export const PHYSICS: Card[] = [
  {
    en: { title: 'THE CRITICAL ANGLE', text: `Light inside glass cannot always escape. Below ${CRITICAL_ANGLE_DEG.toFixed(2)}° it refracts out. At or above it, none escapes. The threshold is sharp, and for n = 1.50 it sits at ${CRITICAL_ANGLE_DEG.toFixed(2)}°.` },
    bm: { title: 'SUDUT KRITIKAL', text: `Cahaya di dalam kaca tidak selalu boleh keluar. Di bawah ${CRITICAL_ANGLE_DEG.toFixed(2)}° ia terbias keluar. Pada atau melebihi sudut itu, tiada yang terlepas. Ambangnya tajam, dan bagi n = 1.50 ia berada pada ${CRITICAL_ANGLE_DEG.toFixed(2)}°.` }
  },
  {
    en: { title: 'TOTAL INTERNAL REFLECTION', text: 'In a 45-45-90 prism the beam meets the long face at 45°. Since 45° is past the critical angle, 100% is reflected — better than any metal mirror. This is why optical fibre carries light for kilometres.' },
    bm: { title: 'PANTULAN DALAM PENUH', text: 'Dalam prisma 45-45-90, pancaran menemui permukaan panjang pada 45°. Oleh kerana 45° melebihi sudut kritikal, 100% dipantulkan — lebih baik daripada mana-mana cermin logam. Inilah sebabnya gentian optik membawa cahaya sejauh berkilometer.' }
  },
  {
    en: { title: 'REFRACTION IS NOT WEAK — IT IS UNAIMABLE', text: 'Enter the slanted face instead and the light crosses the glass boundary twice, keeping about 91% of its power. It is not destroyed. But it leaves deviated 25.81°, off every row and column, so it cannot be aimed or chained. TIR wins on geometry, not on brightness.' },
    bm: { title: 'PEMBIASAN BUKAN LEMAH — IA TIDAK BOLEH DIBIDIK', text: 'Masuk melalui permukaan condong dan cahaya melintasi sempadan kaca dua kali, mengekalkan kira-kira 91% kuasanya. Ia tidak musnah. Tetapi ia keluar terpesong 25.81°, terkeluar daripada setiap baris dan lajur, jadi ia tidak boleh dibidik atau dirangkai. TIR menang kerana geometri, bukan kerana kecerahan.' }
  },
  {
    en: { title: 'HIT THE LONG FACE HEAD ON', text: 'Aim straight into the slanted face and the beam reflects internally twice and leaves the way it came. A prism used like that is a retroreflector — and it will put your own shot back into your own core.' },
    bm: { title: 'TEMBAK PERMUKAAN PANJANG SECARA TEGAK', text: 'Bidik terus ke permukaan condong dan pancaran memantul dalam dua kali lalu keluar mengikut arah masuknya. Prisma yang digunakan begitu menjadi pemantul balik — dan ia akan menghantar tembakan anda semula ke teras anda sendiri.' }
  }
];
