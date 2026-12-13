const base = { width: 26, height: 26, viewBox: '0 0 24 24', 'aria-hidden': true } as const

/** スタート: 緑の旗 */
export const FlagIcon = ({ size = 26 }: { size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path d="M5 3v18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M6 4c4-2 6 2 12 0v9c-6 2-8-2-12 0z" fill="#3fbf4f" stroke="#2a8f38" strokeWidth="1" />
  </svg>
)

/** ストップ: 赤い八角形 */
export const StopIcon = () => (
  <svg {...base}>
    <path d="M8.2 3h7.600L21 8.2v7.600L15.800 21H8.2L3 15.800V8.2z" fill="#ec5959" stroke="#b83c3c" strokeWidth="1" />
  </svg>
)

/** お気に入り: ハート（入っている時は塗る） */
export const HeartIcon = ({ filled = false, size = 26 }: { filled?: boolean; size?: number }) => (
  <svg {...base} width={size} height={size}>
    <path
      d="M12 20.500C5.500 15.600 3 12.400 3 8.900A4.700 4.700 0 0 1 12 6.800a4.700 4.700 0 0 1 9 2.100c0 3.500-2.500 6.700-9 11.600z"
      fill={filled ? '#ec5978' : 'none'}
      stroke={filled ? '#c93a5b' : 'currentColor'}
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
)

/** 設定: 歯車（ほかのアプリと同じ形） */
export const GearIcon = () => (
  <svg {...base}>
    <g fill="currentColor">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <rect key={deg} x="10.2" y="1.6" width="3.6" height="5.4" rx="1.1" transform={`rotate(${deg} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="7.4" />
    </g>
    <circle className="cut" cx="12" cy="12" r="3.2" />
  </svg>
)

/** 音: スピーカー。切っている時は斜線を引く */
export const SpeakerIcon = ({ muted }: { muted: boolean }) => (
  <svg {...base}>
    <path d="M3 9.5h3.6L11.5 5v14l-4.9-4.5H3z" fill="currentColor" />
    {muted ? (
      <path d="M4 3.5l16.5 17" fill="none" stroke="#ec5959" strokeWidth="2.6" strokeLinecap="round" />
    ) : (
      <path d="M14.6 8.6a4.6 4.6 0 0 1 0 6.8M17.3 5.8a8.4 8.4 0 0 1 0 12.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    )}
  </svg>
)

export const CloseIcon = () => (
  <svg {...base} width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export const SearchIcon = () => (
  <svg {...base} width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5 21 21" />
  </svg>
)

export const GoIcon = () => (
  <svg {...base} width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h13M13 6l6 6-6 6" />
  </svg>
)

/** 待っている間に出す砂時計 */
export const Hourglass = ({ size = 44 }: { size?: number }) => (
  <svg className="hourglass" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M6 2h12M6 22h12M7 2v4c0 2.500 5 4 5 6s-5 3.500-5 6v4M17 2v4c0 2.500-5 4-5 6s5 3.500 5 6v4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path d="M9 20h6l-3-4z" fill="currentColor" />
  </svg>
)
