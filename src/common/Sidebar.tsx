import {useLayoutEffect,useRef} from "react"
import {Link} from "react-router"
import UserMenu from "./UserMenu.tsx"
import {hasPermission,isAdmin} from "./request.ts"
import {type IDictionary} from "./types.ts"
import {formatNumber} from "./utils.ts"

export type ISidebarSection = "home" | "lists" | "search" | "thesaurus" | "games" | "friends" | "admin" | "access" | "profile" | ""

interface ISidebarProps {
  dictionaries: IDictionary[]
  current?: IDictionary
  active: ISidebarSection
  listCount?: number
  requestCount?: number
  onChangeDictionary: (id: string) => void
}

const POSITION_KEY = "sidebarIndicator"

function itemClass(isActive: boolean) {
  return "relative z-10 flex items-center gap-[10px] rounded-[10px] px-[10px] py-[8px] text-[14px] font-medium transition-colors duration-300 ease-out " + (isActive ? "text-[#1F201D]" : "text-[#636361] hover:bg-[#F5F7F7] hover:text-[#1F201D]")
}

function GroupTitle({title}: {title: string}) {
  return <p className="pb-[6px] pl-[10px] text-[11px] font-semibold tracking-[0.88px] text-[#8C8C88]">{title}</p>
}

export default function Sidebar({dictionaries, current, active, listCount, requestCount, onChangeDictionary}: ISidebarProps) {
  const suffix = current ? "?dictionary=" + current.id : ""
  const navRef = useRef<HTMLElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const indicator = indicatorRef.current
    const item = navRef.current?.querySelector<HTMLElement>("[data-section=\"" + active + "\"]")
    if (!indicator) {
      return
    }

    if (!item) {
      indicator.style.opacity = "0"
      return
    }

    const saved = sessionStorage.getItem(POSITION_KEY)
    const isFirst = indicator.style.opacity === ""
    if (isFirst && saved) {
      const from = JSON.parse(saved) as {top: number,height: number}
      indicator.style.transition = "none"
      indicator.style.top = from.top + "px"
      indicator.style.height = from.height + "px"
      indicator.getBoundingClientRect()
    }

    indicator.style.transition = isFirst && !saved ? "none" : ""
    indicator.style.opacity = "1"
    indicator.style.top = item.offsetTop + "px"
    indicator.style.height = item.offsetHeight + "px"
    sessionStorage.setItem(POSITION_KEY, JSON.stringify({top: item.offsetTop, height: item.offsetHeight}))
  }, [active])

  return <aside className="sticky top-0 flex h-screen w-[264px] shrink-0 flex-col justify-between overflow-y-auto border-r border-[#EAEAEA] bg-white px-[16px] pb-[16px] pt-[24px]">
    <div className="flex flex-col gap-[20px]">
      <div className="flex items-center gap-[10px] pl-[6px]">
        <img src="/icons/admin/logo-pearl.svg" alt="" className="-mx-[4px] -mb-[7px] -mt-[1px] h-[38px] w-[38px]" />
        <p className="font-['Instrument_Serif'] text-[26px] leading-none tracking-[-0.26px]">BlackPearl</p>
      </div>

      <div className="relative flex flex-col gap-[4px] rounded-[16px] bg-[#F5F7F7] px-[14px] py-[12px] transition-colors duration-200 hover:bg-[#EEF1F1]">
        <p className="text-[11px] font-medium tracking-[0.55px] text-[#636361]">Lug'at</p>
        <div className="flex items-center justify-between gap-[8px]">
          <p className="truncate text-[15px] font-semibold">{current?.title ?? "Lug'at yo'q"}</p>
          <img src="/icons/admin/chevrons-up-down.svg" alt="" className="size-[16px] shrink-0" />
        </div>
        <p className="text-[12px] text-[#636361]">{formatNumber(current?.word_count ?? 0)} ta so'z</p>
        <select
          value={current?.id ?? ""}
          onChange={(e) => onChangeDictionary(e.target.value)}
          aria-label="Lug'atni almashtirish"
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {dictionaries.map((dictionary) => <option key={dictionary.id} value={dictionary.id}>{dictionary.title}</option>)}
        </select>
      </div>

      <nav ref={navRef} className="relative flex flex-col gap-[16px]">
        <div
          ref={indicatorRef}
          aria-hidden="true"
          className="absolute left-0 right-0 top-0 h-0 rounded-[10px] bg-[#EDEDED] transition-[top,height,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        />

        <div className="flex flex-col gap-[2px]">
          <GroupTitle title="O'rganish" />
          <Link to={"/" + suffix} data-section="home" className={itemClass(active === "home")}>
            <img src="/icons/admin/home.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Bosh sahifa</span>
          </Link>
          <Link to={"/lists" + suffix} data-section="lists" className={itemClass(active === "lists")}>
            <img src="/icons/admin/list-nav.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Ro'yxatlarim</span>
            {!!listCount && <span className="flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[#EAEAEA] px-[6px] text-[12px] font-medium text-[#636361]">{listCount}</span>}
          </Link>
          <Link to={"/search" + suffix} data-section="search" className={itemClass(active === "search")}>
            <img src="/icons/admin/search-nav.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Qidiruv</span>
          </Link>
          <Link to={"/thesaurus" + suffix} data-section="thesaurus" className={itemClass(active === "thesaurus")}>
            <img src="/icons/admin/network-nav.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Tesaurus</span>
          </Link>
          <Link to={"/games" + suffix} data-section="games" className={itemClass(active === "games")}>
            <img src="/icons/games/gamepad-nav.svg" alt="" className="size-[18px]" />
            <span className="flex-1">O'yinlar</span>
          </Link>
        </div>

        <div className="flex flex-col gap-[2px]">
          <GroupTitle title="Ijtimoiy" />
          <Link to={"/friends" + suffix} data-section="friends" className={itemClass(active === "friends")}>
            <img src="/icons/social/users-muted.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Do'stlar</span>
            {!!requestCount && <span key={requestCount} className="flex h-[20px] min-w-[20px] animate-[count-pulse_400ms_ease-out] items-center justify-center rounded-full bg-[#E5484D] px-[6px] text-[12px] font-semibold text-white">{requestCount}</span>}
          </Link>
        </div>

        {isAdmin() && <div className="flex flex-col gap-[2px]">
          <GroupTitle title="Boshqaruv" />
          <Link to={"/admin/dictionaries" + suffix} data-section="admin" className={itemClass(active === "admin")}>
            <img src="/icons/admin/pencil-nav.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Lug'at kontenti</span>
          </Link>
          {hasPermission("roles:read") && <Link to="/admin/access" data-section="access" className={itemClass(active === "access")}>
            <img src="/icons/admin/shield.svg" alt="" className="size-[18px]" />
            <span className="flex-1">Kirish huquqlari</span>
          </Link>}
        </div>}
      </nav>
    </div>

    <UserMenu isActive={active === "profile"} />
  </aside>
}
