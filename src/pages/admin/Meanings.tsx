import {type SyntheticEvent,useState} from "react"
import {type LoaderFunctionArgs,useLoaderData,useNavigate,useRevalidator,useSearchParams} from "react-router"
import {getErrorMessage,hasPermission,pickDictionary,request} from "../../common/request.ts"
import {type IDictionary,type IMeaning,type IWord} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {nullable,optionalNumber} from "../../common/utils.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,Presets,RowActions,SearchInput,Select,Table,TableRow,TextArea,TitleCell,Toolbar} from "../../common/fields.tsx"

export async function dictionaryWordsLoader({request: req}: LoaderFunctionArgs) {
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, new URL(req.url).searchParams.get("dictionary"))
  const words = dictionary ? await request<IWord[]>("/words?dictionary_id=" + dictionary.id) : []
  return {dictionary, words}
}

const CEFR_LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const USAGES = ["umumiy", "rasmiy", "so'zlashuv", "ilmiy"]
const emptyForm = {word_id: "", short_value: "", value: "", normalized_value: "", notes: "", cefr_level: "", position: ""}

export default function Meanings() {
  const {dictionary, words} = useLoaderData<typeof dictionaryWordsLoader>()
  const {dictionaries, meanings, examples, error, setError, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [search, setSearch] = useState("")
  const revalidator = useRevalidator()
  const [activeId, setActiveId] = useState<number | null>(null)
  const [draft, setDraft] = useState("")
  const [usage, setUsage] = useState(USAGES[0])
  const [saving, setSaving] = useState(false)
  const [solved, setSolved] = useState(0)
  const [toast, setToast] = useState<{exampleId: number,word: string,text: string} | null>(null)
  const wordId = searchParams.get("word") ?? ""
  const issue = searchParams.get("issue") ?? ""
  function exampleCount(meaning: IMeaning) {
    return examples.filter((example) => example.meaning_id === meaning.id).length
  }

  const visible = meanings.filter((meaning) =>
    words.some((word) => word.id === meaning.word_id) &&
    (!wordId || String(meaning.word_id) === wordId) &&
    (issue !== "no-examples" || exampleCount(meaning) === 0) &&
    (issue !== "no-cefr" || !meaning.cefr_level) &&
    (meaning.value + " " + (meaning.short_value ?? "")).toLowerCase().includes(search.toLowerCase())
  )
  function wordTitle(id: number) {
    return words.find((word) => word.id === id)?.value
  }

  function changeFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams)
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    if (key === "dictionary") {
      params.delete("word")
    }
    setSearchParams(params)
  }

  function edit(meaning: IMeaning) {
    openEdit(meaning.id, {
      word_id: String(meaning.word_id),
      short_value: meaning.short_value ?? "",
      value: meaning.value,
      normalized_value: meaning.normalized_value ?? "",
      notes: meaning.notes ?? "",
      cefr_level: meaning.cefr_level ?? "",
      position: String(meaning.position),
    })
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/meanings", {
      word_id: Number(form.word_id || wordId),
      short_value: nullable(form.short_value),
      value: form.value,
      normalized_value: nullable(form.normalized_value),
      notes: nullable(form.notes),
      cefr_level: form.cefr_level || null,
      position: optionalNumber(form.position),
    })
  }

  async function saveExample(meaning: IMeaning, hasNext: boolean) {
    if (!draft.trim()) {
      return
    }

    setSaving(true)
    try {
      const created = await request<{id: number}>("/examples", "POST", {meaning_id: meaning.id, value: draft.trim(), usage})
      setToast({exampleId: created.id, word: wordTitle(meaning.word_id) ?? "", text: draft.trim()})
      setSolved(solved + 1)
      setDraft("")
      setActiveId(null)
      await revalidator.revalidate()
      if (!hasNext) {
        setActiveId(0)
      }
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  async function undoExample() {
    if (!toast) {
      return
    }

    try {
      await request("/examples/" + toast.exampleId, "DELETE")
      setSolved(Math.max(0, solved - 1))
      setToast(null)
      await revalidator.revalidate()
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  if (!dictionary) {
    return <p className="text-[14px] text-[#636361]">Avval "Lug'atlar" bo'limida lug'at yarating.</p>
  }

  if (issue === "no-examples") {
    const active = visible.find((meaning) => meaning.id === activeId) ?? (activeId === 0 ? undefined : visible[0])
    const total = visible.length + solved
    return <div className="flex flex-col gap-[16px]">
      <ErrorBox error={error} />
      <div className="flex flex-col gap-[6px] self-end">
        <div className="flex w-[280px] items-center justify-between text-[12px]">
          <p className="text-[#636361]">Hal qilindi</p>
          <p className="font-semibold">{solved} / {total}</p>
        </div>
        <div className="h-[6px] w-[280px] overflow-hidden rounded-full bg-[#EDEDED]">
          <div className="h-full rounded-full bg-[#1B6E66]" style={{width: (total ? Math.round(solved / total * 100) : 0) + "%"}} />
        </div>
      </div>

      <div className="flex flex-col gap-[8px] rounded-[20px] bg-[#F5F7F7] p-[16px]">
        {visible.map((meaning) => {
          const isActive = active?.id === meaning.id
          const next = visible.find((item) => item.id !== meaning.id)
          const title = <div className="flex flex-col gap-[2px]">
            <div className="flex items-center gap-[8px]">
              <p className="text-[16px] font-semibold">{wordTitle(meaning.word_id)}</p>
              {meaning.cefr_level && <Pill tone="accent" small>{meaning.cefr_level.toUpperCase()}</Pill>}
            </div>
            <p className="text-[13px] text-[#636361]">{meaning.short_value || meaning.value}</p>
          </div>
          if (!isActive) {
            return <div key={meaning.id} className="flex items-center justify-between rounded-[14px] bg-white px-[18px] py-[14px]">
              {title}
              <div className="flex items-center gap-[10px]">
                <button type="button" onClick={() => {
                  setDraft("")
                  setActiveId(meaning.id)
                }} className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7]">
                  <img src="/icons/admin/plus-dark.svg" alt="" className="size-[16px]" />
                  Misol qo'shish
                </button>
                <button type="button" onClick={() => navigate("/admin/examples?dictionary=" + dictionary.id + "&meaning=" + meaning.id)} className="flex size-[38px] items-center justify-center rounded-full bg-[#F5F7F7] hover:bg-[#EDEDED]">
                  <img src="/icons/admin/arrow-right-dark.svg" alt="Misollarni ko'rish" className="size-[16px]" />
                </button>
              </div>
            </div>
          }

          return <form
            key={meaning.id}
            onSubmit={(e) => {
              e.preventDefault()
              saveExample(meaning, Boolean(next))
            }}
            className="flex flex-col gap-[12px] rounded-[14px] border border-[#1B6E66] bg-white px-[18px] py-[14px]"
          >
            {title}
            <div className="flex items-center gap-[10px] rounded-[12px] border border-[#1B6E66] px-[14px] py-[10px]">
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Bu so'z ishtirokida gap yozing"
                className="min-w-0 flex-1 font-['Instrument_Serif'] text-[18px] italic outline-none placeholder:text-[#8C8C88]"
              />
              <select value={usage} onChange={(e) => setUsage(e.target.value)} className="cursor-pointer rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] text-[#636361] outline-none">
                {USAGES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-[10px]">
              <button type="button" onClick={() => {
                setDraft("")
                setActiveId(next ? next.id : 0)
              }} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7]">Bekor</button>
              <button type="submit" disabled={saving || !draft.trim() || !hasPermission("examples:create")} className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[11px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:opacity-60">
                <img src="/icons/admin/arrow-right.svg" alt="" className="size-[16px]" />
                {next ? "Saqlash va keyingisi" : "Saqlash"}
              </button>
            </div>
          </form>
        })}
        {visible.length === 0 && <p className="py-[28px] text-center text-[14px] text-[#636361]">Misoli yo'q ma'no qolmadi</p>}
      </div>

      {toast && <div className="fixed bottom-[24px] right-[24px] z-50 flex items-center gap-[14px] rounded-[14px] bg-[#1F201D] py-[14px] pl-[16px] pr-[18px] text-white shadow-[0_12px_24px_-4px_rgba(15,26,36,0.3)]">
        <img src="/icons/admin/check-circle.svg" alt="" className="size-[18px]" />
        <div className="flex flex-col gap-[2px]">
          <p className="text-[14px] font-semibold">Misol saqlandi</p>
          <p className="max-w-[260px] truncate text-[11px] text-[#D9D9D6]">«{toast.word}» · {solved} / {total} hal qilindi</p>
        </div>
        <button type="button" onClick={undoExample} className="text-[13px] font-semibold text-[#8FD4CB]">Bekor qilish</button>
      </div>}
    </div>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Ma'no bo'yicha qidirish" />}>
      <FilterSelect label="Lug'at" value={String(dictionary.id)} onChange={(value) => changeFilter("dictionary", value)} options={dictionaries.map((item) => ({value: String(item.id), title: item.title}))} />
      <FilterSelect label="So'z" value={wordId} onChange={(value) => changeFilter("word", value)} options={[{value: "", title: "Barchasi"}, ...words.map((word) => ({value: String(word.id), title: word.value}))]} />
      <FilterSelect label="Holat" value={issue} onChange={(value) => changeFilter("issue", value)} options={[{value: "", title: "Barchasi"}, {value: "no-examples", title: "Misoli yo'q"}, {value: "no-cefr", title: "CEFR yo'q"}]} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["Ma'no", "w-[300px]"], ["So'z", "w-[130px]"], ["CEFR", "w-[80px]"], ["Misollar", "w-[80px]"], ["Tartib", "w-[60px]"]]} count={visible.length}>
      {visible.map((meaning) => {
        const count = exampleCount(meaning)
        return <TableRow key={meaning.id}>
          <TitleCell width="w-[300px]" title={meaning.short_value || meaning.value} subtitle={meaning.short_value ? meaning.value : meaning.notes} />
          <Cell width="w-[130px]"><Pill>{wordTitle(meaning.word_id)}</Pill></Cell>
          <Cell width="w-[80px]">{meaning.cefr_level ? <Pill tone="accent">{meaning.cefr_level.toUpperCase()}</Pill> : <Pill tone="warning" small>yo'q</Pill>}</Cell>
          <Cell width="w-[80px]">{count ? <p className="text-[14px] font-semibold">{count}</p> : <Pill tone="warning" small>0</Pill>}</Cell>
          <Cell width="w-[60px]"><p className="text-[13px] text-[#636361]">{meaning.position}</p></Cell>
          <RowActions onEdit={() => edit(meaning)} canEdit={hasPermission("meanings:update")} items={[
            {title: "Misollarni ko'rish", description: count + " ta misol", onClick: () => navigate("/admin/examples?dictionary=" + dictionary.id + "&meaning=" + meaning.id)},
            {
              title: "O'chirish",
              description: hasPermission("meanings:delete") ? "Avval misollarini o'chiring" : "meanings:delete ruxsati kerak",
              onClick: () => openDelete(meaning.id),
              danger: true,
              disabled: !hasPermission("meanings:delete"),
            },
          ]} />
        </TableRow>
      })}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/list.svg"
      title={editId ? "Ma'noni tahrirlash" : "Yangi ma'no"}
      description="Qisqa ma'no ro'yxatlarda, to'liq ma'no so'z sahifasida ko'rinadi."
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Ma'noni qo'shish"}
      isSide={editId !== null}
    >
      <Select label="So'z" value={form.word_id || wordId} onChange={(word_id) => setForm({...form, word_id})} required>
        <option value="">Tanlang</option>
        {words.map((word) => <option key={word.id} value={word.id}>{word.value}</option>)}
      </Select>
      <Field label="Qisqa ma'nosi" value={form.short_value} onChange={(short_value) => setForm({...form, short_value})} placeholder="yorug'lik" maxLength={128} />
      <TextArea label="To'liq ma'nosi" value={form.value} onChange={(value) => setForm({...form, value})} placeholder="Narsalarni ko'rish imkonini beruvchi tabiiy energiya" required />
      <Field label="Normallashgan shakli (ixtiyoriy)" value={form.normalized_value} onChange={(normalized_value) => setForm({...form, normalized_value})} />
      <TextArea label="Izoh (ixtiyoriy)" value={form.notes} onChange={(notes) => setForm({...form, notes})} placeholder="Masalan: ko'pincha ko'plikda ishlatiladi" />
      <div className="flex flex-col gap-[8px]">
        <p className="text-[13px] font-medium">CEFR darajasi</p>
        <Presets items={["", ...CEFR_LEVELS].map((level) => ({
          title: level ? level.toUpperCase() : "Yo'q",
          isActive: form.cefr_level === level,
          onClick: () => setForm({...form, cefr_level: level}),
        }))} />
      </div>
      <Field label="Tartib raqami" type="number" value={form.position} onChange={(position) => setForm({...form, position})} placeholder="1" />
    </Modal>}

    {deleteId && <ConfirmDelete
      name={meanings.find((meaning) => meaning.id === deleteId)?.value ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/meanings")}
    />}
  </div>
}
