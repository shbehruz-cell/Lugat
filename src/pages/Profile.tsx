import {useEffect,useState} from "react"
import {Link,useLoaderData,useNavigate,useSearchParams} from "react-router"
import Dropdown from "../common/Dropdown.tsx"
import ProfileHero from "../common/ProfileHero.tsx"
import {Switch} from "../common/fields.tsx"
import {type IPublicProfile,gameTitle,modeTitle,timeAgo} from "../common/social.ts"
import {clearToken,request} from "../common/request.ts"
import {type IDictionary} from "../common/types.ts"
import {useSend} from "../common/useSend.ts"
import {formatNumber} from "../common/utils.ts"

interface IProfile {
  id: number
  username: string
  first_name: string | null
  last_name: string | null
  created_at: string
  roles: string[]
  settings: {
    default_dictionary_id: number | null
    pronunciation: string | null
    daily_goal: number
    is_private: boolean
    password_changed_at: string | null
  }
  stats: {
    learned_count: number
    streak_days: number
    list_count: number
  }
  pending_password_request: boolean
}

interface ISummary {
  daily_goal: number
  today_count: number
}

interface IProfileData {
  profile: IProfile
  dictionaries: IDictionary[]
  summary: ISummary | null
  publicProfile: IPublicProfile | null
}

const pronunciations = ["US", "UK"]
const goals = [10, 20, 30, 50]

export async function profileLoader(): Promise<IProfileData> {
  const [profile, dictionaries, summary] = await Promise.all([
    request<IProfile>("/profile"),
    request<IDictionary[]>("/dictionaries"),
    request<ISummary>("/word-progress/summary").catch(() => null),
  ])
  const publicProfile = await request<IPublicProfile>("/friends/profile/" + encodeURIComponent(profile.username)).catch(() => null)
  return {profile, dictionaries, summary, publicProfile}
}

function formatAgo(value: string): string {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000)
  if (days < 1) {
    return "bugun"
  }

  if (days < 30) {
    return days + " kun oldin"
  }

  if (days < 365) {
    return Math.floor(days / 30) + " oy oldin"
  }

  return Math.floor(days / 365) + " yil oldin"
}

function getDevice(): string {
  const agent = navigator.userAgent
  const browser = /Edg\//.test(agent) ? "Edge" : /OPR\//.test(agent) ? "Opera" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "Brauzer"
  const system = /Windows/.test(agent) ? "Windows" : /Android/.test(agent) ? "Android" : /iPhone|iPad|iPod/.test(agent) ? "iOS" : /Mac OS X|Macintosh/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "noma'lum"
  return browser + "·" + system
}

function Row({icon, title, text, children}: {icon: string, title: string, text: string, children: React.ReactNode}) {
  return <div className="flex items-center gap-[14px]">
    <div className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white">
      <img src={icon} alt="" className="size-[18px]" />
    </div>
    <div className="flex flex-1 flex-col">
      <p className="text-[14px] font-semibold">{title}</p>
      <p className="text-[12px] text-[#636361]">{text}</p>
    </div>
    {children}
  </div>
}

function Modal({onClose, children}: {onClose: () => void, children: React.ReactNode}) {
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose()
      }
    }

    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [onClose])

  return <div onClick={onClose} className="fixed inset-0 z-50 flex animate-[fade-in_180ms_ease-out] items-center justify-center bg-[#1F201D66] font-['Instrument_Sans'] text-[#1F201D]">
    <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="relative flex w-[500px] animate-[fade-up_220ms_ease-out] flex-col gap-[22px] rounded-[24px] bg-white p-[28px] shadow-[0_24px_48px_-8px_#00000052]">
      {children}
    </div>
  </div>
}

export default function Profile() {
  const {profile, dictionaries, summary, publicProfile} = useLoaderData<typeof profileLoader>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const {error, setError, isPending, send} = useSend()
  const [isPasswordOpen, setIsPasswordOpen] = useState(false)
  const [isLogoutOpen, setIsLogoutOpen] = useState(searchParams.get("logout") === "1")
  const settings = profile.settings
  const dictionaryId = settings.default_dictionary_id ?? dictionaries.find((item) => item.is_active)?.id ?? dictionaries[0]?.id ?? ""
  const device = getDevice()

  function saveSettings(body: {default_dictionary_id?: number, pronunciation?: string, daily_goal?: number, is_private?: boolean}) {
    send("/profile/settings", "PATCH", body)
  }

  async function requestPassword() {
    if (await send("/password-requests", "POST")) {
      setIsPasswordOpen(false)
    }
  }

  function closeLogout() {
    setIsLogoutOpen(false)
    if (searchParams.has("logout")) {
      const next = new URLSearchParams(searchParams)
      next.delete("logout")
      setSearchParams(next, {replace: true})
    }
  }

  function closePassword() {
    setError("")
    setIsPasswordOpen(false)
  }

  function logout() {
    clearToken()
    navigate("/login")
  }

  const publicStats = publicProfile?.stats ?? null
  return <div className="flex flex-col gap-[18px]">
    <ProfileHero
      person={{id: profile.id, username: profile.username, first_name: profile.first_name ?? "", last_name: profile.last_name ?? ""}}
      createdAt={profile.created_at}
      badges={[...profile.roles, ...(settings.is_private ? ["Yopiq profil"] : [])]}
      stats={[
        {value: formatNumber(profile.stats.learned_count), label: "so'z o'rganildi"},
        {value: String(profile.stats.streak_days), label: "kunlik seriya"},
        {value: String(profile.stats.list_count), label: "ro'yxat"},
        {value: String(publicStats?.friend_count ?? 0), label: "do'st"},
        {value: String(publicStats?.room_wins ?? 0), label: "multiplayer g'alaba"},
      ]}
    >
      <Link to="/friends" className="flex items-center gap-[8px] rounded-[12px] bg-white/12 px-[14px] py-[10px] text-[13px] font-semibold text-white hover:bg-white/20">
        <img src="/icons/social/users-white.svg" alt="" className="size-[15px]" />
        Do'stlar
      </Link>
    </ProfileHero>

    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,380px)] items-start gap-[18px]">
      <div className="flex flex-col gap-[18px]">
        <div className="flex flex-col gap-[18px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <div className="flex flex-col gap-[2px]">
            <h2 className="text-[15px] font-semibold">Afzalliklar</h2>
            <p className="text-[12px] text-[#636361]">O'zgarishlar darhol saqlanadi</p>
          </div>

          <div className="grid grid-cols-2 gap-[10px]">
            <Dropdown
              label="Standart lug'at"
              icon="/icons/profile/book-open.svg"
              value={Number(dictionaryId)}
              onChange={(value) => saveSettings({default_dictionary_id: value})}
              isDisabled={isPending}
              options={dictionaries.map((item) => ({value: item.id, title: item.title}))}
            />
            <Dropdown
              label="Kunlik maqsad"
              icon="/icons/profile/trending-up.svg"
              value={settings.daily_goal}
              onChange={(value) => saveSettings({daily_goal: value})}
              isDisabled={isPending}
              align="right"
              options={goals.map((item) => ({value: item, title: item + " ta so'z", hint: item === 20 ? "tavsiya" : undefined}))}
            />
          </div>

          <Row icon="/icons/profile/volume.svg" title="Talaffuz" text="Birinchi navbatda ijro etiladi">
            <div className="flex gap-[4px] rounded-full bg-white p-[4px]">
              {pronunciations.map((item) => <button
                key={item}
                type="button"
                disabled={isPending}
                onClick={() => saveSettings({pronunciation: item})}
                className={"cursor-pointer rounded-full px-[14px] py-[5px] text-[13px] font-semibold transition-colors " + (settings.pronunciation === item ? "bg-[#1F201D] text-white" : "text-[#636361] hover:text-[#1F201D]")}
              >{item}</button>)}
            </div>
          </Row>

          <Row icon="/icons/globe.svg" title="Interfeys tili" text="Menyu va tugmalar tili">
            <p className="rounded-full bg-white px-[12px] py-[6px] text-[13px] font-medium">O'zbekcha</p>
          </Row>
          {error && !isPasswordOpen && <p role="alert" className="rounded-[10px] bg-[#FDECEA] px-[12px] py-[8px] text-[12px] text-[#B42318]">{error}</p>}
        </div>

        <div className="flex flex-col gap-[16px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <h2 className="text-[15px] font-semibold">Maxfiylik</h2>
          <Row icon="/icons/social/lock.svg" title="Yopiq profil" text={settings.is_private ? "Statistikangizni faqat siz ko'rasiz" : "Boshqalar statistikangiz va natijalaringizni ko'ra oladi"}>
            <Switch checked={settings.is_private} onChange={isPending ? undefined : () => saveSettings({is_private: !settings.is_private})} />
          </Row>
          <div className="flex gap-[10px] rounded-[12px] bg-white px-[14px] py-[10px]">
            <img src="/icons/info.svg" alt="" className="mt-px size-[14px] shrink-0" />
            <p className="text-[12px] leading-[1.45] text-[#636361]">Ism va username har doim ko'rinadi, shunda do'stlaringiz sizni topa oladi. Yopiq profilda o'rganilgan so'zlar, seriya va o'yin natijalari yashiriladi.</p>
          </div>
        </div>

        <div className="flex flex-col gap-[8px] rounded-[24px] bg-[#F5F7F7] p-[16px]">
          <div className="flex items-center justify-between px-[6px] pb-[2px]">
            <h2 className="text-[15px] font-semibold">So'nggi multiplayer o'yinlar</h2>
            <Link to="/games/rooms" className="text-[13px] font-medium text-[#1B6E66] hover:underline">Xonalar</Link>
          </div>
          {publicStats?.recent_rooms.map((room) => <div key={room.id} className="flex items-center gap-[12px] rounded-[14px] bg-white px-[14px] py-[10px]">
            <span className={"flex size-[32px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold " + (room.place === 1 ? "bg-[#FEF3C7]" : "bg-[#F5F7F7] text-[#636361]")}>
              {room.place === 1 ? <img src="/icons/social/crown.svg" alt="1-o'rin" className="size-[15px]" /> : room.place}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-[14px] font-semibold">{gameTitle(room.game)}</p>
              <p className="truncate text-[12px] text-[#8C8C88]">{modeTitle(room.mode)} · {room.players} o'yinchi · {timeAgo(room.finished_at)}</p>
            </div>
            <p className="font-['Instrument_Serif'] text-[24px] leading-none">{room.score}</p>
          </div>)}
          {!publicStats?.recent_rooms.length && <p className="px-[6px] py-[14px] text-center text-[13px] text-[#636361]">Hali multiplayer o'yin yo'q. Do'stlaringiz bilan birinchi o'yinni boshlang!</p>}
        </div>
      </div>

      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col gap-[16px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <h2 className="text-[15px] font-semibold">Hisob</h2>
          <Row icon="/icons/user.svg" title="Foydalanuvchi nomi" text={"@" + profile.username}>
            <p className="rounded-full bg-white px-[10px] py-[4px] text-[11px] text-[#8C8C88]">O'zgarmaydi</p>
          </Row>
          <Row icon="/icons/profile/shield.svg" title="Rol" text={profile.roles.length > 0 ? profile.roles.join(", ") : "—"}>
            <span />
          </Row>
          <Row icon="/icons/lock.svg" title="Parol" text={settings.password_changed_at ? "Oxirgi marta " + formatAgo(settings.password_changed_at) + " o'zgartirilgan" : "Administrator tomonidan boshqariladi"}>
            <span />
          </Row>
          <div className="flex gap-[10px] rounded-[12px] bg-white px-[14px] py-[10px]">
            <img src="/icons/info.svg" alt="" className="mt-px size-[14px] shrink-0" />
            <p className="text-[12px] leading-[1.4] text-[#636361]">
              {profile.pending_password_request ? "So'rov yuborilgan. Administrator tez orada yangi vaqtinchalik parol beradi." : "Parolni administrator yangilaydi. So'rov yuborsangiz, odatda 1 soat ichida javob keladi."}
            </p>
          </div>
          <button
            type="button"
            disabled={profile.pending_password_request}
            onClick={() => setIsPasswordOpen(true)}
            className="flex cursor-pointer items-center justify-center gap-[8px] rounded-[12px] border border-[#EAEAEA] bg-white py-[10px] text-[13px] font-medium hover:bg-[#FAFAFA] disabled:cursor-default disabled:text-[#8C8C88]"
          >
            {!profile.pending_password_request && <img src="/icons/profile/key-dark.svg" alt="" className="size-[16px]" />}
            <p>{profile.pending_password_request ? "So'rov yuborilgan" : "Parolni tiklashni so'rash"}</p>
          </button>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <h2 className="text-[15px] font-semibold">Faol seans</h2>
          <div className="flex items-center gap-[12px]">
            <span className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white">
              <img src="/icons/profile/smartphone.svg" alt="" className="size-[18px]" />
            </span>
            <div className="flex flex-1 flex-col">
              <p className="text-[14px] font-semibold">{device.replace("·", " · ")}</p>
              <p className="text-[12px] text-[#1B6E66]">Hozir faol</p>
            </div>
            <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[3px] text-[11px] font-medium text-[#1B6E66]">Shu qurilma</p>
          </div>
        </div>

        <button type="button" onClick={() => setIsLogoutOpen(true)} className="flex cursor-pointer items-center justify-center gap-[8px] rounded-[14px] bg-[#FDECEA] py-[11px] text-[14px] font-semibold text-[#B42318] hover:bg-[#FBDAD6]">
          <img src="/icons/profile/log-out-red.svg" alt="" className="size-[18px]" />
          <p>Hisobdan chiqish</p>
        </button>
      </div>
    </div>

    {isPasswordOpen && <Modal onClose={closePassword}>
      <div className="flex gap-[16px]">
        <div className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
          <img src="/icons/profile/key-accent.svg" alt="" className="size-[18px]" />
        </div>
        <div className="flex flex-1 flex-col gap-[6px]">
          <h2 className="font-['Instrument_Serif'] text-[28px] leading-none">Parolni tiklash</h2>
          <p className="text-[13px] leading-[1.45] text-[#636361]">So'rov administratorga yuboriladi. Yangi vaqtinchalik parol sizga beriladi.</p>
        </div>
        <button type="button" onClick={closePassword} aria-label="Yopish" className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#F5F7F7]">
          <img src="/icons/profile/x.svg" alt="" className="size-[14px]" />
        </button>
      </div>
      {error && <p role="alert" className="rounded-[10px] bg-[#FDECEA] px-[12px] py-[8px] text-[12px] text-[#B42318]">{error}</p>}
      <div className="flex justify-end gap-[10px]">
        <button type="button" onClick={closePassword} className="rounded-[12px] border border-[#EAEAEA] bg-white px-[18px] py-[11px] text-[14px] font-medium">Bekor qilish</button>
        <button type="button" disabled={isPending} onClick={requestPassword} className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[11px] text-[14px] font-semibold text-white disabled:opacity-70">
          <p>{isPending ? "Yuborilmoqda…" : "So'rov yuborish"}</p>
        </button>
      </div>
    </Modal>}

    {isLogoutOpen && <Modal onClose={closeLogout}>
      <div className="flex gap-[16px]">
        <div className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-[#FDECEA]">
          <img src="/icons/profile/log-out-red.svg" alt="" className="size-[18px]" />
        </div>
        <div className="flex flex-1 flex-col gap-[6px]">
          <h2 className="font-['Instrument_Serif'] text-[28px] leading-none">Hisobdan chiqasizmi?</h2>
          <p className="text-[13px] leading-[1.45] text-[#636361]">
            {summary ? "Bugungi maqsadingiz: " + summary.today_count + " / " + summary.daily_goal + " so'z. Seriyangiz yo'qolmaydi, ertaga davom ettirishingiz mumkin." : "Seriyangiz yo'qolmaydi, ertaga davom ettirishingiz mumkin."}
          </p>
        </div>
        <button type="button" onClick={closeLogout} aria-label="Yopish" className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#F5F7F7]">
          <img src="/icons/profile/x.svg" alt="" className="size-[14px]" />
        </button>
      </div>
      <div className="flex justify-end gap-[10px]">
        <button type="button" onClick={closeLogout} className="rounded-[12px] border border-[#EAEAEA] bg-white px-[18px] py-[11px] text-[14px] font-medium">Qolish</button>
        <button type="button" onClick={logout} className="flex items-center gap-[8px] rounded-[12px] bg-[#B42318] px-[18px] py-[11px] text-[14px] font-semibold text-white">
          <img src="/icons/profile/log-out-white.svg" alt="" className="size-[16px]" />
          <p>Chiqish</p>
        </button>
      </div>
    </Modal>}
  </div>
}
