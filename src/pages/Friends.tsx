import {type ChangeEvent,type ReactNode,useEffect,useRef,useState} from "react"
import {Link,useLoaderData,useRevalidator,useSearchParams} from "react-router"
import Avatar from "../common/Avatar.tsx"
import {getErrorMessage,request} from "../common/request.ts"
import {type IFriend,type IFriendRequests,type IPerson,type ISearchUser,fullName,profileLink,timeAgo} from "../common/social.ts"

type Tab = "friends" | "requests" | "search"

const TABS: {key: Tab,title: string}[] = [
  {key: "friends", title: "Do'stlarim"},
  {key: "requests", title: "So'rovlar"},
  {key: "search", title: "Do'st qidirish"},
]

export async function friendsLoader() {
  try {
    const [friends, requests] = await Promise.all([
      request<IFriend[]>("/friends"),
      request<IFriendRequests>("/friends/requests"),
    ])
    return {friends, requests, error: ""}
  } catch (e) {
    return {friends: [] as IFriend[], requests: {incoming: [], outgoing: []} as IFriendRequests, error: getErrorMessage(e)}
  }
}

function PersonRow({person, note, children}: {person: IPerson,note?: string,children?: ReactNode}) {
  return <div className="flex animate-[fade-up_220ms_ease-out] items-center gap-[14px] rounded-[16px] bg-white px-[16px] py-[12px]">
    <Link to={profileLink(person.username)} className="group flex min-w-0 flex-1 items-center gap-[14px]">
      <Avatar person={person} size={42} />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate text-[15px] font-semibold group-hover:text-[#1B6E66]">{fullName(person)}</p>
        <p className="truncate text-[13px] text-[#8C8C88]">@{person.username}{note ? " · " + note : ""}</p>
      </div>
    </Link>
    <div className="flex shrink-0 items-center gap-[8px]">{children}</div>
  </div>
}

function Button({onClick, isPending, tone = "dark", icon, children}: {onClick: () => void,isPending?: boolean,tone?: "dark" | "light" | "danger",icon?: string,children: ReactNode}) {
  const tones = {
    dark: "bg-[#1F201D] text-white hover:bg-[#1B6E66]",
    light: "border border-[#D9D9D6] bg-white text-[#1F201D] hover:bg-[#F5F7F7]",
    danger: "border border-[#F3C5C0] bg-white text-[#B42318] hover:bg-[#FDECEA]",
  }
  return <button type="button" onClick={onClick} disabled={isPending} className={"flex cursor-pointer items-center gap-[6px] rounded-[10px] px-[12px] py-[8px] text-[13px] font-semibold transition-colors duration-200 disabled:cursor-default disabled:opacity-60 " + tones[tone]}>
    {icon && <img src={icon} alt="" className="size-[15px]" />}
    {children}
  </button>
}

function FriendMenu({username, onRemove}: {username: string,onRemove: () => void}) {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function onClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", onClick)
    return () => document.removeEventListener("mousedown", onClick)
  }, [isOpen])

  const itemClass = "flex items-center gap-[10px] rounded-[8px] px-[10px] py-[8px] text-left text-[14px] font-medium hover:bg-[#F5F7F7]"
  return <div ref={ref} className="relative">
    <button type="button" onClick={() => setIsOpen(!isOpen)} aria-label="Amallar" aria-expanded={isOpen} className={"flex size-[36px] cursor-pointer items-center justify-center rounded-[10px] transition-colors " + (isOpen ? "bg-[#EDEDED]" : "hover:bg-[#F5F7F7]")}>
      <img src="/icons/admin/ellipsis.svg" alt="" className="size-[16px]" />
    </button>
    {isOpen && <div className="absolute right-0 top-[calc(100%+6px)] z-20 flex w-[220px] animate-[fade-down_160ms_ease-out] flex-col gap-[2px] rounded-[12px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_12px_28px_-8px_rgba(15,26,36,0.22)]">
      <Link to={profileLink(username)} className={itemClass}>
        <img src="/icons/user.svg" alt="" className="size-[16px]" />
        Profilni ko'rish
      </Link>
      <Link to="/games/rooms" className={itemClass}>
        <img src="/icons/social/users-muted.svg" alt="" className="size-[16px]" />
        O'yinga chaqirish
      </Link>
      <button type="button" onClick={() => { setIsOpen(false); onRemove() }} className={itemClass + " cursor-pointer text-[#B42318] hover:bg-[#FDECEA]"}>
        <img src="/icons/social/user-minus.svg" alt="" className="size-[16px]" />
        Do'stlikdan olib tashlash
      </button>
    </div>}
  </div>
}

export default function Friends() {
  const {friends, requests, error: loadError} = useLoaderData<typeof friendsLoader>()
  const revalidator = useRevalidator()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = (TABS.find((item) => item.key === searchParams.get("tab"))?.key ?? "friends") as Tab
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<ISearchUser[] | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [removeId, setRemoveId] = useState<number | null>(null)

  useEffect(() => {
    const value = query.trim()
    if (value.length < 2) {
      return
    }

    const timer = setTimeout(async () => {
      try {
        setResults(await request<ISearchUser[]>("/friends/search?username=" + encodeURIComponent(value)))
        setError("")
      } catch (e) {
        setError(getErrorMessage(e))
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  function openTab(key: Tab) {
    setError("")
    setNotice("")
    setSearchParams(key === "friends" ? {} : {tab: key}, {replace: true})
  }

  async function run(id: number, action: () => Promise<unknown>, message: string) {
    setPendingId(id)
    setError("")
    setNotice("")
    try {
      await action()
      setNotice(message)
      await revalidator.revalidate()
      window.dispatchEvent(new Event("notifications:refresh"))
      const value = query.trim()
      if (value.length >= 2) {
        setResults(await request<ISearchUser[]>("/friends/search?username=" + encodeURIComponent(value)))
      }
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setPendingId(null)
    }
  }

  function sendRequest(user: ISearchUser) {
    return run(user.id, () => request("/friends/requests", "POST", {username: user.username}), "@" + user.username + " ga so'rov yuborildi")
  }

  function accept(id: number, person: IPerson) {
    return run(person.id, () => request("/friends/requests/" + id + "/accept", "PATCH"), fullName(person) + " endi do'stingiz")
  }

  function reject(id: number, person: IPerson) {
    return run(person.id, () => request("/friends/requests/" + id + "/reject", "PATCH"), "So'rov rad etildi")
  }

  function cancel(id: number, person: IPerson) {
    return run(person.id, () => request("/friends/requests/" + id, "DELETE"), "So'rov bekor qilindi")
  }

  function removeFriend(person: IPerson) {
    setRemoveId(null)
    return run(person.id, () => request("/friends/" + person.id, "DELETE"), fullName(person) + " do'stlardan olib tashlandi")
  }

  function searchAction(user: ISearchUser) {
    const isPending = pendingId === user.id
    if (user.relation === "friend") {
      return <p className="flex items-center gap-[6px] rounded-[10px] bg-[#E3F0EE] px-[12px] py-[8px] text-[13px] font-semibold text-[#1B6E66]">
        <img src="/icons/social/user-check.svg" alt="" className="size-[15px]" />
        Do'stingiz
      </p>
    }

    if (user.relation === "outgoing" && user.request_id) {
      const id = user.request_id
      return <>
        <p className="text-[12px] text-[#8C8C88]">So'rov yuborilgan</p>
        <Button tone="light" isPending={isPending} onClick={() => cancel(id, user)}>Bekor qilish</Button>
      </>
    }

    if (user.relation === "incoming" && user.request_id) {
      const id = user.request_id
      return <>
        <Button tone="light" isPending={isPending} onClick={() => reject(id, user)}>Rad etish</Button>
        <Button isPending={isPending} icon="/icons/social/check-white.svg" onClick={() => accept(id, user)}>Qabul qilish</Button>
      </>
    }

    return <Button isPending={isPending} icon="/icons/social/user-plus-white.svg" onClick={() => sendRequest(user)}>Do'st qo'shish</Button>
  }

  const shownError = error || loadError
  const visibleResults = query.trim().length >= 2 ? results : null

  return <div className="flex flex-col gap-[20px]">
    <div className="flex items-end justify-between gap-[24px]">
      <div className="flex flex-col gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Ijtimoiy</p>
        <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05] tracking-[-0.02em]">Do'stlar</h1>
        <p className="text-[15px] text-[#636361]">Do'stlaringizni toping, so'rov yuboring va ular bilan birga o'ynang.</p>
      </div>
      <Link to="/games/rooms" className="flex items-center gap-[8px] rounded-[12px] bg-[#1F201D] px-[16px] py-[12px] text-[14px] font-semibold text-white transition-colors duration-200 hover:bg-[#1B6E66]">
        <img src="/icons/social/users-white.svg" alt="" className="size-[16px]" />
        Do'stlar bilan o'ynash
      </Link>
    </div>

    <div className="flex gap-[6px] rounded-[14px] bg-[#F5F7F7] p-[4px] self-start">
      {TABS.map((item) => {
        const count = item.key === "friends" ? friends.length : item.key === "requests" ? requests.incoming.length : 0
        return <button
          key={item.key}
          type="button"
          onClick={() => openTab(item.key)}
          className={"flex cursor-pointer items-center gap-[8px] rounded-[10px] px-[16px] py-[8px] text-[14px] font-medium transition-colors duration-200 " + (tab === item.key ? "bg-white text-[#1F201D] shadow-[0_2px_8px_-4px_rgba(0,0,0,0.2)]" : "text-[#636361] hover:text-[#1F201D]")}
        >
          {item.title}
          {count > 0 && <span className={"flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-[6px] text-[11px] font-semibold " + (item.key === "requests" ? "bg-[#E5484D] text-white" : "bg-[#EAEAEA] text-[#636361]")}>{count}</span>}
        </button>
      })}
    </div>

    {shownError && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{shownError === "ruxsat yoq" ? "Do'stlar bo'limi uchun ruxsat yangilanishi kerak: hisobdan chiqib, qayta kiring." : shownError}</p>}
    {notice && <p key={notice} className="animate-[fade-down_200ms_ease-out] rounded-[12px] bg-[#E3F0EE] px-[14px] py-[10px] text-[13px] font-medium text-[#1B6E66]">{notice}</p>}

    {tab === "friends" && <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
      {friends.map((friend) => <PersonRow key={friend.id} person={friend.user} note={"do'st " + timeAgo(friend.since)}>
        {removeId === friend.user.id ? <>
          <p className="text-[12px] text-[#636361]">Rostdan olib tashlaysizmi?</p>
          <Button tone="light" onClick={() => setRemoveId(null)}>Yo'q</Button>
          <Button tone="danger" isPending={pendingId === friend.user.id} onClick={() => removeFriend(friend.user)}>Ha, olib tashlash</Button>
        </> : <FriendMenu
          username={friend.user.username}
          onRemove={() => setRemoveId(friend.user.id)}
        />}
      </PersonRow>)}
      {!friends.length && <div className="flex flex-col items-center gap-[12px] px-[20px] py-[40px] text-center">
        <span className="flex size-[56px] items-center justify-center rounded-full bg-white">
          <img src="/icons/social/users.svg" alt="" className="size-[22px]" />
        </span>
        <p className="font-['Instrument_Serif'] text-[28px] leading-none">Hali do'stlar yo'q</p>
        <p className="max-w-[360px] text-[14px] text-[#636361]">Do'stingizning username'ini qidiring va unga so'rov yuboring.</p>
        <button type="button" onClick={() => openTab("search")} className="cursor-pointer rounded-[12px] bg-[#1F201D] px-[16px] py-[10px] text-[14px] font-semibold text-white hover:bg-[#1B6E66]">Do'st qidirish</button>
      </div>}
    </div>}

    {tab === "requests" && <div className="grid grid-cols-2 gap-[16px]">
      <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
        <p className="px-[6px] pb-[4px] text-[15px] font-semibold">Kelgan so'rovlar</p>
        {requests.incoming.map((item) => <PersonRow key={item.id} person={item.user} note={timeAgo(item.created_at)}>
          <Button tone="light" isPending={pendingId === item.user.id} onClick={() => reject(item.id, item.user)}>Rad etish</Button>
          <Button isPending={pendingId === item.user.id} icon="/icons/social/check-white.svg" onClick={() => accept(item.id, item.user)}>Qabul qilish</Button>
        </PersonRow>)}
        {!requests.incoming.length && <p className="py-[24px] text-center text-[13px] text-[#636361]">Yangi so'rov yo'q</p>}
      </div>
      <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
        <p className="px-[6px] pb-[4px] text-[15px] font-semibold">Yuborilgan so'rovlar</p>
        {requests.outgoing.map((item) => <PersonRow key={item.id} person={item.user} note={timeAgo(item.created_at)}>
          <Button tone="light" isPending={pendingId === item.user.id} onClick={() => cancel(item.id, item.user)}>Bekor qilish</Button>
        </PersonRow>)}
        {!requests.outgoing.length && <p className="py-[24px] text-center text-[13px] text-[#636361]">Siz hali so'rov yubormagansiz</p>}
      </div>
    </div>}

    {tab === "search" && <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
      <div className="flex items-center gap-[12px] rounded-[16px] border-[1.5px] border-[#1B6E66] bg-white py-[14px] pl-[18px] pr-[14px] shadow-[0_0_0_4px_rgba(27,110,102,0.12)]">
        <img src="/icons/home/search.svg" alt="" className="size-[20px]" />
        <input
          autoFocus
          value={query}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
          placeholder="Username yozing, masalan: aziza"
          className="w-full text-[15px] outline-none placeholder:text-[#8C8C88]"
        />
      </div>
      {visibleResults?.map((user) => <PersonRow key={user.id} person={user}>{searchAction(user)}</PersonRow>)}
      {visibleResults && !visibleResults.length && <p className="py-[24px] text-center text-[13px] text-[#636361]">«{query.trim()}» bo'yicha foydalanuvchi topilmadi</p>}
      {!visibleResults && <p className="py-[20px] text-center text-[13px] text-[#636361]">Qidirish uchun kamida 2 ta harf yozing</p>}
    </div>}
  </div>
}
