import {type ChangeEvent,type ReactNode} from "react"
import Dropdown from "../../common/Dropdown.tsx"
import {type IRoomSettings,ROOM_GAMES,ROOM_MODES} from "../../common/social.ts"

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const ROUNDS = [5, 10, 15, 20]
const TIMES = [10, 15, 20, 30]
const PLAYERS = [2, 4, 6, 8, 10, 12, 16, 20]

interface IRoomSettingsProps {
  value: IRoomSettings
  onChange: (value: IRoomSettings) => void
  isLocked: boolean
  onLockChange: (isLocked: boolean) => void
  hasPassword?: boolean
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
      <div className="grid grid-cols-1 gap-[8px]">
        {ROOM_GAMES.map((game) => {
          const isActive = value.game === game.key
          return <button
            key={game.key}
            type="button"
            onClick={() => set("game", game.key)}
            className={"flex cursor-pointer items-center gap-[12px] rounded-[16px] border px-[14px] py-[12px] text-left transition-colors duration-200 " + (isActive ? "border-[#1B6E66] bg-[#E3F0EE]" : "border-[#EAEAEA] bg-white hover:border-[#D9D9D6]")}
          >
            <span className={"flex size-[38px] shrink-0 items-center justify-center rounded-full " + (isActive ? "bg-[#1B6E66]" : "bg-[#F5F7F7]")}>
              <img src={"/icons/social/" + game.key + (isActive ? "-white" : "") + ".svg"} alt="" className="size-[17px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <span className="font-['Instrument_Serif'] text-[22px] leading-none">{game.title}</span>
              <span className="text-[12px] leading-[1.4] text-[#636361]">{game.description}</span>
            </span>
            <span className={"flex size-[20px] shrink-0 items-center justify-center rounded-full border-2 " + (isActive ? "border-[#1B6E66] bg-[#1B6E66]" : "border-[#D9D9D6]")}>
              {isActive && <img src="/icons/social/check-white.svg" alt="" className="size-[11px]" />}
            </span>
          </button>
        })}
      </div>
    </Group>

    <Group title="Rejim">
      <div className="flex gap-[4px] rounded-[14px] bg-white p-[4px]">
        {ROOM_MODES.map((mode) => <button
          key={mode.key}
          type="button"
          onClick={() => set("mode", mode.key)}
          className={"flex-1 cursor-pointer rounded-[10px] px-[12px] py-[8px] text-[14px] font-semibold transition-colors duration-200 " + (value.mode === mode.key ? "bg-[#1F201D] text-white" : "text-[#636361] hover:bg-[#F5F7F7] hover:text-[#1F201D]")}
        >
          {mode.title}
        </button>)}
      </div>
      <p key={value.mode} className="animate-[fade-in_200ms_ease-out] text-[12px] leading-[1.45] text-[#636361]">{ROOM_MODES.find((mode) => mode.key === value.mode)?.description}</p>
    </Group>

    <Group title="Qoidalar">
      <div className="grid grid-cols-2 gap-[8px]">
        <Dropdown label="Raundlar" value={value.rounds} onChange={(item) => set("rounds", item)} options={ROUNDS.map((item) => ({value: item, title: item + " ta raund"}))} />
        <Dropdown label="Har raund vaqti" value={value.round_time} onChange={(item) => set("round_time", item)} options={TIMES.map((item) => ({value: item, title: item + " soniya"}))} align="right" />
        <Dropdown label="O'yinchilar" value={value.max_players} onChange={(item) => set("max_players", item)} options={PLAYERS.map((item) => ({value: item, title: "Ko'pi bilan " + item + " kishi"}))} />
        <Dropdown label="So'z darajasi" value={value.cefr_level} onChange={(item) => set("cefr_level", item)} options={[{value: "", title: "Barcha darajalar"}, ...LEVELS.map((item) => ({value: item, title: item.toUpperCase()}))]} align="right" />
      </div>
    </Group>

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
