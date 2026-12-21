import {type ChangeEvent,useEffect,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useSearchParams} from "react-router"
import {getErrorMessage,pickDictionary,request} from "../common/request.ts"
import {type IDictionary,type IPartOfSpeech,type IWordList,type IWordListCategory} from "../common/types.ts"
import {ROOM_GAMES} from "../common/social.ts"
import {formatTime,type GameSource,gameQuery,GAMES,type IGameResult,type IGameStat,type IGameWord,keepParams,SOURCES} from "../common/games.ts"

interface IExploreItem {
  id: number
  value: string
  short_value: string | null
  part_of_speech: {title: string}
}

export async function gamesLoader({request: req}: LoaderFunctionArgs) {
  const url = new URL(req.url)
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, url.searchParams.get("dictionary")) ?? null
  if (!dictionary) {
    return {dictionary, stats: null, lists: [] as IWordList[], categories: [] as IWordListCategory[], partsOfSpeech: [] as IPartOfSpeech[], available: null, error: ""}
  }

  const [stats, lists, categories, partsOfSpeech, available] = await Promise.all([
    request<{games: IGameStat[],recent: IGameResult[]}>("/games/stats?dictionary_id=" + dictionary.id).catch(() => null),
    request<IWordList[]>("/word-lists").catch(() => [] as IWordList[]),
    request<IWordListCategory[]>("/word-list-categories").catch(() => [] as IWordListCategory[]),
    request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id).catch(() => [] as IPartOfSpeech[]),
    request<{total: number,items: IGameWord[]}>("/games/words?dictionary_id=" + dictionary.id + "&count=30" + gameQuery(url.searchParams)).catch((e) => getErrorMessage(e)),
  ])
  return {
    dictionary,
    stats,
    lists,
    categories,
    partsOfSpeech,
    available: typeof available === "string" ? null : available,
    error: typeof available === "string" ? available : "",
  }
}

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const STATUSES = [
  {value: "learning", title: "O'rganilayotganlar"},
  {value: "new", title: "Hali o'rganilmagan"},
  {value: "learned", title: "O'zlashtirilganlar"},
]

function Chip({isActive, onClick, children}: {isActive: boolean,onClick: () => void,children: React.ReactNode}) {
  return <button
    type="button"
    onClick={onClick}
    className={"cursor-pointer rounded-full px-[12px] py-[6px] text-[13px] font-medium transition-colors duration-200 " + (isActive ? "bg-[#1F201D] text-white" : "bg-white text-[#636361] hover:bg-[#EDEDED] hover:text-[#1F201D]")}
  >
    {children}
  </button>
}

function SourceSelect({value, onChange, label, children}: {value: string,onChange: (value: string) => void,label: string,children: React.ReactNode}) {
  return <div className="relative">
    <select
      value={value}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
      aria-label={label}
      className="min-w-[260px] cursor-pointer appearance-none rounded-[12px] border border-[#D9D9D6] bg-white py-[10px] pl-[14px] pr-[36px] text-[14px] font-medium outline-none focus:border-[#1B6E66]"
    >
      {children}
    </select>
    <img src="/icons/admin/chevron-down.svg" alt="" className="pointer-events-none absolute right-[12px] top-1/2 size-[14px] -translate-y-1/2" />
  </div>
}

export default function Games() {
  const {dictionary, stats, lists, categories, partsOfSpeech, available, error} = useLoaderData<typeof gamesLoader>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const [results, setResults] = useState<IExploreItem[]>([])
  const source = (searchParams.get("source") ?? "all") as GameSource
  const query = keepParams(searchParams)
  const totalPlays = stats?.games.reduce((sum, item) => sum + item.plays, 0) ?? 0
  const bestScore = Math.max(0, ...(stats?.games.map((item) => item.best) ?? []))
  const total = available?.total ?? 0
  const selectedIds = (searchParams.get("words") ?? "").split(",").filter(Boolean)
  const selected = selectedIds.flatMap((id) => available?.items.filter((item) => String(item.id) === id) ?? [])
  const sourceTitle = source === "list" ? lists.find((item) => String(item.id) === searchParams.get("list"))?.title
    : source === "category" ? categories.find((item) => String(item.id) === searchParams.get("category"))?.title
      : source === "status" ? STATUSES.find((item) => item.value === searchParams.get("status"))?.title
        : source === "words" ? "Tanlangan so'zlar" : null

  useEffect(() => {
    const text = search.trim()
    if (!dictionary || source !== "words" || !text) {
      return
    }

    let isActual = true
    const timer = setTimeout(() => {
      request<{items: IExploreItem[]}>("/explore/words?dictionary_id=" + dictionary.id + "&search=" + encodeURIComponent(text) + "&limit=8")
        .then((data) => isActual && setResults(data.items))
        .catch(() => isActual && setResults([]))
    }, 250)
    return () => {
      isActual = false
      clearTimeout(timer)
    }
  }, [search, source, dictionary])

  function update(values: Record<string, string>) {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(values)) {
      if (value) {
        next.set(key, value)
      } else {
        next.delete(key)
      }
    }
    setSearchParams(next, {replace: true, preventScrollReset: true})
  }

  function changeSource(key: GameSource) {
    setSearch("")
    setResults([])
    update({
      source: key === "all" ? "" : key,
      list: key === "list" ? searchParams.get("list") || String(lists[0]?.id ?? "") : "",
      category: key === "category" ? searchParams.get("category") || String(categories[0]?.id ?? "") : "",
      status: key === "status" ? searchParams.get("status") || "learning" : "",
      words: key === "words" ? searchParams.get("words") ?? "" : "",
      cefr: key === "all" ? searchParams.get("cefr") ?? "" : "",
      pos: key === "all" ? searchParams.get("pos") ?? "" : "",
    })
  }

  function toggleWord(id: number) {
    const value = String(id)
    const next = selectedIds.includes(value) ? selectedIds.filter((item) => item !== value) : [...selectedIds, value].slice(0, 30)
    update({words: next.join(",")})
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

    </div>

    <div className="flex items-center justify-between gap-[24px] rounded-[26px] px-[28px] py-[28px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
      <div className="flex flex-col gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9FD3CC]">O'yin orqali o'rganish</p>
        <p className="font-['Instrument_Serif'] text-[36px] leading-none">{sourceTitle ? "«" + sourceTitle + "»" : "Har safar yangi so'zlar"}</p>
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

    <div className="flex flex-col gap-[16px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
      <div className="flex items-center justify-between gap-[16px]">
        <div className="flex flex-col gap-[2px]">
          <p className="text-[15px] font-semibold">So'zlar manbasi</p>
          <p className="text-[12px] text-[#636361]">O'yinlar qaysi so'zlardan tuzilishini tanlang</p>
        </div>
        <p className={"rounded-full px-[12px] py-[6px] text-[13px] font-semibold " + (total >= 4 ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#FFFBEB] text-[#92400E]")}>{total} ta so'z mos keladi</p>
      </div>

      <div className="flex flex-wrap gap-[6px]">
        {SOURCES.map((item) => <Chip key={item.key} isActive={source === item.key} onClick={() => changeSource(item.key)}>{item.title}</Chip>)}
      </div>

      {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">So'zlarni olib bo'lmadi: {error}. {error === "ruxsat yoq" ? "Hisobdan chiqib, qayta kiring." : ""}</p>}

      {source === "all" && <div className="flex flex-wrap items-center gap-[16px]">
        <div className="flex flex-wrap items-center gap-[6px]">
          <p className="pr-[4px] text-[12px] text-[#8C8C88]">Daraja:</p>
          <Chip isActive={!searchParams.get("cefr")} onClick={() => update({cefr: ""})}>Hammasi</Chip>
          {LEVELS.map((level) => <Chip key={level} isActive={searchParams.get("cefr") === level} onClick={() => update({cefr: level})}>{level.toUpperCase()}</Chip>)}
        </div>
        <SourceSelect label="So'z turi" value={searchParams.get("pos") ?? ""} onChange={(pos) => update({pos})}>
          <option value="">So'z turi: barchasi</option>
          {partsOfSpeech.map((item) => <option key={item.id} value={item.id}>So'z turi: {item.title}</option>)}
        </SourceSelect>
      </div>}

      {source === "list" && (lists.length ? <SourceSelect label="Ro'yxat" value={searchParams.get("list") ?? ""} onChange={(list) => update({list})}>
        {lists.map((item) => <option key={item.id} value={item.id}>{item.title} · {item._count.items} ta</option>)}
      </SourceSelect> : <p className="text-[13px] text-[#636361]">Sizda hali ro'yxat yo'q. <Link to={"/lists?dictionary=" + dictionary.id} className="font-medium text-[#1B6E66]">Ro'yxat yarating</Link></p>)}

      {source === "category" && (categories.length ? <SourceSelect label="Kategoriya" value={searchParams.get("category") ?? ""} onChange={(category) => update({category})}>
        {categories.map((item) => <option key={item.id} value={item.id}>{item.title} · {lists.filter((list) => list.category_id === item.id).length} ta ro'yxat</option>)}
      </SourceSelect> : <p className="text-[13px] text-[#636361]">Ro'yxat kategoriyalari yo'q. <Link to={"/lists?dictionary=" + dictionary.id} className="font-medium text-[#1B6E66]">Ro'yxatlarim</Link> sahifasida kategoriya qo'shing.</p>)}

      {source === "status" && <div className="flex flex-wrap gap-[6px]">
        {STATUSES.map((item) => <Chip key={item.value} isActive={searchParams.get("status") === item.value} onClick={() => update({status: item.value})}>{item.title}</Chip>)}
      </div>}

      {source === "words" && <div className="flex flex-col gap-[12px]">
        <div className="relative w-[420px]">
          <div className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[14px] py-[10px] focus-within:border-[#1B6E66]">
            <img src="/icons/admin/search.svg" alt="" className="size-[15px]" />
            <input
              value={search}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setSearch(e.target.value)
                if (!e.target.value.trim()) {
                  setResults([])
                }
              }}
              placeholder="So'z qidiring va qo'shing"
              className="min-w-0 flex-1 text-[14px] outline-none placeholder:text-[#8C8C88]"
            />
          </div>
          {search.trim() && results.length > 0 && <div className="absolute left-0 right-0 top-full z-10 mt-[6px] flex animate-[fade-down_160ms_ease-out] flex-col rounded-[14px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_12px_24px_-4px_rgba(15,26,36,0.16)]">
            {results.map((item) => {
              const isAdded = selectedIds.includes(String(item.id))
              return <button key={item.id} type="button" onClick={() => toggleWord(item.id)} className="flex cursor-pointer items-center gap-[10px] rounded-[10px] px-[10px] py-[8px] text-left hover:bg-[#F5F7F7]">
                <p className="text-[14px] font-semibold">{item.value}</p>
                <p className="flex-1 truncate text-[12px] text-[#8C8C88]">{item.short_value ?? item.part_of_speech.title}</p>
                {isAdded ? <img src="/icons/games/check.svg" alt="Qo'shilgan" className="size-[16px]" /> : <img src="/icons/admin/plus-dark.svg" alt="Qo'shish" className="size-[14px]" />}
              </button>
            })}
          </div>}
        </div>
        <div className="flex flex-wrap gap-[6px]">
          {selected.map((item) => <button key={item.id} type="button" onClick={() => toggleWord(item.id)} className="flex cursor-pointer items-center gap-[6px] rounded-full bg-white py-[5px] pl-[12px] pr-[6px] text-[13px] font-medium hover:bg-[#FDECEA]">
            {item.value}
            <span className="text-[#8C8C88]">{item.meaning}</span>
            <img src="/icons/admin/x.svg" alt="Olib tashlash" className="size-[12px]" />
          </button>)}
          {selected.length === 0 && <p className="text-[13px] text-[#636361]">Hali so'z tanlanmagan. Kamida 4 ta so'z tanlang (30 tagacha).</p>}
        </div>
      </div>}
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
          {total >= game.min ? <Link to={"/games/" + game.key + query} className="flex items-center justify-center gap-[8px] rounded-[12px] bg-[#1F201D] py-[12px] text-[14px] font-semibold text-white transition-colors duration-200 hover:bg-[#1B6E66]">
            <img src="/icons/games/play-white.svg" alt="" className="size-[15px]" />
            O'ynash
          </Link> : <p className="rounded-[12px] bg-[#EDEDED] py-[12px] text-center text-[13px] font-medium text-[#8C8C88]">Kamida {game.min} ta so'z kerak</p>}
        </div>
      })}
    </div>

    <div className="flex items-center gap-[20px] rounded-[22px] border border-[#EAEAEA] bg-white px-[22px] py-[20px]">
      <div className="flex -space-x-[10px]">
        {ROOM_GAMES.map((game) => <span key={game.key} className="flex size-[44px] items-center justify-center rounded-full border-2 border-white bg-[#E3F0EE]">
          <img src={"/icons/social/" + game.key + ".svg"} alt="" className="size-[18px]" />
        </span>)}
      </div>
      <div className="flex flex-1 flex-col gap-[4px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1B6E66]">Multiplayer</p>
        <p className="font-['Instrument_Serif'] text-[28px] leading-none">Do'stlar bilan o'ynang</p>
        <p className="text-[13px] text-[#636361]">{ROOM_GAMES.map((game) => game.title).join(", ")} · xona yarating, kod yoki parol bilan kiring</p>
      </div>
      <Link to={"/games/rooms" + (dictionary ? "?dictionary=" + dictionary.id : "")} className="flex items-center gap-[8px] rounded-[12px] bg-[#1F201D] px-[18px] py-[12px] text-[14px] font-semibold text-white transition-colors duration-200 hover:bg-[#1B6E66]">
        <img src="/icons/social/users-white.svg" alt="" className="size-[16px]" />
        Xonalarga o'tish
      </Link>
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
