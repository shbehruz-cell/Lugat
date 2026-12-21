import {type ChangeEvent,type SyntheticEvent,useEffect,useEffectEvent,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate,useRevalidator} from "react-router"
import Avatar from "../../common/Avatar.tsx"
import {getErrorMessage,request} from "../../common/request.ts"
import {type IFriend,type IRoomPlayer,type IRoomSettings,type IRoomState,ROOM_GAMES,ROOM_MODES,fullName,gameTitle,modeTitle,profileLink} from "../../common/social.ts"
import RoomSettings from "./RoomSettings.tsx"
import {Modal} from "../../common/fields.tsx"
import RoomRound from "./RoomRound.tsx"

interface ILoaded {
  state: IRoomState
  offset: number
}

async function loadState(code: string): Promise<ILoaded> {
  const sentAt = Date.now()
  const state = await request<IRoomState>("/rooms/" + code)
  return {state, offset: new Date(state.server_time).getTime() - (sentAt + Date.now()) / 2}
}

export async function roomLoader({params}: LoaderFunctionArgs) {
  const code = (params.code ?? "").toUpperCase()
  const friends = await request<IFriend[]>("/friends").catch(() => [] as IFriend[])
  try {
    await request("/rooms/join", "POST", {code})
    return {code, friends, loaded: await loadState(code), needsPassword: false, error: ""}
  } catch (e) {
    const message = getErrorMessage(e)
    if (message === "parol kerak") {
      return {code, friends, loaded: null, needsPassword: true, error: ""}
    }

    return {code, friends, loaded: null, needsPassword: false, error: message}
  }
}

function toSettings(state: IRoomState): IRoomSettings {
  return {
    game: state.room.game,
    mode: state.room.mode,
    rounds: state.room.rounds,
    round_time: state.room.round_time,
    max_players: state.room.max_players,
    cefr_level: state.room.cefr_level ?? "",
    password: "",
  }
}

function explain(message: string) {
  const texts: Record<string, string> = {
    "xona topilmadi": "Bunday kodli xona topilmadi yoki u yopilgan.",
    "oyin allaqachon boshlangan": "Bu xonada o'yin allaqachon boshlangan. Tugashini kuting yoki boshqa xonaga kiring.",
    "xona toliq": "Xona to'lgan, bo'sh joy yo'q.",
    "ruxsat yoq": "Xonalar uchun ruxsat yangilanishi kerak: hisobdan chiqib, qayta kiring.",
    "siz bu xonada emassiz": "Siz bu xonada emassiz. Ehtimol, xona egasi sizni chiqargan.",
  }
  return texts[message] ?? message
}

function PasswordForm({code}: {code: string}) {
  const revalidator = useRevalidator()
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isPending, setIsPending] = useState(false)

  async function submit(e: SyntheticEvent) {
    e.preventDefault()
    setIsPending(true)
    setError("")
    try {
      await request("/rooms/join", "POST", {code, password})
      await revalidator.revalidate()
    } catch (err) {
      const message = getErrorMessage(err)
      setError(message === "parol notogri" ? "Parol noto'g'ri" : explain(message))
    } finally {
      setIsPending(false)
    }
  }

  return <form onSubmit={submit} className="mx-auto flex w-[420px] animate-[fade-up_260ms_ease-out] flex-col items-center gap-[14px] rounded-[26px] bg-[#F5F7F7] px-[28px] py-[36px] text-center">
    <span className="flex size-[52px] items-center justify-center rounded-full bg-white">
      <img src="/icons/social/lock.svg" alt="" className="size-[22px]" />
    </span>
    <p className="font-['Instrument_Serif'] text-[32px] leading-none">Parolli xona</p>
    <p className="text-[14px] text-[#636361]"><span className="font-mono font-semibold tracking-[0.12em] text-[#1B6E66]">{code}</span> xonasiga kirish uchun parolni kiriting</p>
    <input
      type="password"
      autoFocus
      value={password}
      onChange={(e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
      placeholder="Parol"
      aria-label="Xona paroli"
      className="w-full rounded-[12px] border border-[#D9D9D6] bg-white px-[14px] py-[11px] text-[14px] outline-none focus:border-[#1B6E66]"
    />
    {error && <p className="w-full rounded-[10px] bg-[#FDECEA] px-[12px] py-[8px] text-[12px] text-[#B42318]">{error}</p>}
    <button type="submit" disabled={isPending || !password} className="w-full cursor-pointer rounded-[12px] bg-[#1F201D] py-[12px] text-[14px] font-semibold text-white hover:bg-[#1B6E66] disabled:cursor-default disabled:opacity-60">Kirish</button>
    <Link to="/games/rooms" className="text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">Orqaga</Link>
  </form>
}

function Lives({lives}: {lives: number}) {
  return <span className="flex items-center gap-[2px]" aria-label={lives + " ta jon"}>
    {[0, 1, 2].map((i) => <img key={i} src={i < lives ? "/icons/social/heart.svg" : "/icons/social/heart-empty.svg"} alt="" className={"size-[13px] " + (i < lives ? "" : "opacity-70")} />)}
  </span>
}

function Scoreboard({players, isSurvival, phase}: {players: IRoomPlayer[],isSurvival: boolean,phase: string}) {
  return <div className="flex flex-col gap-[6px] max-h-[620px] overflow-y-auto rounded-[22px] bg-[#F5F7F7] p-[14px]">
    <p className="px-[6px] pb-[2px] text-[13px] font-semibold text-[#636361]">Natijalar</p>
    {players.map((player, i) => <div key={player.id} className={"flex items-center gap-[10px] rounded-[14px] px-[10px] py-[8px] transition-colors duration-300 " + (player.is_me ? "bg-white shadow-[0_0_0_1.5px_#1B6E66]" : "bg-white")}>
      <p className="w-[16px] text-center text-[13px] font-semibold text-[#8C8C88]">{i + 1}</p>
      <Avatar person={player} size={30} isOnline={player.is_online} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={player.is_me ? "/profile" : profileLink(player.username)} className={"truncate text-[13px] font-semibold hover:text-[#1B6E66] " + (isSurvival && player.lives <= 0 ? "text-[#8C8C88] line-through" : "")}>{player.username}{player.is_me ? " (siz)" : ""}</Link>
        {isSurvival ? <Lives lives={player.lives} /> : <p className="text-[11px] text-[#8C8C88]">{player.correct} ta to'g'ri</p>}
      </div>
      {phase === "question" && <span className={"size-[8px] rounded-full transition-colors duration-300 " + (player.has_answered ? "bg-[#1B6E66]" : "bg-[#D9D9D6]")} title={player.has_answered ? "Javob berdi" : "O'ylayapti"} />}
      <p key={player.score} className="w-[48px] animate-[pop-in_240ms_ease-out] text-right font-['Instrument_Serif'] text-[22px] leading-none">{player.score}</p>
    </div>)}
  </div>
}

export default function Room() {
  const {code, friends, loaded: initial, needsPassword, error: loadError} = useLoaderData<typeof roomLoader>()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<ILoaded | null>(initial)
  const [seenInitial, setSeenInitial] = useState(initial)
  if (seenInitial !== initial) {
    setSeenInitial(initial)
    setLoaded(initial)
  }

  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const [invited, setInvited] = useState<number[]>([])
  const [isPending, setIsPending] = useState(false)
  const [draft, setDraft] = useState<IRoomSettings | null>(null)
  const [isLocked, setIsLocked] = useState<boolean | null>(null)
  const [copied, setCopied] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const state = loaded?.state ?? null
  const phase = state?.phase ?? "lobby"

  async function refresh() {
    try {
      setLoaded(await loadState(code))
      setError("")
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  const poll = useEffectEvent(() => {
    refresh()
  })

  useEffect(() => {
    if (!initial) {
      return
    }

    const delay = phase === "lobby" ? 1500 : phase === "finished" ? 5000 : 700
    const timer = setTimeout(poll, delay)
    return () => clearTimeout(timer)
  }, [initial, loaded, phase])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [])

  if (needsPassword) {
    return <div className="pt-[40px]"><PasswordForm code={code} /></div>
  }

  const shownError = loadError || (error === "siz bu xonada emassiz" || error === "xona topilmadi" ? error : "")
  if (!state || shownError) {
    return <div className="mx-auto mt-[40px] flex w-[460px] flex-col items-center gap-[12px] rounded-[26px] border border-dashed border-[#D9D9D6] px-[28px] py-[44px] text-center">
      <p className="font-['Instrument_Serif'] text-[32px] leading-none">Xonaga kirib bo'lmadi</p>
      <p className="text-[14px] text-[#636361]">{explain(shownError || "xona topilmadi")}</p>
      <Link to="/games/rooms" className="rounded-[12px] bg-[#1F201D] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#1B6E66]">Xonalarga qaytish</Link>
    </div>
  }

  const {room, players} = state
  const serverNow = now + (loaded?.offset ?? 0)
  const me = players.find((player) => player.is_me)
  const isSurvival = room.mode === "survival"
  const settings = draft ?? toSettings(state)
  const locked = isLocked ?? room.has_password
  const outside = friends.filter((friend) => !players.some((player) => player.id === friend.user.id))
  const game = ROOM_GAMES.find((item) => item.key === room.game)
  const mode = ROOM_MODES.find((item) => item.key === room.mode)

  async function act(url: string, body?: unknown, message?: string) {
    setIsPending(true)
    setError("")
    setNotice("")
    try {
      await request(url, "POST", body)
      if (message) {
        setNotice(message)
      }
      await refresh()
      return true
    } catch (e) {
      setError(getErrorMessage(e))
      return false
    } finally {
      setIsPending(false)
    }
  }

  function openSettings() {
    setError("")
    setIsEditing(true)
  }

  function closeSettings() {
    setDraft(null)
    setIsLocked(null)
    setError("")
    setIsEditing(false)
  }

  async function saveSettings() {
    if (!draft && isLocked === null) {
      setIsEditing(false)
      return
    }

    if (locked && !room.has_password && settings.password.trim().length < 4) {
      setError("Parol kamida 4 ta belgidan iborat bo'lsin")
      return
    }

    setIsPending(true)
    setError("")
    try {
      await request("/rooms/" + code, "PATCH", {
        game: settings.game,
        mode: settings.mode,
        rounds: settings.rounds,
        round_time: settings.round_time,
        max_players: settings.max_players,
        cefr_level: settings.cefr_level || null,
        ...(!locked ? {password: null} : settings.password.trim() ? {password: settings.password.trim()} : {}),
      })
      setDraft(null)
      setIsLocked(null)
      setIsEditing(false)
      setNotice("Sozlamalar saqlandi")
      await refresh()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsPending(false)
    }
  }

  async function leave() {
    setIsPending(true)
    try {
      await request("/rooms/" + code + "/leave", "POST")
      await navigate("/games/rooms")
    } catch (e) {
      setError(getErrorMessage(e))
      setIsPending(false)
    }
  }

  async function kick(player: IRoomPlayer) {
    setIsPending(true)
    setError("")
    try {
      await request("/rooms/" + code + "/players/" + player.id, "DELETE")
      setNotice(player.username + " xonadan chiqarildi")
      await refresh()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsPending(false)
    }
  }

  async function invite(friend: IFriend) {
    if (await act("/rooms/" + code + "/invite", {user_id: friend.user.id})) {
      setInvited([...invited, friend.user.id])
    }
  }

  async function copyCode() {
    await navigator.clipboard?.writeText(room.code).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const isDirty = draft !== null || isLocked !== null
  const winner = phase === "finished" ? players[0] : null

  return <div className="flex flex-col gap-[18px]">
    <div className="flex items-center justify-between gap-[12px]">
      <Link to="/games/rooms" className="flex items-center gap-[8px] rounded-full bg-[#F5F7F7] py-[6px] pl-[10px] pr-[14px] text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">
        <img src="/icons/admin/arrow-left.svg" alt="" className="size-[14px]" />
        Xonalar
      </Link>
      <div className="flex items-center gap-[8px]">
        <div className="flex items-center gap-[10px] rounded-full bg-[#F5F7F7] py-[5px] pl-[5px] pr-[14px]">
          <span className="flex size-[30px] items-center justify-center rounded-full bg-[#1F201D]">
            <img src={"/icons/social/" + room.game + "-white.svg"} alt="" className="size-[15px]" />
          </span>
          <p className="text-[14px] font-semibold">{gameTitle(room.game)}</p>
          <p className="text-[12px] text-[#8C8C88]">{modeTitle(room.mode)}</p>
        </div>
        <button type="button" onClick={copyCode} title="Kodni nusxalash" className="flex cursor-pointer items-center gap-[8px] rounded-full border border-[#EAEAEA] bg-white px-[14px] py-[8px] hover:bg-[#F5F7F7]">
          <span className="font-mono text-[14px] font-semibold tracking-[0.2em] text-[#1B6E66]">{room.code}</span>
          {room.has_password && <img src="/icons/social/lock.svg" alt="Parolli" className="size-[13px]" />}
          <img src={copied ? "/icons/games/check.svg" : "/icons/social/copy.svg"} alt="" className="size-[14px]" />
        </button>
        <button type="button" onClick={leave} disabled={isPending} className="flex cursor-pointer items-center gap-[6px] rounded-full border border-[#F3C5C0] bg-white px-[14px] py-[8px] text-[13px] font-semibold text-[#B42318] hover:bg-[#FDECEA] disabled:opacity-60">
          <img src="/icons/social/door-red.svg" alt="" className="size-[14px]" />
          Chiqish
        </button>
      </div>
    </div>

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{explain(error)}</p>}
    {notice && <p key={notice} className="animate-[fade-down_200ms_ease-out] rounded-[12px] bg-[#E3F0EE] px-[14px] py-[10px] text-[13px] font-medium text-[#1B6E66]">{notice}</p>}

    {phase === "lobby" && <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-[16px]">
      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-[2px]">
              <p className="text-[15px] font-semibold">O'yinchilar</p>
              <p className="text-[12px] text-[#636361]">{players.length} / {room.max_players} · «{room.dictionary.title}»</p>
            </div>
            {room.is_owner ? <button type="button" onClick={() => act("/rooms/" + code + "/start")} disabled={isPending || players.length < 2} className="flex cursor-pointer items-center gap-[8px] rounded-[12px] bg-[#1F201D] px-[18px] py-[12px] text-[14px] font-semibold text-white transition-colors duration-200 hover:bg-[#1B6E66] disabled:cursor-default disabled:opacity-50">
              <img src="/icons/games/play-white.svg" alt="" className="size-[15px]" />
              {players.length < 2 ? "Kamida 2 o'yinchi kerak" : "O'yinni boshlash"}
            </button> : <p className="flex items-center gap-[8px] rounded-full bg-white px-[14px] py-[8px] text-[13px] text-[#636361]">
              <span className="size-[8px] animate-pulse rounded-full bg-[#1B6E66]" />
              Xona egasi o'yinni boshlashini kuting
            </p>}
          </div>
          <div className="grid grid-cols-4 gap-[10px]">
            {players.map((player) => <div key={player.id} className="group relative flex animate-[pop-in_240ms_ease-out] flex-col items-center gap-[8px] rounded-[16px] bg-white px-[10px] py-[16px] text-center">
              {player.is_owner && <img src="/icons/social/crown.svg" alt="Xona egasi" className="absolute left-[10px] top-[10px] size-[15px]" />}
              {room.is_owner && !player.is_me && <button type="button" onClick={() => kick(player)} aria-label={player.username + " ni chiqarish"} className="absolute right-[8px] top-[8px] flex size-[24px] cursor-pointer items-center justify-center rounded-[6px] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#FDECEA]">
                <img src="/icons/social/x-red.svg" alt="" className="size-[12px]" />
              </button>}
              <Link to={player.is_me ? "/profile" : profileLink(player.username)} className="group flex w-full min-w-0 flex-col items-center gap-[8px]">
                <Avatar person={player} size={48} isOnline={player.is_online} />
                <span className="flex w-full min-w-0 flex-col">
                  <span className="truncate text-[14px] font-semibold group-hover:text-[#1B6E66]">{fullName(player)}</span>
                  <span className="truncate text-[12px] text-[#8C8C88]">@{player.username}{player.is_me ? " · siz" : ""}</span>
                </span>
              </Link>
            </div>)}
            {Array.from({length: Math.max(0, Math.min(room.max_players, 4) - players.length)}, (_, i) => <div key={i} className="flex flex-col items-center justify-center gap-[6px] rounded-[16px] border border-dashed border-[#D9D9D6] px-[10px] py-[16px] text-center">
              <span className="size-[48px] rounded-full bg-[#EDEDED]" />
              <p className="text-[12px] text-[#8C8C88]">Bo'sh joy</p>
            </div>)}
          </div>
        </div>

        <div className="flex flex-col gap-[10px]">
          <div className="flex items-center justify-between px-[4px]">
            <p className="text-[15px] font-semibold">Xona sozlamalari</p>
            {room.is_owner && <button type="button" onClick={openSettings} className="flex cursor-pointer items-center gap-[6px] rounded-[10px] border border-[#D9D9D6] bg-white px-[12px] py-[7px] text-[13px] font-semibold hover:bg-[#F5F7F7]">
              <img src="/icons/admin/pencil.svg" alt="" className="size-[14px]" />
              O'zgartirish
            </button>}
          </div>
          <div className="grid grid-cols-3 gap-[10px]">
          <div className="flex flex-col gap-[6px] rounded-[18px] bg-[#F5F7F7] px-[16px] py-[14px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">O'yin</p>
            <p className="font-['Instrument_Serif'] text-[24px] leading-none">{game?.title}</p>
            <p className="text-[12px] text-[#636361]">{game?.description}</p>
          </div>
          <div className="flex flex-col gap-[6px] rounded-[18px] bg-[#F5F7F7] px-[16px] py-[14px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Rejim</p>
            <p className="font-['Instrument_Serif'] text-[24px] leading-none">{mode?.title}</p>
            <p className="text-[12px] text-[#636361]">{mode?.description}</p>
          </div>
          <div className="flex flex-col gap-[6px] rounded-[18px] bg-[#F5F7F7] px-[16px] py-[14px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Qoidalar</p>
            <p className="font-['Instrument_Serif'] text-[24px] leading-none">{room.rounds} raund</p>
            <p className="text-[12px] text-[#636361]">Har biriga {room.round_time} soniya{room.cefr_level ? " · " + room.cefr_level.toUpperCase() + " daraja" : ""}{room.has_password ? " · parolli" : ""}</p>
          </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col items-center gap-[10px] rounded-[22px] px-[20px] py-[22px] text-center text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9FD3CC]">Xona kodi</p>
          <p className="font-mono text-[40px] font-semibold leading-none tracking-[0.2em]">{room.code}</p>
          <p className="text-[12px] text-white/70">{room.has_password ? "Kod va parolni do'stingizga yuboring" : "Kodni do'stingizga yuboring"}</p>
          <button type="button" onClick={copyCode} className="flex cursor-pointer items-center gap-[6px] rounded-[10px] bg-white/10 px-[12px] py-[7px] text-[13px] font-medium hover:bg-white/20">{copied ? "Nusxalandi!" : "Kodni nusxalash"}</button>
        </div>

        <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[14px]">
          <p className="px-[6px] text-[15px] font-semibold">Do'stlarni taklif qilish</p>
          {outside.map((friend) => {
            const isInvited = invited.includes(friend.user.id)
            return <div key={friend.id} className="flex items-center gap-[10px] rounded-[14px] bg-white px-[12px] py-[9px]">
              <Link to={profileLink(friend.user.username)} className="flex min-w-0 flex-1 items-center gap-[10px] hover:text-[#1B6E66]">
                <Avatar person={friend.user} size={32} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-semibold">{fullName(friend.user)}</span>
                  <span className="truncate text-[12px] text-[#8C8C88]">@{friend.user.username}</span>
                </span>
              </Link>
              <button type="button" onClick={() => invite(friend)} disabled={isPending || isInvited} className={"flex cursor-pointer items-center gap-[6px] rounded-[10px] px-[10px] py-[6px] text-[12px] font-semibold disabled:cursor-default " + (isInvited ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#1F201D] text-white hover:bg-[#1B6E66]")}>
                {!isInvited && <img src="/icons/social/send.svg" alt="" className="size-[12px] brightness-0 invert" />}
                {isInvited ? "Yuborildi" : "Taklif"}
              </button>
            </div>
          })}
          {!friends.length && <p className="px-[6px] py-[8px] text-[13px] text-[#636361]">Taklif qilish uchun avval <Link to="/friends?tab=search" className="font-medium text-[#1B6E66]">do'st qo'shing</Link>.</p>}
          {!!friends.length && !outside.length && <p className="px-[6px] py-[8px] text-[13px] text-[#636361]">Barcha do'stlaringiz xonada</p>}
        </div>
      </div>
    </div>}

    {isEditing && <Modal
      isSide
      icon="/icons/admin/pencil.svg"
      title="Xona sozlamalari"
      description="O'zgarishlar barcha o'yinchilarga darhol ko'rinadi"
      error={error}
      onClose={closeSettings}
      onSubmit={(e) => {
        e.preventDefault()
        saveSettings()
      }}
      submitText="Saqlash"
      submitIcon="/icons/admin/save-white.svg"
      isPending={isPending}
      isDirty={isDirty}
    >
      <RoomSettings value={settings} onChange={setDraft} isLocked={locked} onLockChange={setIsLocked} hasPassword={room.has_password} />
    </Modal>}

    {phase !== "lobby" && phase !== "finished" && <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-[16px]">
      <RoomRound key={room.current_round} code={code} state={state} serverNow={serverNow} isOut={isSurvival && !!me && me.lives <= 0} onAnswered={refresh} />
      <Scoreboard players={players} isSurvival={isSurvival} phase={phase} />
    </div>}

    {phase === "finished" && winner && <div className="flex animate-[fade-up_260ms_ease-out] flex-col gap-[16px]">
      <div className="relative flex flex-col items-center gap-[14px] overflow-hidden rounded-[26px] px-[28px] py-[32px] text-center text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FC9C2]">O'yin tugadi</p>
        <p className="font-['Instrument_Serif'] text-[52px] leading-none">{winner.is_me ? "Siz g'olibsiz!" : winner.username + " g'olib!"}</p>
        <div className="mt-[10px] flex items-end gap-[14px]">
          {[1, 0, 2].map((place) => {
            const player = players[place]
            if (!player) {
              return null
            }

            return <div key={player.id} style={{animationDelay: place * 120 + "ms"}} className="flex animate-[fade-up_320ms_ease-out_both] flex-col items-center gap-[8px]">
              {place === 0 && <img src="/icons/social/crown.svg" alt="" className="size-[22px]" />}
              <Avatar person={player} size={place === 0 ? 56 : 44} />
              <p className="max-w-[120px] truncate text-[13px] font-semibold">{player.username}</p>
              <div className={"flex w-[110px] flex-col items-center justify-start gap-[2px] rounded-t-[14px] bg-white/10 pt-[10px] " + (place === 0 ? "h-[96px]" : place === 1 ? "h-[72px]" : "h-[54px]")}>
                <p className="font-['Instrument_Serif'] text-[28px] leading-none">{player.score}</p>
                <p className="text-[11px] text-white/60">{place + 1}-o'rin</p>
              </div>
            </div>
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 items-start gap-[16px]">
        <div className="flex flex-col gap-[6px] rounded-[22px] bg-[#F5F7F7] p-[14px]">
          <p className="px-[6px] pb-[4px] text-[15px] font-semibold">Yakuniy jadval</p>
          {players.map((player, i) => <div key={player.id} className={"flex items-center gap-[10px] rounded-[14px] bg-white px-[12px] py-[9px] " + (player.is_me ? "shadow-[0_0_0_1.5px_#1B6E66]" : "")}>
            <p className="w-[18px] text-center text-[13px] font-semibold text-[#8C8C88]">{i + 1}</p>
            <Link to={player.is_me ? "/profile" : profileLink(player.username)} className="flex min-w-0 flex-1 items-center gap-[10px] hover:text-[#1B6E66]">
              <Avatar person={player} size={30} />
              <span className="truncate text-[14px] font-semibold">{fullName(player)}</span>
            </Link>
            <p className="text-[12px] text-[#8C8C88]">{player.correct} / {state.history.length} to'g'ri</p>
            {isSurvival && <Lives lives={player.lives} />}
            <p className="w-[56px] text-right font-['Instrument_Serif'] text-[24px] leading-none">{player.score}</p>
          </div>)}
        </div>
        <div className="flex flex-col gap-[6px] rounded-[22px] bg-[#F5F7F7] p-[14px]">
          <p className="px-[6px] pb-[4px] text-[15px] font-semibold">O'yindagi so'zlar</p>
          {state.history.map((item, i) => <div key={i} className="flex items-center gap-[12px] rounded-[14px] bg-white px-[14px] py-[9px]">
            <p className="font-['Instrument_Serif'] text-[20px] leading-none">{item.word}</p>
            <p className="flex-1 truncate text-[13px] text-[#636361]">{item.meaning}</p>
          </div>)}
        </div>
      </div>

      <div className="flex justify-center gap-[10px]">
        <Link to="/games/rooms" className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] py-[12px] text-[14px] font-medium hover:bg-[#F5F7F7]">Boshqa xona</Link>
        {room.is_owner ? <button type="button" onClick={() => act("/rooms/" + code + "/restart")} disabled={isPending} className="flex cursor-pointer items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:opacity-60">
          <img src="/icons/games/play-white.svg" alt="" className="size-[16px]" />
          Qayta o'ynash
        </button> : <p className="rounded-[12px] bg-[#F5F7F7] px-[16px] py-[12px] text-[13px] text-[#636361]">Xona egasi qayta o'yin ochishi mumkin</p>}
      </div>
    </div>}
  </div>
}
