import {type SyntheticEvent,useState} from "react"
import {hasPermission} from "../../common/request.ts"
import {type ILanguage} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,Modal,Pill,Presets,RowActions,SearchInput,Table,TableRow,TitleCell,ToggleRow,Toolbar} from "../../common/fields.tsx"

const PRESETS = [
  {title: "English", native_title: "English", short_code: "en", is_rtl: false},
  {title: "O'zbek", native_title: "O'zbekcha", short_code: "uz", is_rtl: false},
  {title: "Rus", native_title: "Русский", short_code: "ru", is_rtl: false},
  {title: "Arab", native_title: "العربية", short_code: "ar", is_rtl: true},
]
const emptyForm = {title: "", native_title: "", short_code: "", is_rtl: false}

export default function Languages() {
  const {languages, dictionaries, error, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const [search, setSearch] = useState("")
  const visible = languages.filter((language) => (language.title + " " + language.native_title).toLowerCase().includes(search.toLowerCase()))
  function edit(language: ILanguage) {
    openEdit(language.id, {title: language.title, native_title: language.native_title, short_code: language.short_code, is_rtl: language.is_rtl})
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/languages", form)
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Til nomi bo'yicha qidirish" />} />

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["Til", "w-[260px]"], ["Kod", "w-[90px]"], ["Yozuv", "w-[130px]"], ["Lug'atlar", "w-[90px]"]]} count={visible.length}>
      {visible.map((language) => {
        const count = dictionaries.filter((dictionary) => dictionary.source_language_id === language.id || dictionary.target_language_id === language.id).length
        return <TableRow key={language.id}>
          <TitleCell width="w-[260px]" icon="/icons/admin/languages.svg" title={language.title} subtitle={language.native_title} />
          <Cell width="w-[90px]"><Pill>{language.short_code.toUpperCase()}</Pill></Cell>
          <Cell width="w-[130px]"><Pill tone={language.is_rtl ? "warning" : "accent"}>{language.is_rtl ? "O'ngdan chapga" : "Chapdan o'ngga"}</Pill></Cell>
          <Cell width="w-[90px]"><p className="text-[14px] font-semibold">{count}</p></Cell>
          <RowActions onEdit={() => edit(language)} canEdit={hasPermission("languages:update")} items={[
            {
              title: "O'chirish",
              description: hasPermission("languages:delete") ? "Ishlatilmayotgan tilni o'chiradi" : "languages:delete ruxsati kerak",
              onClick: () => openDelete(language.id),
              danger: true,
              disabled: !hasPermission("languages:delete"),
            },
          ]} />
        </TableRow>
      })}
    </Table>

    {isOpen && <Modal
      icon="/icons/admin/languages.svg"
      title={editId ? "Tilni tahrirlash" : "Yangi til"}
      description="Til lug'atlar, so'z turlari va talaffuz turlari uchun asos bo'ladi."
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Tilni qo'shish"}
      isSide={editId !== null}
    >
      {!editId && <Presets items={PRESETS.map((preset) => ({title: preset.title, isActive: form.short_code === preset.short_code, onClick: () => setForm(preset)}))} />}
      <Field label="Nomi" value={form.title} onChange={(title) => setForm({...form, title})} placeholder="English" required maxLength={64} />
      <div className="flex gap-[12px]">
        <Field label="O'z tilidagi nomi" value={form.native_title} onChange={(native_title) => setForm({...form, native_title})} placeholder="English" required maxLength={64} />
        <Field label="Qisqa kod" value={form.short_code} onChange={(short_code) => setForm({...form, short_code})} placeholder="en" required maxLength={8} />
      </div>
      <ToggleRow title="O'ngdan chapga yoziladi" description="Arab, fors kabi tillar uchun yoqing" checked={form.is_rtl} onChange={(is_rtl) => setForm({...form, is_rtl})} />
    </Modal>}

    {deleteId && <ConfirmDelete
      name={languages.find((language) => language.id === deleteId)?.title ?? ""}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/languages")}
    />}
  </div>
}
