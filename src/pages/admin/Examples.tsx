import {type SyntheticEvent,useState} from "react"
import {useLoaderData,useSearchParams} from "react-router"
import {hasPermission} from "../../common/request.ts"
import {type IExample} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {type dictionaryWordsLoader} from "./Meanings.tsx"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,Presets,RowActions,SearchInput,Select,Table,TableRow,TextArea,Toolbar} from "../../common/fields.tsx"

const USAGES = ["umumiy", "rasmiy", "so'zlashuv", "ilmiy"]
const emptyForm = {meaning_id: "", value: "", usage: ""}

export default function Examples() {
  const {dictionary, words} = useLoaderData<typeof dictionaryWordsLoader>()
  const {dictionaries, meanings, examples, error, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const meaningId = searchParams.get("meaning") ?? ""
  const dictionaryMeanings = meanings.filter((meaning) => words.some((word) => word.id === meaning.word_id))
  const visible = examples.filter((example) =>
    dictionaryMeanings.some((meaning) => meaning.id === example.meaning_id) &&
    (!meaningId || String(example.meaning_id) === meaningId) &&
    example.value.toLowerCase().includes(search.toLowerCase())
  )
  function meaningTitle(id: number) {
    const meaning = meanings.find((item) => item.id === id)
    return words.find((word) => word.id === meaning?.word_id)?.value + " · " + (meaning?.short_value || meaning?.value)
  }

  function changeFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams)
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    if (key === "dictionary") {
      params.delete("meaning")
    }
    setSearchParams(params)
  }

  function edit(example: IExample) {
    openEdit(example.id, {meaning_id: String(example.meaning_id), value: example.value, usage: example.usage})
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/examples", {meaning_id: Number(form.meaning_id || meaningId), value: form.value, usage: form.usage})
  }

  if (!dictionary) {
    return <p className="text-[14px] text-[#636361]">Avval "Lug'atlar" bo'limida lug'at yarating.</p>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Misol matni bo'yicha qidirish" />}>
      <FilterSelect label="Lug'at" value={String(dictionary.id)} onChange={(value) => changeFilter("dictionary", value)} options={dictionaries.map((item) => ({value: String(item.id), title: item.title}))} />
      <FilterSelect label="Ma'no" value={meaningId} onChange={(value) => changeFilter("meaning", value)} options={[{value: "", title: "Barchasi"}, ...dictionaryMeanings.map((meaning) => ({value: String(meaning.id), title: meaningTitle(meaning.id)}))]} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["Misol", "w-[380px]"], ["Ma'no", "w-[180px]"], ["Qo'llanishi", "w-[120px]"]]} count={visible.length}>
      {visible.map((example) => <TableRow key={example.id}>
        <Cell width="w-[380px]"><p className="truncate font-['Instrument_Serif'] text-[18px] italic">{example.value}</p></Cell>
        <Cell width="w-[180px]"><Pill>{meaningTitle(example.meaning_id)}</Pill></Cell>
        <Cell width="w-[120px]"><Pill tone="accent">{example.usage}</Pill></Cell>
        <RowActions onEdit={() => edit(example)} canEdit={hasPermission("examples:update")} items={[
          {
            title: "O'chirish",
            description: hasPermission("examples:delete") ? "Misolni butunlay o'chiradi" : "examples:delete ruxsati kerak",
            onClick: () => openDelete(example.id),
            danger: true,
            disabled: !hasPermission("examples:delete"),
          },
        ]} />
      </TableRow>)}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/book-open.svg"
      title={editId ? "Misolni tahrirlash" : "Yangi misol"}
      description="Misol so'zning ma'nosini gap ichida ko'rsatadi."
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Misolni qo'shish"}
      isSide={editId !== null}
    >
      <Select label="Ma'no" value={form.meaning_id || meaningId} onChange={(meaning_id) => setForm({...form, meaning_id})} required>
        <option value="">Tanlang</option>
        {dictionaryMeanings.map((meaning) => <option key={meaning.id} value={meaning.id}>{meaningTitle(meaning.id)}</option>)}
      </Select>
      <TextArea label="Misol" value={form.value} onChange={(value) => setForm({...form, value})} placeholder="Turn on the light, please." required />
      <Presets items={USAGES.map((usage) => ({title: usage, isActive: form.usage === usage, onClick: () => setForm({...form, usage})}))} />
      <Field label="Qo'llanishi" value={form.usage} onChange={(usage) => setForm({...form, usage})} placeholder="umumiy" required />
    </Modal>}

    {deleteId && <ConfirmDelete
      name={examples.find((example) => example.id === deleteId)?.value ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/examples")}
    />}
  </div>
}
