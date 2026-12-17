import {type ChangeEvent,type KeyboardEvent,type SyntheticEvent,useEffect,useState} from "react"
import {useNavigate} from "react-router"
import {API_PREFIX,saveToken} from "../common/request.ts"
import {formatNumber} from "../common/utils.ts"
import {Snowfall} from "../common/Snowfall.tsx"

interface ILoginError {
  title: string
  text: string
}

interface IStats {
  word_count: number
  dictionary_count: number
  cefr_from: string | null
  cefr_to: string | null
}

const features = [
  {icon: "/icons/login/volume-chip.svg", title: "Talaffuz bilan"},
  {icon: "/icons/login/book-open-chip.svg", title: "Ma'no va misollar"},
  {icon: "/icons/login/list-chip.svg", title: "Shaxsiy ro'yxatlar"},
]

const steps = [
  {icon: "/icons/login/check-circle.svg", title: "Ulanish o'rnatildi", className: "text-[#636361]"},
  {icon: "/icons/login/loader.svg", title: "Hisob tekshirilmoqda…", className: "font-semibold text-[#1F201D]", isSpinning: true},
  {icon: "/icons/login/clock.svg", title: "Lug'atlaringiz yuklanadi", className: "text-[#8C8C88]"},
]

function toLoginError(status: number, result: {attempts_left?: number,retry_after?: number} | null): ILoginError {
  if (status === 429) {
    return {
      title: "Hisob vaqtincha bloklandi",
      text: "Juda ko'p xato urinish bo'ldi. " + Math.ceil((result?.retry_after ?? 900) / 60) + " daqiqadan so'ng qayta urinib ko'ring.",
    }
  }

  if (status === 401) {
    const left = result?.attempts_left
    return {
      title: "Login yoki parol noto'g'ri",
      text: "Katta-kichik harflarni va klaviatura tilini tekshiring." + (left ? " " + left + " ta urinish qoldi, so'ng 15 daqiqa kutish kerak bo'ladi." : ""),
    }
  }

  return {title: "Kirib bo'lmadi", text: "Serverda xatolik yuz berdi. Birozdan so'ng qayta urinib ko'ring."}
}

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isRemembered, setIsRemembered] = useState(true)
  const [isCapsLock, setIsCapsLock] = useState(false)
  const [isForgot, setIsForgot] = useState(false)
  const [error, setError] = useState<ILoginError | null>(null)
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState<IStats | null>(null)
  useEffect(() => {
    fetch(API_PREFIX + "/stats")
      .then((response) => response.ok ? response.json() : null)
      .then((result) => setStats(result?.data ?? null))
      .catch(() => setStats(null))
  }, [])

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const response = await fetch(API_PREFIX + "/auth/login", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({username, password}),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) {
        setError(toLoginError(response.status, result))
        return
      }

      saveToken(result.data.access_token, isRemembered)
      navigate("/")
    } catch {
      setError({title: "Serverga ulanib bo'lmadi", text: "Internet aloqasini tekshirib, qayta urinib ko'ring."})
    } finally {
      setLoading(false)
    }
  }

  function checkCapsLock(e: KeyboardEvent<HTMLInputElement>) {
    setIsCapsLock(e.getModifierState("CapsLock"))
  }

  const fieldClass = "flex items-center gap-[10px] rounded-[12px] border p-[14px] "
  const idleField = "border-[#D9D9D6] bg-white focus-within:border-[1.5px] focus-within:border-[#1B6E66] focus-within:p-[13.5px] focus-within:shadow-[0_0_0_4px_#1B6E661F]"
  const loadingField = "border-[#D9D9D6] bg-[#F5F7F7] opacity-70"
  const errorField = "border-[1.5px] border-[#B42318] bg-white p-[13.5px] shadow-[0_0_0_4px_#B423181A]"
  const isHelpForgot = isForgot || error !== null
  return <div className="flex h-screen min-h-[640px] overflow-hidden bg-white p-[16px] font-['Instrument_Sans'] text-[#1F201D]">
    <div className="flex w-[560px] shrink-0 flex-col items-center justify-between gap-[20px] overflow-y-auto px-[40px] py-[16px] [@media(max-height:800px)]:py-[4px]">
      <div className="flex w-full items-center gap-[10px]">
        <img src="/icons/login/logo.svg" alt="" className="size-[30px]" />
        <p className="font-['Instrument_Serif'] text-[22px] leading-none">BlackPearl</p>
      </div>

      <form onSubmit={handleSubmit} className="flex w-[400px] flex-col gap-[28px] [@media(max-height:800px)]:gap-[18px]">
        <div className="flex flex-col gap-[10px] [@media(max-height:800px)]:gap-[6px]">
          <h1 className="font-['Instrument_Serif'] text-[48px] leading-[1.05] [@media(max-height:800px)]:text-[40px]">Xush kelibsiz</h1>
          <p className="text-[14px] leading-[1.5] text-[#636361]">
            {error ? "Kiritilgan ma'lumotlar mos kelmadi. Quyidagini tekshirib, qayta urinib ko'ring." : "Hisobingizga kiring — so'nggi ro'yxatingiz va kunlik maqsadingiz sizni kutmoqda."}
          </p>
        </div>

        <div className="flex flex-col gap-[18px] [@media(max-height:800px)]:gap-[12px]">
          {error && <div role="alert" className="flex gap-[12px] rounded-[12px] border border-[#B42318] bg-[#FDECEA] px-[14px] py-[12px] text-[#B42318]">
            <img src="/icons/login/alert-circle.svg" alt="" className="mt-px size-[18px]" />
            <div className="flex flex-1 flex-col gap-[4px]">
              <p className="text-[13px] font-semibold">{error.title}</p>
              <p className="text-[12px] leading-[1.45]">{error.text}</p>
            </div>
          </div>}

          <div className="flex flex-col gap-[8px]">
            <label htmlFor="username" className="text-[13px] font-medium">Foydalanuvchi nomi</label>
            <div className={fieldClass + (loading ? loadingField : idleField)}>
              <img src="/icons/login/user.svg" alt="" className="size-[18px]" />
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setUsername(e.target.value)}
                onKeyUp={checkCapsLock}
                placeholder="foydalanuvchi nomi"
                autoComplete="username"
                maxLength={64}
                required
                disabled={loading}
                className="w-full bg-transparent text-[14px] outline-none placeholder:text-[#8C8C88]"
              />
            </div>
            {!error && !loading && <div className="flex items-center gap-[6px] text-[12px] text-[#8C8C88]">
              <img src="/icons/login/info.svg" alt="" className="size-[13px]" />
              <p>Administrator bergan login</p>
            </div>}
          </div>

          <div className="flex flex-col gap-[8px]">
            <div className="flex justify-between">
              <label htmlFor="password" className="text-[13px] font-medium">Parol</label>
              <button type="button" onClick={() => setIsForgot(!isForgot)} className="text-[13px] font-medium text-[#1B6E66]">Parolni unutdingizmi?</button>
            </div>
            <div className={fieldClass + (loading ? loadingField : error ? errorField : idleField)}>
              <img src="/icons/login/lock.svg" alt="" className="size-[18px]" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                onKeyUp={checkCapsLock}
                placeholder="••••••••"
                autoComplete="current-password"
                maxLength={72}
                required
                disabled={loading}
                className="w-full bg-transparent text-[14px] outline-none placeholder:text-[#8C8C88]"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} disabled={loading}>
                <img src="/icons/login/eye.svg" alt={showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"} className="size-[18px]" />
              </button>
            </div>
            {isCapsLock && <div className="flex items-center gap-[6px] text-[12px] text-[#B42318]">
              <img src="/icons/login/alert-triangle.svg" alt="" className="size-[13px]" />
              <p>Caps Lock yoqilgan bo'lishi mumkin</p>
            </div>}
          </div>

          <label className="flex cursor-pointer items-center gap-[10px]">
            <input type="checkbox" checked={isRemembered} onChange={(e) => setIsRemembered(e.target.checked)} disabled={loading} className="peer sr-only" />
            <span className={"flex size-[18px] items-center justify-center rounded-[5px] peer-focus-visible:ring-2 peer-focus-visible:ring-[#1B6E66]/40 " + (isRemembered ? "bg-[#1B6E66]" : "border border-[#D9D9D6] bg-white")}>
              {isRemembered && <img src="/icons/login/check.svg" alt="" className="size-[12px]" />}
            </span>
            <span className="text-[13px] text-[#636361]">Meni shu qurilmada eslab qol</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-[10px] rounded-[12px] bg-[#1B6E66] py-[15px] text-[15px] font-semibold text-white shadow-[0_6px_16px_-4px_#12544F47] hover:bg-[#155A53] disabled:cursor-wait disabled:opacity-85"
        >
          {loading && <img src="/icons/login/loader-white.svg" alt="" className="size-[18px] animate-spin" />}
          {error && !loading && <img src="/icons/login/refresh.svg" alt="" className="size-[18px]" />}
          <p>{loading ? "Tekshirilmoqda…" : error ? "Qayta urinish" : "Kirish"}</p>
          {!loading && !error && <img src="/icons/login/arrow-right.svg" alt="" className="size-[18px]" />}
        </button>

        {loading ? <div className="flex flex-col gap-[28px]">
          <div className="flex flex-col gap-[8px] rounded-[12px] bg-[#F5F7F7] px-[14px] py-[12px]">
            {steps.map((step) => <div key={step.title} className="flex items-center gap-[10px]">
              <img src={step.icon} alt="" className={"size-[15px] " + (step.isSpinning ? "animate-spin" : "")} />
              <p className={"text-[13px] " + step.className}>{step.title}</p>
            </div>)}
          </div>
          <p className="text-[12px] text-[#8C8C88]">Odatda 2 soniyadan oshmaydi. Sahifani yopmang.</p>
        </div> : <div className="flex gap-[12px] rounded-[12px] bg-[#F5F7F7] px-[14px] py-[12px]">
          <div className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
            <img src="/icons/login/shield-check.svg" alt="" className="size-[16px]" />
          </div>
          <div className="flex flex-1 flex-col gap-[2px]">
            <p className="text-[13px] font-semibold">{isHelpForgot ? "Parolni eslay olmayapsizmi?" : "Hisobingiz yo'qmi?"}</p>
            <p className="text-[12px] leading-[1.45] text-[#636361]">
              {isHelpForgot ? "Administrator parolingizni bir necha daqiqada tiklab beradi. Murojaat: @blackpearl_admin" : "Administrator sizga login va parol beradi. 5 marta xato kiritilsa, 15 daqiqa kuting."}
            </p>
          </div>
        </div>}
      </form>

      <div className="flex w-full items-center justify-between text-[12px] text-[#8C8C88]">
        <p>© 2026 BlackPearl</p>
        <p>Yordam: Administratorga murojaat qiling</p>
      </div>
    </div>

    <div className="relative h-full min-w-0 flex-1 overflow-hidden rounded-[28px] bg-[linear-gradient(155.54deg,#1F201D_0%,#16302E_55%,#125450_100%)]">
      <div className="pointer-events-none absolute left-[428px] top-[-180px] size-[620px] rounded-full bg-[radial-gradient(closest-side,#99C7C459,#99C7C400)]" />
      <Snowfall />

      <div className="absolute left-[56px] top-[56px] flex flex-col gap-[22px] [@media(max-height:800px)]:top-[36px] [@media(max-height:800px)]:gap-[16px]">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#99C7C4]">BlackPearl lug'at</p>
        <h2 className="font-['Instrument_Serif'] text-[58px] leading-[1.04] text-white [@media(max-height:800px)]:text-[46px]">
          So'zni toping.<br />Ma'nosini tushuning.<br />Eslab qoling.
        </h2>
        <div className="flex gap-[10px]">
          {features.map((feature) => <div key={feature.title} className="flex items-center gap-[8px] rounded-full border border-[#FFFFFF24] bg-[#FFFFFF14] py-[6px] pl-[6px] pr-[14px]">
            <div className="flex size-[26px] items-center justify-center rounded-full bg-[#FFFFFF24]">
              <img src={feature.icon} alt="" className="size-[14px]" />
            </div>
            <p className="text-[13px] font-medium text-white">{feature.title}</p>
          </div>)}
        </div>
      </div>

      <div className="absolute bottom-[117px] left-[56px] h-[243px] w-[420px] [@media(max-height:800px)]:bottom-[56px] [@media(max-height:700px)]:hidden">
        <div className="absolute inset-x-0 top-[14px] flex flex-col gap-[16px] overflow-hidden rounded-[22px] bg-white px-[28px] pb-[26px] pt-[34px] shadow-[0_12px_24px_-4px_#00000066]">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-[4px]">
              <p className="font-['Instrument_Serif'] text-[42px] leading-none">light</p>
              <p className="text-[13px] text-[#636361]">/laɪt/ · UK</p>
            </div>
            <div className="flex size-[44px] items-center justify-center rounded-full bg-[#1F201D]">
              <img src="/icons/login/volume.svg" alt="" className="size-[20px]" />
            </div>
          </div>

          <div className="flex gap-[8px]">
            <p className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">noun</p>
            <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium text-[#1B6E66]">B1</p>
          </div>

          <div className="flex flex-col gap-[6px] pt-[4px]">
            <p className="text-[16px] font-semibold">yorug'lik</p>
            <p className="font-['Instrument_Serif'] text-[17px] italic text-[#636361]">“Turn on the light.”</p>
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 h-[96px] bg-[linear-gradient(180deg,#CFE8F2BF,#E8F5FA00)]" />
          <img src="/icons/login/frost-lines.svg" alt="" className="pointer-events-none absolute left-0 top-0 max-w-none" />
        </div>
        <img src="/icons/login/snow-cap.svg" alt="" className="pointer-events-none absolute left-[-12px] top-[-4px] max-w-none" />
        <img src="/icons/login/icicles.svg" alt="" className="pointer-events-none absolute left-0 top-[34px] max-w-none" />
      </div>

      {stats && <div className="absolute bottom-[60px] right-[56px] flex gap-[24px] [@media(max-height:800px)]:bottom-[40px]">
        {[
          [formatNumber(stats.word_count), "so'z"],
          [String(stats.dictionary_count), "lug'at"],
          [stats.cefr_from ? (stats.cefr_from + (stats.cefr_to !== stats.cefr_from ? "–" + stats.cefr_to : "")).toUpperCase() : "—", "darajalar"],
        ].map(([value, label]) => <div key={label} className="flex flex-col gap-[2px]">
          <p className="font-['Instrument_Serif'] text-[30px] leading-[1.3] text-white">{value}</p>
          <p className="text-[12px] text-[#99C7C4]">{label}</p>
        </div>)}
      </div>}
    </div>
  </div>
}
