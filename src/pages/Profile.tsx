import {type ChangeEvent,useEffect,useState} from "react"
import {useLoaderData,useNavigate,useSearchParams} from "react-router"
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
}

const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"]
const pronunciations = ["US", "UK"]
const goals = [10, 20, 30, 50]

export async function profileLoader(): Promise<IProfileData> {
  const [profile, dictionaries, summary] = await Promise.all([
    request<IProfile>("/profile"),
    request<IDictionary[]>("/dictionaries"),
    request<ISummary>("/word-progress/summary").catch(() => null),
  ])
  return {profile, dictionaries, summary}
}

function formatJoined(value: string): string {
  const date = new Date(value)
  return "A'zo: " + date.getFullYear() + "-yil " + months[date.getMonth()] + "dan"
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
  const {profile, dictionaries, summary} = useLoaderData<typeof profileLoader>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const {error, setError, isPending, send} = useSend()
  const [isPasswordOpen, setIsPasswordOpen] = useState(false)
  const [isLogoutOpen, setIsLogoutOpen] = useState(searchParams.get("logout") === "1")
  const settings = profile.settings
  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(" ")
  const dictionaryId = settings.default_dictionary_id ?? dictionaries.find((item) => item.is_active)?.id ?? dictionaries[0]?.id ?? ""
  const device = getDevice()

  function saveSettings(body: {default_dictionary_id?: number, pronunciation?: string, daily_goal?: number}) {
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

  const selectClass = "w-full cursor-pointer appearance-none rounded-[10px] border border-[#EAEAEA] bg-white py-[8px] pl-[12px] pr-[32px] text-[13px] font-medium outline-none focus:border-[#1B6E66]"
  return <div className="flex flex-col gap-[20px] px-[48px] py-[36px] font-['Instrument_Sans'] text-[#1F201D]">
    <div className="flex items-center gap-[22px] rounded-[28px] bg-[linear-gradient(155.54deg,#1F201D_0%,#16302E_55%,#125450_100%)] px-[28px] py-[28px]">
      <div className="flex size-[76px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
        <p className="font-['Instrument_Serif'] text-[40px] leading-none text-[#1B6E66]">{profile.username.charAt(0).toUpperCase()}</p>
      </div>
      <div className="flex flex-1 flex-col gap-[6px]">
        <h1 className="font-['Instrument_Serif'] text-[40px] leading-none text-white">{profile.username}</h1>
        <div className="flex items-center gap-[10px]">
          {profile.roles.length > 0 && <p className="rounded-full bg-[#FFFFFF24] px-[10px] py-[3px] text-[12px] font-medium text-white">{profile.roles.join(", ")}</p>}
          <p className="text-[13px] text-[#FFFFFFB8]">{fullName ? fullName + " · " : ""}{formatJoined(profile.created_at)}</p>
        </div>
      </div>
      <div className="flex gap-[32px]">
        {[
          [formatNumber(profile.stats.learned_count), "so'z o'rganildi"],
          [String(profile.stats.streak_days), "kunlik seriya"],
          [String(profile.stats.list_count), "ro'yxat"],
        ].map(([value, label]) => <div key={label} className="flex flex-col items-center">
          <p className="font-['Instrument_Serif'] text-[34px] leading-[1.2] text-white">{value}</p>
          <p className="text-[12px] text-[#99C7C4]">{label}</p>
        </div>)}
      </div>
    </div>

    <div className="grid grid-cols-[minmax(0,680px)_minmax(0,380px)] items-start gap-[20px]">
      <div className="flex flex-col gap-[20px]">
        <div className="flex flex-col gap-[20px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <h2 className="text-[15px] font-semibold">Afzalliklar</h2>

          <Row icon="/icons/globe.svg" title="Interfeys tili" text="Menyu va tugmalar tili">
            <div className="relative w-[110px]">
              <select value="uz" onChange={() => undefined} className={selectClass}>
                <option value="uz">O'zbekcha</option>
              </select>
              <img src="/icons/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[10px] size-[14px]" />
            </div>
          </Row>

          <Row icon="/icons/profile/book-open.svg" title="Standart lug'at" text="Kirganda shu lug'at ochiladi">
            <div className="relative min-w-[167px]">
              <select
                value={dictionaryId}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => saveSettings({default_dictionary_id: Number(e.target.value)})}
                disabled={isPending}
                className={selectClass}
              >
                {dictionaries.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
              <img src="/icons/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[10px] size-[14px]" />
            </div>
          </Row>

          <Row icon="/icons/profile/volume.svg" title="Talaffuz" text="Birinchi navbatda ijro etiladi">
            <div className="flex gap-[4px] rounded-full bg-white p-[4px]">
              {pronunciations.map((item) => <button
                key={item}
                type="button"
                disabled={isPending}
                onClick={() => saveSettings({pronunciation: item})}
                className={"rounded-full px-[14px] py-[5px] text-[13px] font-semibold " + (settings.pronunciation === item ? "bg-[#1F201D] text-white" : "text-[#636361]")}
              >{item}</button>)}
            </div>
          </Row>

          <Row icon="/icons/profile/trending-up.svg" title="Kunlik maqsad" text="Kuniga necha so'z takrorlaysiz">
            <div className="flex gap-[8px]">
              {goals.map((item) => <button
                key={item}
                type="button"
                disabled={isPending}
                onClick={() => saveSettings({daily_goal: item})}
                className={"rounded-full px-[14px] py-[7px] text-[13px] font-semibold " + (settings.daily_goal === item ? "bg-[#1B6E66] text-white" : "bg-white text-[#636361]")}
              >{item}</button>)}
            </div>
          </Row>
          {error && !isPasswordOpen && <p role="alert" className="text-[12px] text-[#B42318]">{error}</p>}
        </div>

        <div className="flex flex-col gap-[20px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <h2 className="text-[15px] font-semibold">Hisob</h2>
          <Row icon="/icons/user.svg" title="Foydalanuvchi nomi" text={profile.username}>
            <p className="rounded-full bg-white px-[10px] py-[4px] text-[11px] text-[#8C8C88]">O'zgarmaydi</p>
          </Row>
          <Row icon="/icons/profile/shield.svg" title="Rol" text={profile.roles.length > 0 ? profile.roles.join(", ") : "—"}>
            <p className="rounded-full bg-white px-[10px] py-[4px] text-[11px] text-[#8C8C88]">Administrator belgilaydi</p>
          </Row>
        </div>
      </div>

      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col gap-[16px] rounded-[24px] bg-[#F5F7F7] p-[22px]">
          <h2 className="text-[15px] font-semibold">Xavfsizlik</h2>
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
            className="flex items-center justify-center gap-[8px] rounded-[12px] border border-[#EAEAEA] bg-white py-[10px] text-[13px] font-medium disabled:cursor-default disabled:text-[#8C8C88]"
          >
            {!profile.pending_password_request && <img src="/icons/profile/key-dark.svg" alt="" className="size-[16px]" />}
            <p>{profile.pending_password_request ? "So'rov yuborilgan" : "Parolni tiklashni so'rash"}</p>
          </button>

          <p className="pt-[4px] text-[12px] font-medium uppercase tracking-[0.04em] text-[#8C8C88]">Faol seanslar</p>
          <div className="flex items-center gap-[12px]">
            <img src="/icons/profile/smartphone.svg" alt="" className="size-[18px]" />
            <div className="flex flex-1 flex-col">
              <p className="text-[14px] font-semibold">{device.replace("·", " · ")}</p>
              <p className="text-[12px] text-[#1B6E66]">Hozir faol</p>
            </div>
            <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[3px] text-[11px] font-medium text-[#1B6E66]">Shu qurilma</p>
          </div>
        </div>

        <button type="button" onClick={() => setIsLogoutOpen(true)} className="flex items-center justify-center gap-[8px] rounded-[14px] bg-[#FDECEA] py-[11px] text-[14px] font-semibold text-[#B42318]">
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
