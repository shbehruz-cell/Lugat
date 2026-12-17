import {type ChangeEvent,type KeyboardEvent,type SyntheticEvent,Fragment,useRef,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate,useSearchParams} from "react-router"
import {pickDictionary,request} from "../common/request.ts"
import {type IDictionary,type ILanguage,type IMeaning,type IExample,type IPartOfSpeech,type IPronunciation,type IPronunciationCategory,type IWord,type IWordList} from "../common/types.ts"
import {useSend} from "../common/useSend.ts"

export interface IExploreWord {
  id: number
  value: string
  part_of_speech: {id: number,title: string,short_title: string | null}
  short_value: string | null
  cefr_level: string | null
  has_audio: boolean
  audio: string | null
  pronunciation: string | null
}

interface IExploreResult {
  total: number
  items: IExploreWord[]
  pos_counts: {part_of_speech_id: number,count: number}[]
  cefr_counts: {cefr_level: string,count: number}[]
}

interface IHistoryItem {
  query: string
}

interface IPopularItem {
  query: string
  count: number
}

interface IPreview {
  word: IWord
  meanings: (IMeaning & {examples: IExample[]})[]
  pronunciations: IPronunciation[]
  categories: IPronunciationCategory[]
}

const emptyResult: IExploreResult = {total: 0, items: [], pos_counts: [], cefr_counts: []}
const PAGE_SIZE = 15
const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const STATUSES = [
  {value: "", title: "Hammasi"},
  {value: "new", title: "Yangi"},
  {value: "learning", title: "O'rganilmoqda"},
  {value: "learned", title: "O'rganilgan"},
]

async function loadPreview(wordId: string): Promise<IPreview | null> {
  try {
    const [word, meanings, pronunciations, categories] = await Promise.all([
      request<IWord>("/words/" + wordId),
      request<IMeaning[]>("/meanings?word_id=" + wordId),
      request<IPronunciation[]>("/pronunciations?word_id=" + wordId),
      request<IPronunciationCategory[]>("/pronunciation-categories"),
    ])
    const sorted = [...meanings].sort((a, b) => a.position - b.position)
    const examples = await Promise.all(sorted.slice(0, 3).map((meaning) => request<IExample[]>("/examples?meaning_id=" + meaning.id)))
    return {
      word,
      meanings: sorted.map((meaning, index) => ({...meaning, examples: examples[index] ?? []})),
      pronunciations,
      categories,
    }
  } catch {
    return null
  }
}

export async function searchLoader({request: req}: LoaderFunctionArgs) {
  const params = new URL(req.url).searchParams
  const [dictionaries, languages] = await Promise.all([
    request<IDictionary[]>("/dictionaries"),
    request<ILanguage[]>("/languages"),
  ])
  const dictionary = pickDictionary(dictionaries, params.get("dictionary"))
  const q = (params.get("q") ?? "").trim()
  const pos = params.get("pos") ?? ""
  const cefr = params.get("cefr") ?? ""
  const status = params.get("status") ?? ""
  const audio = params.get("audio") === "1"
  const wordId = params.get("word")
  const page = Math.max(1, Number(params.get("page")) || 1)
  const base = {dictionaries, languages, dictionary: dictionary ?? null, q, pos, cefr, status, audio, page}
  if (!dictionary) {
    return {...base, result: emptyResult, elapsed: 0, similar: [] as IExploreWord[], related: [] as IExploreWord[], history: [] as IHistoryItem[], popular: [] as IPopularItem[], partsOfSpeech: [] as IPartOfSpeech[], preview: null as IPreview | null, wordLists: [] as IWordList[]}
  }

  const id = "dictionary_id=" + dictionary.id
  const filters = (pos ? "&part_of_speech_ids=" + pos : "") + (cefr ? "&cefr=" + cefr : "") + (status ? "&status=" + status : "") + (audio ? "&has_audio=true" : "")
  const started = performance.now()
  const resultRequest = request<IExploreResult>("/explore/words?" + id + (q ? "&search=" + encodeURIComponent(q) : "") + filters + "&sort=asc&offset=" + (page - 1) * PAGE_SIZE + "&limit=" + PAGE_SIZE)
  const [result, history, popular, partsOfSpeech, preview, wordLists] = await Promise.all([
    resultRequest.then((value) => ({value, elapsed: (performance.now() - started) / 1000})),
    request<IHistoryItem[]>("/search-history?" + id + "&limit=5").catch(() => [] as IHistoryItem[]),
    request<IPopularItem[]>("/search-history/popular?" + id + "&limit=5").catch(() => [] as IPopularItem[]),
    request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id).catch(() => [] as IPartOfSpeech[]),
    wordId ? loadPreview(wordId) : Promise.resolve(null),
    wordId ? request<IWordList[]>("/word-lists").catch(() => [] as IWordList[]) : Promise.resolve([] as IWordList[]),
  ])
  const similarNeeded = q && (result.value.total === 0 || result.value.items.length > 0)
  const similarItems = similarNeeded
    ? await request<IExploreWord[]>("/explore/similar?" + id + "&q=" + encodeURIComponent(q) + "&limit=6").catch(() => [] as IExploreWord[])
    : []
  const shown = new Set(result.value.items.map((item) => item.id))
  return {
    ...base,
    result: result.value,
    elapsed: result.elapsed,
    similar: result.value.total === 0 ? similarItems : [],
    related: similarItems.filter((item) => !shown.has(item.id)),
    history,
    popular,
    partsOfSpeech,
    preview,
    wordLists,
  }
}

function playAudio(audio: string, onError: (message: string) => void) {
  new Audio(audio).play().catch(() => onError("Audioni ijro etib bo'lmadi"))
}

function toggleItem(list: string, item: string): string {
  const items = list ? list.split(",") : []
  return (items.includes(item) ? items.filter((value) => value !== item) : [...items, item]).join(",")
}

function QueryChips({items, onPick}: {items: string[],onPick: (query: string) => void}) {
  return <div className="flex flex-wrap gap-[8px]">
    {items.map((item) => <button key={item} type="button" onClick={() => onPick(item)} className="cursor-pointer rounded-full bg-white px-[12px] py-[6px] text-[13px] font-medium hover:bg-[#E3F0EE]">{item}</button>)}
  </div>
}

function Suggestions({history, popular, onPick}: {history: IHistoryItem[],popular: IPopularItem[],onPick: (query: string) => void}) {
  return <div className="flex gap-[16px]">
    <div className="flex flex-1 flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
      <div className="flex items-center gap-[8px]">
        <img src="/icons/home/clock.svg" alt="" className="size-[15px]" />
        <p className="text-[14px] font-semibold">So'nggi qidiruvlar</p>
      </div>
      {history.length > 0
        ? <QueryChips items={history.map((item) => item.query)} onPick={onPick} />
        : <p className="text-[13px] text-[#8C8C88]">Hali qidiruv yo'q</p>}
    </div>
    <div className="flex flex-1 flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
      <div className="flex items-center gap-[8px]">
        <img src="/icons/home/trending-up.svg" alt="" className="size-[14px]" />
        <p className="text-[14px] font-semibold">Bu hafta ommabop</p>
      </div>
      {popular.length > 0
        ? <QueryChips items={popular.map((item) => item.query)} onPick={onPick} />
        : <p className="text-[13px] text-[#8C8C88]">Ma'lumot yo'q</p>}
    </div>
  </div>
}

function AddToList({wordId, wordLists}: {wordId: number,wordLists: IWordList[]}) {
  const {error, isPending, send} = useSend()
  const [isOpen, setOpen] = useState(false)
  const [added, setAdded] = useState("")
  async function add(list: IWordList) {
    if (await send("/word-lists/" + list.id + "/items", "POST", {word_id: wordId})) {
      setAdded(list.title)
      setOpen(false)
    }
  }

  return <div className="relative flex-1">
    <button
      type="button"
      onClick={() => setOpen(!isOpen)}
      className="flex h-[42px] w-full cursor-pointer items-center justify-center gap-[8px] rounded-[10px] bg-[#1B6E66] text-[14px] font-semibold text-white hover:bg-[#165A54]"
    >
      <img src="/icons/word/bookmark-plus.svg" alt="" className="size-[16px]" />
      Ro'yxatga
    </button>
    {isOpen && <div className="absolute bottom-[50px] left-0 z-10 flex max-h-[240px] w-[260px] flex-col gap-[2px] overflow-auto rounded-[14px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_12px_32px_-8px_rgba(31,32,29,0.18)]">
      {wordLists.map((list) => <button
        key={list.id}
        type="button"
        disabled={isPending}
        onClick={() => add(list)}
        className="flex cursor-pointer items-center justify-between gap-[8px] rounded-[10px] px-[10px] py-[8px] text-left text-[13px] font-medium hover:bg-[#F5F7F7] disabled:opacity-60"
      >
        <span className="truncate">{list.title}</span>
        <span className="text-[12px] text-[#8C8C88]">{list._count.items}</span>
      </button>)}
      {wordLists.length === 0 && <p className="px-[10px] py-[8px] text-[13px] text-[#636361]">Ro'yxat yo'q. <Link to="/lists" className="font-semibold text-[#1B6E66]">Yaratish</Link></p>}
    </div>}
    {added && !error && <p className="absolute left-0 top-[48px] whitespace-nowrap text-[12px] text-[#1B6E66]">"{added}" ro'yxatiga qo'shildi</p>}
    {error && <p className="absolute left-0 top-[48px] whitespace-nowrap text-[12px] text-[#B42318]">{error}</p>}
  </div>
}

function Preview({preview, wordLists, item, dictionaryId, onClose}: {preview: IPreview,wordLists: IWordList[],item: IExploreWord | undefined,dictionaryId: number,onClose: () => void}) {
  const [audioError, setAudioError] = useState("")
  const first = preview.meanings[0]
  const quote = preview.meanings.flatMap((meaning) => meaning.examples)[0]
  const cefr = item?.cefr_level ?? first?.cefr_level
  const subtitle = [item?.part_of_speech.title, cefr?.toUpperCase()].filter(Boolean).join(" · ")
  return <div className="flex flex-col gap-[14px]">
    <div className="flex items-center justify-between">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#636361]">Qisqa ko'rinish</p>
      <button type="button" onClick={onClose} aria-label="Yopish" className="flex size-[28px] cursor-pointer items-center justify-center rounded-full bg-white hover:bg-[#E3F0EE]">
        <img src="/icons/admin/x.svg" alt="" className="size-[14px]" />
      </button>
    </div>

    <div className="flex flex-col gap-[16px] rounded-[16px] bg-white p-[20px]">
      <div className="flex flex-col gap-[2px]">
        <p className="font-['Instrument_Serif'] text-[40px] leading-[1.1] tracking-[-0.02em]">{preview.word.value}</p>
        {subtitle && <p className="text-[12px] text-[#8C8C88]">{subtitle}</p>}
      </div>

      {preview.pronunciations.length > 0 && <div className="flex flex-wrap gap-[8px]">
        {preview.pronunciations.map((pronunciation) => <div key={pronunciation.id} className={"flex items-center gap-[8px] rounded-full bg-[#F5F7F7] py-[4px] pr-[14px] " + (pronunciation.audio ? "pl-[4px]" : "min-h-[34px] pl-[14px]")}>
          {pronunciation.audio && <button type="button" onClick={() => playAudio(pronunciation.audio as string, setAudioError)} aria-label={"Eshitish: " + (preview.categories.find((category) => category.id === pronunciation.category_id)?.title ?? "")} className="flex size-[26px] cursor-pointer items-center justify-center rounded-full bg-[#1F201D] transition-transform duration-200 hover:scale-110">
            <img src="/icons/home/volume-white.svg" alt="" className="size-[14px]" />
          </button>}
          <span className="text-[11px] font-medium text-[#8C8C88]">{preview.categories.find((category) => category.id === pronunciation.category_id)?.title}</span>
          <span className="text-[13px] font-medium">{pronunciation.value}</span>
        </div>)}
      </div>}
      {audioError && <p className="text-[12px] text-[#B42318]">{audioError}</p>}

      <div className="flex flex-col gap-[12px]">
        {preview.meanings.map((meaning, index) => <div key={meaning.id} className="flex gap-[12px]">
          <p className="w-[16px] font-['Instrument_Serif'] text-[22px] leading-none text-[#8C8C88]">{index + 1}</p>
          <div className="flex flex-1 flex-col gap-[2px]">
            <p className="text-[15px] font-semibold">{meaning.short_value || meaning.value}</p>
            {(meaning.notes || (meaning.short_value && meaning.value !== meaning.short_value)) && <p className="text-[13px] text-[#636361]">{meaning.notes || meaning.value}</p>}
          </div>
        </div>)}
        {preview.meanings.length === 0 && <p className="text-[13px] text-[#636361]">Ma'no kiritilmagan</p>}
      </div>

      {quote && <p className="rounded-[10px] bg-[#F5F7F7] px-[14px] py-[12px] font-['Instrument_Serif'] text-[17px] italic leading-[1.3]">“{quote.value}”</p>}
    </div>

    <div className="flex gap-[10px]">
      <AddToList wordId={preview.word.id} wordLists={wordLists} />
      <Link
        to={"/words/" + preview.word.id + "?dictionary=" + dictionaryId}
        className="flex h-[42px] flex-1 items-center justify-center gap-[8px] rounded-[10px] border border-[#D9D9D6] bg-white text-[14px] font-medium hover:bg-[#F5F7F7]"
      >
        To'liq sahifa
        <img src="/icons/search/arrow-right-dark.svg" alt="" className="size-[16px]" />
      </Link>
    </div>
  </div>
}

function EmptyPreview() {
  return <div className="flex flex-1 flex-col gap-[14px]">
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#636361]">Qisqa ko'rinish</p>
    <div className="flex flex-1 flex-col items-center justify-center gap-[10px] rounded-[16px] border border-dashed border-[#D9D9D6] px-[40px] py-[40px] text-center">
      <div className="flex size-[56px] items-center justify-center rounded-full bg-[#E3F0EE]">
        <img src="/icons/admin/book-open-accent.svg" alt="" className="size-[22px]" />
      </div>
      <p className="font-['Instrument_Serif'] text-[26px] leading-[1.2]">So'zni tanlang</p>
      <p className="text-[13px] leading-[1.5] text-[#636361]">Talaffuz, ma'nolar va misollar shu yerda darhol ko'rinadi — sahifadan chiqmasdan.</p>
      <p className="flex items-center gap-[6px] text-[12px] text-[#8C8C88]">
        <img src="/icons/search/arrow-down.svg" alt="" className="size-[12px]" />
        birinchi natijaga o'tish
      </p>
    </div>
  </div>
}

export default function Search() {
  const {dictionaries, languages, dictionary, q, pos, cefr, status, audio, page, result, elapsed, similar, related, history, popular, partsOfSpeech, preview, wordLists} = useLoaderData<typeof searchLoader>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [value, setValue] = useState(q)
  const [lastQ, setLastQ] = useState(q)
  const [showFilters, setShowFilters] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [error, setError] = useState("")
  if (q !== lastQ) {
    setLastQ(q)
    setValue(q)
  }

  const wordParam = searchParams.get("word")
  const dictionaryQuery = dictionary ? "dictionary=" + dictionary.id : ""
  const posIds = pos ? pos.split(",") : []
  const cefrLevels = cefr ? cefr.split(",") : []
  const filterCount = (posIds.length ? 1 : 0) + (cefrLevels.length ? 1 : 0) + (status ? 1 : 0) + (audio ? 1 : 0)
  const selectedIndex = result.items.findIndex((item) => String(item.id) === wordParam)
  const posTotal = result.pos_counts.reduce((sum, item) => sum + item.count, 0)
  const code = (id: number) => languages.find((language) => language.id === id)?.short_code.toUpperCase() ?? "?"

  function update(changes: Record<string, string | null>, replace = true) {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, item]) => item ? next.set(key, item) : next.delete(key))
    if (!("page" in changes) && Object.keys(changes).some((key) => key !== "word")) {
      next.delete("page")
    }
    setSearchParams(next, {replace})
  }

  function commit(next: string) {
    update({q: next.trim() || null, word: null})
  }

  function pick(next: string) {
    if (timer.current) {
      clearTimeout(timer.current)
    }

    setValue(next)
    commit(next)
    record(next)
  }

  function record(query: string) {
    if (dictionary && query.trim()) {
      request("/search-history", "POST", {dictionary_id: dictionary.id, query: query.trim().slice(0, 128)}).catch(() => null)
    }
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    setValue(e.target.value)
    if (timer.current) {
      clearTimeout(timer.current)
    }

    const next = e.target.value
    timer.current = setTimeout(() => commit(next), 300)
  }

  function onSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (timer.current) {
      clearTimeout(timer.current)
    }

    record(value)
    if (value.trim() !== q) {
      commit(value)
    } else if (wordParam) {
      navigate("/words/" + wordParam + "?" + dictionaryQuery)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || result.items.length === 0) {
      return
    }

    e.preventDefault()
    const step = e.key === "ArrowDown" ? 1 : -1
    const index = Math.min(result.items.length - 1, Math.max(0, selectedIndex + step))
    update({word: String(result.items[index].id)})
  }

  function changeDictionary(e: ChangeEvent<HTMLSelectElement>) {
    update({dictionary: e.target.value, word: null, pos: null, cefr: null, status: null, audio: null}, false)
  }

  function clearFilters() {
    update({pos: null, cefr: null, status: null, audio: null, word: null})
  }

  const activeChips = [
    ...posIds.map((id) => ({key: "pos" + id, title: partsOfSpeech.find((item) => String(item.id) === id)?.title ?? id, remove: () => update({pos: toggleItem(pos, id) || null, word: null})})),
    ...cefrLevels.map((level) => ({key: "cefr" + level, title: level.toUpperCase(), remove: () => update({cefr: toggleItem(cefr, level) || null, word: null})})),
    ...(status ? [{key: "status", title: STATUSES.find((item) => item.value === status)?.title ?? status, remove: () => update({status: null, word: null})}] : []),
    ...(audio ? [{key: "audio", title: "Audio bor", remove: () => update({audio: null, word: null})}] : []),
  ]

  const filterBar = showFilters && <div className="flex animate-[fade-down_220ms_ease-out] flex-col gap-[14px] rounded-[18px] border border-[#EAEAEA] bg-white px-[18px] py-[16px] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.06)]">
    <div className="flex flex-wrap gap-x-[28px] gap-y-[14px]">
      <div className="flex flex-col gap-[8px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">So'z turi</p>
        <div className="flex flex-wrap items-center gap-[6px]">
          <button
            type="button"
            onClick={() => update({pos: null, word: null})}
            className={"flex cursor-pointer items-center gap-[6px] rounded-full border px-[12px] py-[6px] text-[13px] font-medium " + (posIds.length ? "border-[#EAEAEA] bg-white text-[#636361]" : "border-[#1F201D] bg-[#1F201D] text-white")}
          >
            Barchasi
            <span className={"text-[12px] font-normal " + (posIds.length ? "text-[#8C8C88]" : "text-white")}>{posTotal}</span>
          </button>
          {partsOfSpeech.map((item) => {
            const id = String(item.id)
            const count = result.pos_counts.find((entry) => entry.part_of_speech_id === item.id)?.count ?? 0
            const isActive = posIds.includes(id)
            if (!isActive && !count) {
              return null
            }

            return <button
              key={id}
              type="button"
              onClick={() => update({pos: toggleItem(pos, id) || null, word: null})}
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
            onClick={() => update({cefr: toggleItem(cefr, level) || null, word: null})}
            className={"cursor-pointer rounded-[8px] px-[10px] py-[5px] text-[12px] " + (cefrLevels.includes(level) ? "bg-white font-semibold text-[#1B6E66] shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "font-medium text-[#636361]")}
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
            onChange={(e: ChangeEvent<HTMLSelectElement>) => update({status: e.target.value || null, word: null})}
            className="h-[30px] cursor-pointer appearance-none rounded-[10px] border border-[#D9D9D6] bg-white pl-[12px] pr-[32px] text-[13px] font-medium outline-none"
          >
            {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.title}</option>)}
          </select>
          <img src="/icons/home/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[8px] size-[14px]" />
        </div>
      </div>

      <div className="flex flex-col gap-[8px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Talaffuz</p>
        <button type="button" onClick={() => update({audio: audio ? null : "1", word: null})} className="flex cursor-pointer items-center gap-[8px] py-[4px]">
          <span className={"flex h-[20px] w-[36px] items-center rounded-[10px] px-[2px] " + (audio ? "justify-end bg-[#1B6E66]" : "justify-start bg-[#D9D9D6]")}>
            <span className="size-[16px] rounded-full bg-white" />
          </span>
          <span className="text-[13px] font-medium">Faqat audiosi borlar</span>
        </button>
      </div>
    </div>

    <div className="flex items-center justify-between gap-[8px] border-t border-[#EAEAEA] pt-[12px]">
      <div className="flex flex-wrap items-center gap-[6px]">
        {activeChips.length > 0 && <p className="text-[13px] text-[#8C8C88]">Faol:</p>}
        {activeChips.map((chip) => <div key={chip.key} className="flex items-center gap-[6px] rounded-full bg-[#E3F0EE] py-[4px] pl-[10px] pr-[8px] text-[12px] font-medium text-[#1B6E66]">
          {chip.title}
          <button type="button" onClick={chip.remove} className="flex cursor-pointer"><img src="/icons/home/x.svg" alt="" className="size-[12px]" /></button>
        </div>)}
      </div>

      <div className="flex shrink-0 items-center gap-[16px]">
        <p className="text-[13px] font-semibold">{result.total} ta natija</p>
        <button type="button" onClick={clearFilters} className="flex cursor-pointer items-center gap-[6px] text-[13px] font-medium text-[#636361]">
          <img src="/icons/home/refresh.svg" alt="" className="size-[14px]" />
          Tozalash
        </button>
      </div>
    </div>
  </div>

  const activeBar = activeChips.length > 0 && <div className="flex flex-wrap items-center gap-[8px]">
    <p className="text-[12px] text-[#8C8C88]">Faol filtrlar:</p>
    {activeChips.map((chip) => <button key={chip.key} type="button" onClick={chip.remove} className="flex cursor-pointer items-center gap-[6px] rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium text-[#1B6E66]">
      {chip.title}
      <img src="/icons/home/x.svg" alt="" className="size-[10px]" />
    </button>)}
  </div>

  const hasResults = result.items.length > 0
  const pageCount = Math.max(1, Math.ceil(result.total / PAGE_SIZE))
  const pages = Array.from({length: pageCount}, (_, index) => index + 1).filter((item) => item === 1 || item === pageCount || Math.abs(item - page) <= 1)
  const isEmptyResult = q && result.items.length === 0

  return <div className="flex flex-col gap-[20px]">
    <div className="flex flex-col gap-[8px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Lug'at</p>
      <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.08] tracking-[-0.02em]">Qidiruv</h1>
      {!hasResults && <p className="text-[14px] text-[#636361]">So'z yoki uning qismi bo'yicha izlang.</p>}
    </div>

    <form onSubmit={onSubmit} className="flex gap-[12px]">
      <div className="flex h-[56px] flex-1 items-center gap-[12px] rounded-[14px] border border-[#D9D9D6] px-[18px] focus-within:border-[#1B6E66] focus-within:shadow-[0_0_0_4px_rgba(27,110,102,0.12)]">
        <img src="/icons/search.svg" alt="" className="size-[20px]" />
        <input
          type="text"
          autoFocus
          value={value}
          onChange={onChange}
          onKeyDown={onKeyDown}
          placeholder="Lug'atdan so'z qidiring"
          className="h-full w-full text-[15px] outline-none placeholder:text-[#8C8C88]"
        />
        {value && <button type="button" onClick={() => pick("")} aria-label="Tozalash" className="flex size-[26px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F5F7F7] hover:bg-[#EAEAEA]">
          <img src="/icons/admin/x.svg" alt="" className="size-[12px]" />
        </button>}
      </div>

      <div className="relative flex h-[56px] items-center gap-[8px] rounded-[14px] border border-[#D9D9D6] px-[16px] text-[14px] font-medium">
        <img src="/icons/admin/languages.svg" alt="" className="size-[18px]" />
        {dictionary ? code(dictionary.source_language_id) + " → " + code(dictionary.target_language_id) : "—"}
        <img src="/icons/search/chevron-down.svg" alt="" className="size-[14px]" />
        <select value={dictionary?.id ?? ""} onChange={changeDictionary} aria-label="Lug'at" className="absolute inset-0 cursor-pointer opacity-0">
          {dictionaries.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </div>

      <button
        type="button"
        onClick={() => setShowFilters(!showFilters)}
        className={"flex h-[56px] cursor-pointer items-center gap-[8px] rounded-[14px] border pl-[16px] pr-[14px] transition-colors duration-200 " + (showFilters ? "border-[#1B6E66] bg-[#E3F0EE]" : "border-[#D9D9D6] bg-white")}
      >
        <img src="/icons/home/sliders.svg" alt="" className="size-[16px]" />
        <span className="text-[14px] font-medium">Filtrlar</span>
        {filterCount > 0 && <span className="rounded-full bg-[#1B6E66] px-[7px] py-px text-[11px] font-semibold text-white">{filterCount}</span>}
        <img src="/icons/home/chevron-down.svg" alt="" className={"size-[14px] transition-transform duration-300 ease-out " + (showFilters ? "rotate-180" : "")} />
      </button>
    </form>

    {error && <p className="text-[13px] text-[#B42318]">{error}</p>}
    {filterBar}
    {!showFilters && activeBar}

    {!q && <Suggestions history={history} popular={popular} onPick={pick} />}

    {isEmptyResult && <div className="flex flex-col items-center gap-[14px] rounded-[24px] bg-[#F5F7F7] px-[40px] py-[40px] text-center">
      <div className="flex size-[56px] items-center justify-center rounded-full bg-white">
        <img src="/icons/search/search-accent.svg" alt="" className="size-[22px]" />
      </div>
      <p className="font-['Instrument_Serif'] text-[34px] leading-[1.15] tracking-[-0.01em]">“{q}” bo'yicha so'z topilmadi</p>
      <p className="text-[14px] text-[#636361]">Yozilishda xato bo'lishi mumkin{filterCount > 0 ? " yoki " + filterCount + " ta filtr natijalarni cheklayapti" : ""}.</p>
      {similar.length > 0 && <div className="flex flex-col items-center gap-[12px]">
        <p className="text-[13px] font-semibold">Balki shuni nazarda tutgandirsiz:</p>
        <div className="flex flex-wrap justify-center gap-[10px]">
          {similar.map((item) => <button key={item.id} type="button" onClick={() => pick(item.value)} className="flex cursor-pointer items-center gap-[8px] rounded-[10px] border border-[#EAEAEA] bg-white px-[14px] py-[10px] hover:border-[#1B6E66]">
            <span className="text-[15px] font-semibold">{item.value}</span>
            {item.short_value && <span className="max-w-[160px] truncate text-[12px] text-[#8C8C88]">{item.short_value}</span>}
            <img src="/icons/search/arrow-right-accent.svg" alt="" className="size-[14px]" />
          </button>)}
        </div>
      </div>}
      {filterCount > 0 && <button type="button" onClick={clearFilters} className="flex h-[42px] cursor-pointer items-center gap-[8px] rounded-[10px] bg-[#1B6E66] px-[16px] text-[14px] font-semibold text-white hover:bg-[#165A54]">
        <img src="/icons/home/refresh.svg" alt="" className="size-[14px] brightness-0 invert" />
        Filtrlarni tozalash
      </button>}
    </div>}
    {isEmptyResult && <Suggestions history={history} popular={popular} onPick={pick} />}

    {hasResults && <div className="flex items-start gap-[20px]">
      <div className="flex min-w-0 flex-[1.7] flex-col gap-[12px] rounded-[24px] bg-[#F5F7F7] p-[20px]">
        <div className="flex items-center justify-between gap-[12px]">
          <p className="text-[13px]"><span className="font-semibold">{q ? result.total + " ta natija" : "Barcha so'zlar · " + result.total + " ta"}</span> · {elapsed.toFixed(2)} s</p>
          <div className="flex items-center gap-[6px] text-[12px] text-[#8C8C88]">
            <span className="flex size-[18px] items-center justify-center rounded-[4px] border border-[#D9D9D6] bg-white"><img src="/icons/search/arrow-up.svg" alt="" className="size-[10px]" /></span>
            <span className="flex size-[18px] items-center justify-center rounded-[4px] border border-[#D9D9D6] bg-white"><img src="/icons/search/arrow-down.svg" alt="" className="size-[10px]" /></span>
            tanlash
            <span className="rounded-[4px] border border-[#D9D9D6] bg-white px-[5px] text-[11px] text-[#636361]">Enter</span>
            ochish
          </div>
        </div>

        <div className="flex flex-col gap-[8px]">
          {result.items.map((item) => {
            const isSelected = String(item.id) === wordParam
            return <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => update({word: String(item.id)})}
              onKeyDown={(e) => e.key === "Enter" && update({word: String(item.id)})}
              className={"flex cursor-pointer items-center gap-[12px] rounded-[14px] bg-white px-[16px] py-[12px] transition-colors duration-150 " + (isSelected ? "border-2 border-[#1B6E66] px-[15px] py-[11px]" : "border-2 border-transparent px-[15px] py-[11px] hover:border-[#E3F0EE]")}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <div className="flex items-center gap-[8px]">
                  <p className="text-[16px] font-semibold">{item.value}</p>
                  <p className="text-[12px] text-[#8C8C88]">{item.part_of_speech.title}</p>
                  {item.value.toLowerCase() === q.toLowerCase() && <span className="rounded-full bg-[#E3F0EE] px-[8px] py-[2px] text-[11px] font-medium text-[#1B6E66]">Aniq moslik</span>}
                </div>
                {item.short_value && <p className="truncate text-[13px] text-[#636361]">{item.short_value}</p>}
              </div>
              {item.cefr_level && <span className="rounded-full bg-[#E3F0EE] px-[10px] py-[3px] text-[12px] font-medium text-[#1B6E66]">{item.cefr_level.toUpperCase()}</span>}
              {item.audio && <button
                type="button"
                aria-label="Eshitish"
                onClick={(e) => {
                  e.stopPropagation()
                  playAudio(item.audio as string, setError)
                }}
                className="flex size-[28px] cursor-pointer items-center justify-center rounded-full hover:bg-[#F5F7F7]"
              >
                <img src="/icons/home/volume.svg" alt="" className="size-[16px]" />
              </button>}
              <Link to={"/words/" + item.id + "?" + dictionaryQuery} onClick={(e) => e.stopPropagation()} aria-label="Ochish" className="flex size-[28px] items-center justify-center rounded-full hover:bg-[#F5F7F7]">
                <img src="/icons/home/chevron-right.svg" alt="" className="size-[16px]" />
              </Link>
            </div>
          })}
        </div>

        {pageCount > 1 && <div className="flex items-center justify-between gap-[12px] pt-[4px]">
          <p className="text-[12px] text-[#8C8C88]">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, result.total)} / {result.total}</p>
          <div className="flex items-center gap-[6px]">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => update({page: page - 1 > 1 ? String(page - 1) : null, word: null}, false)}
              className="h-[32px] cursor-pointer rounded-[8px] border border-[#D9D9D6] bg-white px-[10px] text-[13px] font-medium disabled:cursor-default disabled:opacity-40"
            >Oldingi</button>
            {pages.map((item, index) => <Fragment key={item}>
              {index > 0 && item - pages[index - 1] > 1 && <span className="px-[2px] text-[13px] text-[#8C8C88]">…</span>}
              <button
                type="button"
                onClick={() => update({page: item > 1 ? String(item) : null, word: null}, false)}
                className={"size-[32px] cursor-pointer rounded-[8px] text-[13px] font-medium " + (item === page ? "bg-[#1B6E66] text-white" : "border border-[#D9D9D6] bg-white hover:border-[#1B6E66]")}
              >{item}</button>
            </Fragment>)}
            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => update({page: String(page + 1), word: null}, false)}
              className="h-[32px] cursor-pointer rounded-[8px] border border-[#D9D9D6] bg-white px-[10px] text-[13px] font-medium disabled:cursor-default disabled:opacity-40"
            >Keyingi</button>
          </div>
        </div>}

        {related.length > 0 && <div className="flex flex-col gap-[10px] pt-[6px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#636361]">Bog'liq qidiruvlar</p>
          <QueryChips items={related.map((item) => item.value)} onPick={pick} />
        </div>}
      </div>

      <div className="sticky top-[24px] flex max-h-[calc(100vh-48px)] min-w-0 flex-1 flex-col overflow-y-auto rounded-[24px] bg-[#F5F7F7] p-[20px]">
        <div key={preview && wordParam ? preview.word.id : "empty"} className="flex flex-1 animate-[fade-up_220ms_ease-out] flex-col">
          {preview && wordParam
            ? <Preview
              preview={preview}
              wordLists={wordLists}
              item={result.items.find((item) => item.id === preview.word.id)}
              dictionaryId={dictionary?.id ?? 0}
              onClose={() => update({word: null})}
            />
            : <EmptyPreview />}
        </div>
      </div>
    </div>}
  </div>
}
