import {type SyntheticEvent,useState} from "react"
import {type LoaderFunctionArgs,useLoaderData,useSearchParams} from "react-router"
import {hasPermission,pickDictionary,request} from "../../common/request.ts"
import {type IDictionary,type IPronunciation,type IPronunciationCategory,type IWord} from "../../common/types.ts"
import AudioField from "../../common/AudioField.tsx"
import {useCrud} from "../../common/useSend.ts"
import {nullable} from "../../common/utils.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,Presets,RowActions,SearchInput,Select,Table,TableRow,TitleCell,Toolbar} from "../../common/fields.tsx"

export async function adminPronunciationsLoader({request: req}: LoaderFunctionArgs) {
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, new URL(req.url).searchParams.get("dictionary"))
  if (!dictionary) {
    return {dictionary: null, words: [] as IWord[], categories: [] as IPronunciationCategory[]}
  }

  const [words, categories] = await Promise.all([
    request<IWord[]>("/words?dictionary_id=" + dictionary.id),
    request<IPronunciationCategory[]>("/pronunciation-categories?language_id=" + dictionary.source_language_id),
  ])
  return {dictionary, words, categories}
}

const emptyForm = {word_id: "", category_id: "", value: "", audio: ""}

export default function Pronunciations() {
  const {dictionary, words, categories} = useLoaderData<typeof adminPronunciationsLoader>()
  const {dictionaries, pronunciations, error, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending, setError} = useCrud(emptyForm)
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const wordId = searchParams.get("word") ?? ""
  const categoryId = searchParams.get("category") ?? ""
  const issue = searchParams.get("issue") ?? ""
  const visible = pronunciations.filter((pronunciation) =>
    words.some((word) => word.id === pronunciation.word_id) &&
    (!wordId || String(pronunciation.word_id) === wordId) &&
    (!categoryId || String(pronunciation.category_id) === categoryId) &&
    (!issue || (issue === "no-audio") === !pronunciation.audio) &&
    (pronunciation.value + " " + wordTitle(pronunciation.word_id)).toLowerCase().includes(search.toLowerCase())
  )
  function wordTitle(id: number) {
    return words.find((word) => word.id === id)?.value ?? ""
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
      params.delete("category")
    }
    setSearchParams(params)
  }

  function edit(pronunciation: IPronunciation) {
    openEdit(pronunciation.id, {
      word_id: String(pronunciation.word_id),
      category_id: String(pronunciation.category_id),
      value: pronunciation.value,
      audio: pronunciation.audio ?? "",
    })
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!form.category_id) {
      setError("Talaffuz turini tanlang")
      return
    }

    save("/pronunciations", {
      word_id: Number(form.word_id || wordId),
      category_id: Number(form.category_id),
      value: form.value,
      audio: nullable(form.audio),
    })
  }

  if (!dictionary) {
    return <p className="text-[14px] text-[#636361]">Avval "Lug'atlar" bo'limida lug'at yarating.</p>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Talaffuz yoki so'z bo'yicha qidirish" />}>
      <FilterSelect label="Lug'at" value={String(dictionary.id)} onChange={(value) => changeFilter("dictionary", value)} options={dictionaries.map((item) => ({value: String(item.id), title: item.title}))} />
      <FilterSelect label="Turi" value={categoryId} onChange={(value) => changeFilter("category", value)} options={[{value: "", title: "Barchasi"}, ...categories.map((item) => ({value: String(item.id), title: item.title}))]} />
      <FilterSelect label="Audio" value={issue} onChange={(value) => changeFilter("issue", value)} options={[{value: "", title: "Barchasi"}, {value: "has-audio", title: "Bor"}, {value: "no-audio", title: "Yo'q"}]} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["Talaffuz", "w-[220px]"], ["So'z", "w-[140px]"], ["Turi", "w-[110px]"], ["Audio", "w-[150px]"]]} count={visible.length}>
      {visible.map((pronunciation) => <TableRow key={pronunciation.id}>
        <TitleCell width="w-[220px]" title={pronunciation.value} />
        <Cell width="w-[140px]"><Pill>{wordTitle(pronunciation.word_id)}</Pill></Cell>
        <Cell width="w-[110px]"><Pill tone="accent">{categories.find((item) => item.id === pronunciation.category_id)?.title}</Pill></Cell>
        <Cell width="w-[150px]">
          {pronunciation.audio
            ? <button type="button" onClick={() => new Audio(pronunciation.audio as string).play()} className="flex items-center gap-[8px] text-[13px] font-medium">
              <span className="flex size-[30px] items-center justify-center rounded-full bg-[#1F201D]">
                <img src="/icons/volume.svg" alt="" className="size-[14px]" />
              </span>
              Eshitish
            </button>
            : <Pill tone="warning" small>Audio yo'q</Pill>}
        </Cell>
        <RowActions onEdit={() => edit(pronunciation)} canEdit={hasPermission("pronunciations:update")} items={[
          {
            title: "O'chirish",
            description: hasPermission("pronunciations:delete") ? "Talaffuzni butunlay o'chiradi" : "pronunciations:delete ruxsati kerak",
            onClick: () => openDelete(pronunciation.id),
            danger: true,
            disabled: !hasPermission("pronunciations:delete"),
          },
        ]} />
      </TableRow>)}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/languages.svg"
      title={editId ? "Talaffuzni tahrirlash" : "Yangi talaffuz"}
      description="Transkripsiya kiriting va xohlasangiz audio fayl yuklang."
      error={error}
      isPending={isPending}
      submitDisabled={isUploading}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Talaffuzni qo'shish"}
      isSide={editId !== null}
    >
      <Select label="So'z" value={form.word_id || wordId} onChange={(word_id) => setForm({...form, word_id})} required>
        <option value="">Tanlang</option>
        {words.map((word) => <option key={word.id} value={word.id}>{word.value}</option>)}
      </Select>
      <div className="flex flex-col gap-[8px]">
        <p className="text-[13px] font-medium">Talaffuz turi</p>
        <Presets items={categories.map((item) => ({title: item.title, isActive: form.category_id === String(item.id), onClick: () => setForm({...form, category_id: String(item.id)})}))} />
        {categories.length === 0 && <p className="text-[12px] text-[#92400E]">Bu til uchun talaffuz turi yo'q. Avval "Talaffuz turlari" bo'limida qo'shing.</p>}
      </div>
      <Field label="Transkripsiya" value={form.value} onChange={(value) => setForm({...form, value})} placeholder="/laɪt/" required maxLength={128} />
      <AudioField value={form.audio} onChange={(audio) => setForm({...form, audio})} onBusyChange={setIsUploading} />
    </Modal>}

    {deleteId && <ConfirmDelete
      name={pronunciations.find((pronunciation) => pronunciation.id === deleteId)?.value ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/pronunciations")}
    />}
  </div>
}
