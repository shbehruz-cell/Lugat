import {useEffect,useRef,useState} from "react"
import {Link} from "react-router"
import {getRoles,getUsername} from "./request.ts"

export default function UserMenu({isActive}: {isActive?: boolean}) {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const username = getUsername()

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

  const role = getRoles()[0] ?? "foydalanuvchi"

  return <div ref={ref} className="relative">
    <button
      type="button"
      onClick={() => setIsOpen(!isOpen)}
      aria-label="Sozlamalar"
      aria-expanded={isOpen}
      className={"group flex w-full cursor-pointer items-center gap-[10px] rounded-[14px] border p-[8px] text-left transition-[background-color,border-color,box-shadow] duration-200 ease-out " + (isOpen || isActive ? "border-[#D9D9D6] bg-white shadow-[0_6px_16px_-8px_rgba(0,0,0,0.18)]" : "border-[#EAEAEA] bg-[#F5F7F7] hover:border-[#D9D9D6] hover:bg-white")}
    >
      <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#1B6E66] font-['Instrument_Serif'] text-[18px] leading-none text-white">{(username[0] ?? "?").toUpperCase()}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[14px] font-semibold leading-[18px] text-[#1F201D]">{username}</span>
        <span className="truncate text-[12px] leading-[16px] text-[#8C8C88]">{role}</span>
      </span>
      <span className={"flex size-[28px] shrink-0 items-center justify-center rounded-[8px] transition-colors duration-200 " + (isOpen ? "bg-[#EAEAEA]" : "group-hover:bg-[#EDEDED]")}>
        <img src="/icons/sidebar/settings.svg" alt="" className={"size-[18px] transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] " + (isOpen ? "rotate-180" : "")} />
      </span>
    </button>

    {isOpen && <div className="absolute bottom-[calc(100%+6px)] left-0 right-0 z-20 flex animate-[fade-up_180ms_ease-out] flex-col gap-[2px] rounded-[12px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.12)]">
      <Link to="/profile" onClick={() => setIsOpen(false)} className="flex items-center gap-[10px] rounded-[8px] px-[10px] py-[8px] text-[14px] font-medium text-[#1F201D] hover:bg-[#F5F7F7]">
        <img src="/icons/sidebar/settings.svg" alt="" className="size-[16px]" />
        Sozlamalar
      </Link>
      <Link to="/profile?logout=1" onClick={() => setIsOpen(false)} className="flex items-center gap-[10px] rounded-[8px] px-[10px] py-[8px] text-[14px] font-medium text-[#B42318] hover:bg-[#FDECEA]">
        <img src="/icons/sidebar/log-out-red.svg" alt="" className="size-[16px]" />
        Chiqish
      </Link>
    </div>}
  </div>
}
