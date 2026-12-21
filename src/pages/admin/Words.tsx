import {type SyntheticEvent,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate,useRevalidator,useSearchParams} from "react-router"
import {getErrorMessage,hasPermission,pickDictionary,request} from "../../common/request.ts"
import {type IDictionary,type IPartOfSpeech,type IWord} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,Presets,RowActions,SearchInput,Select,Table,TableRow,TitleCell,Toolbar} from "../../common/fields.tsx"

export async function adminWordsLoader({request: req}: LoaderFunctionArgs) {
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

const emptyForm = {value: "", normalized_value: "", part_of_speech_id: ""}

export default function Words() {
  const {dictionary, words, partsOfSpeech} = useLoaderData<typeof adminWordsLoader>()
  const {dictionaries, meanings, pronunciations, error, setError, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [search, setSearch] = useState("")
  const [partOfSpeech, setPartOfSpeech] = useState("")
  const [isCreating, setIsCreating] = useState(false)
  const visible = words.filter((word) =>
    (!partOfSpeech || String(word.part_of_speech_id) === partOfSpeech) &&
    word.value.toLowerCase().includes(search.toLowerCase())
  )
  function edit(word: IWord) {
    openEdit(word.id, {value: word.value, normalized_value: word.normalized_value, part_of_speech_id: String(word.part_of_speech_id)})
  }

  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = {
      dictionary_id: dictionary?.id,
      part_of_speech_id: Number(form.part_of_speech_id),
      value: form.value.trim(),
      normalized_value: form.normalized_value.trim() || form.value.trim().toLowerCase(),
    }
    if (editId) {
      save("/words", body)
      return
    }

    if (isCreating) {
      return
    }

    setIsCreating(true)
    try {
      setError("")
      const created = await request<IWord>("/words", "POST", body)
      close()
      await navigate("/admin/words/" + created.id + "?dictionary=" + dictionary?.id)
      revalidator.revalidate()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsCreating(false)
    }
  }

  function changeDictionary(id: string) {
    setPartOfSpeech("")
    setSearchParams({dictionary: id})
  }

  if (!dictionary) {
    return <p className="text-[14px] text-[#636361]">Avval "Lug'atlar" bo'limida lug'at yarating.</p>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="So'z bo'yicha qidirish" />}>
      <FilterSelect label="Lug'at" value={String(dictionary.id)} onChange={changeDictionary} options={dictionaries.map((item) => ({value: String(item.id), title: item.title}))} />
      <FilterSelect label="Turi" value={partOfSpeech} onChange={setPartOfSpeech} options={[{value: "", title: "Barchasi"}, ...partsOfSpeech.map((item) => ({value: String(item.id), title: item.title}))]} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["So'z", "w-[260px]"], ["So'z turi", "w-[150px]"], ["Ma'nolar", "w-[90px]"], ["Talaffuz", "w-[90px]"]]} count={visible.length}>
      {visible.map((word) => {
        const meaningCount = meanings.filter((meaning) => meaning.word_id === word.id).length
        const pronunciationCount = pronunciations.filter((pronunciation) => pronunciation.word_id === word.id).length
        return <TableRow key={word.id}>
          <TitleCell width="w-[260px]" title={<Link to={"/admin/words/" + word.id + "?dictionary=" + dictionary.id} className="hover:text-[#1B6E66] hover:underline">{word.value}</Link>} subtitle={word.normalized_value} />
          <Cell width="w-[150px]"><Pill>{partsOfSpeech.find((item) => item.id === word.part_of_speech_id)?.title}</Pill></Cell>
          <Cell width="w-[90px]">{meaningCount ? <p className="text-[14px] font-semibold">{meaningCount}</p> : <Pill tone="warning" small>yo'q</Pill>}</Cell>
          <Cell width="w-[90px]"><p className="text-[14px] font-semibold">{pronunciationCount}</p></Cell>
          <RowActions onEdit={() => edit(word)} canEdit={hasPermission("words:update")} items={[
            {title: "So'z sahifasi", description: "Hammasini bitta sahifada tahrirlash", onClick: () => navigate("/admin/words/" + word.id + "?dictionary=" + dictionary.id)},
            {title: "Ma'nolarni ko'rish", description: meaningCount + " ta ma'no", onClick: () => navigate("/admin/meanings?dictionary=" + dictionary.id + "&word=" + word.id)},
            {title: "Talaffuzlarni ko'rish", description: pronunciationCount + " ta talaffuz", onClick: () => navigate("/admin/pronunciations?dictionary=" + dictionary.id + "&word=" + word.id)},
            {
              title: "O'chirish",
              description: hasPermission("words:delete") ? "Avval ma'no va talaffuzlarini o'chiring" : "words:delete ruxsati kerak",
              onClick: () => openDelete(word.id),
              danger: true,
              disabled: !hasPermission("words:delete"),
            },
          ]} />
        </TableRow>
      })}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/languages.svg"
      title={editId ? "So'zni tahrirlash" : "Yangi so'z"}
      description={"«" + dictionary.title + "» lug'atiga so'z " + (editId ? "ma'lumotlarini o'zgartiring." : "qo'shing. Keyin uning sahifasida ma'no, misol va talaffuz qo'shasiz.")}
      error={error}
      isPending={isPending || isCreating}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "So'zni qo'shish"}
      isSide={editId !== null}
    >
      <Field label="So'z" value={form.value} onChange={(value) => setForm({...form, value})} placeholder="light" required maxLength={128} />
      <Field label="Normallashgan shakli" value={form.normalized_value} onChange={(normalized_value) => setForm({...form, normalized_value})} placeholder="Bo'sh qolsa, kichik harflarda avtomatik olinadi" maxLength={128} />
      <Presets items={partsOfSpeech.slice(0, 5).map((item) => ({
        title: item.title,
        isActive: form.part_of_speech_id === String(item.id),
        onClick: () => setForm({...form, part_of_speech_id: String(item.id)}),
      }))} />
      <Select label="So'z turi" value={form.part_of_speech_id} onChange={(part_of_speech_id) => setForm({...form, part_of_speech_id})} required>
        <option value="">Tanlang</option>
        {partsOfSpeech.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </Select>
    </Modal>}

    {deleteId && <ConfirmDelete
      name={words.find((word) => word.id === deleteId)?.value ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/words")}
    />}
  </div>
}
