import {type SyntheticEvent,useState} from "react"
import {type LoaderFunctionArgs,useLoaderData,useSearchParams} from "react-router"
import {hasPermission,request} from "../../common/request.ts"
import {type ILanguage,type IProperty,type IPropertyCategory} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {nullable,optionalNumber,pickById} from "../../common/utils.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,RowActions,SearchInput,Table,TableRow,TextArea,TitleCell,ToggleRow,Toolbar} from "../../common/fields.tsx"

export async function propertiesLoader({request: req}: LoaderFunctionArgs) {
  const languages = await request<ILanguage[]>("/languages")
  const language = pickById(languages, new URL(req.url).searchParams.get("language"))
  if (!language) {
    return {language: null, categories: [] as IPropertyCategory[], properties: [] as IProperty[]}
  }

  const [categories, properties] = await Promise.all([
    request<IPropertyCategory[]>("/property-categories?language_id=" + language.id),
    request<IProperty[]>("/properties"),
  ])
  return {language, categories, properties}
}

const emptyForm = {title: "", description: "", is_mutually_exclusive: false, position: ""}
const emptyProperty = {value: "", description: "", position: ""}

export default function Properties() {
  const {language, categories, properties} = useLoaderData<typeof propertiesLoader>()
  const {languages, error, setError, send, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const [panelId, setPanelId] = useState<number | null>(null)
  const [property, setProperty] = useState(emptyProperty)
  const [propertyId, setPropertyId] = useState<number | null>(null)
  const visible = categories.filter((category) => category.title.toLowerCase().includes(search.toLowerCase()))
  const panelCategory = categories.find((category) => category.id === panelId)
  const panelProperties = properties.filter((item) => item.categoryId === panelId)
  const canCreateProperty = hasPermission("properties:create")
  const canUpdateProperty = hasPermission("properties:update")
  const canDeleteProperty = hasPermission("properties:delete")
  function edit(category: IPropertyCategory) {
    openEdit(category.id, {
      title: category.title,
      description: category.description ?? "",
      is_mutually_exclusive: category.is_mutually_exclusive,
      position: String(category.position),
    })
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/property-categories", {
      language_id: language?.id,
      title: form.title,
      description: nullable(form.description),
      is_mutually_exclusive: form.is_mutually_exclusive,
      position: optionalNumber(form.position),
    })
  }

  function openPanel(id: number) {
    setError("")
    setPanelId(id)
    resetProperty()
  }

  function resetProperty() {
    setPropertyId(null)
    setProperty(emptyProperty)
  }

  function editProperty(item: IProperty) {
    setPropertyId(item.id)
    setProperty({value: item.value, description: item.description ?? "", position: String(item.position)})
  }

  async function saveProperty(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!(propertyId ? canUpdateProperty : canCreateProperty)) {
      setError(propertyId ? "properties:update ruxsati kerak" : "properties:create ruxsati kerak")
      return
    }

    const body = {categoryId: panelId, value: property.value, description: nullable(property.description), position: optionalNumber(property.position)}
    if (await send(propertyId ? "/properties/" + propertyId : "/properties", propertyId ? "PATCH" : "POST", body)) {
      resetProperty()
    }
  }

  async function deleteProperty(item: IProperty) {
    if (confirm("«" + item.value + "» xossasi o'chirilsinmi?") && await send("/properties/" + item.id, "DELETE") && item.id === propertyId) {
      resetProperty()
    }
  }

  if (!language) {
    return <p className="text-[14px] text-[#636361]">Avval "Tillar" bo'limida til qo'shing.</p>
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Kategoriya nomi bo'yicha qidirish" />}>
      <FilterSelect label="Til" value={String(language.id)} onChange={(id) => setSearchParams({language: id})} options={languages.map((item) => ({value: String(item.id), title: item.title}))} />
    </Toolbar>

    {!isOpen && !deleteId && !panelId && <ErrorBox error={error} />}

    <Table head={[["Kategoriya", "w-[230px]"], ["Xossalar", "w-[300px]"], ["Tanlash", "w-[120px]"]]} count={visible.length}>
      {visible.map((category) => {
        const items = properties.filter((item) => item.categoryId === category.id)
        return <TableRow key={category.id}>
          <TitleCell width="w-[230px]" title={category.title} subtitle={category.description || category.position + "-tartib"} />
          <Cell width="w-[300px] flex-wrap">
            {items.map((item) => <Pill key={item.id}>{item.value}</Pill>)}
            <button type="button" onClick={() => openPanel(category.id)} className="text-[13px] font-semibold text-[#1B6E66]">
              {items.length ? "Boshqarish" : "+ Xossa qo'shish"}
            </button>
          </Cell>
          <Cell width="w-[120px]"><Pill tone={category.is_mutually_exclusive ? "accent" : "surface"}>{category.is_mutually_exclusive ? "Faqat bittasi" : "Bir nechta"}</Pill></Cell>
          <RowActions onEdit={() => edit(category)} canEdit={hasPermission("property-categories:update")} items={[
            {title: "Xossalarni boshqarish", description: items.length + " ta xossa", onClick: () => openPanel(category.id)},
            {
              title: "O'chirish",
              description: hasPermission("property-categories:delete") ? "Avval xossalarini o'chiring" : "property-categories:delete ruxsati kerak",
              onClick: () => openDelete(category.id),
              danger: true,
              disabled: !hasPermission("property-categories:delete"),
            },
          ]} />
        </TableRow>
      })}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/badge-check.svg"
      title={editId ? "Kategoriyani tahrirlash" : "Yangi xossa kategoriyasi"}
      description={"Masalan: «Sanaladigan», «Zamon». " + language.title + " tili uchun."}
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Kategoriyani qo'shish"}
      isSide={editId !== null}
    >
      <Field label="Nomi" value={form.title} onChange={(title) => setForm({...form, title})} placeholder="Countability" required maxLength={64} />
      <TextArea label="Tavsif (ixtiyoriy)" value={form.description} onChange={(description) => setForm({...form, description})} />
      <Field label="Tartib raqami" type="number" value={form.position} onChange={(position) => setForm({...form, position})} placeholder="1" />
      <ToggleRow
        title="Faqat bittasi tanlanadi"
        description="Yoqilsa, so'zga shu kategoriyadan faqat bitta xossa beriladi"
        checked={form.is_mutually_exclusive}
        onChange={(is_mutually_exclusive) => setForm({...form, is_mutually_exclusive})}
      />
    </Modal>}

    {panelCategory && <Modal
      icon="/icons/admin/badge-check.svg"
      title={"«" + panelCategory.title + "» xossalari"}
      description="Xossalarni qo'shing, tahrirlang yoki o'chiring."
      error={error}
      isPending={isPending}
      onClose={() => setPanelId(null)}
      onSubmit={saveProperty}
      submitText={propertyId ? "Xossani saqlash" : "Xossani qo'shish"}
      isSide
    >
      <div className="flex flex-col gap-[6px]">
        {panelProperties.map((item) => <div key={item.id} className={"flex items-center gap-[10px] rounded-[12px] bg-[#F5F7F7] py-[8px] pl-[14px] pr-[8px] " + (item.id === propertyId ? "ring-2 ring-[#1B6E66]" : "")}>
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="text-[14px] font-semibold">{item.value}</p>
            {item.description && <p className="truncate text-[12px] text-[#636361]">{item.description}</p>}
          </div>
          <Pill>{item.position}</Pill>
          <button type="button" onClick={() => editProperty(item)} disabled={!canUpdateProperty} className="rounded-[10px] p-[8px] hover:bg-white disabled:opacity-30">
            <img src="/icons/admin/pencil.svg" alt="Tahrirlash" className="size-[16px]" />
          </button>
          <button type="button" onClick={() => deleteProperty(item)} disabled={!canDeleteProperty || isPending} className="rounded-[10px] p-[8px] hover:bg-[#FEECEB] disabled:opacity-30">
            <img src="/icons/admin/x.svg" alt="O'chirish" className="size-[14px]" />
          </button>
        </div>)}
        {panelProperties.length === 0 && <p className="text-[13px] text-[#636361]">Hali xossa yo'q</p>}
      </div>

      <div className="flex flex-col gap-[12px] border-t border-[#EAEAEA] pt-[16px]">
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-semibold">{propertyId ? "Xossani tahrirlash" : "Yangi xossa"}</p>
          {propertyId && <button type="button" onClick={resetProperty} className="text-[13px] font-medium text-[#636361]">Yangisini qo'shish</button>}
        </div>
        <div className="flex gap-[12px]">
          <Field label="Qiymati" value={property.value} onChange={(value) => setProperty({...property, value})} placeholder="countable" required maxLength={64} />
          <div className="w-[110px]">
            <Field label="Tartib" type="number" value={property.position} onChange={(position) => setProperty({...property, position})} placeholder="1" />
          </div>
        </div>
        <TextArea label="Tavsif (ixtiyoriy)" value={property.description} onChange={(description) => setProperty({...property, description})} />
      </div>
    </Modal>}

    {deleteId && <ConfirmDelete
      name={categories.find((category) => category.id === deleteId)?.title ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/property-categories")}
    />}
  </div>
}
