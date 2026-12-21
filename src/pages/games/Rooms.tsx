import {type ChangeEvent,type SyntheticEvent,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate} from "react-router"
import {getErrorMessage,pickDictionary,request} from "../../common/request.ts"
import {type IDictionary} from "../../common/types.ts"
import {DEFAULT_SETTINGS,type IRoomItem,type IRoomSettings,fullName,gameTitle,modeTitle,timeAgo} from "../../common/social.ts"
import RoomSettings from "./RoomSettings.tsx"
import {Modal} from "../../common/fields.tsx"

const PRESETS: {title: string,settings: IRoomSettings}[] = [
  {title: "Tezkor 5 raund", settings: {...DEFAULT_SETTINGS, rounds: 5, round_time: 10}},
  {title: "Imlo dueli", settings: {...DEFAULT_SETTINGS, game: "duel", mode: "fastest", round_time: 20}},
  {title: "Omon qolish", settings: {...DEFAULT_SETTINGS, game: "truth", mode: "survival", rounds: 15, round_time: 10}},
]

export async function roomsLoader({request: req}: LoaderFunctionArgs) {
  const url = new URL(req.url)
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, url.searchParams.get("dictionary")) ?? null
  try {
    const rooms = await request<{mine: IRoomItem[],open: IRoomItem[]}>("/rooms")
    return {dictionary, rooms, error: ""}
  } catch (e) {
    return {dictionary, rooms: {mine: [], open: []}, error: getErrorMessage(e)}
  }
}

function RoomCard({room}: {room: IRoomItem}) {
  return <Link to={"/games/rooms/" + room.code} className="group flex animate-[fade-up_220ms_ease-out] items-center gap-[12px] rounded-[16px] bg-white px-[14px] py-[12px] transition-shadow duration-200 hover:shadow-[0_8px_20px_-10px_rgba(31,32,29,0.3)]">
    <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
      <img src={"/icons/social/" + room.game + ".svg"} alt="" className="size-[17px]" />
    </span>
    <div className="flex min-w-0 flex-1 flex-col">
      <p className="flex items-center gap-[6px] truncate text-[14px] font-semibold">
        {gameTitle(room.game)}
        {room.has_password && <img src="/icons/social/lock.svg" alt="Parolli" className="size-[13px]" />}
      </p>
      <p className="truncate text-[12px] text-[#8C8C88]">{modeTitle(room.mode)} · {room.rounds} raund · {fullName(room.owner)} · {timeAgo(room.created_at)}</p>
    </div>
    <p className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] font-semibold text-[#636361]">{room.player_count} / {room.max_players}</p>
    {room.status === "playing" && <p className="rounded-full bg-[#FFFBEB] px-[10px] py-[4px] text-[12px] font-semibold text-[#92400E]">O'yinda</p>}
    <p className="font-mono text-[13px] font-semibold tracking-[0.12em] text-[#1B6E66]">{room.code}</p>
  </Link>
}

export default function Rooms() {
  const {dictionary, rooms, error: loadError} = useLoaderData<typeof roomsLoader>()
  const navigate = useNavigate()
  const [settings, setSettings] = useState<IRoomSettings>(DEFAULT_SETTINGS)
  const [isLocked, setIsLocked] = useState(false)
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [needsPassword, setNeedsPassword] = useState(false)
  const [error, setError] = useState("")
  const [joinError, setJoinError] = useState("")
  const [isPending, setIsPending] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  function openCreate(value: IRoomSettings) {
    setSettings(value)
    setIsLocked(false)
    setError("")
    setIsCreating(true)
  }

  async function create() {
    if (!dictionary || isPending) {
      return
    }

    if (isLocked && settings.password.trim().length < 4) {
      setError("Parol kamida 4 ta belgidan iborat bo'lsin")
      return
    }

    setIsPending(true)
    setError("")
    try {
      const room = await request<{code: string}>("/rooms", "POST", {
        dictionary_id: dictionary.id,
        game: settings.game,
        mode: settings.mode,
        rounds: settings.rounds,
        round_time: settings.round_time,
        max_players: settings.max_players,
        cefr_level: settings.cefr_level || null,
        password: isLocked ? settings.password.trim() : null,
      })
      await navigate("/games/rooms/" + room.code)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsPending(false)
    }
  }

  async function join(e: SyntheticEvent) {
    e.preventDefault()
    const value = code.trim().toUpperCase()
    if (value.length !== 6 || isPending) {
      setJoinError("Xona kodi 6 ta belgidan iborat")
      return
    }

    setIsPending(true)
    setJoinError("")
    try {
      await request("/rooms/join", "POST", needsPassword && password ? {code: value, password} : {code: value})
      await navigate("/games/rooms/" + value)
    } catch (err) {
      const message = getErrorMessage(err)
      if (message === "parol kerak") {
        setNeedsPassword(true)
        setJoinError("Bu xona parol bilan himoyalangan. Parolni kiriting.")
      } else {
        setJoinError(message === "parol notogri" ? "Parol noto'g'ri" : message === "xona topilmadi" ? "Bunday kodli xona topilmadi" : message)
      }
    } finally {
      setIsPending(false)
    }
  }

  const shownError = loadError === "ruxsat yoq" ? "Xonalar uchun ruxsat yangilanishi kerak: hisobdan chiqib, qayta kiring." : loadError

  return <div className="flex flex-col gap-[20px]">
    <Link to="/games" className="flex items-center gap-[8px] self-start rounded-full bg-[#F5F7F7] py-[6px] pl-[10px] pr-[14px] text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">
      <img src="/icons/admin/arrow-left.svg" alt="" className="size-[14px]" />
      O'yinlar
    </Link>

    <div className="flex items-center justify-between gap-[24px] rounded-[26px] px-[28px] py-[28px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
      <div className="flex flex-col gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9FD3CC]">Multiplayer</p>
        <p className="font-['Instrument_Serif'] text-[40px] leading-none">Do'stlar bilan o'ynash</p>
        <p className="max-w-[520px] text-[13px] text-white/75">Xona yarating, kodni do'stlaringizga yuboring yoki ularni to'g'ridan-to'g'ri taklif qiling. Hamma bir vaqtda bir xil savolga javob beradi.</p>
      </div>
      <img src="/icons/social/users-white.svg" alt="" className="size-[56px] opacity-80" />
    </div>

    {shownError && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{shownError}</p>}

    <div className="grid grid-cols-2 items-stretch gap-[16px]">
      <div className="flex flex-col justify-between gap-[18px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
        <div className="flex items-start gap-[14px]">
          <span className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-white">
            <img src="/icons/games/play-white.svg" alt="" className="size-[18px] brightness-0" />
          </span>
          <div className="flex flex-col gap-[4px]">
            <p className="text-[16px] font-semibold">Yangi xona yaratish</p>
            <p className="text-[13px] leading-[1.45] text-[#636361]">O'yin, rejim va qoidalarni tanlang. So'zlar «{dictionary?.title ?? "—"}» lug'atidan olinadi.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-[6px]">
          {PRESETS.map((preset) => <button key={preset.title} type="button" onClick={() => openCreate(preset.settings)} className="cursor-pointer rounded-full border border-[#EAEAEA] bg-white px-[12px] py-[6px] text-[12px] font-medium text-[#636361] hover:border-[#1B6E66] hover:text-[#1B6E66]">{preset.title}</button>)}
        </div>
        <button type="button" onClick={() => openCreate(DEFAULT_SETTINGS)} disabled={!dictionary} className="flex cursor-pointer items-center justify-center gap-[8px] rounded-[14px] bg-[#1F201D] py-[13px] text-[15px] font-semibold text-white transition-colors duration-200 hover:bg-[#1B6E66] disabled:cursor-default disabled:opacity-60">
          <img src="/icons/games/play-white.svg" alt="" className="size-[16px]" />
          Xona yaratish
        </button>
      </div>

      <form onSubmit={join} className="flex flex-col justify-between gap-[12px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
        <div className="flex items-start gap-[14px]">
          <span className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-white">
            <img src="/icons/social/log-in-dark.svg" alt="" className="size-[18px]" />
          </span>
          <div className="flex flex-col gap-[4px]">
            <p className="text-[16px] font-semibold">Kod orqali kirish</p>
            <p className="text-[13px] leading-[1.45] text-[#636361]">Do'stingiz yuborgan 6 xonali kodni kiriting</p>
          </div>
        </div>
        <div className="flex gap-[8px]">
          <input
            value={code}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
              setNeedsPassword(false)
              setJoinError("")
            }}
            placeholder="K7M2QX"
            aria-label="Xona kodi"
            className="min-w-0 flex-1 rounded-[14px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-center font-mono text-[20px] font-semibold uppercase tracking-[0.3em] outline-none placeholder:text-[#D9D9D6] focus:border-[#1B6E66]"
          />
          {needsPassword && <input
            type="password"
            autoFocus
            value={password}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            placeholder="Parol"
            aria-label="Xona paroli"
            className="w-[150px] animate-[fade-in_180ms_ease-out] rounded-[14px] border border-[#D9D9D6] bg-white px-[14px] text-[14px] outline-none focus:border-[#1B6E66]"
          />}
        </div>
        {joinError && <p className="rounded-[10px] bg-[#FDECEA] px-[12px] py-[8px] text-[12px] text-[#B42318]">{joinError}</p>}
        <button type="submit" disabled={isPending || code.length !== 6} className="flex cursor-pointer items-center justify-center gap-[8px] rounded-[14px] bg-[#1B6E66] py-[13px] text-[15px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-default disabled:opacity-50">
          <img src="/icons/social/log-in-white.svg" alt="" className="size-[15px]" />
          Kirish
        </button>
      </form>
    </div>

    <div className="grid grid-cols-2 items-start gap-[16px]">
      <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[14px]">
        <p className="px-[6px] text-[15px] font-semibold">Mening xonalarim</p>
        {rooms.mine.map((room) => <RoomCard key={room.id} room={room} />)}
        {!rooms.mine.length && <p className="px-[6px] py-[10px] text-[13px] text-[#636361]">Faol xonangiz yo'q. Yangi xona yarating yoki kod bilan kiring.</p>}
      </div>

      <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[14px]">
        <p className="px-[6px] text-[15px] font-semibold">Ochiq xonalar</p>
        {rooms.open.map((room) => <RoomCard key={room.id} room={room} />)}
        {!rooms.open.length && <p className="px-[6px] py-[10px] text-[13px] text-[#636361]">Hozir ochiq xona yo'q. O'zingiz yarating!</p>}
      </div>
    </div>

    {isCreating && <Modal
      isSide
      icon="/icons/social/users.svg"
      title="Yangi xona"
      description={"So'zlar «" + (dictionary?.title ?? "—") + "» lug'atidan olinadi"}
      error={error}
      onClose={() => setIsCreating(false)}
      onSubmit={(e) => {
        e.preventDefault()
        create()
      }}
      submitText="Xona yaratish"
      submitIcon="/icons/games/play-white.svg"
      isPending={isPending}
    >
      <RoomSettings value={settings} onChange={setSettings} isLocked={isLocked} onLockChange={setIsLocked} />
    </Modal>}
  </div>
}
