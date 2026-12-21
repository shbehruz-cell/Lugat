import {useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate,useRevalidator} from "react-router"
import {getErrorMessage,hasPermission,request} from "../common/request.ts"
import {type IDictionary,type IExample,type IMeaning,type IPartOfSpeech,type IPronunciation,type IPronunciationCategory,type IPropertyCategoryItem,type IWord,type IWordList} from "../common/types.ts"

export interface IThesaurusRelation {
  id: number
  type: string
  word: {id: number, value: string}
}

export interface IThesaurusMeaning {
  id: number
  short_value: string | null
  value: string
  relations: IThesaurusRelation[]
}

export interface IThesaurus {
  meanings: IThesaurusMeaning[]
}

interface IProgress {
  word_id: number
  status: "learning" | "learned"
  learned_at: string | null
}

type Tab = "meanings" | "examples" | "thesaurus"

export async function wordLoader({params}: LoaderFunctionArgs) {
  const word = await request<IWord>("/words/" + params.id)
  const [partOfSpeech, dictionary, pronunciations, categories, meanings, propertyCategories, lists, wordLists, progress, thesaurus] = await Promise.all([
    request<IPartOfSpeech>("/parts-of-speech/" + word.part_of_speech_id),
    request<IDictionary>("/dictionaries/" + word.dictionary_id),
    request<IPronunciation[]>("/pronunciations?word_id=" + word.id),
    request<IPronunciationCategory[]>("/pronunciation-categories"),
    request<IMeaning[]>("/meanings?word_id=" + word.id),
    request<IPropertyCategoryItem[]>("/parts-of-speech/" + word.part_of_speech_id + "/property-categories"),
    request<IWordList[]>("/word-lists"),
    request<IWordList[]>("/word-lists?word_id=" + word.id),
    request<IProgress[]>("/word-progress?word_ids=" + word.id).catch(() => [] as IProgress[]),
    request<IThesaurus>("/thesaurus/" + word.id).catch(() => null),
  ])
  meanings.sort((a, b) => a.position - b.position)
  const examples = await Promise.all(meanings.map((meaning) => request<IExample[]>("/examples?meaning_id=" + meaning.id)))
  return {word, partOfSpeech, dictionary, pronunciations, categories, meanings, examples, propertyCategories, lists, wordLists, progress: progress[0] ?? null, thesaurus}
}

function Chip({children, className}: {children: React.ReactNode, className: string}) {
  return <p className={"rounded-full px-[10px] py-[4px] text-[12px] font-medium " + className}>{children}</p>
}

export default function WordPage() {
  const {word, partOfSpeech, dictionary, pronunciations, categories, meanings, examples, propertyCategories, lists, wordLists, progress, thesaurus} = useLoaderData<typeof wordLoader>()
  const revalidator = useRevalidator()
  const navigate = useNavigate()
  const [error, setError] = useState("")
  const [tab, setTab] = useState<Tab>("meanings")
  const [isListOpen, setListOpen] = useState(false)
  const [isPending, setPending] = useState(false)
  const query = "?dictionary=" + dictionary.id
  const totalExamples = examples.reduce((sum, item) => sum + item.length, 0)
  const relations = (thesaurus?.meanings ?? []).flatMap((meaning) => meaning.relations)
  const unique = (type: string) => relations.filter((item) => item.type === type).filter((item, i, all) => all.findIndex((other) => other.word.id === item.word.id) === i)
  const synonyms = unique("synonym")
  const antonyms = unique("antonym")
  const tabs: {key: Tab, title: string, count: number}[] = [{key: "meanings", title: "Ma'nolar", count: meanings.length}]
  if (totalExamples > 0) {
    tabs.push({key: "examples", title: "Misollar", count: totalExamples})
  }
  if (relations.length > 0) {
    tabs.push({key: "thesaurus", title: "Tesaurus", count: relations.length})
  }
  const levels = Array.from(new Set(meanings.map((meaning) => meaning.cefr_level).filter((level) => level !== null)))

  function playAudio(audio: string) {
    new Audio(audio).play().catch(() => setError("Audioni ijro etib bo'lmadi"))
  }

  async function run(action: () => Promise<unknown>) {
    if (isPending) {
      return
    }

    setPending(true)
    try {
      setError("")
      await action()
      await revalidator.revalidate()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setPending(false)
    }
  }

  function toggleList(list: IWordList, isAdded: boolean) {
    run(() => isAdded
      ? request("/word-lists/" + list.id + "/items/" + word.id, "DELETE")
      : request("/word-lists/" + list.id + "/items", "POST", {word_id: word.id}))
  }

  function setStatus(status: "learning" | "learned") {
    run(() => request("/word-progress", "POST", {word_id: word.id, status}))
  }

  function resetStatus() {
    run(() => request("/word-progress/" + word.id, "DELETE"))
  }

  const statusTitle = progress === null ? "O'rganilmagan" : progress.status === "learned" ? "O'zlashtirilgan" : "O'rganilmoqda"

  function goBack() {
    if ((window.history.state?.idx ?? 0) > 0) {
      navigate(-1)
      return
    }

    navigate((sessionStorage.getItem("lastSection") ?? "/") + query)
  }

  return <div className="flex flex-col gap-[20px] font-['Instrument_Sans'] text-[#1F201D]">
    <button type="button" onClick={goBack} className="flex w-fit cursor-pointer items-center gap-[8px] rounded-[10px] py-[4px] pr-[10px] text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">
      <img src="/icons/word/arrow-left.svg" alt="" className="size-[14px]" />
      Ortga qaytish
    </button>

    <div className="flex items-end justify-between gap-[24px]">
      <div className="flex flex-col gap-[12px]">
        <h1 className="font-['Instrument_Serif'] text-[72px] leading-none tracking-[-0.02em]">{word.value}</h1>
        <div className="flex flex-wrap items-center gap-[8px]">
          {pronunciations.map((pronunciation) => <div key={pronunciation.id} className={"flex items-center gap-[8px] rounded-full bg-[#F5F7F7] py-[5px] pr-[12px] " + (pronunciation.audio ? "pl-[6px]" : "min-h-[34px] pl-[12px]")}>
            {pronunciation.audio && <button
              type="button"
              onClick={() => playAudio(pronunciation.audio as string)}
              aria-label={"Eshitish: " + (categories.find((category) => category.id === pronunciation.category_id)?.title ?? "")}
              className="flex size-[24px] cursor-pointer items-center justify-center rounded-full bg-[#1F201D] transition-transform duration-200 hover:scale-110"
            >
              <img src="/icons/volume.svg" alt="" className="size-[13px]" />
            </button>}
            <p className="text-[11px] font-semibold text-[#8C8C88]">{categories.find((category) => category.id === pronunciation.category_id)?.title}</p>
            <p className="text-[14px] font-medium">{pronunciation.value}</p>
          </div>)}
          <Chip className="bg-[#F5F7F7] text-[#636361]">{partOfSpeech.title}</Chip>
          {levels.map((level) => <Chip key={level} className="bg-[#E3F0EE] uppercase text-[#1B6E66]">{level}</Chip>)}
        </div>
      </div>

      <div className="relative flex items-center gap-[8px]">
        {hasPermission("words:update") && <Link to={"/admin/words/" + word.id + query} className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] px-[14px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7]">
          <img src="/icons/admin/pencil.svg" alt="" className="size-[16px]" />
          Tahrirlash
        </Link>}
        {relations.length > 0 && <Link to={"/thesaurus/" + word.id + query} className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] px-[14px] py-[11px] text-[14px] font-medium">
          <img src="/icons/word/arrow-left-right.svg" alt="" className="size-[16px]" />
          Tesaurus
        </Link>}
        <button type="button" onClick={() => setListOpen(!isListOpen)} className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white">
          <img src="/icons/word/bookmark-plus.svg" alt="" className="size-[16px]" />
          Ro'yxatga qo'shish
        </button>

        {isListOpen && <div className="absolute right-0 top-full z-10 mt-[8px] flex w-[300px] flex-col gap-[4px] rounded-[16px] border border-[#EAEAEA] bg-white p-[8px] shadow-[0_12px_32px_rgba(31,32,29,0.12)]">
          {lists.map((list) => {
            const isAdded = wordLists.some((item) => item.id === list.id)
            return <button
              key={list.id}
              type="button"
              disabled={isPending}
              onClick={() => toggleList(list, isAdded)}
              className="flex items-center gap-[10px] rounded-[10px] px-[10px] py-[9px] text-left text-[14px] font-medium hover:bg-[#F5F7F7] disabled:opacity-50"
            >
              <p className="flex-1 truncate">{list.title}</p>
              {isAdded && <img src="/icons/word/check.svg" alt="Qo'shilgan" className="size-[16px]" />}
            </button>
          })}

          {lists.length === 0 && <p className="px-[10px] py-[9px] text-[13px] text-[#636361]">Ro'yxat yo'q. <Link to="/lists" className="font-medium text-[#1B6E66]">Ro'yxat yarating</Link></p>}
        </div>}
      </div>
    </div>

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{error}</p>}

    <div className="flex gap-[24px] border-b border-[#EAEAEA]">
      {tabs.map((item) => <button
        key={item.key}
        type="button"
        onClick={() => setTab(item.key)}
        className={"flex items-center gap-[6px] border-b-2 pb-[12px] text-[14px] " + (tab === item.key ? "border-[#1B6E66] font-semibold text-[#1F201D]" : "border-transparent font-medium text-[#636361]")}
      >
        {item.title}
        <span className={"rounded-full px-[10px] py-[4px] text-[12px] font-medium " + (tab === item.key ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#F5F7F7] text-[#8C8C88]")}>{item.count}</span>
      </button>)}
    </div>

    <div className="flex items-start gap-[20px]">
      <div className="flex min-w-0 flex-1 flex-col gap-[16px]">
        {tab === "meanings" && meanings.map((meaning, i) => <div key={meaning.id} className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          <div className="flex items-center gap-[12px]">
            <p className="font-['Instrument_Serif'] text-[44px] leading-none text-[#8C8C88]">{i + 1}</p>
            <div className="flex flex-1 flex-col gap-[2px]">
              <p className="font-['Instrument_Serif'] text-[32px] leading-[1.2] tracking-[-0.01em]">{meaning.short_value || meaning.value}</p>
              <p className="text-[12px] text-[#8C8C88]">{partOfSpeech.title}</p>
            </div>
            {meaning.cefr_level && <Chip className="bg-[#E3F0EE] uppercase text-[#1B6E66]">{meaning.cefr_level}</Chip>}
          </div>

          {meaning.short_value && <p className="text-[15px] leading-[1.5]">{meaning.value}</p>}

          {meaning.notes && <div className="flex items-center gap-[10px]">
            <img src="/icons/info.svg" alt="" className="size-[18px]" />
            <p className="text-[13px] text-[#636361]">{meaning.notes}</p>
          </div>}

          {examples[i].length > 0 && <div className="flex flex-col gap-[8px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Misollar</p>
            {examples[i].map((example) => <div key={example.id} className="flex items-center gap-[12px] rounded-[14px] bg-white py-[10px] pl-[16px] pr-[10px]">
              <p className="flex-1 font-['Instrument_Serif'] text-[20px] italic">{example.value}</p>
              {example.usage && <Chip className="bg-[#F5F7F7] text-[#8C8C88]">{example.usage}</Chip>}
            </div>)}
          </div>}
        </div>)}

        {tab === "meanings" && meanings.length === 0 && <p className="text-[14px] text-[#636361]">Ma'nolar kiritilmagan</p>}

        {tab === "examples" && <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          {examples.map((group, i) => group.map((example) => <div key={example.id} className="flex items-center gap-[12px] rounded-[14px] bg-white py-[10px] pl-[16px] pr-[10px]">
            <p className="flex-1 font-['Instrument_Serif'] text-[20px] italic">{example.value}</p>
            {example.usage && <Chip className="bg-[#F5F7F7] text-[#8C8C88]">{example.usage}</Chip>}
            <Chip className="bg-[#E3F0EE] text-[#1B6E66]">{i + 1}</Chip>
          </div>))}
        </div>}

        {tab === "thesaurus" && (thesaurus?.meanings ?? []).filter((meaning) => meaning.relations.length > 0).map((meaning, i) => <div key={meaning.id} className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          <p className="text-[15px] font-semibold">{i + 1}. {meaning.short_value || meaning.value}</p>
          <div className="flex flex-wrap gap-[6px]">
            {meaning.relations.map((relation) => <Link key={relation.id} to={"/words/" + relation.word.id + query} className="flex items-center gap-[6px] rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium">
              {relation.word.value}
              <span className="text-[#8C8C88]">{relation.type}</span>
            </Link>)}
          </div>
        </div>)}
      </div>

      <div className="flex w-[320px] shrink-0 flex-col gap-[16px]">
        <div className="flex flex-col gap-[14px] rounded-[22px] px-[22px] py-[20px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FC9C2]">Sizning holatingiz</p>
          <p className="font-['Instrument_Serif'] text-[32px] leading-[1.2]">{statusTitle}</p>
          {progress?.status === "learned" && progress.learned_at && <p className="text-[12px] text-white/70">{new Date(progress.learned_at).toLocaleDateString("uz-UZ")}</p>}

          {progress?.status !== "learned" && <button type="button" disabled={isPending} onClick={() => setStatus("learned")} className="flex items-center justify-center gap-[8px] rounded-[12px] bg-white py-[11px] text-[14px] font-semibold text-[#1F201D] disabled:opacity-50">
            <img src="/icons/word/check.svg" alt="" className="size-[16px]" />
            Bilaman deb belgilash
          </button>}

          {progress === null && <button type="button" disabled={isPending} onClick={() => setStatus("learning")} className="rounded-[12px] border border-white/30 py-[10px] text-[14px] font-medium disabled:opacity-50">O'rganishni boshlash</button>}

          {progress?.status === "learned" && <button type="button" disabled={isPending} onClick={() => setStatus("learning")} className="rounded-[12px] bg-white py-[11px] text-[14px] font-semibold text-[#1F201D] disabled:opacity-50">Qayta o'rganish</button>}

          {progress !== null && <button type="button" disabled={isPending} onClick={resetStatus} className="text-[13px] font-medium text-white/70 disabled:opacity-50">Holatni olib tashlash</button>}
        </div>

        {propertyCategories.length > 0 && <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          <p className="text-[15px] font-semibold">Xususiyatlar</p>
          <div className="flex flex-wrap gap-[6px]">
            {propertyCategories.map((item) => <Chip key={item.property_category_id} className="bg-white text-[#636361]">{item.property_category.title}</Chip>)}
          </div>
        </div>}

        {(synonyms.length > 0 || antonyms.length > 0) && <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          {synonyms.length > 0 && <>
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-semibold">Sinonimlar</p>
              <Link to={"/thesaurus/" + word.id + query} className="text-[12px] font-medium text-[#1B6E66]">Hammasi</Link>
            </div>
            <div className="flex flex-wrap gap-[6px]">
              {synonyms.slice(0, 8).map((item) => <Link key={item.id} to={"/words/" + item.word.id + query} className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium text-[#1B6E66]">{item.word.value}</Link>)}
            </div>
          </>}

          {antonyms.length > 0 && <>
            <p className="text-[13px] font-semibold">Antonim</p>
            <div className="flex flex-wrap gap-[6px]">
              {antonyms.slice(0, 8).map((item) => <Link key={item.id} to={"/words/" + item.word.id + query} className="rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium">{item.word.value}</Link>)}
            </div>
          </>}
        </div>}
      </div>
    </div>
  </div>
}
