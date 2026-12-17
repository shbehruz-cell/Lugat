import {type SyntheticEvent,useState} from "react"
import {type LoaderFunctionArgs,useLoaderData,useSearchParams} from "react-router"
import {hasPermission,request} from "../../common/request.ts"
import {type ILanguage,type IPronunciationCategory} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {nullable,optionalNumber,pickById} from "../../common/utils.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,Presets,RowActions,SearchInput,Table,TableRow,TextArea,TitleCell,Toolbar} from "../../common/fields.tsx"

export async function pronunciationCategoriesLoader({request: req}: LoaderFunctionArgs) {
  const languages = await request<ILanguage[]>("/languages")
  const language = pickById(languages, new URL(req.url).searchParams.get("language"))
  const categories = language ? await request<IPronunciationCategory[]>("/pronunciation-categories?language_id=" + language.id) : []
  return {language, categories}
}

const PRESETS = ["UK", "US", "AU"]
const emptyForm = {title: "", description: "", position: ""}

export default function PronunciationCategories() {
  const {language, categories} = useLoaderData<typeof pronunciationCategoriesLoader>()
  const {languages, pronunciations, error, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const visible = categories.filter((category) => category.title.toLowerCase().includes(search.toLowerCase()))
  function edit(category: IPronunciationCategory) {
    openEdit(category.id, {title: category.title, description: category.description ?? "", position: String(category.position)})
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/pronunciation-categories", {
      language_id: language?.id,
      title: form.title,
      description: nullable(form.description),
      position: optionalNumber(form.position),
    })
  }

  if (!language) {
    return <p className="text-[14px] text-[#636361]">Avval "Tillar" bo'limida til qo'shing.</p>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Tur nomi bo'yicha qidirish" />}>
      <FilterSelect label="Til" value={String(language.id)} onChange={(id) => setSearchParams({language: id})} options={languages.map((item) => ({value: String(item.id), title: item.title}))} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["Talaffuz turi", "w-[300px]"], ["Talaffuzlar", "w-[110px]"], ["Tartib", "w-[80px]"]]} count={visible.length}>
      {visible.map((category) => <TableRow key={category.id}>
        <TitleCell width="w-[300px]" icon="/icons/admin/languages.svg" title={category.title} subtitle={category.description || language.title} />
        <Cell width="w-[110px]"><p className="text-[14px] font-semibold">{pronunciations.filter((item) => item.category_id === category.id).length}</p></Cell>
        <Cell width="w-[80px]"><Pill>{category.position}</Pill></Cell>
        <RowActions onEdit={() => edit(category)} canEdit={hasPermission("pronunciation-categories:update")} items={[
          {
            title: "O'chirish",
            description: hasPermission("pronunciation-categories:delete") ? "Ishlatilmayotgan turni o'chiradi" : "pronunciation-categories:delete ruxsati kerak",
            onClick: () => openDelete(category.id),
            danger: true,
            disabled: !hasPermission("pronunciation-categories:delete"),
          },
        ]} />
      </TableRow>)}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/languages.svg"
      title={editId ? "Turni tahrirlash" : "Yangi talaffuz turi"}
      description={language.title + " tili uchun talaffuz varianti (masalan, britancha yoki amerikancha)."}
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Turni qo'shish"}
      isSide={editId !== null}
    >
      <Presets items={PRESETS.map((title) => ({title, isActive: form.title === title, onClick: () => setForm({...form, title})}))} />
      <Field label="Nomi" value={form.title} onChange={(title) => setForm({...form, title})} placeholder="UK" required maxLength={128} />
      <TextArea label="Tavsif (ixtiyoriy)" value={form.description} onChange={(description) => setForm({...form, description})} placeholder="Britaniya talaffuzi" />
      <Field label="Tartib raqami" type="number" value={form.position} onChange={(position) => setForm({...form, position})} placeholder="1" />
    </Modal>}

    {deleteId && <ConfirmDelete
      name={categories.find((category) => category.id === deleteId)?.title ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/pronunciation-categories")}
    />}
  </div>
}
