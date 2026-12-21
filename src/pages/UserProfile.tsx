import {useState} from "react"
import {Link,type LoaderFunctionArgs,redirect,useLoaderData,useNavigate,useRevalidator} from "react-router"
import ProfileHero from "../common/ProfileHero.tsx"
import {getErrorMessage,request} from "../common/request.ts"
import {GAMES} from "../common/games.ts"
import {type IPublicProfile,gameTitle,modeTitle,timeAgo} from "../common/social.ts"
import {formatNumber} from "../common/utils.ts"

export async function userProfileLoader({params}: LoaderFunctionArgs) {
  try {
    const profile = await request<IPublicProfile>("/friends/profile/" + encodeURIComponent(params.username ?? ""))
    if (profile.is_me) {
      throw redirect("/profile")
    }

    return {profile, error: ""}
  } catch (e) {
    if (e instanceof Response) {
      throw e
    }

    return {profile: null, error: getErrorMessage(e)}
  }
}

function StatCard({icon, value, label}: {icon: string,value: string,label: string}) {
  return <div className="flex items-center gap-[14px] rounded-[18px] bg-white px-[16px] py-[14px]">
    <span className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
      <img src={icon} alt="" className="size-[18px]" />
    </span>
    <div className="flex flex-col">
      <p className="font-['Instrument_Serif'] text-[28px] leading-none">{value}</p>
      <p className="text-[12px] text-[#636361]">{label}</p>
    </div>
  </div>
}

export default function UserProfile() {
  const {profile, error: loadError} = useLoaderData<typeof userProfileLoader>()
  const revalidator = useRevalidator()
  const navigate = useNavigate()
  const [error, setError] = useState("")
  const [isPending, setIsPending] = useState(false)

  if (!profile) {
    return <div className="mx-auto mt-[40px] flex w-[460px] flex-col items-center gap-[12px] rounded-[26px] border border-dashed border-[#D9D9D6] px-[28px] py-[44px] text-center">
      <p className="font-['Instrument_Serif'] text-[32px] leading-none">Profil topilmadi</p>
      <p className="text-[14px] text-[#636361]">{loadError === "ruxsat yoq" ? "Profillarni ko'rish uchun hisobdan chiqib, qayta kiring." : "Bunday foydalanuvchi yo'q yoki username noto'g'ri yozilgan."}</p>
      <button type="button" onClick={() => navigate(-1)} className="cursor-pointer rounded-[12px] bg-[#1F201D] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#1B6E66]">Orqaga</button>
    </div>
  }

  async function act(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) {
    setIsPending(true)
    setError("")
    try {
      await request(url, method, body)
      await revalidator.revalidate()
      window.dispatchEvent(new Event("notifications:refresh"))
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsPending(false)
    }
  }

  const stats = profile.stats
  const buttonClass = "flex cursor-pointer items-center gap-[8px] rounded-[12px] px-[16px] py-[11px] text-[14px] font-semibold transition-colors duration-200 disabled:cursor-default disabled:opacity-60 "

  return <div className="flex flex-col gap-[18px]">
    <button type="button" onClick={() => navigate(-1)} className="flex cursor-pointer items-center gap-[8px] self-start rounded-full bg-[#F5F7F7] py-[6px] pl-[10px] pr-[14px] text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">
      <img src="/icons/admin/arrow-left.svg" alt="" className="size-[14px]" />
      Orqaga
    </button>

    <ProfileHero
      person={profile}
      createdAt={profile.created_at}
      badges={profile.relation === "friend" ? ["Do'stingiz"] : []}
      stats={stats ? [
        {value: formatNumber(stats.learned_count), label: "so'z o'rganilgan"},
        {value: String(stats.streak_days), label: "kunlik seriya"},
        {value: String(stats.friend_count), label: "do'st"},
        {value: String(stats.room_wins), label: "multiplayer g'alaba"},
      ] : undefined}
    >
      {profile.relation === "none" && <button type="button" disabled={isPending} onClick={() => act("/friends/requests", "POST", {username: profile.username})} className={buttonClass + "bg-white text-[#1F201D] hover:bg-[#E3F0EE]"}>
        <img src="/icons/social/user-plus-dark.svg" alt="" className="size-[16px]" />
        Do'st qo'shish
      </button>}
      {profile.relation === "outgoing" && profile.request_id && <button type="button" disabled={isPending} onClick={() => act("/friends/requests/" + profile.request_id, "DELETE")} className={buttonClass + "bg-white/12 text-white hover:bg-white/20"}>
        So'rov yuborilgan · Bekor qilish
      </button>}
      {profile.relation === "incoming" && profile.request_id && <>
        <button type="button" disabled={isPending} onClick={() => act("/friends/requests/" + profile.request_id + "/reject", "PATCH")} className={buttonClass + "bg-white/12 text-white hover:bg-white/20"}>Rad etish</button>
        <button type="button" disabled={isPending} onClick={() => act("/friends/requests/" + profile.request_id + "/accept", "PATCH")} className={buttonClass + "bg-white text-[#1F201D] hover:bg-[#E3F0EE]"}>Qabul qilish</button>
      </>}
      {profile.relation === "friend" && <Link to="/games/rooms" className={buttonClass + "bg-white text-[#1F201D] hover:bg-[#E3F0EE]"}>
        <img src="/icons/games/play-white.svg" alt="" className="size-[15px] brightness-0" />
        Birga o'ynash
      </Link>}
    </ProfileHero>

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{error}</p>}

    {!profile.is_visible && <div className="flex flex-col items-center gap-[12px] rounded-[24px] bg-[#F5F7F7] px-[28px] py-[48px] text-center">
      <span className="flex size-[56px] items-center justify-center rounded-full bg-white">
        <img src="/icons/social/lock.svg" alt="" className="size-[22px]" />
      </span>
      <p className="font-['Instrument_Serif'] text-[30px] leading-none">Bu profil yopiq</p>
      <p className="max-w-[400px] text-[14px] leading-[1.5] text-[#636361]">@{profile.username} o'z statistikasini faqat o'zi ko'radigan qilib qo'ygan. {profile.relation === "friend" ? "Lekin birga o'ynashingiz mumkin." : "Do'st bo'lib, birga o'ynashingiz mumkin."}</p>
    </div>}

    {stats && <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-[16px]">
      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col gap-[10px] rounded-[24px] bg-[#F5F7F7] p-[16px]">
          <p className="px-[6px] text-[15px] font-semibold">O'rganish</p>
          <div className="grid grid-cols-2 gap-[10px]">
            <StatCard icon="/icons/profile/book-open.svg" value={formatNumber(stats.learned_count)} label="o'rganilgan so'z" />
            <StatCard icon="/icons/profile/trending-up.svg" value={stats.streak_days + " kun"} label="joriy seriya" />
            <StatCard icon="/icons/lists/folder.svg" value={String(stats.list_count)} label="so'z ro'yxati" />
            <StatCard icon="/icons/social/users.svg" value={String(stats.friend_count)} label="do'st" />
          </div>
        </div>

        <div className="flex flex-col gap-[8px] rounded-[24px] bg-[#F5F7F7] p-[16px]">
          <p className="px-[6px] pb-[2px] text-[15px] font-semibold">Eng yaxshi natijalar</p>
          {GAMES.map((game) => {
            const item = stats.games.find((entry) => entry.game === game.key)
            return <div key={game.key} className="flex items-center gap-[12px] rounded-[14px] bg-white px-[14px] py-[10px]">
              <span className="flex size-[32px] items-center justify-center rounded-full bg-[#E3F0EE]">
                <img src={"/icons/games/" + game.key + ".svg"} alt="" className="size-[15px]" />
              </span>
              <p className="flex-1 text-[14px] font-semibold">{game.title}</p>
              <p className="text-[12px] text-[#8C8C88]">{item ? item.plays + " marta" : "o'ynamagan"}</p>
              <p className="w-[60px] text-right font-['Instrument_Serif'] text-[24px] leading-none">{item?.best ?? "—"}</p>
            </div>
          })}
        </div>
      </div>

      <div className="flex flex-col gap-[8px] rounded-[24px] bg-[#F5F7F7] p-[16px]">
        <div className="flex items-center justify-between px-[6px] pb-[2px]">
          <p className="text-[15px] font-semibold">Multiplayer</p>
          <p className="text-[12px] text-[#636361]">{stats.room_games} o'yin · {stats.room_wins} g'alaba</p>
        </div>
        {stats.recent_rooms.map((room) => <div key={room.id} className="flex items-center gap-[12px] rounded-[14px] bg-white px-[14px] py-[10px]">
          <span className={"flex size-[32px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold " + (room.place === 1 ? "bg-[#FEF3C7] text-[#92400E]" : "bg-[#F5F7F7] text-[#636361]")}>
            {room.place === 1 ? <img src="/icons/social/crown.svg" alt="1-o'rin" className="size-[15px]" /> : room.place}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="truncate text-[14px] font-semibold">{gameTitle(room.game)}</p>
            <p className="truncate text-[12px] text-[#8C8C88]">{modeTitle(room.mode)} · {room.players} o'yinchi · {timeAgo(room.finished_at)}</p>
          </div>
          <p className="font-['Instrument_Serif'] text-[24px] leading-none">{room.score}</p>
        </div>)}
        {!stats.recent_rooms.length && <p className="px-[6px] py-[16px] text-center text-[13px] text-[#636361]">Hali multiplayer o'yin o'ynalmagan</p>}
      </div>
    </div>}
  </div>
}
