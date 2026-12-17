import {type SyntheticEvent,useState} from "react"
import {type LoaderFunctionArgs,useLoaderData,useSearchParams} from "react-router"
import {hasPermission,request} from "../../common/request.ts"
import {type ILanguage,type IPartOfSpeech,type IPropertyCategory,type IPropertyCategoryItem} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {nullable,optionalNumber,pickById} from "../../common/utils.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,RowActions,SearchInput,Select,Table,TableRow,TextArea,TitleCell,Toolbar} from "../../common/fields.tsx"

export async function partsOfSpeechLoader({request: req}: LoaderFunctionArgs) {
  const languages = await request<ILanguage[]>("/languages")
  const language = pickById(languages, new URL(req.url).searchParams.get("language"))
  if (!language) {
    return {language: null, partsOfSpeech: [] as IPartOfSpeech[], propertyCategories: [] as IPropertyCategory[], links: [] as IPropertyCategoryItem[][]}
  }

  const [partsOfSpeech, propertyCategories] = await Promise.all([
    request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + language.id),
    request<IPropertyCategory[]>("/property-categories?language_id=" + language.id),
  ])
  const links = await Promise.all(partsOfSpeech.map((item) => request<IPropertyCategoryItem[]>("/parts-of-speech/" + item.id + "/property-categories")))
  return {language, partsOfSpeech, propertyCategories, links}
}

const emptyForm = {title: "", short_title: "", description: "", position: ""}

export default function PartsOfSpeech() {
  const {language, partsOfSpeech, propertyCategories, links} = useLoaderData<typeof partsOfSpeechLoader>()
  const {languages, error, send, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const visible = partsOfSpeech.filter((item) => item.title.toLowerCase().includes(search.toLowerCase()))
  const editLinks = links[partsOfSpeech.findIndex((item) => item.id === editId)] ?? []
  const canAssign = hasPermission("parts-of-speech:assign-property-category")
  function edit(partOfSpeech: IPartOfSpeech) {
    setCategoryId("")
    openEdit(partOfSpeech.id, {
      title: partOfSpeech.title,
      short_title: partOfSpeech.short_title ?? "",
      description: partOfSpeech.description ?? "",
      position: String(partOfSpeech.position),
    })
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/parts-of-speech", {
      language_id: language?.id,
      title: form.title,
      short_title: nullable(form.short_title),
      description: nullable(form.description),
      position: optionalNumber(form.position),
    })
  }

  async function assignCategory() {
    if (await send("/parts-of-speech/" + editId + "/property-categories", "POST", {property_category_id: Number(categoryId)})) {
      setCategoryId("")
    }
  }

  if (!language) {
    return <p className="text-[14px] text-[#636361]">Avval "Tillar" bo'limida til qo'shing.</p>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="So'z turi bo'yicha qidirish" />}>
      <FilterSelect label="Til" value={String(language.id)} onChange={(id) => setSearchParams({language: id})} options={languages.map((item) => ({value: String(item.id), title: item.title}))} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["So'z turi", "w-[240px]"], ["Qisqa", "w-[80px]"], ["Xossa kategoriyalari", "w-[260px]"], ["Tartib", "w-[60px]"]]} count={visible.length}>
      {visible.map((partOfSpeech) => {
        const items = links[partsOfSpeech.indexOf(partOfSpeech)]
        return <TableRow key={partOfSpeech.id}>
          <TitleCell width="w-[240px]" title={partOfSpeech.title} subtitle={partOfSpeech.description || language.title} />
          <Cell width="w-[80px]">{partOfSpeech.short_title ? <Pill>{partOfSpeech.short_title}</Pill> : <p className="text-[13px] text-[#8C8C88]">—</p>}</Cell>
          <Cell width="w-[260px] flex-wrap">
            {items.map((item) => <Pill key={item.property_category_id} tone="accent">{item.property_category.title}</Pill>)}
            {items.length === 0 && <p className="text-[13px] text-[#8C8C88]">Biriktirilmagan</p>}
          </Cell>
          <Cell width="w-[60px]"><p className="text-[13px] text-[#636361]">{partOfSpeech.position}</p></Cell>
          <RowActions onEdit={() => edit(partOfSpeech)} canEdit={hasPermission("parts-of-speech:update")} items={[
            {title: "Kategoriyalarni boshqarish", description: items.length + " ta biriktirilgan", onClick: () => edit(partOfSpeech)},
            {
              title: "O'chirish",
              description: hasPermission("parts-of-speech:delete") ? "So'zlarda ishlatilmagan turni o'chiradi" : "parts-of-speech:delete ruxsati kerak",
              onClick: () => openDelete(partOfSpeech.id),
              danger: true,
              disabled: !hasPermission("parts-of-speech:delete"),
            },
          ]} />
        </TableRow>
      })}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/list.svg"
      title={editId ? "So'z turini tahrirlash" : "Yangi so'z turi"}
      description={language.title + " tili uchun grammatik so'z turkumi (ot, fe'l, sifat...)."}
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "So'z turini qo'shish"}
      isSide={editId !== null}
    >
      <div className="flex gap-[12px]">
        <Field label="Nomi" value={form.title} onChange={(title) => setForm({...form, title})} placeholder="noun" required maxLength={64} />
        <div className="w-[140px]">
          <Field label="Qisqa nomi" value={form.short_title} onChange={(short_title) => setForm({...form, short_title})} placeholder="n." maxLength={16} />
        </div>
      </div>
      <TextArea label="Tavsif (ixtiyoriy)" value={form.description} onChange={(description) => setForm({...form, description})} placeholder="Narsa va shaxslarni bildiradi" />
      <Field label="Tartib raqami" type="number" value={form.position} onChange={(position) => setForm({...form, position})} placeholder="1" />

      {editId && <div className="flex flex-col gap-[10px] rounded-[12px] bg-[#F5F7F7] px-[14px] py-[12px]">
        <p className="text-[14px] font-semibold">Xossa kategoriyalari</p>
        <div className="flex flex-wrap gap-[6px]">
          {editLinks.map((link) => <div key={link.property_category_id} className="flex items-center gap-[4px] rounded-full bg-white py-[4px] pl-[10px] pr-[4px] text-[12px] font-medium">
            {link.property_category.title}
            {canAssign && <button
              type="button"
              onClick={() => send("/parts-of-speech/" + editId + "/property-categories/" + link.property_category_id, "DELETE")}
              className="flex size-[18px] items-center justify-center rounded-full hover:bg-[#FEECEB]"
            >
              <img src="/icons/admin/x.svg" alt="Olib tashlash" className="size-[10px]" />
            </button>}
          </div>)}
          {editLinks.length === 0 && <p className="text-[12px] text-[#636361]">Hali biriktirilmagan</p>}
        </div>
        {canAssign && <div className="flex items-end gap-[8px]">
          <Select label="Kategoriya biriktirish" value={categoryId} onChange={setCategoryId}>
            <option value="">Tanlang</option>
            {propertyCategories.filter((category) => !editLinks.some((link) => link.property_category_id === category.id)).map((category) => <option key={category.id} value={category.id}>{category.title}</option>)}
          </Select>
          <button type="button" onClick={assignCategory} disabled={!categoryId} className="rounded-[12px] bg-[#1F201D] px-[16px] py-[12px] text-[14px] font-medium text-white disabled:opacity-40">
            Biriktirish
          </button>
        </div>}
      </div>}
    </Modal>}

    {deleteId && <ConfirmDelete
      name={partsOfSpeech.find((item) => item.id === deleteId)?.title ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/parts-of-speech")}
    />}
  </div>
}
