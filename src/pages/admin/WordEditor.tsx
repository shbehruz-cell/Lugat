import {type SyntheticEvent,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate} from "react-router"
import {getErrorMessage,hasPermission,request} from "../../common/request.ts"
import {type IDictionary,type IExample,type IMeaning,type IPartOfSpeech,type IPronunciation,type IPronunciationCategory,type IWord} from "../../common/types.ts"
import AudioField from "../../common/AudioField.tsx"
import {useSend} from "../../common/useSend.ts"
import {nullable,optionalNumber} from "../../common/utils.ts"
import {ConfirmDelete,ErrorBox,Field,Modal,Pill,Presets,Select,TextArea} from "../../common/fields.tsx"
import {type IThesaurus} from "../WordPage.tsx"

export async function adminWordLoader({params}: LoaderFunctionArgs) {
  const word = await request<IWord>("/words/" + params.id)
  const dictionary = await request<IDictionary>("/dictionaries/" + word.dictionary_id)
  const [partsOfSpeech, categories, pronunciations, meanings, thesaurus, words] = await Promise.all([
    request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id),
    request<IPronunciationCategory[]>("/pronunciation-categories?language_id=" + dictionary.source_language_id),
    request<IPronunciation[]>("/pronunciations?word_id=" + word.id),
    request<IMeaning[]>("/meanings?word_id=" + word.id),
    request<IThesaurus>("/thesaurus/" + word.id).catch(() => null),
    request<IWord[]>("/words?dictionary_id=" + dictionary.id),
  ])
  meanings.sort((a, b) => a.position - b.position)
  const examples = await Promise.all(meanings.map((meaning) => request<IExample[]>("/examples?meaning_id=" + meaning.id)))
  return {word, dictionary, partsOfSpeech, categories, pronunciations, meanings, examples, thesaurus, words}
}

const CEFR_LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const USAGES = ["umumiy", "rasmiy", "so'zlashuv", "ilmiy"]
const RELATION_TYPES = [
  {type: "synonym", title: "Sinonim"},
  {type: "antonym", title: "Antonim"},
  {type: "hyponym", title: "Giponim"},
  {type: "hypernym", title: "Giperonim"},
  {type: "related", title: "Bog'liq"},
]

type Editor =
  | {type: "word"}
  | {type: "pronunciation", id: number | null}
  | {type: "meaning", id: number | null}
  | {type: "example", meaningId: number, id: number | null}
  | {type: "relation", meaningId: number}

interface IDeleting {
  url: string
  name: string
  warnings?: string[]
}

type Form = Record<string, string>

function Chip({children, className}: {children: React.ReactNode, className: string}) {
  return <p className={"rounded-full px-[10px] py-[4px] text-[12px] font-medium " + className}>{children}</p>
}

function IconButton({icon, label, onClick, disabled, danger}: {icon: string,label: string,onClick: () => void,disabled?: boolean,danger?: boolean}) {
  return <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={"flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-white transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 " + (danger ? "hover:bg-[#FDECEA]" : "hover:bg-[#EDEDED]")}
  >
    <img src={icon} alt="" className="size-[15px]" />
  </button>
}

export default function WordEditor() {
  const {word, dictionary, partsOfSpeech, categories, pronunciations, meanings, examples, thesaurus, words} = useLoaderData<typeof adminWordLoader>()
  const navigate = useNavigate()
  const {error, setError, isPending, send} = useSend()
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<IDeleting | null>(null)
  const [form, setForm] = useState<Form>({})
  const [isUploading, setIsUploading] = useState(false)
  const [draftMeaningId, setDraftMeaningId] = useState<number | null>(null)
  const [draft, setDraft] = useState("")
  const [draftUsage, setDraftUsage] = useState(USAGES[0])
  const [isWordDeleting, setWordDeleting] = useState(false)
  const [isDeletingWord, setDeletingWord] = useState(false)
  const query = "?dictionary=" + dictionary.id
  const partOfSpeech = partsOfSpeech.find((item) => item.id === word.part_of_speech_id)
  const levels = Array.from(new Set(meanings.map((meaning) => meaning.cefr_level).filter((level) => level !== null)))
  const totalExamples = examples.reduce((sum, item) => sum + item.length, 0)
  const relationsOf = (meaningId: number) => thesaurus?.meanings.find((meaning) => meaning.id === meaningId)?.relations ?? []
  const checks = [
    {title: "Talaffuz qo'shilgan", isDone: pronunciations.length > 0, action: "Qo'shish", onClick: () => openPronunciation(null), canDo: hasPermission("pronunciations:create")},
    {title: "Audio yuklangan", isDone: pronunciations.some((item) => item.audio), action: pronunciations.length ? "Yuklash" : "Qo'shish", onClick: () => openPronunciation(pronunciations[0] ?? null), canDo: hasPermission(pronunciations.length ? "pronunciations:update" : "pronunciations:create")},
    {title: "Ma'no kiritilgan", isDone: meanings.length > 0, action: "Qo'shish", onClick: () => openMeaning(null), canDo: hasPermission("meanings:create")},
    {title: "Har bir ma'noda misol", isDone: meanings.length > 0 && examples.every((item) => item.length > 0), action: "Qo'shish", onClick: () => openDraft(meanings[examples.findIndex((item) => item.length === 0)]?.id ?? null), canDo: meanings.length > 0 && hasPermission("examples:create")},
    {title: "CEFR darajasi belgilangan", isDone: meanings.length > 0 && meanings.every((meaning) => meaning.cefr_level), action: "Belgilash", onClick: () => openMeaning(meanings.find((meaning) => !meaning.cefr_level) ?? null), canDo: meanings.length > 0 && hasPermission("meanings:update")},
  ]
  const doneCount = checks.filter((check) => check.isDone).length

  function open(next: Editor, values: Form) {
    setError("")
    setForm(values)
    setEditor(next)
  }

  function close() {
    setError("")
    setEditor(null)
    setForm({})
  }

  function openWord() {
    open({type: "word"}, {value: word.value, normalized_value: word.normalized_value, part_of_speech_id: String(word.part_of_speech_id)})
  }

  function openPronunciation(pronunciation: IPronunciation | null) {
    open({type: "pronunciation", id: pronunciation?.id ?? null}, {
      category_id: pronunciation ? String(pronunciation.category_id) : categories.length === 1 ? String(categories[0].id) : "",
      value: pronunciation?.value ?? "",
      audio: pronunciation?.audio ?? "",
    })
  }

  function openMeaning(meaning: IMeaning | null) {
    open({type: "meaning", id: meaning?.id ?? null}, {
      short_value: meaning?.short_value ?? "",
      value: meaning?.value ?? "",
      normalized_value: meaning?.normalized_value ?? "",
      notes: meaning?.notes ?? "",
      cefr_level: meaning?.cefr_level ?? "",
      position: meaning ? String(meaning.position) : String(meanings.length + 1),
    })
  }

  function openExample(meaningId: number, example: IExample) {
    open({type: "example", meaningId, id: example.id}, {value: example.value, usage: example.usage})
  }

  function openRelation(meaningId: number) {
    open({type: "relation", meaningId}, {type: "synonym", related_word_id: ""})
  }

  function openDraft(meaningId: number | null) {
    setError("")
    setDraft("")
    setDraftUsage(USAGES[0])
    setDraftMeaningId(meaningId)
  }

  function change(key: string, value: string) {
    setForm({...form, [key]: value})
  }

  async function saveDraft(e: SyntheticEvent<HTMLFormElement>, meaningId: number) {
    e.preventDefault()
    if (await send("/examples", "POST", {meaning_id: meaningId, value: draft.trim(), usage: draftUsage})) {
      setDraft("")
      setDraftMeaningId(null)
    }
  }

  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editor) {
      return
    }

    let isSaved = false
    if (editor.type === "word") {
      isSaved = await send("/words/" + word.id, "PATCH", {
        part_of_speech_id: Number(form.part_of_speech_id),
        value: form.value.trim(),
        normalized_value: form.normalized_value.trim() || form.value.trim().toLowerCase(),
      })
    }

    if (editor.type === "pronunciation") {
      if (!form.category_id) {
        setError("Talaffuz turini tanlang")
        return
      }

      isSaved = await send(editor.id ? "/pronunciations/" + editor.id : "/pronunciations", editor.id ? "PATCH" : "POST", {
        word_id: word.id,
        category_id: Number(form.category_id),
        value: form.value,
        audio: nullable(form.audio),
      })
    }

    if (editor.type === "meaning") {
      isSaved = await send(editor.id ? "/meanings/" + editor.id : "/meanings", editor.id ? "PATCH" : "POST", {
        word_id: word.id,
        short_value: nullable(form.short_value),
        value: form.value,
        normalized_value: nullable(form.normalized_value),
        notes: nullable(form.notes),
        cefr_level: form.cefr_level || null,
        position: optionalNumber(form.position),
      })
    }

    if (editor.type === "example") {
      isSaved = await send("/examples/" + editor.id, "PATCH", {meaning_id: editor.meaningId, value: form.value, usage: form.usage})
    }

    if (editor.type === "relation") {
      if (!form.related_word_id) {
        setError("Bog'lanadigan so'zni tanlang")
        return
      }

      isSaved = await send("/meaning-relations", "POST", {meaning_id: editor.meaningId, related_word_id: Number(form.related_word_id), type: form.type})
    }

    if (isSaved) {
      close()
    }
  }

  async function confirmDelete() {
    if (deleting && await send(deleting.url, "DELETE")) {
      setDeleting(null)
    }
  }

  async function deleteWord() {
    if (isWordDeleting) {
      return
    }

    setWordDeleting(true)
    try {
      setError("")
      await request("/words/" + word.id, "DELETE")
      navigate("/admin/words" + query)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setWordDeleting(false)
    }
  }

  function playAudio(audio: string) {
    new Audio(audio).play().catch(() => setError("Audioni ijro etib bo'lmadi"))
  }

  const modalTitles: Record<Editor["type"], string> = {
    word: "So'zni tahrirlash",
    pronunciation: editor?.type === "pronunciation" && editor.id ? "Talaffuzni tahrirlash" : "Yangi talaffuz",
    meaning: editor?.type === "meaning" && editor.id ? "Ma'noni tahrirlash" : "Yangi ma'no",
    example: "Misolni tahrirlash",
    relation: "Bog'liq so'z qo'shish",
  }

  return <div className="flex flex-col gap-[20px]">
    <div className="flex items-center justify-between gap-[16px]">
      <Link to={"/admin/words" + query} className="flex w-fit items-center gap-[8px] rounded-[10px] py-[4px] pr-[10px] text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">
        <img src="/icons/word/arrow-left.svg" alt="" className="size-[14px]" />
        So'zlar ro'yxati
      </Link>
      <div className="flex items-center gap-[10px]">
        <Pill tone="accent">Tahrirlash rejimi · {dictionary.title}</Pill>
        <Link to={"/words/" + word.id + query} className="flex items-center gap-[6px] rounded-[10px] px-[10px] py-[6px] text-[13px] font-medium text-[#636361] hover:bg-[#F5F7F7] hover:text-[#1F201D]">
          <img src="/icons/games/eye.svg" alt="" className="size-[15px]" />
          Foydalanuvchi ko'rinishi
        </Link>
      </div>
    </div>

    <div className="flex items-end justify-between gap-[24px]">
      <div className="flex min-w-0 flex-col gap-[12px]">
        <div className="flex items-end gap-[14px]">
          <h1 className="break-words font-['Instrument_Serif'] text-[72px] leading-none tracking-[-0.02em]">{word.value}</h1>
          {word.normalized_value !== word.value && <p className="pb-[10px] text-[14px] text-[#8C8C88]">{word.normalized_value}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-[8px]">
          {pronunciations.map((pronunciation) => <div key={pronunciation.id} className={"group flex items-center gap-[8px] rounded-full bg-[#F5F7F7] py-[5px] pr-[6px] " + (pronunciation.audio ? "pl-[6px]" : "min-h-[34px] pl-[12px]")}>
            {pronunciation.audio && <button
              type="button"
              onClick={() => playAudio(pronunciation.audio as string)}
              aria-label="Eshitish"
              className="flex size-[24px] cursor-pointer items-center justify-center rounded-full bg-[#1F201D] transition-transform duration-200 hover:scale-110"
            >
              <img src="/icons/volume.svg" alt="" className="size-[13px]" />
            </button>}
            <p className="text-[11px] font-semibold text-[#8C8C88]">{categories.find((category) => category.id === pronunciation.category_id)?.title}</p>
            <p className="text-[14px] font-medium">{pronunciation.value}</p>
            {!pronunciation.audio && <Pill tone="warning" small>audio yo'q</Pill>}
            <button type="button" onClick={() => openPronunciation(pronunciation)} disabled={!hasPermission("pronunciations:update")} aria-label="Talaffuzni tahrirlash" className="flex size-[24px] cursor-pointer items-center justify-center rounded-full hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">
              <img src="/icons/admin/pencil.svg" alt="" className="size-[13px]" />
            </button>
            <button type="button" onClick={() => setDeleting({url: "/pronunciations/" + pronunciation.id, name: pronunciation.value})} disabled={!hasPermission("pronunciations:delete")} aria-label="Talaffuzni o'chirish" className="flex size-[24px] cursor-pointer items-center justify-center rounded-full hover:bg-[#FDECEA] disabled:cursor-not-allowed disabled:opacity-40">
              <img src="/icons/admin/trash.svg" alt="" className="size-[13px]" />
            </button>
          </div>)}
          <button type="button" onClick={() => openPronunciation(null)} disabled={!hasPermission("pronunciations:create")} className="flex min-h-[34px] cursor-pointer items-center gap-[6px] rounded-full border border-dashed border-[#D9D9D6] px-[12px] text-[13px] font-medium text-[#636361] hover:border-[#1B6E66] hover:text-[#1B6E66] disabled:cursor-not-allowed disabled:opacity-40">
            <img src="/icons/admin/plus-dark.svg" alt="" className="size-[14px]" />
            Talaffuz
          </button>
          {partOfSpeech && <Chip className="bg-[#F5F7F7] text-[#636361]">{partOfSpeech.title}</Chip>}
          {levels.map((level) => <Chip key={level} className="bg-[#E3F0EE] uppercase text-[#1B6E66]">{level}</Chip>)}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-[8px]">
        <button type="button" onClick={openWord} disabled={!hasPermission("words:update")} className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-40">
          <img src="/icons/admin/pencil.svg" alt="" className="size-[16px]" />
          Tahrirlash
        </button>
        <button type="button" onClick={() => setDeletingWord(true)} disabled={!hasPermission("words:delete")} aria-label="So'zni o'chirish" className="flex size-[44px] items-center justify-center rounded-[12px] border border-[#D9D9D6] bg-white hover:bg-[#FDECEA] disabled:cursor-not-allowed disabled:opacity-40">
          <img src="/icons/admin/trash.svg" alt="" className="size-[16px]" />
        </button>
        <button type="button" onClick={() => openMeaning(null)} disabled={!hasPermission("meanings:create")} className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:opacity-40">
          <img src="/icons/admin/plus.svg" alt="" className="size-[16px]" />
          Ma'no qo'shish
        </button>
      </div>
    </div>

    {!editor && !deleting && !isDeletingWord && <ErrorBox error={error} />}

    <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-[12px]">
      <p className="flex items-center gap-[6px] text-[14px] font-semibold">
        Ma'nolar
        <span className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium text-[#1B6E66]">{meanings.length}</span>
      </p>
      <p className="text-[13px] text-[#636361]">{totalExamples} ta misol · {pronunciations.length} ta talaffuz</p>
    </div>

    <div className="flex items-start gap-[20px]">
      <div className="flex min-w-0 flex-1 flex-col gap-[16px]">
        {meanings.map((meaning, i) => {
          const relations = relationsOf(meaning.id)
          return <div key={meaning.id} className="flex animate-[fade-up_220ms_ease-out] flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
            <div className="flex items-center gap-[12px]">
              <p className="font-['Instrument_Serif'] text-[44px] leading-none text-[#8C8C88]">{i + 1}</p>
              <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <p className="font-['Instrument_Serif'] text-[32px] leading-[1.2] tracking-[-0.01em]">{meaning.short_value || meaning.value}</p>
                <p className="text-[12px] text-[#8C8C88]">{partOfSpeech?.title}</p>
              </div>
              {meaning.cefr_level ? <Chip className="bg-[#E3F0EE] uppercase text-[#1B6E66]">{meaning.cefr_level}</Chip> : <Pill tone="warning" small>CEFR yo'q</Pill>}
              <IconButton icon="/icons/admin/pencil.svg" label="Ma'noni tahrirlash" onClick={() => openMeaning(meaning)} disabled={!hasPermission("meanings:update")} />
              <IconButton
                icon="/icons/admin/trash.svg"
                label="Ma'noni o'chirish"
                danger
                disabled={!hasPermission("meanings:delete")}
                onClick={() => setDeleting({
                  url: "/meanings/" + meaning.id,
                  name: meaning.short_value || meaning.value,
                  warnings: examples[i].length ? ["Avval bu ma'noning " + examples[i].length + " ta misolini o'chiring"] : undefined,
                })}
              />
            </div>

            {meaning.short_value && <p className="text-[15px] leading-[1.5]">{meaning.value}</p>}

            {meaning.notes && <div className="flex items-center gap-[10px]">
              <img src="/icons/info.svg" alt="" className="size-[18px]" />
              <p className="text-[13px] text-[#636361]">{meaning.notes}</p>
            </div>}

            <div className="flex flex-col gap-[8px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Misollar</p>
              {examples[i].map((example) => <div key={example.id} className="flex items-center gap-[12px] rounded-[14px] bg-white py-[8px] pl-[16px] pr-[8px]">
                <p className="flex-1 font-['Instrument_Serif'] text-[20px] italic">{example.value}</p>
                {example.usage && <Chip className="bg-[#F5F7F7] text-[#8C8C88]">{example.usage}</Chip>}
                <IconButton icon="/icons/admin/pencil.svg" label="Misolni tahrirlash" onClick={() => openExample(meaning.id, example)} disabled={!hasPermission("examples:update")} />
                <IconButton icon="/icons/admin/trash.svg" label="Misolni o'chirish" danger onClick={() => setDeleting({url: "/examples/" + example.id, name: example.value})} disabled={!hasPermission("examples:delete")} />
              </div>)}

              {draftMeaningId === meaning.id ? <form onSubmit={(e) => saveDraft(e, meaning.id)} className="flex flex-col gap-[10px] rounded-[14px] border border-[#1B6E66] bg-white p-[12px]">
                <div className="flex items-center gap-[10px]">
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setDraftMeaningId(null)}
                    placeholder={"«" + word.value + "» ishtirokida gap yozing"}
                    className="min-w-0 flex-1 px-[4px] font-['Instrument_Serif'] text-[19px] italic outline-none placeholder:text-[#8C8C88]"
                  />
                  <select value={draftUsage} onChange={(e) => setDraftUsage(e.target.value)} aria-label="Qo'llanishi" className="cursor-pointer rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] text-[#636361] outline-none">
                    {USAGES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
                <div className="flex justify-end gap-[8px]">
                  <button type="button" onClick={() => setDraftMeaningId(null)} className="rounded-[10px] border border-[#D9D9D6] bg-white px-[14px] py-[8px] text-[13px] font-medium hover:bg-[#F5F7F7]">Bekor</button>
                  <button type="submit" disabled={isPending || !draft.trim()} className="flex items-center gap-[6px] rounded-[10px] bg-[#1B6E66] px-[14px] py-[8px] text-[13px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:opacity-60">
                    <img src="/icons/admin/check-white.svg" alt="" className="size-[14px]" />
                    {isPending ? "Saqlanmoqda..." : "Saqlash"}
                  </button>
                </div>
              </form> : <button type="button" onClick={() => openDraft(meaning.id)} disabled={!hasPermission("examples:create")} className="flex w-fit cursor-pointer items-center gap-[6px] rounded-[12px] border border-dashed border-[#D9D9D6] bg-white px-[14px] py-[9px] text-[13px] font-medium text-[#636361] hover:border-[#1B6E66] hover:text-[#1B6E66] disabled:cursor-not-allowed disabled:opacity-40">
                <img src="/icons/admin/plus-dark.svg" alt="" className="size-[14px]" />
                Misol qo'shish
              </button>}
            </div>

            <div className="flex flex-col gap-[8px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Tesaurus</p>
              <div className="flex flex-wrap items-center gap-[6px]">
                {relations.map((relation) => <div key={relation.id} className="flex items-center gap-[6px] rounded-full bg-white py-[3px] pl-[10px] pr-[4px] text-[12px] font-medium">
                  {relation.word.value}
                  <span className="text-[#8C8C88]">{RELATION_TYPES.find((item) => item.type === relation.type)?.title ?? relation.type}</span>
                  <button type="button" onClick={() => setDeleting({url: "/meaning-relations/" + relation.id, name: relation.word.value})} disabled={!hasPermission("meaning-relations:delete")} aria-label="Bog'lanishni o'chirish" className="flex size-[20px] cursor-pointer items-center justify-center rounded-full hover:bg-[#FDECEA] disabled:cursor-not-allowed disabled:opacity-40">
                    <img src="/icons/admin/x.svg" alt="" className="size-[11px]" />
                  </button>
                </div>)}
                <button type="button" onClick={() => openRelation(meaning.id)} disabled={!hasPermission("meaning-relations:create")} className="flex cursor-pointer items-center gap-[4px] rounded-full border border-dashed border-[#D9D9D6] bg-white px-[10px] py-[4px] text-[12px] font-medium text-[#636361] hover:border-[#1B6E66] hover:text-[#1B6E66] disabled:cursor-not-allowed disabled:opacity-40">
                  <img src="/icons/admin/plus-dark.svg" alt="" className="size-[12px]" />
                  Bog'liq so'z
                </button>
              </div>
            </div>
          </div>
        })}

        {meanings.length === 0 && <div className="flex flex-col items-center gap-[12px] rounded-[22px] border border-dashed border-[#D9D9D6] px-[22px] py-[40px] text-center">
          <p className="font-['Instrument_Serif'] text-[28px] leading-[1.2]">Hali ma'no qo'shilmagan</p>
          <p className="max-w-[360px] text-[14px] text-[#636361]">So'z foydalanuvchilarga to'liq ko'rinishi uchun kamida bitta ma'no va misol qo'shing.</p>
          <button type="button" onClick={() => openMeaning(null)} disabled={!hasPermission("meanings:create")} className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:opacity-40">
            <img src="/icons/admin/plus.svg" alt="" className="size-[16px]" />
            Birinchi ma'noni qo'shish
          </button>
        </div>}
      </div>

      <div className="sticky top-[24px] flex w-[320px] shrink-0 flex-col gap-[16px]">
        <div className="flex flex-col gap-[14px] rounded-[22px] px-[22px] py-[20px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FC9C2]">So'z to'liqligi</p>
          <div className="flex items-end justify-between">
            <p className="font-['Instrument_Serif'] text-[40px] leading-none">{Math.round(doneCount / checks.length * 100)}%</p>
            <p className="pb-[4px] text-[12px] text-white/70">{doneCount} / {checks.length} bajarildi</p>
          </div>
          <div className="h-[6px] overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-[#8FC9C2] transition-[width] duration-500" style={{width: doneCount / checks.length * 100 + "%"}} />
          </div>
          <div className="flex flex-col gap-[6px] pt-[4px]">
            {checks.map((check) => <div key={check.title} className="flex items-center gap-[10px] rounded-[12px] bg-white/[0.06] px-[12px] py-[9px]">
              <span className={"flex size-[20px] shrink-0 items-center justify-center rounded-full " + (check.isDone ? "bg-[#8FC9C2]" : "border border-white/30")}>
                {check.isDone && <img src="/icons/admin/check-white.svg" alt="" className="size-[11px]" />}
              </span>
              <p className={"flex-1 text-[13px] " + (check.isDone ? "text-white/60 line-through" : "font-medium")}>{check.title}</p>
              {!check.isDone && <button type="button" onClick={check.onClick} disabled={!check.canDo} className="cursor-pointer text-[12px] font-semibold text-[#8FD4CB] disabled:cursor-not-allowed disabled:opacity-40">{check.action}</button>}
            </div>)}
          </div>
        </div>

        <div className="flex flex-col gap-[10px] rounded-[22px] bg-[#F5F7F7] px-[22px] py-[20px]">
          <p className="text-[15px] font-semibold">Ma'lumot</p>
          <div className="flex items-center justify-between text-[13px]">
            <p className="text-[#636361]">Lug'at</p>
            <p className="font-medium">{dictionary.title}</p>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <p className="text-[#636361]">So'z turi</p>
            <p className="font-medium">{partOfSpeech?.title}</p>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <p className="text-[#636361]">Talaffuzlar</p>
            <p className="font-medium">{pronunciations.length}</p>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <p className="text-[#636361]">Misollar</p>
            <p className="font-medium">{totalExamples}</p>
          </div>
        </div>
      </div>
    </div>

    {editor && <Modal
      icon={editor.type === "example" || editor.type === "meaning" ? "/icons/admin/book-open.svg" : "/icons/admin/languages.svg"}
      title={modalTitles[editor.type]}
      description={"«" + word.value + "» so'zi uchun ma'lumotlarni kiriting."}
      error={error}
      isPending={isPending}
      submitDisabled={isUploading}
      onClose={close}
      onSubmit={submit}
      submitText={editor.type === "relation" ? "Bog'lash" : "Saqlash"}
    >
      {editor.type === "word" && <>
        <Field label="So'z" value={form.value} onChange={(value) => change("value", value)} placeholder="light" required maxLength={128} />
        <Field label="Normallashgan shakli" value={form.normalized_value} onChange={(value) => change("normalized_value", value)} placeholder="Bo'sh qolsa, kichik harflarda avtomatik olinadi" maxLength={128} />
        <Select label="So'z turi" value={form.part_of_speech_id} onChange={(value) => change("part_of_speech_id", value)} required>
          {partsOfSpeech.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </Select>
      </>}

      {editor.type === "pronunciation" && <>
        <div className="flex flex-col gap-[8px]">
          <p className="text-[13px] font-medium">Talaffuz turi</p>
          <Presets items={categories.map((item) => ({title: item.title, isActive: form.category_id === String(item.id), onClick: () => change("category_id", String(item.id))}))} />
          {categories.length === 0 && <p className="text-[12px] text-[#92400E]">Bu til uchun talaffuz turi yo'q. Avval "Talaffuz turlari" bo'limida qo'shing.</p>}
        </div>
        <Field label="Transkripsiya" value={form.value} onChange={(value) => change("value", value)} placeholder="/laɪt/" required maxLength={128} />
        <AudioField value={form.audio} onChange={(value) => change("audio", value)} onBusyChange={setIsUploading} />
      </>}

      {editor.type === "meaning" && <>
        <Field label="Qisqa ma'no" value={form.short_value} onChange={(value) => change("short_value", value)} placeholder="yorug'lik" maxLength={128} />
        <TextArea label="To'liq ma'no" value={form.value} onChange={(value) => change("value", value)} placeholder="Narsalarni ko'rish imkonini beruvchi tabiiy nur" required />
        <div className="flex flex-col gap-[8px]">
          <p className="text-[13px] font-medium">CEFR darajasi</p>
          <Presets items={[{title: "yo'q", isActive: !form.cefr_level, onClick: () => change("cefr_level", "")}, ...CEFR_LEVELS.map((level) => ({title: level.toUpperCase(), isActive: form.cefr_level === level, onClick: () => change("cefr_level", level)}))]} />
        </div>
        <TextArea label="Izoh (ixtiyoriy)" value={form.notes} onChange={(value) => change("notes", value)} placeholder="Ko'pincha rasmiy matnlarda ishlatiladi" />
        <Field label="Tartib raqami" type="number" value={form.position} onChange={(value) => change("position", value)} />
      </>}

      {editor.type === "example" && <>
        <TextArea label="Misol" value={form.value} onChange={(value) => change("value", value)} placeholder="Turn on the light, please." required />
        <Presets items={USAGES.map((usage) => ({title: usage, isActive: form.usage === usage, onClick: () => change("usage", usage)}))} />
        <Field label="Qo'llanishi" value={form.usage} onChange={(value) => change("usage", value)} placeholder="umumiy" required />
      </>}

      {editor.type === "relation" && <>
        <div className="flex flex-col gap-[8px]">
          <p className="text-[13px] font-medium">Bog'lanish turi</p>
          <Presets items={RELATION_TYPES.map((item) => ({title: item.title, isActive: form.type === item.type, onClick: () => change("type", item.type)}))} />
        </div>
        <Select label="So'z" value={form.related_word_id} onChange={(value) => change("related_word_id", value)} required>
          <option value="">Tanlang</option>
          {words.filter((item) => item.id !== word.id).map((item) => <option key={item.id} value={item.id}>{item.value}</option>)}
        </Select>
      </>}
    </Modal>}

    {deleting && <ConfirmDelete
      name={deleting.name}
      warnings={deleting.warnings}
      error={error}
      isPending={isPending}
      onClose={() => {
        setError("")
        setDeleting(null)
      }}
      onConfirm={confirmDelete}
    />}

    {isDeletingWord && <ConfirmDelete
      name={word.value}
      warnings={meanings.length || pronunciations.length ? ["Avval " + meanings.length + " ta ma'no va " + pronunciations.length + " ta talaffuzni o'chiring"] : undefined}
      error={error}
      isPending={isWordDeleting}
      onClose={() => {
        setError("")
        setDeletingWord(false)
      }}
      onConfirm={deleteWord}
    />}
  </div>
}
