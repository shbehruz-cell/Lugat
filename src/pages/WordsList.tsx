import {type ChangeEvent,type KeyboardEvent,type ReactNode,Fragment,useEffect,useRef,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate} from "react-router"
import {getErrorMessage,pickDictionary,request} from "../common/request.ts"
import {type IDictionary,type IPartOfSpeech,type IWordList} from "../common/types.ts"
import {formatNumber} from "../common/utils.ts"
import {useSend} from "../common/useSend.ts"

interface IExploreWord {
  id: number
  value: string
  part_of_speech: {id: number,title: string,short_title: string | null}
  short_value: string | null
  cefr_level: string | null
  has_audio: boolean
  audio: string | null
  pronunciation: string | null
}

interface IWordOfDay extends IExploreWord {
  value_meaning: string | null
  example: string | null
}

interface IExploreResult {
  total: number
  items: IExploreWord[]
  pos_counts: {part_of_speech_id: number,count: number}[]
  cefr_counts: {cefr_level: string,count: number}[]
}

interface ISummary {
  daily_goal: number
  today_count: number
  streak_days: number
  total_learned: number
  lists: {id: number,title: string,word_count: number,learned_count: number}[]
}

interface IHistoryItem {
  query: string
  created_at: string
}

interface IPopularItem {
  query: string
  count: number
}

const PAGE_SIZE = 15
const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const STATUSES = [
  {value: "", title: "Hammasi"},
  {value: "new", title: "Yangi"},
  {value: "learning", title: "O'rganilmoqda"},
  {value: "learned", title: "O'rganilgan"},
]

export async function wordsLoader({request: req}: LoaderFunctionArgs) {
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, new URL(req.url).searchParams.get("dictionary"))
  if (!dictionary) {
    return {
      dictionary: null,
      partsOfSpeech: [] as IPartOfSpeech[],
      summary: null as ISummary | null,
      wordOfDay: null as IWordOfDay | null,
      history: [] as IHistoryItem[],
      popular: [] as IPopularItem[],
    }
  }

  const query = "?dictionary_id=" + dictionary.id
  const [partsOfSpeech, summary, wordOfDay, history, popular] = await Promise.all([
    request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id),
    request<ISummary>("/word-progress/summary").catch(() => null),
    request<IWordOfDay>("/explore/word-of-day" + query).catch(() => null),
    request<IHistoryItem[]>("/search-history" + query + "&limit=5").catch(() => [] as IHistoryItem[]),
    request<IPopularItem[]>("/search-history/popular" + query + "&limit=4").catch(() => [] as IPopularItem[]),
  ])
  return {dictionary, partsOfSpeech, summary, wordOfDay, history, popular}
}

function formatLevels(levels: string[]) {
  const indexes = LEVELS.map((level, index) => levels.includes(level) ? index : -1).filter((index) => index >= 0)
  const isRange = indexes.length > 2 && indexes[indexes.length - 1] - indexes[0] === indexes.length - 1
  if (isRange) {
    return LEVELS[indexes[0]].toUpperCase() + "–" + LEVELS[indexes[indexes.length - 1]].toUpperCase()
  }

  return indexes.map((index) => LEVELS[index].toUpperCase()).join(", ")
}

function formatTime(value: string) {
  const date = new Date(value)
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) {
    return "hozir"
  }

  if (minutes < 60) {
    return minutes + " daqiqa oldin"
  }

  const today = new Date()
  const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86400000)
  const time = String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0")
  if (days === 0) {
    return "Bugun, " + time
  }

  if (days === 1) {
    return "Kecha"
  }

  return String(date.getDate()).padStart(2, "0") + "." + String(date.getMonth() + 1).padStart(2, "0") + "." + date.getFullYear()
}

function playAudio(audio: string | null) {
  if (audio) {
    new Audio(audio).play().catch(() => undefined)
  }
}

function AddToList({wordId, className, popoverClassName, children}: {wordId: number,className: string,popoverClassName: string,children: ReactNode}) {
  const [isOpen, setIsOpen] = useState(false)
  const [lists, setLists] = useState<IWordList[] | null>(null)
  const [added, setAdded] = useState<number[]>([])
  const [error, setError] = useState("")
  async function toggle() {
    setIsOpen(!isOpen)
    setError("")
    if (!isOpen && !lists) {
      try {
        setLists(await request<IWordList[]>("/word-lists"))
      } catch (e) {
        setError(getErrorMessage(e))
      }
    }
  }

  async function add(id: number) {
    try {
      setError("")
      await request("/word-lists/" + id + "/items", "POST", {word_id: wordId})
      setAdded((current) => [...current, id])
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  return <div className="relative">
    <button type="button" onClick={toggle} className={className}>{children}</button>
    {isOpen && <>
      <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
      <div className={"absolute z-20 flex w-[240px] animate-[fade-down_160ms_ease-out] flex-col gap-[4px] rounded-[14px] border border-[#EAEAEA] bg-white p-[8px] text-[#1F201D] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.12)] " + popoverClassName}>
        <p className="px-[8px] pb-[2px] pt-[4px] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Ro'yxatga qo'shish</p>
        {lists === null && !error && <p className="px-[8px] py-[6px] text-[13px] text-[#636361]">Yuklanmoqda...</p>}
        {lists?.length === 0 && <Link to="/lists" className="px-[8px] py-[6px] text-[13px] font-medium text-[#1B6E66]">Avval ro'yxat yarating</Link>}
        {lists?.map((list) => <button
          key={list.id}
          type="button"
          disabled={added.includes(list.id)}
          onClick={() => add(list.id)}
          className="flex items-center justify-between gap-[8px] rounded-[10px] px-[8px] py-[7px] text-left text-[13px] font-medium hover:bg-[#F5F7F7] disabled:cursor-default"
        >
          <span className="truncate">{list.title}</span>
          <span className={"shrink-0 text-[12px] " + (added.includes(list.id) ? "text-[#1B6E66]" : "text-[#8C8C88]")}>{added.includes(list.id) ? "Qo'shildi" : list._count.items}</span>
        </button>)}
        {error && <p className="px-[8px] py-[4px] text-[12px] text-[#B42318]">{error}</p>}
      </div>
    </>}
  </div>
}

function Chip({children, onRemove}: {children: ReactNode,onRemove: () => void}) {
  return <div className="flex items-center gap-[6px] rounded-full bg-[#E3F0EE] py-[4px] pl-[10px] pr-[8px] text-[12px] font-medium text-[#1B6E66]">
    {children}
    <button type="button" onClick={onRemove} className="flex cursor-pointer"><img src="/icons/home/x.svg" alt="" className="size-[12px]" /></button>
  </div>
}

export default function WordsList() {
  const data = useLoaderData<typeof wordsLoader>()
  return <Home key={data.dictionary?.id ?? 0} {...data} />
}

function Home({dictionary, partsOfSpeech, summary, wordOfDay, history, popular}: Awaited<ReturnType<typeof wordsLoader>>) {
  const navigate = useNavigate()
  const {send} = useSend()
  const inputRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState("")
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [posIds, setPosIds] = useState<number[]>([])
  const [levels, setLevels] = useState<string[]>([])
  const [status, setStatus] = useState("")
  const [hasAudio, setHasAudio] = useState(false)
  const [sort, setSort] = useState<"asc" | "desc">("asc")
  const [items, setItems] = useState<IExploreWord[]>([])
  const [total, setTotal] = useState(0)
  const [posCounts, setPosCounts] = useState<IExploreResult["pos_counts"]>([])
  const [similar, setSimilar] = useState<IExploreWord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [isSaved, setIsSaved] = useState(false)
  const [page, setPage] = useState(1)
  const filtersKey = [dictionary?.id, search, posIds.join(","), levels.join(","), status, hasAudio, sort].join("|")
  const [lastFiltersKey, setLastFiltersKey] = useState(filtersKey)
  if (filtersKey !== lastFiltersKey) {
    setLastFiltersKey(filtersKey)
    setPage(1)
  }
  const dictionaryId = dictionary?.id
  const dictionaryQuery = dictionary ? "?dictionary=" + dictionary.id : ""
  const filterCount = (posIds.length ? 1 : 0) + (levels.length ? 1 : 0) + (status ? 1 : 0) + (hasAudio ? 1 : 0)
  const visibleItems = items
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const pages = Array.from({length: pageCount}, (_, index) => index + 1).filter((item) => item === 1 || item === pageCount || Math.abs(item - page) <= 1)

  function buildQuery(offset: number) {
    const params = new URLSearchParams({dictionary_id: String(dictionaryId), sort, offset: String(offset), limit: String(PAGE_SIZE)})
    if (search.trim()) {
      params.set("search", search.trim())
    }

    if (posIds.length) {
      params.set("part_of_speech_ids", posIds.join(","))
    }

    if (levels.length) {
      params.set("cefr", levels.join(","))
    }

    if (hasAudio) {
      params.set("has_audio", "true")
    }

    if (status) {
      params.set("status", status)
    }

    return params.toString()
  }

  useEffect(() => {
    if (!dictionaryId) {
      return
    }

    let isCancelled = false
    const timer = setTimeout(async () => {
      setIsLoading(true)
      try {
        const result = await request<IExploreResult>("/explore/words?" + buildQuery((page - 1) * PAGE_SIZE))
        if (isCancelled) {
          return
        }

        setError("")
        setItems(result.items)
        setTotal(result.total)
        setPosCounts(result.pos_counts)
        if (!result.items.length && search.trim()) {
          const found = await request<IExploreWord[]>("/explore/similar?dictionary_id=" + dictionaryId + "&q=" + encodeURIComponent(search.trim()) + "&limit=5").catch(() => [] as IExploreWord[])
          if (!isCancelled) {
            setSimilar(found)
          }
        } else {
          setSimilar([])
        }
      } catch (e) {
        if (!isCancelled) {
          setError(getErrorMessage(e))
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }, 250)
    return () => {
      isCancelled = true
      clearTimeout(timer)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictionaryId, search, posIds, levels, hasAudio, status, sort, page])

  useEffect(() => {
    function onKeyDown(e: globalThis.KeyboardEvent) {
      const target = e.target as HTMLElement
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !target.isContentEditable) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  async function submitSearch(e: KeyboardEvent<HTMLInputElement>) {
    const query = search.trim()
    if (e.key !== "Enter" || !query || !dictionaryId) {
      return
    }

    await request("/search-history", "POST", {dictionary_id: dictionaryId, query}).catch(() => undefined)
    navigate("/search?dictionary=" + dictionaryId + "&q=" + encodeURIComponent(query))
  }

  async function openRandom() {
    try {
      const result = await request<{id: number}>("/explore/random?dictionary_id=" + dictionaryId)
      navigate("/words/" + result.id + dictionaryQuery)
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  function toggleItem<T>(list: T[], value: T) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
  }

  function clearFilters() {
    setPosIds([])
    setLevels([])
    setStatus("")
    setHasAudio(false)
  }

  function saveFilters() {
    try {
      const saved = JSON.parse(localStorage.getItem("savedFilters") ?? "[]")
      const list = Array.isArray(saved) ? saved : []
      localStorage.setItem("savedFilters", JSON.stringify([...list, {id: Date.now(), dictionary_id: dictionaryId, search, part_of_speech_ids: posIds, cefr: levels, status, has_audio: hasAudio}]))
    } catch {
      localStorage.setItem("savedFilters", "[]")
    }

    setIsSaved(true)
    setTimeout(() => setIsSaved(false), 2000)
  }

  if (!dictionary) {
    return <p className="py-[40px] text-center text-[14px] text-[#636361]">Lug'at topilmadi</p>
  }

  const posTitles = partsOfSpeech.filter((item) => posIds.includes(item.id)).map((item) => item.title).join(", ")
  const goalPercent = summary ? Math.min(100, Math.round(summary.today_count / Math.max(1, summary.daily_goal) * 100)) : 0
  const resultCount = total
  return <div className="flex flex-col gap-[20px]">
    <div className="flex items-center justify-between">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Lug‘at: {dictionary.title}</p>
      {summary && <div className="flex items-center gap-[8px]">
        <div className="flex items-center gap-[6px] rounded-full bg-[#E3F0EE] px-[10px] py-[4px]">
          <img src="/icons/home/trending-up.svg" alt="" className="size-[14px]" />
          <p className="text-[12px] font-medium text-[#1B6E66]">{summary.streak_days} kunlik seriya</p>
        </div>
        <div className="flex items-center gap-[10px] rounded-full bg-[#F5F7F7] px-[12px] py-[6px]">
          <p className="text-[12px] font-medium text-[#636361]">Bugun {summary.today_count} / {summary.daily_goal} so‘z</p>
          <div className="h-[6px] w-[80px] rounded-[3px] bg-[#D9D9D6]">
            <div className="h-full rounded-[3px] bg-[#1B6E66]" style={{width: goalPercent + "%"}} />
          </div>
        </div>
      </div>}
    </div>

    <div className="flex flex-col gap-[10px]">
      <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05] tracking-[-0.02em]">Qaysi so‘zni bilmoqchisiz?</h1>
      <p className="text-[15px] leading-[1.45] text-[#636361]">{formatNumber(dictionary.word_count)} ta so‘z ichidan izlang — ma’no, talaffuz va misollar bir joyda.</p>
    </div>

    <div className="flex gap-[12px]">
      <div className="flex flex-1 items-center gap-[12px] rounded-[16px] border-[1.5px] border-[#1B6E66] bg-white py-[18px] pl-[20px] pr-[14px] shadow-[0_0_0_4px_rgba(27,110,102,0.12)]">
        <img src="/icons/home/search.svg" alt="" className="size-[22px]" />
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          onKeyDown={submitSearch}
          placeholder="So‘z yozing, masalan: borrow"
          className="w-full text-[16px] outline-none placeholder:text-[#8C8C88]"
        />
        <div className="rounded-[6px] bg-[#F5F7F7] px-[8px] py-[2px] text-[12px] font-medium text-[#636361]">/</div>
      </div>

      <button
        type="button"
        onClick={() => setIsPanelOpen(!isPanelOpen)}
        className={"flex cursor-pointer items-center gap-[8px] rounded-[16px] border pl-[16px] pr-[14px] transition-colors duration-200 " + (isPanelOpen ? "border-[#1B6E66] bg-[#E3F0EE]" : "border-[#D9D9D6] bg-white")}
      >
        <img src="/icons/home/sliders.svg" alt="" className="size-[16px]" />
        <span className="text-[14px] font-medium">Filtrlar</span>
        {filterCount > 0 && <span className="rounded-full bg-[#1B6E66] px-[7px] py-px text-[11px] font-semibold text-white">{filterCount}</span>}
        <img src="/icons/home/chevron-down.svg" alt="" className={"size-[14px] transition-transform duration-300 ease-out " + (isPanelOpen ? "rotate-180" : "")} />
      </button>
    </div>

    {isPanelOpen && <div className="flex animate-[fade-down_220ms_ease-out] flex-col gap-[14px] rounded-[18px] border border-[#EAEAEA] bg-white px-[18px] py-[16px] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.06)]">
      <div className="flex flex-wrap gap-x-[28px] gap-y-[14px]">
        <div className="flex flex-col gap-[8px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">So'z turi</p>
          <div className="flex flex-wrap items-center gap-[6px]">
            <button
              type="button"
              onClick={() => setPosIds([])}
              className={"cursor-pointer rounded-full border px-[12px] py-[6px] text-[13px] font-medium " + (posIds.length ? "border-[#EAEAEA] bg-white text-[#636361]" : "border-[#1F201D] bg-[#1F201D] text-white")}
            >
              Barchasi
            </button>
            {partsOfSpeech.map((item) => {
              const count = posCounts.find((entry) => entry.part_of_speech_id === item.id)?.count ?? 0
              const isActive = posIds.includes(item.id)
              if (!isActive && !count) {
                return null
              }

              return <button
                key={item.id}
                type="button"
                onClick={() => setPosIds(toggleItem(posIds, item.id))}
                className={"flex cursor-pointer items-center gap-[6px] rounded-full border px-[12px] py-[6px] text-[13px] font-medium " + (isActive ? "border-[#1F201D] bg-[#1F201D] text-white" : "border-[#EAEAEA] bg-white text-[#636361]")}
              >
                {item.title}
                <span className={"text-[12px] font-normal " + (isActive ? "text-white" : "text-[#8C8C88]")}>{count}</span>
              </button>
            })}
          </div>
        </div>

        <div className="flex flex-col gap-[8px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Daraja (CEFR)</p>
          <div className="flex items-center gap-[2px] rounded-[10px] bg-[#F5F7F7] p-[3px]">
            {LEVELS.map((level) => <button
              key={level}
              type="button"
              onClick={() => setLevels(toggleItem(levels, level))}
              className={"cursor-pointer rounded-[8px] px-[10px] py-[5px] text-[12px] " + (levels.includes(level) ? "bg-white font-semibold text-[#1B6E66] shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "font-medium text-[#636361]")}
            >
              {level.toUpperCase()}
            </button>)}
          </div>
        </div>

        <div className="flex flex-col gap-[8px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Holat</p>
          <div className="relative">
            <select
              value={status}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setStatus(e.target.value)}
              className="h-[30px] cursor-pointer appearance-none rounded-[10px] border border-[#D9D9D6] bg-white pl-[12px] pr-[32px] text-[13px] font-medium outline-none"
            >
              {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.title}</option>)}
            </select>
            <img src="/icons/home/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[8px] size-[14px]" />
          </div>
        </div>

        <div className="flex flex-col gap-[8px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Talaffuz</p>
          <button type="button" onClick={() => setHasAudio(!hasAudio)} className="flex cursor-pointer items-center gap-[8px] py-[4px]">
            <span className={"flex h-[20px] w-[36px] items-center rounded-[10px] px-[2px] " + (hasAudio ? "justify-end bg-[#1B6E66]" : "justify-start bg-[#D9D9D6]")}>
              <span className="size-[16px] rounded-full bg-white" />
            </span>
            <span className="text-[13px] font-medium">Faqat audiosi borlar</span>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-[8px] border-t border-[#EAEAEA] pt-[12px]">
        <div className="flex flex-wrap items-center gap-[6px]">
          {filterCount > 0 && <p className="text-[13px] text-[#8C8C88]">Faol:</p>}
          {posIds.length > 0 && <Chip onRemove={() => setPosIds([])}>{posTitles}</Chip>}
          {levels.length > 0 && <Chip onRemove={() => setLevels([])}>{formatLevels(levels)}</Chip>}
          {status && <Chip onRemove={() => setStatus("")}>{STATUSES.find((item) => item.value === status)?.title}</Chip>}
          {hasAudio && <Chip onRemove={() => setHasAudio(false)}>Audio bor</Chip>}
        </div>

        <div className="flex shrink-0 items-center gap-[16px]">
          <p className="text-[13px] font-semibold">{formatNumber(resultCount)} ta natija</p>
          <button type="button" onClick={clearFilters} className="flex cursor-pointer items-center gap-[6px] text-[13px] font-medium text-[#636361]">
            <img src="/icons/home/refresh.svg" alt="" className="size-[14px]" />
            Tozalash
          </button>
          <button type="button" onClick={saveFilters} className="flex cursor-pointer items-center gap-[6px] text-[13px] font-medium text-[#1B6E66]">
            <img src="/icons/home/save.svg" alt="" className="size-[14px]" />
            {isSaved ? "Saqlandi" : "Filtrni saqlash"}
          </button>
        </div>
      </div>
    </div>}

    <div className="flex flex-wrap items-center gap-[8px]">
      {popular.length > 0 && <p className="text-[13px] text-[#8C8C88]">Tez-tez qidiriladi:</p>}
      {popular.map((item) => <button
        key={item.query}
        type="button"
        onClick={() => setSearch(item.query)}
        className="cursor-pointer rounded-full border border-[#EAEAEA] bg-white px-[12px] py-[6px] text-[13px] font-medium"
      >
        {item.query}
      </button>)}
      <button type="button" onClick={openRandom} className="flex cursor-pointer items-center gap-[6px] rounded-full bg-[#F5F7F7] px-[12px] py-[6px] text-[13px] font-medium text-[#1B6E66]">
        <img src="/icons/home/sparkles.svg" alt="" className="size-[14px]" />
        Tasodifiy so‘z
      </button>
    </div>

    <div className="flex items-start gap-[20px]">
      <div className="flex flex-1 flex-col gap-[6px] rounded-[22px] bg-[#F5F7F7] px-[16px] pb-[16px] pt-[18px]">
        <div className="flex items-center justify-between pb-[6px] pl-[4px] pr-[4px]">
          <div className="flex items-center gap-[8px]">
            <p className="text-[15px] font-semibold">So‘zlar</p>
            <p className="rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">{formatNumber(total)}</p>
          </div>
          <button type="button" onClick={() => setSort(sort === "asc" ? "desc" : "asc")} className="flex cursor-pointer items-center gap-[6px] text-[13px] font-medium text-[#636361]">
            {sort === "asc" ? "A–Z" : "Z–A"}
            <img src="/icons/home/arrow-up-down.svg" alt="" className="size-[14px]" />
          </button>
        </div>

        {visibleItems.map((word) => <div key={word.id} className="flex items-center gap-[14px] rounded-[16px] bg-white py-[12px] pl-[16px] pr-[12px]">
          <Link to={"/words/" + word.id + dictionaryQuery} className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <div className="flex items-center gap-[8px]">
              <p className="text-[16px] font-semibold">{word.value}</p>
              <p className="text-[12px] text-[#8C8C88]">{word.part_of_speech.short_title ?? word.part_of_speech.title}</p>
            </div>
            <p className="truncate text-[13px] text-[#636361]">{word.short_value}</p>
          </Link>
          {word.cefr_level && <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium text-[#1B6E66]">{word.cefr_level.toUpperCase()}</p>}
          {word.audio ? <button
            type="button"
            onClick={() => playAudio(word.audio)}
            aria-label="Eshitish"
            className="flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-[#F5F7F7] transition-colors duration-200 hover:bg-[#EAEAEA]"
          >
            <img src="/icons/home/volume.svg" alt="" className="size-[16px]" />
          </button> : <span className="size-[34px]" />}
          <AddToList wordId={word.id} className="flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-[#F5F7F7]" popoverClassName="right-0 top-[40px]">
            <img src="/icons/home/bookmark-plus.svg" alt="" className="size-[16px]" />
          </AddToList>
        </div>)}

        {isLoading && !items.length && <p className="py-[24px] text-center text-[14px] text-[#636361]">Yuklanmoqda...</p>}
        {error && <p className="py-[12px] text-center text-[13px] text-[#B42318]">{error}</p>}
        {!isLoading && !error && !visibleItems.length && <div className="flex flex-col items-center gap-[10px] py-[24px]">
          <p className="text-[14px] text-[#636361]">Natija topilmadi</p>
          {similar.length > 0 && <div className="flex flex-wrap items-center justify-center gap-[6px]">
            <p className="text-[13px] text-[#8C8C88]">Balki:</p>
            {similar.map((word) => <button
              key={word.id}
              type="button"
              onClick={() => setSearch(word.value)}
              className="cursor-pointer rounded-full border border-[#EAEAEA] bg-white px-[12px] py-[6px] text-[13px] font-medium"
            >
              {word.value}
            </button>)}
          </div>}
        </div>}

        {items.length > 0 && <div className="flex items-center justify-between gap-[12px] pl-[4px] pt-[6px]">
          <p className="text-[12px] text-[#636361]">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {formatNumber(total)} ko‘rsatilmoqda</p>
          {pageCount > 1 && <div className="flex items-center gap-[6px]">
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage(page - 1)}
              className="h-[32px] cursor-pointer rounded-[8px] bg-white px-[10px] text-[13px] font-medium disabled:cursor-default disabled:opacity-40"
            >Oldingi</button>
            {pages.map((item, index) => <Fragment key={item}>
              {index > 0 && item - pages[index - 1] > 1 && <span className="px-[2px] text-[13px] text-[#8C8C88]">…</span>}
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setPage(item)}
                className={"size-[32px] cursor-pointer rounded-[8px] text-[13px] font-medium " + (item === page ? "bg-[#1B6E66] text-white" : "bg-white hover:text-[#1B6E66]")}
              >{item}</button>
            </Fragment>)}
            <button
              type="button"
              disabled={page >= pageCount || isLoading}
              onClick={() => setPage(page + 1)}
              className="h-[32px] cursor-pointer rounded-[8px] bg-white px-[10px] text-[13px] font-medium disabled:cursor-default disabled:opacity-40"
            >Keyingi</button>
          </div>}
        </div>}
      </div>

      <div className="flex w-[340px] shrink-0 flex-col gap-[16px]">
        {wordOfDay && <div className="flex flex-col gap-[14px] rounded-[22px] bg-[linear-gradient(155.54deg,#1F201D_0%,#16302E_55%,#125450_100%)] px-[24px] py-[22px] text-white">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#99C7C4]">Bugungi so‘z</p>
            {wordOfDay.audio && <button
              type="button"
              onClick={() => playAudio(wordOfDay.audio)}
              aria-label="Eshitish"
              className="flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-[rgba(255,255,255,0.12)] transition-colors duration-200 hover:bg-[rgba(255,255,255,0.2)]"
            >
              <img src="/icons/home/volume-white.svg" alt="" className="size-[16px]" />
            </button>}
          </div>
          <Link to={"/words/" + wordOfDay.id + dictionaryQuery} className="flex flex-col gap-[4px]">
            <p className="font-['Instrument_Serif'] text-[40px] leading-[1.05]">{wordOfDay.value}</p>
            <p className="text-[12px] text-[#99C7C4]">{[wordOfDay.pronunciation, wordOfDay.part_of_speech.title, wordOfDay.cefr_level?.toUpperCase()].filter(Boolean).join(" · ")}</p>
          </Link>
          {wordOfDay.value_meaning && <p className="text-[15px] font-medium leading-[1.4]">{wordOfDay.value_meaning}</p>}
          {wordOfDay.example && <p className="font-['Instrument_Serif'] text-[17px] italic opacity-75">“{wordOfDay.example}”</p>}
          <AddToList
            wordId={wordOfDay.id}
            className="flex w-full cursor-pointer items-center justify-center gap-[8px] rounded-[12px] bg-white py-[12px] text-[14px] font-semibold text-[#1F201D]"
            popoverClassName="bottom-[52px] left-0"
          >
            <img src="/icons/home/bookmark-plus.svg" alt="" className="size-[16px]" />
            Ro‘yxatga qo‘shish
          </AddToList>
        </div>}

        <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
          <p className="text-[15px] font-semibold">Davom eting</p>
          {summary?.lists.map((list) => <Link key={list.id} to={"/lists/" + list.id + dictionaryQuery} className="flex flex-col gap-[8px] rounded-[14px] bg-white px-[14px] py-[12px]">
            <div className="flex items-center justify-between gap-[8px]">
              <p className="truncate text-[14px] font-semibold">{list.title}</p>
              <img src="/icons/home/chevron-right.svg" alt="" className="size-[16px] shrink-0" />
            </div>
            <div className="h-[6px] rounded-[3px] bg-[#EDEDED]">
              <div className="h-full rounded-[3px] bg-[#1B6E66]" style={{width: Math.min(100, list.word_count ? list.learned_count / list.word_count * 100 : 0) + "%"}} />
            </div>
            <p className="text-[12px] text-[#636361]">{list.learned_count} / {list.word_count} so‘z o‘rganildi</p>
          </Link>)}
          {!summary?.lists.length && <Link to="/lists" className="text-[13px] font-medium text-[#1B6E66]">Birinchi ro'yxatingizni yarating</Link>}
        </div>

        <div className="flex flex-col gap-[6px] rounded-[22px] bg-[#F5F7F7] px-[20px] pb-[14px] pt-[18px]">
          <div className="flex items-center justify-between pb-[4px]">
            <p className="text-[15px] font-semibold">So‘nggi qidiruvlar</p>
            {history.length > 0 && <button type="button" onClick={() => send("/search-history?dictionary_id=" + dictionary.id, "DELETE")} className="cursor-pointer text-[12px] font-medium text-[#636361]">Tozalash</button>}
          </div>
          {history.map((item) => <Link
            key={item.query}
            to={"/search?dictionary=" + dictionary.id + "&q=" + encodeURIComponent(item.query)}
            className="flex items-center gap-[10px] py-[8px]"
          >
            <img src="/icons/home/clock.svg" alt="" className="size-[15px]" />
            <p className="flex-1 truncate text-[14px] font-medium">{item.query}</p>
            <p className="text-[12px] text-[#8C8C88]">{formatTime(item.created_at)}</p>
          </Link>)}
          {!history.length && <p className="py-[8px] text-[13px] text-[#8C8C88]">Hali qidiruv yo'q</p>}
        </div>
      </div>
    </div>
  </div>
}
