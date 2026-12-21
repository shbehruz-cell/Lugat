import {type ChangeEvent} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate} from "react-router"
import {pickDictionary,request} from "../common/request.ts"
import {type IDictionary,type IWordList} from "../common/types.ts"
import {formatTime,GAMES,type IGameResult,type IGameStat} from "../common/games.ts"

export async function gamesLoader({request: req}: LoaderFunctionArgs) {
  const url = new URL(req.url)
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, url.searchParams.get("dictionary")) ?? null
  const [stats, lists] = await Promise.all([
    dictionary ? request<{games: IGameStat[],recent: IGameResult[]}>("/games/stats?dictionary_id=" + dictionary.id).catch(() => null) : null,
    request<IWordList[]>("/word-lists").catch(() => [] as IWordList[]),
  ])
  return {dictionary, stats, lists, list: url.searchParams.get("list") ?? ""}
}

export default function Games() {
  const {dictionary, stats, lists, list} = useLoaderData<typeof gamesLoader>()
  const navigate = useNavigate()
  const query = "?dictionary=" + (dictionary?.id ?? "") + (list ? "&list=" + list : "")
  const totalPlays = stats?.games.reduce((sum, item) => sum + item.plays, 0) ?? 0
  const bestScore = Math.max(0, ...(stats?.games.map((item) => item.best) ?? []))
  const selectedList = lists.find((item) => String(item.id) === list)

  function changeList(e: ChangeEvent<HTMLSelectElement>) {
    navigate("/games?dictionary=" + (dictionary?.id ?? "") + (e.target.value ? "&list=" + e.target.value : ""))
  }

  if (!dictionary) {
    return <p className="text-[14px] text-[#636361]">Lug'at topilmadi.</p>
  }

  return <div className="flex flex-col gap-[28px] font-['Instrument_Sans'] text-[#1F201D]">
    <div className="flex items-end justify-between gap-[16px]">
      <div className="flex flex-col gap-[6px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">O'rganish</p>
        <h1 className="font-['Instrument_Serif'] text-[48px] leading-[1.08] tracking-[-0.02em]">O'yinlar</h1>
        <p className="text-[13px] text-[#636361]">So'zlarni o'yin orqali takrorlang · {dictionary.title}</p>
      </div>

      <div className="relative">
        <select
          value={list}
          onChange={changeList}
          aria-label="So'zlar manbasi"
          className="cursor-pointer appearance-none rounded-[12px] border border-[#D9D9D6] bg-white py-[11px] pl-[14px] pr-[36px] text-[14px] font-medium outline-none focus:border-[#1B6E66]"
        >
          <option value="">Lug'atdagi barcha so'zlar</option>
          {lists.map((item) => <option key={item.id} value={item.id}>Ro'yxat: {item.title} · {item._count.items} ta</option>)}
        </select>
        <img src="/icons/admin/chevron-down.svg" alt="" className="pointer-events-none absolute right-[12px] top-1/2 size-[14px] -translate-y-1/2" />
      </div>
    </div>

    <div className="flex items-center justify-between gap-[24px] rounded-[26px] px-[28px] py-[28px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
      <div className="flex flex-col gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9FD3CC]">O'yin orqali o'rganish</p>
        <p className="font-['Instrument_Serif'] text-[36px] leading-none">{selectedList ? "«" + selectedList.title + "» so'zlari" : "Har safar yangi so'zlar"}</p>
        <p className="text-[13px]">Har bir o'yin tasodifiy so'zlar bilan boshlanadi. Tez va aniq javob ko'proq ball beradi.</p>
      </div>

      <div className="flex gap-[32px]">
        <div className="flex flex-col gap-[2px]">
          <p className="font-['Instrument_Serif'] text-[32px] leading-none">{totalPlays}</p>
          <p className="text-[12px] text-[#9FB8B4]">o'yin o'ynalgan</p>
        </div>
        <div className="flex flex-col gap-[2px]">
          <p className="font-['Instrument_Serif'] text-[32px] leading-none">{bestScore}</p>
          <p className="text-[12px] text-[#9FB8B4]">eng yaxshi ball</p>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-3 gap-[16px]">
      {GAMES.map((game, i) => {
        const stat = stats?.games.find((item) => item.game === game.key)
        return <div key={game.key} style={{animationDelay: i * 60 + "ms"}} className="group flex animate-[fade-up_260ms_ease-out_both] flex-col gap-[16px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[22px] transition-shadow duration-200 hover:shadow-[0_16px_32px_-16px_rgba(31,32,29,0.3)]">
          <div className="flex items-center justify-between">
            <span className="flex size-[48px] items-center justify-center rounded-full bg-white transition-transform duration-300 group-hover:scale-110">
              <img src={"/icons/games/" + game.key + ".svg"} alt="" className="size-[20px]" />
            </span>
            {!!stat?.best && <p className="flex items-center gap-[6px] rounded-full bg-white px-[10px] py-[4px] text-[12px] font-semibold text-[#1B6E66]">
              <img src="/icons/games/trophy.svg" alt="" className="size-[14px]" />
              {stat.best}
            </p>}
          </div>
          <div className="flex flex-1 flex-col gap-[6px]">
            <p className="font-['Instrument_Serif'] text-[30px] leading-[1.1]">{game.title}</p>
            <p className="text-[13px] leading-[1.5] text-[#636361]">{game.description}</p>
          </div>
          <div className="flex items-center justify-between text-[12px] text-[#8C8C88]">
            <p>{game.rules}</p>
            <p>{stat?.plays ?? 0} marta</p>
          </div>
          <Link to={"/games/" + game.key + query} className="flex items-center justify-center gap-[8px] rounded-[12px] bg-[#1F201D] py-[12px] text-[14px] font-semibold text-white transition-colors duration-200 hover:bg-[#1B6E66]">
            <img src="/icons/games/play-white.svg" alt="" className="size-[15px]" />
            O'ynash
          </Link>
        </div>
      })}
    </div>

    <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
      <p className="px-[6px] pb-[4px] text-[15px] font-semibold">So'nggi natijalar</p>
      {stats?.recent.map((result) => {
        const game = GAMES.find((item) => item.key === result.game)
        return <div key={result.id} className="flex items-center gap-[12px] rounded-[14px] bg-white px-[16px] py-[11px]">
          <span className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
            <img src={"/icons/games/" + result.game + ".svg"} alt="" className="size-[15px]" />
          </span>
          <p className="w-[160px] text-[14px] font-semibold">{game?.title}</p>
          <p className="flex-1 text-[13px] text-[#636361]">{result.correct} / {result.total} · {formatTime(result.duration)}</p>
          <p className="text-[12px] text-[#8C8C88]">{new Date(result.created_at).toLocaleDateString("uz-UZ")}</p>
          <p className="w-[70px] text-right font-['Instrument_Serif'] text-[24px] leading-none">{result.score}</p>
        </div>
      })}
      {!stats?.recent.length && <p className="py-[20px] text-center text-[13px] text-[#636361]">Hali o'yin o'ynalmagan. Birinchi o'yinni boshlang!</p>}
    </div>
  </div>
}
