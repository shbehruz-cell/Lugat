import {type SyntheticEvent,useState} from "react"
import {useNavigate,useRevalidator} from "react-router"
import {getErrorMessage,hasPermission,request} from "../../common/request.ts"
import {type IDictionary,type IPartOfSpeech} from "../../common/types.ts"
import {useCrud} from "../../common/useSend.ts"
import {formatNumber,nullable} from "../../common/utils.ts"
import {Cell,ConfirmDelete,ErrorBox,Field,FilterSelect,Modal,Pill,Presets,RowActions,SearchInput,Select,Switch,Table,TableRow,TextArea,TitleCell,ToggleRow,Toolbar} from "../../common/fields.tsx"

const TABS = ["Umumiy", "Statistika", "Xavfli zona"]
const emptyForm = {title: "", description: "", source_language_id: "", target_language_id: "", is_active: false}

function csvCell(value: string) {
  return /[",;\n\r]/.test(value) ? "\"" + value.replace(/"/g, "\"\"") + "\"" : value
}

export default function Dictionaries() {
  const {dictionaries, languages, words, meanings, examples, error, setError, send, form, setForm, editId, deleteId, isOpen, openEdit, close, openDelete, closeDelete, save, confirmDelete, isPending} = useCrud(emptyForm)
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [panelTab, setPanelTab] = useState(0)
  const [initial, setInitial] = useState("")
  const [busy, setBusy] = useState("")
  const editing = dictionaries.find((dictionary) => dictionary.id === editId)
  const deleting = dictionaries.find((dictionary) => dictionary.id === deleteId)
  const canUpdate = hasPermission("dictionaries:update")
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const [direction, setDirection] = useState("")
  const directions = [...new Set(dictionaries.map((dictionary) => dictionary.source_language_id + "-" + dictionary.target_language_id))]
  const visible = dictionaries.filter((dictionary) =>
    dictionary.title.toLowerCase().includes(search.toLowerCase()) &&
    (!status || (status === "active") === Boolean(dictionary.is_active)) &&
    (!direction || dictionary.source_language_id + "-" + dictionary.target_language_id === direction)
  )
  const presets = languages.flatMap((source) => languages.filter((target) => target.id !== source.id).map((target) => ({source, target}))).slice(0, 4)
  function code(id: number | string) {
    return languages.find((language) => String(language.id) === String(id))?.short_code.toUpperCase() ?? "?"
  }

  function directionTitle(value: string) {
    const [source, target] = value.split("-")
    return code(source) + " → " + code(target)
  }

  function edit(dictionary: IDictionary) {
    const values = {
      title: dictionary.title,
      description: dictionary.description ?? "",
      source_language_id: String(dictionary.source_language_id),
      target_language_id: String(dictionary.target_language_id),
      is_active: Boolean(dictionary.is_active),
    }
    setPanelTab(0)
    setInitial(JSON.stringify(values))
    openEdit(dictionary.id, values)
  }

  function counts(dictionary: IDictionary) {
    const wordIds = new Set(words.filter((word) => word.dictionary_id === dictionary.id).map((word) => word.id))
    const ownMeanings = meanings.filter((meaning) => wordIds.has(meaning.word_id))
    const meaningIds = new Set(ownMeanings.map((meaning) => meaning.id))
    return {words: wordIds.size, meanings: ownMeanings.length, examples: examples.filter((example) => meaningIds.has(example.meaning_id)).length}
  }

  async function exportCsv(dictionary: IDictionary) {
    try {
      setError("")
      const partsOfSpeech = await request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id)
      const lines = [["value", "part_of_speech", "short_value", "meaning", "cefr", "example"].join(",")]
      for (const word of words.filter((item) => item.dictionary_id === dictionary.id)) {
        const part = partsOfSpeech.find((item) => item.id === word.part_of_speech_id)
        const own = meanings.filter((meaning) => meaning.word_id === word.id)
        const rows = own.length ? own : [null]
        for (const meaning of rows) {
          const example = meaning ? examples.find((item) => item.meaning_id === meaning.id) : undefined
          lines.push([word.value, part?.short_title || part?.title || "", meaning?.short_value ?? "", meaning?.value ?? "", meaning?.cefr_level ?? "", example?.value ?? ""].map(csvCell).join(","))
        }
      }

      const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], {type: "text/csv;charset=utf-8"}))
      const link = document.createElement("a")
      link.href = url
      link.download = dictionary.title + ".csv"
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  async function duplicate(dictionary: IDictionary) {
    try {
      setError("")
      setBusy("Nusxalanmoqda...")
      const copy = await request<IDictionary>("/dictionaries", "POST", {
        title: (dictionary.title + " (nusxa)").slice(0, 128),
        description: dictionary.description,
        source_language_id: dictionary.source_language_id,
        target_language_id: dictionary.target_language_id,
        is_active: false,
      })
      const own = words.filter((word) => word.dictionary_id === dictionary.id)
      for (const [index, word] of own.entries()) {
        setBusy("Nusxalanmoqda... " + (index + 1) + " / " + own.length)
        const created = await request<{id: number}>("/words", "POST", {dictionary_id: copy.id, part_of_speech_id: word.part_of_speech_id, value: word.value, normalized_value: word.normalized_value})
        for (const meaning of meanings.filter((item) => item.word_id === word.id)) {
          const createdMeaning = await request<{id: number}>("/meanings", "POST", {word_id: created.id, short_value: meaning.short_value, value: meaning.value, normalized_value: meaning.normalized_value, notes: meaning.notes, cefr_level: meaning.cefr_level, position: meaning.position})
          for (const example of examples.filter((item) => item.meaning_id === meaning.id)) {
            await request("/examples", "POST", {meaning_id: createdMeaning.id, value: example.value, usage: example.usage})
          }
        }
      }
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy("")
      await revalidator.revalidate()
    }
  }

  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    save("/dictionaries", {
      title: form.title,
      description: nullable(form.description),
      source_language_id: Number(form.source_language_id),
      target_language_id: Number(form.target_language_id),
      is_active: form.is_active,
    })
  }

  return <div className="flex flex-col gap-[22px]">
    <Toolbar search={<SearchInput value={search} onChange={setSearch} placeholder="Lug'at nomi bo'yicha qidirish" />}>
      <FilterSelect label="Holat" value={status} onChange={setStatus} options={[{value: "", title: "Barchasi"}, {value: "active", title: "Faol"}, {value: "inactive", title: "Faol emas"}]} />
      <FilterSelect label="Yo'nalish" value={direction} onChange={setDirection} options={[{value: "", title: "Barchasi"}, ...directions.map((value) => ({value, title: directionTitle(value)}))]} />
    </Toolbar>

    {!isOpen && !deleteId && <ErrorBox error={error} />}

    <Table head={[["Lug'at", "w-[270px]"], ["Yo'nalish", "w-[110px]"], ["So'zlar", "w-[90px]"], ["Holat", "w-[130px]"]]} count={visible.length}>
      {visible.map((dictionary) => <TableRow key={dictionary.id}>
        <TitleCell
          width="w-[270px]"
          icon={dictionary.is_active ? "/icons/admin/book-open-accent.svg" : "/icons/admin/book-open-muted.svg"}
          isActive={dictionary.is_active}
          title={dictionary.title}
          subtitle={dictionary.description || (dictionary.is_active ? "Faol lug'at" : "Qoralama")}
        />
        <Cell width="w-[110px]"><Pill>{code(dictionary.source_language_id)} → {code(dictionary.target_language_id)}</Pill></Cell>
        <Cell width="w-[90px]"><p className="text-[14px] font-semibold">{formatNumber(dictionary.word_count)}</p></Cell>
        <Cell width="w-[130px]">
          <Switch checked={Boolean(dictionary.is_active)} onChange={canUpdate ? () => send("/dictionaries/" + dictionary.id, "PATCH", {is_active: !dictionary.is_active}) : undefined} />
          <p className={"text-[13px] font-medium " + (dictionary.is_active ? "text-[#1B6E66]" : "text-[#636361]")}>{dictionary.is_active ? "Faol" : "Faol emas"}</p>
        </Cell>
        <RowActions onEdit={() => edit(dictionary)} canEdit={hasPermission("dictionaries:update")} items={[
          {
            title: dictionary.is_active ? "Faolsizlantirish" : "Faollashtirish",
            description: dictionary.is_active ? "Lug'at o'quvchilardan yashiriladi" : "Lug'at o'quvchilarga ochiladi",
            onClick: () => send("/dictionaries/" + dictionary.id, "PATCH", {is_active: !dictionary.is_active}),
            disabled: !canUpdate,
            icon: "/icons/admin/power.svg",
          },
          {title: "Nusxa ko'chirish", description: "Barcha so'zlari bilan", onClick: () => duplicate(dictionary), disabled: !hasPermission("dictionaries:create"), icon: "/icons/admin/folder.svg"},
          {title: "Eksport (CSV)", description: "So'z va ma'nolar fayli", onClick: () => exportCsv(dictionary), icon: "/icons/admin/upload.svg"},
          {title: "So'zlarni ko'rish", description: formatNumber(dictionary.word_count) + " ta so'z", onClick: () => navigate("/admin/words?dictionary=" + dictionary.id), icon: "/icons/admin/refresh.svg"},
          {
            title: "O'chirish",
            description: hasPermission("dictionaries:delete") ? "Bo'sh lug'atni o'chiradi" : "dictionaries:delete ruxsati kerak",
            onClick: () => openDelete(dictionary.id),
            danger: true,
            disabled: !hasPermission("dictionaries:delete"),
            locked: !hasPermission("dictionaries:delete"),
            icon: "/icons/admin/trash.svg",
          },
        ]} />
      </TableRow>)}
    </Table>

    {busy && <div className="fixed bottom-[24px] right-[24px] z-50 rounded-[14px] bg-[#1F201D] px-[18px] py-[14px] text-[14px] font-medium text-white shadow-[0_12px_24px_-4px_rgba(15,26,36,0.3)]">{busy}</div>}

    {isOpen && <Modal
      icon="/icons/admin/book-open.svg"
      title={editId ? editing?.title ?? "Lug'atni tahrirlash" : "Yangi lug'at"}
      description="Lug'at yaratilgach, unga so'z va ma'nolarni qo'shishingiz mumkin."
      subtitle={editing ? code(editing.source_language_id) + " → " + code(editing.target_language_id) + " · " + formatNumber(editing.word_count) + " so'z · " + (editing.is_active ? "Faol" : "Faol emas") : undefined}
      error={error}
      isPending={isPending}
      onClose={close}
      onSubmit={submit}
      submitText={editId ? "Saqlash" : "Lug'atni yaratish"}
      submitIcon={editId ? "/icons/admin/save-white.svg" : undefined}
      isSide={editId !== null}
      isDirty={JSON.stringify(form) !== initial}
      tabs={editId ? TABS.map((title, index) => ({title, isActive: panelTab === index, onClick: () => setPanelTab(index), isDanger: index === 2})) : undefined}
    >
      {panelTab === 0 && <>
        {!editId && <Presets items={presets.map(({source, target}) => ({
          title: source.short_code.toUpperCase() + " → " + target.short_code.toUpperCase(),
          isActive: form.source_language_id === String(source.id) && form.target_language_id === String(target.id),
          onClick: () => setForm({...form, source_language_id: String(source.id), target_language_id: String(target.id)}),
        }))} />}
        <Field label="Lug'at nomi" value={form.title} onChange={(title) => setForm({...form, title})} placeholder="Inglizcha–o'zbekcha" required maxLength={128} />
        <div className="flex gap-[12px]">
          <Select label="Manba tili" icon="/icons/admin/languages-input.svg" value={form.source_language_id} onChange={(source_language_id) => setForm({...form, source_language_id})} required>
            <option value="">Tanlang</option>
            {languages.map((language) => <option key={language.id} value={language.id}>{language.title}</option>)}
          </Select>
          <Select label="Tarjima tili" icon="/icons/admin/languages-input.svg" value={form.target_language_id} onChange={(target_language_id) => setForm({...form, target_language_id})} required>
            <option value="">Tanlang</option>
            {languages.map((language) => <option key={language.id} value={language.id}>{language.title}</option>)}
          </Select>
        </div>
        <TextArea label="Tavsif (ixtiyoriy)" value={form.description} onChange={(description) => setForm({...form, description})} placeholder="Masalan: maktab o'quvchilari uchun asosiy 5 000 so'z" />
        <ToggleRow
          title={editId ? "Faol" : "Darhol faollashtirish"}
          description={editId ? "O'chirilsa, lug'at o'quvchilarga ko'rinmay qoladi" : "O'chiq bo'lsa, qoralama sifatida saqlanadi va o'quvchilarga ko'rinmaydi"}
          checked={form.is_active}
          onChange={(is_active) => setForm({...form, is_active})}
        />
      </>}

      {panelTab === 1 && editing && <div className="flex flex-col gap-[10px]">
        {[["So'zlar", counts(editing).words], ["Ma'nolar", counts(editing).meanings], ["Misollar", counts(editing).examples]].map(([title, count]) => <div key={title} className="flex items-center justify-between rounded-[12px] bg-[#F5F7F7] px-[14px] py-[14px]">
          <p className="text-[14px] text-[#636361]">{title}</p>
          <p className="font-['Instrument_Serif'] text-[28px] leading-none">{formatNumber(Number(count))}</p>
        </div>)}
      </div>}

      {panelTab === 2 && editing && <div className="flex flex-col gap-[12px] rounded-[12px] bg-[#FDECEA] px-[16px] py-[16px]">
        <p className="text-[14px] font-semibold text-[#B42318]">Lug'atni o'chirish</p>
        <p className="text-[13px] text-[#B42318]">Lug'at, uning so'z va ma'nolari butunlay o'chiriladi. Bu amalni ortga qaytarib bo'lmaydi.</p>
        <button
          type="button"
          disabled={!hasPermission("dictionaries:delete")}
          onClick={() => {
            close()
            openDelete(editing.id)
          }}
          className="flex w-fit items-center gap-[8px] rounded-[12px] bg-[#B42318] px-[16px] py-[10px] text-[14px] font-semibold text-white hover:bg-[#9A1D14] disabled:opacity-50"
        >
          <img src="/icons/admin/trash-white.svg" alt="" className="size-[16px]" />
          O'chirish
        </button>
      </div>}
    </Modal>}

    {deleteId && deleting && <ConfirmDelete
      title="Lug'atni o'chirasizmi?"
      name={deleting.title}
      warnings={[counts(deleting).words + " ta so'z va " + counts(deleting).meanings + " ta ma'no o'chiriladi", "Eksport qilib zaxira olishni tavsiya qilamiz"]}
      requireName
      footerLeft={<button type="button" onClick={() => exportCsv(deleting)} className="text-[13px] font-semibold text-[#1B6E66]">Eksport (CSV)</button>}
      error={error}
      isPending={isPending}
      onClose={closeDelete}
      onConfirm={() => confirmDelete("/dictionaries")}
    />}
  </div>
}
