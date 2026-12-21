import {useState} from "react"
import {Link,NavLink,Outlet,redirect,useLoaderData,useLocation,useNavigate,useNavigation,useRevalidator,useSearchParams} from "react-router"
import {hasPermission,isAdmin,pickDictionary,request} from "../../common/request.ts"
import {type IAdminContext,type IDictionary,type IExample,type ILanguage,type IMeaning,type IPronunciation,type IWord} from "../../common/types.ts"
import {formatNumber} from "../../common/utils.ts"
import {Pill} from "../../common/fields.tsx"
import ImportModal from "./ImportModal.tsx"
import Sidebar from "../../common/Sidebar.tsx"

export async function adminLoader() {
  if (!isAdmin()) {
    throw redirect("/")
  }

  const [dictionaries, languages, words, meanings, examples, pronunciations] = await Promise.all([
    optional(request<IDictionary[]>("/dictionaries")),
    optional(request<ILanguage[]>("/languages")),
    optional(request<IWord[]>("/words")),
    optional(request<IMeaning[]>("/meanings")),
    optional(request<IExample[]>("/examples")),
    optional(request<IPronunciation[]>("/pronunciations")),
  ])
  return {dictionaries, languages, words, meanings, examples, pronunciations}
}

async function optional<T>(promise: Promise<T[]>): Promise<T[]> {
  try {
    return await promise
  } catch (e) {
    if (e instanceof Response) {
      throw e
    }

    return []
  }
}

const tabs = [
  {to: "/admin/dictionaries", title: "Lug'atlar", add: "Lug'at qo'shish", resource: "dictionaries"},
  {to: "/admin/words", title: "So'zlar", add: "So'z qo'shish", resource: "words"},
  {to: "/admin/meanings", title: "Ma'nolar", add: "Ma'no qo'shish", resource: "meanings"},
  {to: "/admin/examples", title: "Misollar", add: "Misol qo'shish", resource: "examples"},
  {to: "/admin/pronunciations", title: "Talaffuzlar", add: "Talaffuz qo'shish", resource: "pronunciations"},
  {to: "/admin/pronunciation-categories", title: "Talaffuz turlari", add: "Tur qo'shish", resource: "pronunciation-categories"},
  {to: "/admin/parts-of-speech", title: "So'z turlari", add: "So'z turi qo'shish", resource: "parts-of-speech"},
  {to: "/admin/properties", title: "Xossalar", add: "Kategoriya qo'shish", resource: "property-categories"},
  {to: "/admin/languages", title: "Tillar", add: "Til qo'shish", resource: "languages"},
]

const DICTIONARY_TABS = ["/admin/words", "/admin/meanings", "/admin/examples", "/admin/pronunciations"]

export default function AdminLayout() {
  const data = useLoaderData<typeof adminLoader>()
  const {dictionaries, words} = data
  const navigate = useNavigate()
  const location = useLocation()
  const navigation = useNavigation()
  const [searchParams] = useSearchParams()
  const revalidator = useRevalidator()
  const [isImporting, setImporting] = useState(false)
  const current = pickDictionary(dictionaries, searchParams.get("dictionary"))
  const wordIds = new Set(words.filter((word) => word.dictionary_id === current?.id).map((word) => word.id))
  const meanings = data.meanings.filter((meaning) => wordIds.has(meaning.word_id))
  const meaningIds = new Set(meanings.map((meaning) => meaning.id))
  const examples = data.examples.filter((example) => meaningIds.has(example.meaning_id))
  const pronunciations = data.pronunciations.filter((pronunciation) => wordIds.has(pronunciation.word_id))
  const query = current ? "dictionary=" + current.id + "&" : ""
  const [isCreating, setCreating] = useState(false)
  const tab = tabs.find((item) => location.pathname.startsWith(item.to)) ?? tabs[0]
  const wordCount = dictionaries.reduce((sum, dictionary) => sum + dictionary.word_count, 0)
  const activeCount = dictionaries.filter((dictionary) => dictionary.is_active).length
  const noExamples = meanings.filter((meaning) => !examples.some((example) => example.meaning_id === meaning.id)).length
  const allNoExamples = data.meanings.filter((meaning) => !data.examples.some((example) => example.meaning_id === meaning.id)).length
  const noAudio = pronunciations.filter((pronunciation) => !pronunciation.audio).length
  const noCefr = meanings.filter((meaning) => !meaning.cefr_level).length
  const completeness = data.meanings.length ? Math.round((data.meanings.length - allNoExamples) / data.meanings.length * 100) : 100
  const counts: Record<string, number> = {
    "/admin/dictionaries": dictionaries.length,
    "/admin/words": wordIds.size,
    "/admin/meanings": meanings.length,
    "/admin/examples": examples.length,
    "/admin/pronunciations": pronunciations.length,
  }
  const issues = [
    {title: "Misoli yo'q ma'nolar", count: noExamples, to: "/admin/meanings?" + query + "issue=no-examples"},
    {title: "Audiosi yo'q talaffuzlar", count: noAudio, to: "/admin/pronunciations?" + query + "issue=no-audio"},
    {title: "CEFR darajasi belgilanmagan", count: noCefr, to: "/admin/meanings?" + query + "issue=no-cefr"},
  ]
  const stats = [
    {icon: "/icons/admin/book-open.svg", value: formatNumber(dictionaries.length), label: "lug'at · " + activeCount + " tasi faol"},
    {icon: "/icons/admin/languages.svg", value: formatNumber(wordCount), label: "so'z"},
    {icon: "/icons/admin/list.svg", value: formatNumber(data.meanings.length), label: "ma'no"},
    {icon: "/icons/admin/badge-check.svg", value: completeness + "%", label: "to'liqlik · misolli ma'nolar"},
  ]
  const context: IAdminContext = {...data, isCreating, setCreating}
  const isAccess = (navigation.location?.pathname ?? location.pathname).startsWith("/admin/access")
  const isWord = /^\/admin\/words\/\d+/.test(location.pathname)
  const isQuality = location.pathname === "/admin/meanings" && searchParams.get("issue") === "no-examples"
  function changeDictionary(id: string) {
    const params = new URLSearchParams(searchParams)
    params.set("dictionary", id)
    params.delete("word")
    params.delete("meaning")
    navigate(location.pathname + "?" + params.toString())
  }

  return <div className="flex min-h-screen min-w-[1200px] bg-white font-['Instrument_Sans'] text-[#1F201D]">
    <Sidebar dictionaries={dictionaries} current={current} active={isAccess ? "access" : "admin"} onChangeDictionary={changeDictionary} />

    <div className="flex min-w-0 flex-1 flex-col gap-[22px] px-[48px] pb-[40px] pt-[36px]">
      {isAccess || isWord ? null : isQuality ? <div className="flex flex-col gap-[10px]">
        <div className="flex items-center gap-[8px] text-[13px]">
          <Link to={"/admin/dictionaries" + (current ? "?dictionary=" + current.id : "")} className="flex items-center gap-[6px] font-medium">
            <img src="/icons/admin/arrow-left.svg" alt="" className="size-[14px]" />
            Lug'at kontenti
          </Link>
          <p className="text-[#8C8C88]">/ Sifat nazorati</p>
        </div>
        <h1 className="font-['Instrument_Serif'] text-[44px] leading-[1.05]">Misoli yo'q ma'nolar</h1>
        <p className="text-[14px] text-[#636361]">Misol qo'shilgan ma'nolar o'quvchilarga 2 barobar yaxshi eslab qolinadi.</p>
        <div className="flex gap-[8px] pt-[4px]">
          <div className="rounded-full bg-[#1F201D] px-[12px] py-[6px] text-[13px] font-medium text-white">Misoli yo'q · {noExamples}</div>
          <Link to={"/admin/pronunciations?" + query + "issue=no-audio"} className="rounded-full border border-[#D9D9D6] px-[12px] py-[6px] text-[13px] font-medium hover:bg-[#F5F7F7]">Audiosi yo'q · {noAudio}</Link>
          <Link to={"/admin/meanings?" + query + "issue=no-cefr"} className="rounded-full border border-[#D9D9D6] px-[12px] py-[6px] text-[13px] font-medium hover:bg-[#F5F7F7]">CEFR yo'q · {noCefr}</Link>
        </div>
      </div> : <div className="flex items-end justify-between">
        <div className="flex flex-col gap-[8px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.88px] text-[#8C8C88]">Boshqaruv</p>
          <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05]">Lug'at kontenti</h1>
          <p className="text-[14px] text-[#636361]">Lug'atlar, so'zlar va ma'nolarni boshqaring.</p>
        </div>
        <div className="flex items-center gap-[10px]">
          <button
            type="button"
            onClick={() => setImporting(true)}
            disabled={!hasPermission("words:create")}
            className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:opacity-40"
          >
            <img src="/icons/admin/upload.svg" alt="" className="size-[16px]" />
            Import
          </button>
          <button
            type="button"
            onClick={() => setCreating(true)}
            disabled={!hasPermission(tab.resource + ":create")}
            className="flex items-center gap-[8px] rounded-[12px] bg-[#1F201D] px-[16px] py-[11px] text-[14px] font-semibold text-white hover:bg-black disabled:opacity-40"
          >
            <img src="/icons/admin/plus.svg" alt="" className="size-[16px]" />
            {tab.add}
          </button>
        </div>
      </div>}

      {!isQuality && !isAccess && !isWord && <div className="flex gap-[12px]">
        {stats.map((stat) => <div key={stat.label} className="flex min-w-0 flex-1 items-center gap-[14px] rounded-[18px] bg-[#F5F7F7] px-[18px] py-[16px]">
          <div className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-white">
            <img src={stat.icon} alt="" className="size-[18px]" />
          </div>
          <div className="flex min-w-0 flex-col gap-[2px]">
            <p className="font-['Instrument_Serif'] text-[28px] leading-none">{stat.value}</p>
            <p className="truncate text-[12px] text-[#636361]">{stat.label}</p>
          </div>
        </div>)}
      </div>}

      {!isQuality && !isAccess && !isWord && <div className="flex gap-[22px] overflow-x-auto overflow-y-hidden border-b border-[#EAEAEA] [scrollbar-width:none]">
        {tabs.map((item) => <NavLink
          key={item.to}
          to={item.to + (current && DICTIONARY_TABS.includes(item.to) ? "?dictionary=" + current.id : "")}
          onClick={() => setCreating(false)}
          className={({isActive}) => "-mb-px flex shrink-0 items-center gap-[6px] whitespace-nowrap pb-[12px] text-[14px] " + (isActive ? "border-b-2 border-[#1B6E66] font-semibold" : "font-medium text-[#636361] hover:text-[#1F201D]")}
        >
          {({isActive}) => <>
            {item.title}
            {counts[item.to] !== undefined && <p className={"rounded-full px-[10px] py-[4px] text-[11px] font-medium " + (isActive ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#F5F7F7] text-[#8C8C88]")}>
              {counts[item.to]}
            </p>}
          </>}
        </NavLink>)}
      </div>}

      <div key={location.pathname} className="animate-[fade-in_260ms_ease-out]">
        <Outlet context={context} />
      </div>

      {!isQuality && !isAccess && !isWord && <div className="flex items-stretch gap-[16px]">
        <div className="flex min-w-0 flex-1 flex-col gap-[10px] rounded-[18px] bg-[#F5F7F7] px-[20px] py-[18px]">
          <div className="flex items-center gap-[8px]">
            <img src="/icons/admin/alert-triangle.svg" alt="" className="size-[16px]" />
            <p className="text-[14px] font-semibold">Sifat nazorati · {current?.title ?? "lug'at yo'q"} · {issues.filter((issue) => issue.count > 0).length} ta muammo</p>
          </div>
          {issues.map((issue) => <div key={issue.title} className="flex items-center gap-[10px] rounded-[12px] bg-white py-[10px] pl-[14px] pr-[12px]">
            <p className="flex-1 text-[13px]">{issue.title}</p>
            <Pill tone={issue.count ? "warning" : "positive"} small>{issue.count}</Pill>
            <Link to={issue.to} onClick={() => setCreating(false)} className="text-[13px] font-semibold text-[#1B6E66]">Ko'rish</Link>
          </div>)}
        </div>
      </div>}
    </div>

    {isImporting && <ImportModal
      dictionaries={dictionaries}
      meanings={data.meanings}
      examples={data.examples}
      defaultDictionaryId={current?.id}
      onClose={() => setImporting(false)}
      onDone={() => revalidator.revalidate()}
    />}
  </div>
}
