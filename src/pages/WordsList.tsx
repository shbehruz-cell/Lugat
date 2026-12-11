import {type ChangeEvent,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData} from "react-router"
import {getUsername,pickDictionary,request} from "../common/request.ts"
import {type IDictionary,type IPartOfSpeech,type IWord} from "../common/types.ts"
export async function wordsLoader({request: req}: LoaderFunctionArgs) {
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, new URL(req.url).searchParams.get("dictionary"))
  if (!dictionary) {
    return {dictionary: null, words: [] as IWord[], partsOfSpeech: [] as IPartOfSpeech[]}
  }

  const [words, partsOfSpeech] = await Promise.all([
    request<IWord[]>("/words?dictionary_id=" + dictionary.id),
    request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id),
  ])
  return {dictionary, words, partsOfSpeech}
}

export default function WordsList() {
  const {dictionary, words, partsOfSpeech} = useLoaderData<typeof wordsLoader>()
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<number[]>([])
  const [showFilters, setShowFilters] = useState(false)
  const [sortDesc, setSortDesc] = useState(false)
  const [limit, setLimit] = useState(20)
  const visibleWords = words
    .filter((word) =>
      (selected.length === 0 || selected.includes(word.part_of_speech_id)) &&
      word.value.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => sortDesc ? b.value.localeCompare(a.value) : a.value.localeCompare(b.value))
  const presets = words.slice(0, 4)
  function toggle(id: number) {
    setSelected(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])
  }

  function randomWord() {
    if (words.length === 0) {
      return
    }

    setSearch(words[Math.floor(Math.random() * words.length)].value)
  }

  function clear() {
    setSelected([])
    setSearch("")
  }

  return <div className="flex flex-col gap-[20px]">
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Lug'at: {dictionary?.title}</p>

    <div className="flex flex-col gap-[10px]">
      <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05] tracking-[-0.02em]">Qaysi so'zni bilmoqchisiz?</h1>
      <p className="text-[15px] leading-[1.45] text-[#636361]">
        {getUsername()}, {words.length} ta so'z ichidan izlang — ma'no, talaffuz va misollar bir joyda.
      </p>
    </div>

    <div className="flex gap-[12px]">
      <div className="flex h-[60px] flex-1 items-center gap-[12px] rounded-[16px] border-[1.5px] border-[#D9D9D6] px-[20px] focus-within:border-[#1B6E66] focus-within:shadow-[0_0_0_4px_rgba(27,110,102,0.12)]">
        <img src="/icons/search.svg" alt="" className="size-[22px]" />
        <input
          type="text"
          value={search}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          placeholder="So'z yozing, masalan: borrow"
          className="w-full text-[16px] outline-none placeholder:text-[#8C8C88]"
        />
        {search && <button type="button" onClick={() => setSearch("")} className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">Tozalash</button>}
      </div>

      <button
        type="button"
        onClick={() => setShowFilters(!showFilters)}
        className={"flex items-center gap-[8px] rounded-[16px] border px-[16px] text-[14px] font-medium " + (showFilters || selected.length ? "border-[#1B6E66] bg-[#E3F0EE] text-[#1B6E66]" : "border-[#D9D9D6] text-[#1F201D]")}
      >
        <p>Filtrlar</p>
        {selected.length > 0 && <p className="rounded-full bg-[#1B6E66] px-[7px] text-[11px] font-semibold text-white">{selected.length}</p>}
        <img src="/icons/chevron-down.svg" alt="" className={"size-[14px] " + (showFilters ? "rotate-180" : "")} />
      </button>
    </div>

    {showFilters && <div className="flex flex-col gap-[14px] rounded-[18px] border border-[#EAEAEA] p-[18px] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.06)]">
      <div className="flex flex-col gap-[8px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">So'z turi</p>
        <div className="flex flex-wrap gap-[6px]">
          <button
            type="button"
            onClick={() => setSelected([])}
            className={"rounded-full px-[12px] py-[6px] text-[13px] font-medium " + (selected.length === 0 ? "bg-[#1F201D] text-white" : "border border-[#EAEAEA] text-[#636361]")}
          >
            Barchasi
          </button>
          {partsOfSpeech.map((item) => <button
            key={item.id}
            type="button"
            onClick={() => toggle(item.id)}
            className={"flex items-center gap-[6px] rounded-full px-[12px] py-[6px] text-[13px] font-medium " + (selected.includes(item.id) ? "bg-[#1F201D] text-white" : "border border-[#EAEAEA] text-[#636361]")}
          >
            <p>{item.title}</p>
            <p className={selected.includes(item.id) ? "text-white/70" : "text-[#8C8C88]"}>{words.filter((word) => word.part_of_speech_id === item.id).length}</p>
          </button>)}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#EAEAEA] pt-[12px]">
        <p className="text-[13px] font-semibold">{visibleWords.length} ta natija</p>
        <button type="button" onClick={clear} className="text-[13px] font-medium text-[#636361]">Tozalash</button>
      </div>
    </div>}

    {presets.length > 0 && <div className="flex flex-wrap items-center gap-[8px]">
      <p className="text-[13px] text-[#8C8C88]">Tez qidirish:</p>
      {presets.map((word) => <button
        key={word.id}
        type="button"
        onClick={() => setSearch(word.value)}
        className="rounded-full border border-[#EAEAEA] px-[12px] py-[6px] text-[13px] font-medium"
      >
        {word.value}
      </button>)}
      <button type="button" onClick={randomWord} className="rounded-full bg-[#F5F7F7] px-[12px] py-[6px] text-[13px] font-medium text-[#1B6E66]">Tasodifiy so'z</button>
    </div>}

    <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
      <div className="flex items-center justify-between px-[4px] pb-[6px]">
        <div className="flex items-center gap-[8px]">
          <p className="text-[15px] font-semibold">So'zlar</p>
          <p className="rounded-full bg-white px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">{visibleWords.length}</p>
        </div>
        <button type="button" onClick={() => setSortDesc(!sortDesc)} className="text-[13px] font-medium text-[#636361]">
          {sortDesc ? "Z–A" : "A–Z"}
        </button>
      </div>

      {visibleWords.slice(0, limit).map((word) => <Link
        key={word.id}
        to={"/words/" + word.id}
        className="flex items-center gap-[14px] rounded-[16px] bg-white px-[16px] py-[12px] hover:bg-[#EEF3F3]"
      >
        <div className="flex flex-1 items-center gap-[8px]">
          <p className="text-[16px] font-semibold">{word.value}</p>
          <p className="text-[12px] text-[#8C8C88]">{partsOfSpeech.find((item) => item.id === word.part_of_speech_id)?.title}</p>
        </div>
        <img src="/icons/arrow-right.svg" alt="" className="size-[16px] opacity-40" />
      </Link>)}

      {visibleWords.length === 0 && <div className="flex flex-col items-center gap-[10px] py-[28px]">
        <p className="font-['Instrument_Serif'] text-[28px]">So'z topilmadi</p>
        <p className="text-[13px] text-[#636361]">Yozilishini tekshiring yoki filtrlarni tozalang.</p>
        <button type="button" onClick={clear} className="rounded-[12px] bg-[#1B6E66] px-[18px] py-[10px] text-[14px] font-semibold text-white">Filtrlarni tozalash</button>
      </div>}

      {visibleWords.length > limit && <div className="flex items-center justify-between px-[4px] pt-[6px]">
        <p className="text-[12px] text-[#636361]">1–{limit} / {visibleWords.length} ko'rsatilmoqda</p>
        <button type="button" onClick={() => setLimit(limit + 20)} className="rounded-[10px] bg-white px-[14px] py-[8px] text-[13px] font-medium">Yana yuklash</button>
      </div>}
    </div>
  </div>
}
