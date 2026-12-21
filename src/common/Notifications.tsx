import {useEffect,useEffectEvent,useRef,useState} from "react"
import {Link,useNavigate} from "react-router"
import Avatar from "./Avatar.tsx"
import {getErrorMessage,request} from "./request.ts"
import {type INotification,type INotifications,fullName,gameTitle,profileLink,timeAgo} from "./social.ts"

const REFRESH = 15000

function describe(item: INotification) {
  const name = item.actor ? fullName(item.actor) : "Foydalanuvchi"
  if (item.type === "friend_request") {
    return {title: name + " sizga do'stlik so'rovi yubordi", action: "Ko'rish"}
  }

  if (item.type === "friend_accepted") {
    return {title: name + " do'stlik so'rovingizni qabul qildi", action: "Do'stlar"}
  }

  return {title: name + " sizni «" + (item.room ? gameTitle(item.room.game) : "o'yin") + "» xonasiga taklif qildi", action: "Qo'shilish"}
}

export default function Notifications() {
  const navigate = useNavigate()
  const [data, setData] = useState<INotifications>({unread: 0, items: []})
  const [error, setError] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  async function load() {
    try {
      setData(await request<INotifications>("/notifications?limit=15"))
      setError("")
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  const poll = useEffectEvent(() => {
    load()
  })

  useEffect(() => {
    const first = setTimeout(poll, 0)
    const timer = setInterval(poll, REFRESH)
    window.addEventListener("notifications:refresh", poll)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
      window.removeEventListener("notifications:refresh", poll)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function onClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [isOpen])

  async function toggle() {
    setIsOpen(!isOpen)
    if (!isOpen) {
      await load()
    }
  }

  async function readAll() {
    try {
      await request("/notifications/read-all", "PATCH")
      setData({unread: 0, items: data.items.map((item) => ({...item, is_read: true}))})
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  async function remove(id: number) {
    try {
      await request("/notifications/" + id, "DELETE")
      await load()
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  async function open(item: INotification) {
    setIsOpen(false)
    if (!item.is_read) {
      await request("/notifications/" + item.id + "/read", "PATCH").catch(() => undefined)
      await load()
    }

    if (item.type === "room_invite" && item.room) {
      navigate("/games/rooms/" + item.room.code)
      return
    }

    navigate(item.type === "friend_request" ? "/friends?tab=requests" : "/friends")
  }

  return <div ref={ref} className="relative">
    <button
      type="button"
      onClick={toggle}
      aria-label="Bildirishnomalar"
      aria-expanded={isOpen}
      className={"relative flex size-[40px] cursor-pointer items-center justify-center rounded-[12px] border transition-colors duration-200 " + (isOpen ? "border-[#1B6E66] bg-[#E3F0EE]" : "border-[#EAEAEA] bg-white hover:bg-[#F5F7F7]")}
    >
      <img src={isOpen ? "/icons/social/bell-accent.svg" : "/icons/social/bell.svg"} alt="" className={"size-[18px] " + (data.unread ? "animate-[bell-ring_1.6s_ease-in-out_infinite]" : "")} />
      {data.unread > 0 && <span key={data.unread} className="absolute -right-[6px] -top-[6px] flex h-[20px] min-w-[20px] animate-[pop-in_220ms_ease-out] items-center justify-center rounded-full border-2 border-white bg-[#E5484D] px-[5px] text-[11px] font-semibold text-white">{data.unread > 9 ? "9+" : data.unread}</span>}
    </button>

    {isOpen && <div className="absolute right-0 top-[calc(100%+8px)] z-30 flex w-[380px] animate-[fade-down_180ms_ease-out] flex-col rounded-[18px] border border-[#EAEAEA] bg-white shadow-[0_16px_40px_-12px_rgba(15,26,36,0.25)]">
      <div className="flex items-center justify-between border-b border-[#EAEAEA] px-[16px] py-[12px]">
        <p className="text-[15px] font-semibold">Bildirishnomalar</p>
        {data.unread > 0 && <button type="button" onClick={readAll} className="cursor-pointer text-[12px] font-medium text-[#1B6E66] hover:underline">Hammasini o'qildi qilish</button>}
      </div>

      {error && <p className="m-[12px] rounded-[12px] bg-[#FDECEA] px-[12px] py-[10px] text-[12px] text-[#B42318]">{error === "ruxsat yoq" ? "Bildirishnomalarni ko'rish uchun hisobdan chiqib, qayta kiring." : error}</p>}

      <div className="flex max-h-[420px] flex-col overflow-y-auto p-[6px]">
        {data.items.map((item) => {
          const text = describe(item)
          return <div key={item.id} className={"group flex items-start gap-[10px] rounded-[12px] px-[10px] py-[10px] " + (item.is_read ? "" : "bg-[#F2F8F7]")}>
            {item.actor ? <Link to={profileLink(item.actor.username)} onClick={() => setIsOpen(false)} aria-label={item.actor.username + " profili"}><Avatar person={item.actor} size={34} /></Link> : <span className="size-[34px] shrink-0 rounded-full bg-[#EDEDED]" />}
            <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
              <p className="text-[13px] leading-[1.4]">{text.title}</p>
              <div className="flex items-center gap-[10px]">
                <button type="button" onClick={() => open(item)} className="cursor-pointer rounded-[8px] bg-[#1F201D] px-[10px] py-[5px] text-[12px] font-semibold text-white hover:bg-[#1B6E66]">{text.action}</button>
                <p className="text-[11px] text-[#8C8C88]">{timeAgo(item.created_at)}</p>
              </div>
            </div>
            {!item.is_read && <span className="mt-[6px] size-[8px] shrink-0 rounded-full bg-[#1B6E66]" />}
            <button type="button" onClick={() => remove(item.id)} aria-label="O'chirish" className="flex size-[24px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#EDEDED]">
              <img src="/icons/admin/x.svg" alt="" className="size-[12px]" />
            </button>
          </div>
        })}
        {!data.items.length && !error && <div className="flex flex-col items-center gap-[8px] px-[20px] py-[32px] text-center">
          <span className="flex size-[44px] items-center justify-center rounded-full bg-[#F5F7F7]">
            <img src="/icons/social/bell.svg" alt="" className="size-[18px]" />
          </span>
          <p className="text-[13px] text-[#636361]">Hozircha bildirishnoma yo'q</p>
        </div>}
      </div>

      <Link to="/friends" onClick={() => setIsOpen(false)} className="border-t border-[#EAEAEA] px-[16px] py-[11px] text-center text-[13px] font-medium text-[#1B6E66] hover:bg-[#F5F7F7]">Do'stlar bo'limiga o'tish</Link>
    </div>}
  </div>
}
