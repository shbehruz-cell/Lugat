import {type ChangeEvent,type ReactNode} from "react"
import {type IRoomSettings,ROOM_GAMES,ROOM_MODES} from "../../common/social.ts"

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const ROUNDS = [5, 10, 15, 20]
const TIMES = [10, 15, 20, 30]
const PLAYERS = [2, 4, 6, 8, 10]

interface IRoomSettingsProps {
  value: IRoomSettings
  onChange: (value: IRoomSettings) => void
  isLocked: boolean
  onLockChange: (isLocked: boolean) => void
  hasPassword?: boolean
}

function Chip({isActive, onClick, children}: {isActive: boolean,onClick: () => void,children: ReactNode}) {
  return <button
    type="button"
    onClick={onClick}
    className={"cursor-pointer rounded-full border px-[12px] py-[6px] text-[13px] font-medium transition-colors duration-200 " + (isActive ? "border-[#1F201D] bg-[#1F201D] text-white" : "border-[#EAEAEA] bg-white text-[#636361] hover:border-[#D9D9D6] hover:text-[#1F201D]")}
  >
    {children}
  </button>
}

function Group({title, children}: {title: string,children: ReactNode}) {
  return <div className="flex flex-col gap-[8px]">
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">{title}</p>
    {children}
  </div>
}

export default function RoomSettings({value, onChange, isLocked, onLockChange, hasPassword}: IRoomSettingsProps) {
  function set<K extends keyof IRoomSettings>(key: K, item: IRoomSettings[K]) {
    onChange({...value, [key]: item})
  }

  return <div className="flex flex-col gap-[18px]">
    <Group title="O'yin">
      <div className="grid grid-cols-3 gap-[10px]">
        {ROOM_GAMES.map((game) => {
          const isActive = value.game === game.key
          return <button
            key={game.key}
            type="button"
            onClick={() => set("game", game.key)}
            className={"flex cursor-pointer flex-col gap-[10px] rounded-[16px] border px-[14px] py-[14px] text-left transition-all duration-200 " + (isActive ? "border-[#1B6E66] bg-[#E3F0EE] shadow-[0_0_0_3px_rgba(27,110,102,0.12)]" : "border-[#EAEAEA] bg-white hover:-translate-y-[2px] hover:border-[#D9D9D6]")}
          >
            <span className={"flex size-[36px] items-center justify-center rounded-full " + (isActive ? "bg-[#1B6E66]" : "bg-[#F5F7F7]")}>
              <img src={"/icons/social/" + game.key + (isActive ? "-white" : "") + ".svg"} alt="" className="size-[17px]" />
            </span>
            <p className="font-['Instrument_Serif'] text-[22px] leading-none">{game.title}</p>
            <p className="text-[12px] leading-[1.45] text-[#636361]">{game.description}</p>
          </button>
        })}
      </div>
    </Group>

    <Group title="Rejim">
      <div className="grid grid-cols-3 gap-[10px]">
        {ROOM_MODES.map((mode) => <button
          key={mode.key}
          type="button"
          onClick={() => set("mode", mode.key)}
          className={"flex cursor-pointer flex-col gap-[4px] rounded-[14px] border px-[14px] py-[12px] text-left transition-colors duration-200 " + (value.mode === mode.key ? "border-[#1F201D] bg-[#1F201D] text-white" : "border-[#EAEAEA] bg-white hover:border-[#D9D9D6]")}
        >
          <p className="text-[14px] font-semibold">{mode.title}</p>
          <p className={"text-[12px] leading-[1.4] " + (value.mode === mode.key ? "text-white/70" : "text-[#8C8C88]")}>{mode.description}</p>
        </button>)}
      </div>
    </Group>

    <div className="flex flex-wrap gap-x-[28px] gap-y-[16px]">
      <Group title="Raundlar">
        <div className="flex gap-[6px]">{ROUNDS.map((item) => <Chip key={item} isActive={value.rounds === item} onClick={() => set("rounds", item)}>{item}</Chip>)}</div>
      </Group>
      <Group title="Har raund vaqti">
        <div className="flex gap-[6px]">{TIMES.map((item) => <Chip key={item} isActive={value.round_time === item} onClick={() => set("round_time", item)}>{item} s</Chip>)}</div>
      </Group>
      <Group title="O'yinchilar soni">
        <div className="flex gap-[6px]">{PLAYERS.map((item) => <Chip key={item} isActive={value.max_players === item} onClick={() => set("max_players", item)}>{item}</Chip>)}</div>
      </Group>
      <Group title="Daraja">
        <div className="flex gap-[6px]">
          <Chip isActive={!value.cefr_level} onClick={() => set("cefr_level", "")}>Hammasi</Chip>
          {LEVELS.map((item) => <Chip key={item} isActive={value.cefr_level === item} onClick={() => set("cefr_level", item)}>{item.toUpperCase()}</Chip>)}
        </div>
      </Group>
    </div>

    <div className="flex flex-col gap-[10px] rounded-[16px] border border-[#EAEAEA] bg-white px-[16px] py-[14px]">
      <label className="flex cursor-pointer items-center justify-between gap-[12px]">
        <span className="flex items-center gap-[10px]">
          <img src="/icons/social/lock.svg" alt="" className="size-[16px]" />
          <span className="flex flex-col">
            <span className="text-[14px] font-semibold">Parol bilan himoyalash</span>
            <span className="text-[12px] text-[#8C8C88]">Taklif qilingan do'stlar parolsiz kira oladi</span>
          </span>
        </span>
        <input type="checkbox" checked={isLocked} onChange={(e: ChangeEvent<HTMLInputElement>) => onLockChange(e.target.checked)} className="size-[18px] cursor-pointer accent-[#1B6E66]" />
      </label>
      {isLocked && <input
        type="text"
        value={value.password}
        onChange={(e: ChangeEvent<HTMLInputElement>) => set("password", e.target.value)}
        maxLength={32}
        placeholder={hasPassword ? "Yangi parol (o'zgartirmaslik uchun bo'sh qoldiring)" : "Parol: kamida 4 ta belgi"}
        className="animate-[fade-down_180ms_ease-out] rounded-[12px] border border-[#D9D9D6] px-[14px] py-[10px] text-[14px] outline-none focus:border-[#1B6E66]"
      />}
    </div>
  </div>
}
