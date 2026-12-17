import {type ChangeEvent,type SyntheticEvent,useEffect,useRef,useState} from "react"
import {Link,type LoaderFunctionArgs,redirect,useLoaderData,useNavigate,useSearchParams} from "react-router"
import {getErrorMessage,hasPermission,pickDictionary,request} from "../common/request.ts"
import {type IDictionary} from "../common/types.ts"
import {useSend} from "../common/useSend.ts"

type RelationType = "synonym" | "antonym" | "hyponym" | "hypernym" | "related"

interface IPartOfSpeechShort {
  id: number
  title: string
  short_title: string | null
}

interface IRelationWord {
  id: number
  value: string
  part_of_speech_short_title: string | null
  short_value: string | null
}

export interface IThesaurusRelation {
  id: number
  type: RelationType
  word: IRelationWord
}

export interface IThesaurusMeaning {
  id: number
  short_value: string | null
  value: string
  cefr_level: string | null
  position: number
  relations: IThesaurusRelation[]
}

export interface IThesaurus {
  word: {id: number,value: string,dictionary_id: number,part_of_speech: IPartOfSpeechShort | null}
  meanings: IThesaurusMeaning[]
}

interface ISuggestion {
  id: number
  value: string
  part_of_speech: IPartOfSpeechShort | null
  short_value: string | null
}

interface ISuggestions {
  items: ISuggestion[]
}

const relationTypes = [
  {type: "synonym", title: "Sinonim", icon: "equal", bg: "bg-[#E3F0EE]", ink: "text-[#1B6E66]", border: "border-[#1B6E6659]", line: "#1B6E6659", dash: undefined},
  {type: "antonym", title: "Antonim", icon: "arrow-left-right", bg: "bg-[#FDECEA]", ink: "text-[#B42318]", border: "border-[#B4231859]", line: "#B4231859", dash: "5 4"},
  {type: "hyponym", title: "Giponim", icon: "corner-down", bg: "bg-[#FFFBEB]", ink: "text-[#92400E]", border: "border-[#92400E59]", line: "#92400E59", dash: undefined},
  {type: "hypernym", title: "Giperonim", icon: "corner-up", bg: "bg-[#FFFBEB]", ink: "text-[#92400E]", border: "border-[#92400E59]", line: "#92400E59", dash: undefined},
  {type: "related", title: "Bog'liq", icon: "network-muted", bg: "bg-[#EAEAEA]", ink: "text-[#636361]", border: "border-[#D9D9D6]", line: "#8C8C8859", dash: undefined},
] as const

function typeOf(type: string) {
  return relationTypes.find((item) => item.type === type) ?? relationTypes[4]
}

const LAST_KEY = "lastThesaurusWord"

export async function thesaurusLoader({params, request: req}: LoaderFunctionArgs) {
  const url = new URL(req.url)
  const dictionaryParam = url.searchParams.get("dictionary")

  if (params.id) {
    const data = await request<IThesaurus>("/thesaurus/" + params.id)
    if (dictionaryParam && String(data.word.dictionary_id) !== dictionaryParam) {
      throw redirect("/thesaurus" + url.search)
    }
    return data
  }

  const dictionary = pickDictionary(await request<IDictionary[]>("/dictionaries"), dictionaryParam)
  if (!dictionary) {
    return null
  }

  const saved = JSON.parse(sessionStorage.getItem(LAST_KEY) ?? "null") as {id: number,dictionary_id: number} | null
  if (saved && saved.dictionary_id === dictionary.id) {
    throw redirect("/thesaurus/" + saved.id + url.search)
  }

  const wordOfDay = await request<{id: number} | null>("/explore/word-of-day?dictionary_id=" + dictionary.id).catch(() => null)
  if (wordOfDay) {
    throw redirect("/thesaurus/" + wordOfDay.id + url.search)
  }

  return null
}

interface IWordSearchProps {
  initial: string
  dictionaryId: string
  placeholder: string
  badge?: string | null
  onPick: (item: ISuggestion) => void
  isCompact?: boolean
}

function WordSearch({initial, dictionaryId, placeholder, badge, onPick, isCompact}: IWordSearchProps) {
  const [query, setQuery] = useState(initial)
  const [items, setItems] = useState<ISuggestion[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const counter = useRef(0)

  function change(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    setQuery(value)
    setIsOpen(true)
    window.clearTimeout(timer.current)
    counter.current += 1
    const current = counter.current
    if (!value.trim()) {
      setItems([])
      return
    }

    timer.current = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({search: value.trim(), limit: "8"})
        if (dictionaryId) {
          params.set("dictionary_id", dictionaryId)
        }
        const result = await request<ISuggestions>("/explore/words?" + params.toString())
        if (current === counter.current) {
          setItems(result?.items ?? [])
        }
      } catch (error) {
        getErrorMessage(error)
        setItems([])
      }
    }, 200)
  }

  function pick(item: ISuggestion) {
    window.clearTimeout(timer.current)
    counter.current += 1
    setIsOpen(false)
    setItems([])
    setQuery(isCompact ? "" : item.value)
    onPick(item)
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (items[0]) {
      pick(items[0])
    }
  }

  return <form onSubmit={submit} className={"relative " + (isCompact ? "w-full" : "w-[297px] shrink-0")}>
    <div className={"flex items-center gap-[10px] border border-[#D9D9D6] bg-white " + (isCompact ? "rounded-[12px] px-[12px] py-[9px]" : "rounded-[14px] py-[12px] pr-[14px] pl-[16px]")}>
      <img src="/icons/search.svg" alt="" className="size-[16px]" />
      <input
        value={query}
        onChange={change}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        placeholder={placeholder}
        className={"min-w-0 flex-1 bg-transparent font-['Instrument_Sans'] font-semibold text-[#1F201D] outline-none placeholder:font-normal placeholder:text-[#8C8C88] " + (isCompact ? "text-[13px]" : "text-[15px]")}
      />
      {badge && <span className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] font-['Instrument_Sans'] text-[12px] font-medium text-[#636361]">{badge}</span>}
    </div>
    {isOpen && items.length > 0 && <div className="absolute top-[calc(100%+6px)] left-0 z-20 flex w-full min-w-[260px] flex-col gap-[2px] rounded-[14px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_12px_32px_-8px_rgba(31,32,29,0.18)]">
      {items.map((item) => <button
        key={item.id}
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => pick(item)}
        className="flex cursor-pointer items-center gap-[8px] rounded-[10px] px-[10px] py-[8px] text-left hover:bg-[#F5F7F7]"
      >
        <span className="font-['Instrument_Sans'] text-[14px] font-semibold text-[#1F201D]">{item.value}</span>
        {item.part_of_speech?.short_title && <span className="rounded-full bg-[#F5F7F7] px-[8px] py-[2px] font-['Instrument_Sans'] text-[11px] font-medium text-[#636361]">{item.part_of_speech.short_title}</span>}
        {item.short_value && <span className="ml-auto truncate font-['Instrument_Sans'] text-[12px] text-[#8C8C88]">{item.short_value}</span>}
      </button>)}
    </div>}
  </form>
}

function AddRelation({meaningId, dictionaryId}: {meaningId: number,dictionaryId: string}) {
  const {error, setError, isPending, send} = useSend()
  const [picked, setPicked] = useState<ISuggestion | null>(null)
  const [type, setType] = useState<RelationType>("synonym")

  async function submit() {
    if (!picked) {
      setError("So'zni tanlang")
      return
    }

    if (await send("/meaning-relations", "POST", {meaning_id: meaningId, related_word_id: picked.id, type})) {
      setPicked(null)
    }
  }

  return <div className="flex flex-col gap-[10px] rounded-[22px] bg-[#F5F7F7] p-[18px]">
    <p className="font-['Instrument_Sans'] text-[14px] font-semibold text-[#1F201D]">Bog'lanish qo'shish</p>
    {picked ? <div className="flex items-center justify-between rounded-[12px] border border-[#D9D9D6] bg-white px-[12px] py-[9px]">
      <span className="font-['Instrument_Sans'] text-[13px] font-semibold text-[#1F201D]">{picked.value}</span>
      <button type="button" onClick={() => setPicked(null)} className="cursor-pointer font-['Instrument_Sans'] text-[12px] text-[#636361]">O'zgartirish</button>
    </div> : <WordSearch key={meaningId + "-" + isPending} initial="" dictionaryId={dictionaryId} placeholder="So'z qidirish" onPick={setPicked} isCompact />}
    <select
      value={type}
      onChange={(e) => setType(e.target.value as RelationType)}
      className="rounded-[12px] border border-[#D9D9D6] bg-white px-[12px] py-[9px] font-['Instrument_Sans'] text-[13px] text-[#1F201D] outline-none"
    >
      {relationTypes.map((item) => <option key={item.type} value={item.type}>{item.title}</option>)}
    </select>
    {error && <p className="font-['Instrument_Sans'] text-[12px] text-[#B42318]">{error}</p>}
    <button
      type="button"
      onClick={submit}
      disabled={isPending}
      className="cursor-pointer rounded-[12px] bg-[#1F201D] px-[14px] py-[9px] font-['Instrument_Sans'] text-[13px] font-medium text-white disabled:opacity-60"
    >Qo'shish</button>
  </div>
}

export default function Thesaurus() {
  const data = useLoaderData<typeof thesaurusLoader>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const {error, isPending, send} = useSend()
  const [view, setView] = useState<"map" | "list">("map")
  const dictionary = searchParams.get("dictionary") ?? ""
  const canCreate = hasPermission("meaning-relations:create")
  const canDelete = hasPermission("meaning-relations:delete")
  const dictionaryId = dictionary || (data ? String(data.word.dictionary_id) : "")

  useEffect(() => {
    if (data) {
      sessionStorage.setItem(LAST_KEY, JSON.stringify({id: data.word.id, dictionary_id: data.word.dictionary_id}))
    }
  }, [data])

  function link(id: number) {
    return "/thesaurus/" + id + (dictionary ? "?dictionary=" + dictionary : "")
  }

  function open(item: ISuggestion) {
    navigate(link(item.id))
  }

  function selectMeaning(id: number) {
    const next = new URLSearchParams(searchParams)
    next.set("meaning", String(id))
    setSearchParams(next)
  }

  const search = <WordSearch
    key={data?.word.id ?? 0}
    initial={data?.word.value ?? ""}
    dictionaryId={dictionaryId}
    placeholder="So'z qidirish"
    badge={data?.word.part_of_speech?.short_title ?? data?.word.part_of_speech?.title}
    onPick={open}
  />

  if (!data) {
    return <div className="flex flex-col gap-[24px] px-[48px] pt-[36px] pb-[40px]">
      <div className="flex flex-col gap-[8px]">
        <p className="font-['Instrument_Sans'] text-[11px] font-semibold tracking-[0.08em] text-[#8C8C88] uppercase">Lug'at</p>
        <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05] text-[#1F201D]">Tesaurus</h1>
        <p className="font-['Instrument_Sans'] text-[14px] text-[#636361]">So'z qidiring — sinonim, antonim va boshqa bog'liq so'zlarni ko'ring</p>
      </div>
      {search}
      <div className="flex h-[360px] flex-col items-center justify-center gap-[10px] rounded-[22px] bg-[#F5F7F7]">
        <img src="/icons/thesaurus/network-muted.svg" alt="" className="size-[28px]" />
        <p className="font-['Instrument_Sans'] text-[15px] font-semibold text-[#1F201D]">So'z tanlanmagan</p>
        <p className="font-['Instrument_Sans'] text-[13px] text-[#636361]">Qidiruv maydoniga so'z kiriting va ro'yxatdan tanlang</p>
      </div>
    </div>
  }

  const meaning = data.meanings.find((item) => String(item.id) === searchParams.get("meaning")) ?? data.meanings[0]
  const meaningIndex = meaning ? data.meanings.indexOf(meaning) : 0
  const relations = meaning?.relations ?? []
  const ordered = relationTypes.flatMap((item) => relations.filter((relation) => relation.type === item.type))
  const total = ordered.length

  return <div className="flex flex-col gap-[24px] px-[48px] pt-[36px] pb-[40px]">
    <div className="flex items-end justify-between">
      <div className="flex flex-col gap-[8px]">
        <p className="font-['Instrument_Sans'] text-[11px] font-semibold tracking-[0.08em] text-[#8C8C88] uppercase">Lug'at</p>
        <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05] text-[#1F201D]">Tesaurus</h1>
        <p className="font-['Instrument_Sans'] text-[14px] text-[#636361]">
          {data.word.value}{meaning && " → " + (meaningIndex + 1) + "-ma'no: " + (meaning.short_value || meaning.value)} · {total} ta bog'liq so'z
        </p>
      </div>
      <div className="flex gap-[2px] rounded-[12px] bg-[#F5F7F7] p-[3px]">
        {([["map", "Xarita", "network"], ["list", "Ro'yxat", "list"]] as const).map(([key, title, icon]) => <button
          key={key}
          type="button"
          onClick={() => setView(key)}
          className={"flex cursor-pointer items-center gap-[6px] rounded-[10px] px-[12px] py-[7px] font-['Instrument_Sans'] text-[13px] font-medium transition-[background-color,color,box-shadow] duration-300 ease-out " + (view === key ? "bg-white text-[#1F201D] shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "text-[#636361] hover:text-[#1F201D]")}
        >
          <img src={"/icons/thesaurus/" + icon + (view === key ? "" : "-muted") + ".svg"} alt="" className="size-[14px]" />
          {title}
        </button>)}
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-[12px]">
      {search}
      {data.meanings.length > 0 && <p className="font-['Instrument_Sans'] text-[13px] text-[#8C8C88]">Ma'no:</p>}
      {data.meanings.map((item) => {
        const isActive = item.id === meaning?.id
        return <button
          key={item.id}
          type="button"
          onClick={() => selectMeaning(item.id)}
          className={"flex cursor-pointer items-center gap-[8px] rounded-[12px] border py-[9px] pr-[10px] pl-[14px] transition-colors duration-300 ease-out " + (isActive ? "border-[#1F201D] bg-[#1F201D]" : "border-[#EAEAEA] bg-white hover:border-[#D9D9D6] hover:bg-[#F5F7F7]")}
        >
          <span className={"font-['Instrument_Sans'] text-[14px] font-medium transition-colors duration-300 " + (isActive ? "text-white" : "text-[#1F201D]")}>{item.short_value || item.value}</span>
          {item.cefr_level && <span className={"rounded-full px-[10px] py-[4px] font-['Instrument_Sans'] text-[11px] font-medium " + (isActive ? "bg-[#2C2D2A] text-[#99C7C4]" : "bg-[#E3F0EE] text-[#1B6E66]")}>{item.cefr_level}</span>}
        </button>
      })}
    </div>

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] font-['Instrument_Sans'] text-[13px] text-[#B42318]">{error}</p>}

    <div className="flex items-start gap-[16px]">
      {view === "map" ? <div key={"map-" + (meaning?.id ?? 0)} className="relative h-[520px] min-w-0 flex-1 animate-[fade-in_240ms_ease-out] overflow-hidden rounded-[22px] bg-[#F5F7F7]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full animate-[fade-in_600ms_ease-out_120ms_both]">
          {ordered.map((relation, index) => {
            const angle = -Math.PI / 2 + index * 2 * Math.PI / total
            const style = typeOf(relation.type)
            return <line
              key={relation.id}
              x1={50}
              y1={50}
              x2={50 + Math.cos(angle) * 36}
              y2={50 + Math.sin(angle) * 36}
              stroke={style.line}
              strokeWidth={1.5}
              strokeDasharray={style.dash}
              vectorEffect="non-scaling-stroke"
            />
          })}
        </svg>
        {ordered.map((relation, index) => {
          const angle = -Math.PI / 2 + index * 2 * Math.PI / total
          const style = typeOf(relation.type)
          return <Link
            key={relation.id}
            to={link(relation.word.id)}
            style={{left: 50 + Math.cos(angle) * 36 + "%", top: 50 + Math.sin(angle) * 36 + "%"}}
            className="group absolute -translate-x-1/2 -translate-y-1/2"
          >
            <span
              style={{animationDelay: 80 + index * 45 + "ms"}}
              className={"flex animate-[pop-in_420ms_cubic-bezier(0.34,1.56,0.64,1)_both] items-center gap-[8px] rounded-full border bg-white px-[14px] py-[9px] whitespace-nowrap transition-[box-shadow,scale] duration-200 ease-out group-hover:scale-105 group-hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.25)] " + style.border}
            >
            <span className="font-['Instrument_Sans'] text-[14px] font-semibold text-[#1F201D]">{relation.word.value}</span>
            <span className={"rounded-full px-[10px] py-[4px] font-['Instrument_Sans'] text-[11px] font-medium " + style.bg + " " + style.ink}>{style.title}</span>
            </span>
          </Link>
        })}
        <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 animate-[pop-in_380ms_cubic-bezier(0.34,1.56,0.64,1)_both] flex-col items-center gap-[2px] rounded-full bg-[#1F201D] px-[28px] py-[16px] shadow-[0_8px_20px_-4px_rgba(0,0,0,0.2)]">
          <p className="font-['Instrument_Serif'] text-[32px] text-white">{data.word.value}</p>
          {meaning && <p className="font-['Instrument_Sans'] text-[12px] text-[#99C7C4]">{meaning.short_value || meaning.value}</p>}
        </div>
        {total === 0 && <p className="absolute bottom-[24px] w-full text-center font-['Instrument_Sans'] text-[13px] text-[#636361]">Bu ma'no uchun bog'liq so'zlar qo'shilmagan</p>}
      </div> : <div key={"list-" + (meaning?.id ?? 0)} className="flex min-w-0 flex-1 animate-[fade-up_240ms_ease-out] flex-col gap-[12px] rounded-[22px] bg-[#F5F7F7] p-[18px]">
        {total === 0 && <p className="font-['Instrument_Sans'] text-[13px] text-[#636361]">Bu ma'no uchun bog'liq so'zlar qo'shilmagan</p>}
        {relationTypes.map((item) => {
          const group = relations.filter((relation) => relation.type === item.type)
          return group.length > 0 && <div key={item.type} className="flex flex-col gap-[6px]">
            <p className={"font-['Instrument_Sans'] text-[12px] font-semibold tracking-[0.08em] uppercase " + item.ink}>{item.title} · {group.length}</p>
            {group.map((relation) => <Link
              key={relation.id}
              to={link(relation.word.id)}
              className="flex items-center gap-[10px] rounded-[14px] bg-white px-[14px] py-[10px] transition-[box-shadow,translate] duration-200 ease-out hover:translate-x-[2px] hover:shadow-[0_4px_14px_-6px_rgba(0,0,0,0.18)]"
            >
              <span className="font-['Instrument_Sans'] text-[14px] font-semibold text-[#1F201D]">{relation.word.value}</span>
              {relation.word.part_of_speech_short_title && <span className="rounded-full bg-[#F5F7F7] px-[8px] py-[2px] font-['Instrument_Sans'] text-[11px] font-medium text-[#636361]">{relation.word.part_of_speech_short_title}</span>}
              {relation.word.short_value && <span className="truncate font-['Instrument_Sans'] text-[13px] text-[#636361]">{relation.word.short_value}</span>}
            </Link>)}
          </div>
        })}
      </div>}

      <div className="flex w-[300px] shrink-0 flex-col gap-[12px]">
        {relationTypes.map((item) => {
          const group = relations.filter((relation) => relation.type === item.type)
          return (group.length > 0 || item.type === "synonym") && <div key={item.type + "-" + (meaning?.id ?? 0)} className="flex animate-[fade-up_260ms_ease-out] flex-col gap-[10px] rounded-[22px] bg-[#F5F7F7] p-[18px]">
            <div className="flex items-center gap-[10px]">
              <div className={"flex size-[28px] items-center justify-center rounded-full " + item.bg}>
                <img src={"/icons/thesaurus/" + item.icon + ".svg"} alt="" className="size-[14px]" />
              </div>
              <p className="flex-1 font-['Instrument_Sans'] text-[14px] font-semibold text-[#1F201D]">{item.title}</p>
              <p className="font-['Instrument_Sans'] text-[12px] text-[#8C8C88]">{group.length}</p>
            </div>
            {group.length > 0 && <div className="flex flex-wrap gap-[6px]">
              {group.map((relation) => <span key={relation.id} className="flex animate-[pop-in_240ms_ease-out] items-center gap-[4px] rounded-full bg-white px-[10px] py-[4px] transition-colors duration-200 hover:bg-[#EAEAEA]">
                <Link to={link(relation.word.id)} className="font-['Instrument_Sans'] text-[12px] font-medium text-[#1F201D]">{relation.word.value}</Link>
                {canDelete && <button
                  type="button"
                  disabled={isPending}
                  onClick={() => send("/meaning-relations/" + relation.id, "DELETE")}
                  className="cursor-pointer font-['Instrument_Sans'] text-[13px] leading-none text-[#8C8C88] hover:text-[#B42318]"
                >×</button>}
              </span>)}
            </div>}
          </div>
        })}
        <div className="flex gap-[8px] rounded-[14px] bg-[#FFFBEB] px-[14px] py-[12px]">
          <img src="/icons/thesaurus/info-warning.svg" alt="" className="mt-[1px] size-[14px] shrink-0" />
          <p className="font-['Instrument_Sans'] text-[12px] leading-[1.45] text-[#92400E]">So'z ustiga bosing — o'sha so'zning tesaurusi ochiladi.</p>
        </div>
        {canCreate && meaning && <AddRelation meaningId={meaning.id} dictionaryId={dictionaryId} />}
      </div>
    </div>
  </div>
}
