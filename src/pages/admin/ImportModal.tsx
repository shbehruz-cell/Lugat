import {type ChangeEvent,type DragEvent,useEffect,useRef,useState} from "react"
import {getErrorMessage,request} from "../../common/request.ts"
import {type IDictionary,type IExample,type IMeaning,type IPartOfSpeech,type IWord} from "../../common/types.ts"
import {formatNumber} from "../../common/utils.ts"
import {Pill} from "../../common/fields.tsx"

const FIELDS = [
  {key: "value", title: "So'z", required: true, aliases: ["value", "word", "so'z", "soz"]},
  {key: "part_of_speech", title: "So'z turi", required: true, aliases: ["part_of_speech", "pos", "so'z turi", "turi"]},
  {key: "short_value", title: "Qisqa ma'no", required: false, aliases: ["short_value", "short", "qisqa"]},
  {key: "meaning", title: "Ma'no", required: true, aliases: ["meaning", "translation", "ma'no", "mano"]},
  {key: "cefr", title: "CEFR daraja", required: false, aliases: ["cefr", "level", "daraja"]},
  {key: "example", title: "Misol", required: false, aliases: ["example", "misol"]},
]
const CEFR_LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
const STEPS = ["Fayl", "Moslashtirish", "Tekshirish"]
const SAMPLE = "value,part_of_speech,short_value,meaning,cefr,example\nlight,n,yorug'lik,Narsalarni ko'rish imkonini beruvchi tabiiy energiya,a2,The light was too bright.\n"

interface IRow {
  line: number
  value: string
  pos: string
  short: string
  meaning: string
  cefr: string
  example: string
  error: string
  posId: number
}

interface IFile {
  name: string
  size: number
  headers: string[]
  records: string[][]
}

interface IRowError {
  line: number
  message: string
}

function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "")
  const firstLine = clean.split(/\r?\n/)[0] ?? ""
  const delimiter = [",", ";", "\t"].map((item) => ({item, count: firstLine.split(item).length})).sort((a, b) => b.count - a.count)[0].item
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let isQuoted = false
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i]
    if (isQuoted) {
      if (char === "\"" && clean[i + 1] === "\"") {
        cell += "\""
        i++
      } else if (char === "\"") {
        isQuoted = false
      } else {
        cell += char
      }
    } else if (char === "\"") {
      isQuoted = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") {
        i++
      }

      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else {
      cell += char
    }
  }

  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }

  return rows.filter((item) => item.some((value) => value.trim()))
}

function parseJson(text: string): string[][] {
  const data: unknown = JSON.parse(text)
  const list = Array.isArray(data) ? data : (data as {items?: unknown[]}).items
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error("JSON fayl obyektlar ro'yxatidan iborat bo'lishi kerak")
  }

  const headers = [...new Set(list.flatMap((item) => Object.keys(item as object)))]
  return [headers, ...list.map((item) => headers.map((header) => {
    const value = (item as Record<string, unknown>)[header]
    return value === null || value === undefined ? "" : String(value)
  }))]
}

function detect(header: string) {
  const normalized = header.trim().toLowerCase().replace(/[’‘ʻʼ`]/g, "'")
  return FIELDS.find((field) => field.aliases.includes(normalized))?.key ?? ""
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["﻿" + text], {type: "text/csv;charset=utf-8"}))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

interface ImportModalProps {
  dictionaries: IDictionary[]
  meanings: IMeaning[]
  examples: IExample[]
  defaultDictionaryId?: number
  onClose: () => void
  onDone: () => void
}

export default function ImportModal({dictionaries, meanings, examples, defaultDictionaryId, onClose, onDone}: ImportModalProps) {
  const [step, setStep] = useState(1)
  const [dictionaryId, setDictionaryId] = useState(String(defaultDictionaryId ?? dictionaries[0]?.id ?? ""))
  const [file, setFile] = useState<IFile | null>(null)
  const [mapping, setMapping] = useState<string[]>([])
  const [error, setError] = useState("")
  const [partsOfSpeech, setPartsOfSpeech] = useState<IPartOfSpeech[]>([])
  const [words, setWords] = useState<IWord[]>([])
  const [isRunning, setRunning] = useState(false)
  const [isFinished, setFinished] = useState(false)
  const [progress, setProgress] = useState(0)
  const [rowErrors, setRowErrors] = useState<IRowError[]>([])
  const [created, setCreated] = useState({words: 0, meanings: 0, examples: 0})
  const [isDragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const dictionary = dictionaries.find((item) => String(item.id) === dictionaryId)

  useEffect(() => {
    if (!dictionary) {
      return
    }

    let isCancelled = false
    Promise.all([
      request<IPartOfSpeech[]>("/parts-of-speech?language_id=" + dictionary.source_language_id),
      request<IWord[]>("/words?dictionary_id=" + dictionary.id),
    ]).then(([nextPartsOfSpeech, nextWords]) => {
      if (!isCancelled) {
        setPartsOfSpeech(nextPartsOfSpeech)
        setWords(nextWords)
      }
    }).catch((e) => {
      if (!isCancelled) {
        setError(getErrorMessage(e))
      }
    })
    return () => {
      isCancelled = true
    }
  }, [dictionary])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isRunning) {
        onClose()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onClose, isRunning])

  async function load(selected: File | undefined) {
    if (!selected) {
      return
    }

    setError("")
    try {
      const text = await selected.text()
      const isJson = selected.name.toLowerCase().endsWith(".json")
      if (!isJson && !/\.(csv|txt|tsv)$/i.test(selected.name)) {
        throw new Error("Faqat CSV yoki JSON fayl qo'llab-quvvatlanadi")
      }

      const table = isJson ? parseJson(text) : parseCsv(text)
      if (table.length < 2) {
        throw new Error("Faylda ma'lumot qatorlari topilmadi")
      }

      const [headers, ...records] = table
      setFile({name: selected.name, size: selected.size, headers, records})
      setMapping(headers.map(detect))
      setStep(2)
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  function pick(e: ChangeEvent<HTMLInputElement>) {
    load(e.target.files?.[0])
    e.target.value = ""
  }

  function drop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    load(e.dataTransfer.files[0])
  }

  function setField(index: number, key: string) {
    setMapping(mapping.map((item, i) => i === index ? key : item))
  }

  const columnOf = (key: string) => mapping.indexOf(key)
  const missing = FIELDS.filter((field) => field.required && columnOf(field.key) === -1)
  const rows: IRow[] = file ? file.records.map((record, index) => {
    const cell = (key: string) => (record[columnOf(key)] ?? "").trim()
    const pos = cell("part_of_speech")
    const part = partsOfSpeech.find((item) => item.short_title?.toLowerCase() === pos.toLowerCase() || item.title.toLowerCase() === pos.toLowerCase())
    const row = {line: index + 2, value: cell("value"), pos, short: cell("short_value"), meaning: cell("meaning"), cefr: cell("cefr").toLowerCase(), example: cell("example"), posId: part?.id ?? 0, error: ""}
    if (!row.value) {
      row.error = "So'z bo'sh"
    } else if (row.value.length > 128) {
      row.error = "So'z 128 belgidan oshmasligi kerak"
    } else if (!part) {
      row.error = "So'z turi topilmadi: " + (pos || "bo'sh")
    } else if (!row.meaning) {
      row.error = "Ma'no bo'sh"
    } else if (row.short.length > 128) {
      row.error = "Qisqa ma'no 128 belgidan oshmasligi kerak"
    } else if (row.cefr && !CEFR_LEVELS.includes(row.cefr)) {
      row.error = "CEFR daraja noto'g'ri: " + row.cefr
    }

    return row
  }) : []
  const validRows = rows.filter((row) => !row.error)
  const invalidRows = rows.filter((row) => row.error)
  const wordKeys = new Set(words.map((word) => word.value.toLowerCase() + "|" + word.part_of_speech_id))
  const keys = [...new Set(validRows.map((row) => row.value.toLowerCase() + "|" + row.posId))]
  const newCount = keys.filter((key) => !wordKeys.has(key)).length
  const existingCount = keys.length - newCount

  async function run() {
    if (!dictionary) {
      return
    }

    setRunning(true)
    setError("")
    setRowErrors([])
    setProgress(0)
    const wordMap = new Map(words.map((word) => [word.value.toLowerCase() + "|" + word.part_of_speech_id, word.id]))
    const meaningMap = new Map(meanings.map((meaning) => [meaning.word_id + "|" + meaning.value.toLowerCase(), meaning.id]))
    const exampleSet = new Set(examples.map((example) => example.meaning_id + "|" + example.value.toLowerCase()))
    const errors: IRowError[] = []
    const total = {words: 0, meanings: 0, examples: 0}
    for (const [index, row] of validRows.entries()) {
      try {
        const key = row.value.toLowerCase() + "|" + row.posId
        let wordId = wordMap.get(key)
        if (!wordId) {
          const word = await request<IWord>("/words", "POST", {dictionary_id: dictionary.id, part_of_speech_id: row.posId, value: row.value, normalized_value: row.value.toLowerCase()})
          wordId = word.id
          wordMap.set(key, wordId)
          total.words++
        }

        const meaningKey = wordId + "|" + row.meaning.toLowerCase()
        let meaningId = meaningMap.get(meaningKey)
        if (!meaningId) {
          const meaning = await request<IMeaning>("/meanings", "POST", {word_id: wordId, short_value: row.short || null, value: row.meaning, cefr_level: row.cefr || null})
          meaningId = meaning.id
          meaningMap.set(meaningKey, meaningId)
          total.meanings++
        }

        const exampleKey = meaningId + "|" + row.example.toLowerCase()
        if (row.example && !exampleSet.has(exampleKey)) {
          await request("/examples", "POST", {meaning_id: meaningId, value: row.example, usage: "umumiy"})
          exampleSet.add(exampleKey)
          total.examples++
        }
      } catch (e) {
        errors.push({line: row.line, message: getErrorMessage(e)})
      }

      setProgress(index + 1)
    }

    setRowErrors(errors)
    setCreated(total)
    setRunning(false)
    setFinished(true)
    onDone()
  }

  function next() {
    if (step === 2) {
      setStep(3)
    } else {
      run()
    }
  }

  const previewRows = rows.slice(0, 6)
  const percent = validRows.length ? Math.round(progress / validRows.length * 100) : 0

  return <>
    <div className="fixed inset-0 z-40 animate-[fade-in_180ms_ease-out] bg-[#11131673]" onClick={isRunning ? undefined : onClose} />
    <div className="fixed left-1/2 top-1/2 z-50 flex max-h-[92vh] w-[572px] -translate-x-1/2 -translate-y-1/2 animate-[fade-in_200ms_ease-out] flex-col gap-[20px] overflow-y-auto rounded-[24px] bg-white px-[28px] pb-[24px] pt-[26px] shadow-[0_24px_48px_-8px_#00000040]">
      <div className="flex items-start gap-[14px]">
        <div className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#E3F0EE]">
          <img src="/icons/admin/upload-accent.svg" alt="" className="size-[18px]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
          <p className="font-['Instrument_Serif'] text-[28px] leading-[1.1]">So'zlarni import qilish</p>
          <p className="text-[13px] leading-[1.45] text-[#636361]">CSV yoki JSON fayldan so'z, ma'no va misollarni birdaniga qo'shing.</p>
        </div>
        <button type="button" onClick={onClose} disabled={isRunning} className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#F5F7F7] hover:bg-[#EDEDED] disabled:opacity-40">
          <img src="/icons/admin/x.svg" alt="Yopish" className="size-[14px]" />
        </button>
      </div>

      <div className="flex items-center gap-[10px]">
        {STEPS.map((title, index) => {
          const number = index + 1
          const isDone = step > number || isFinished
          const isActive = step === number
          return <div key={title} className="flex flex-1 items-center gap-[10px] last:flex-none">
            <div className={"flex size-[24px] shrink-0 items-center justify-center rounded-full text-[12px] font-semibold " + (isDone ? "bg-[#1B6E66] text-white" : isActive ? "bg-[#1B6E66] text-white" : "bg-[#F5F7F7] text-[#8C8C88]")}>
              {isDone ? <img src="/icons/admin/check-white.svg" alt="" className="size-[12px]" /> : number}
            </div>
            <p className={"text-[13px] " + (isActive ? "font-semibold" : isDone ? "font-medium" : "text-[#8C8C88]")}>{title}</p>
            {index < STEPS.length - 1 && <div className={"h-px flex-1 " + (isDone ? "bg-[#1B6E66]" : "bg-[#D9D9D6]")} />}
          </div>
        })}
      </div>

      {error && <div className="flex items-center gap-[10px] rounded-[12px] bg-[#FDECEA] px-[14px] py-[12px] text-[13px] font-medium text-[#B42318]">
        <div className="size-[8px] shrink-0 rounded-full bg-[#B42318]" />
        {error}
      </div>}

      {step === 1 && <div className="flex flex-col gap-[16px]">
        <label className="flex flex-col gap-[8px]">
          <p className="text-[13px] font-medium">Qaysi lug'atga import qilinadi</p>
          <div className="relative">
            <select value={dictionaryId} onChange={(e) => setDictionaryId(e.target.value)} className="w-full cursor-pointer appearance-none rounded-[12px] border border-[#D9D9D6] bg-white py-[12px] pl-[14px] pr-[36px] text-[14px] outline-none focus:border-[#1B6E66]">
              {dictionaries.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
            <img src="/icons/admin/chevron-down.svg" alt="" className="pointer-events-none absolute right-[12px] top-1/2 size-[14px] -translate-y-1/2" />
          </div>
        </label>

        <div
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={"flex cursor-pointer flex-col items-center gap-[10px] rounded-[16px] border border-dashed px-[20px] py-[36px] " + (isDragging ? "border-[#1B6E66] bg-[#E3F0EE]" : "border-[#D9D9D6] bg-[#F5F7F7] hover:border-[#1B6E66]")}
        >
          <img src="/icons/admin/upload-accent.svg" alt="" className="size-[24px]" />
          <p className="text-[14px] font-semibold">Faylni shu yerga tashlang yoki tanlang</p>
          <p className="text-[12px] text-[#636361]">CSV yoki JSON · ustunlar: value, part_of_speech, short_value, meaning, cefr, example</p>
        </div>
        <input ref={input} type="file" accept=".csv,.tsv,.txt,.json" onChange={pick} className="hidden" />
      </div>}

      {step >= 2 && file && <div className="flex items-center gap-[12px] rounded-[14px] bg-[#F5F7F7] px-[14px] py-[12px]">
        <div className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white">
          <img src="/icons/admin/folder.svg" alt="" className="size-[16px]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <p className="truncate text-[14px] font-semibold">{file.name}</p>
          <p className="text-[12px] text-[#636361]">{formatNumber(file.records.length)} qator · {Math.max(1, Math.round(file.size / 1024))} KB · {dictionary?.title}</p>
        </div>
        {!isRunning && !isFinished && <button type="button" onClick={() => {
          setFile(null)
          setStep(1)
        }} className="text-[13px] font-semibold text-[#1B6E66]">Almashtirish</button>}
      </div>}

      {step === 2 && file && <>
        <div className="flex flex-col overflow-hidden rounded-[14px] border border-[#EAEAEA]">
          <div className="flex items-center bg-[#F5F7F7] px-[14px] py-[10px] text-[11px] font-semibold uppercase tracking-[0.66px] text-[#8C8C88]">
            <p className="flex-1">Fayldagi ustun</p>
            <img src="/icons/admin/arrow-right-muted.svg" alt="" className="size-[12px]" />
            <p className="w-[236px] pl-[16px]">BlackPearl maydoni</p>
          </div>
          {file.headers.map((header, index) => {
            const isEmpty = !mapping[index]
            return <div key={index} className="flex items-center border-t border-[#EAEAEA] px-[14px] py-[7px]">
              <p className="min-w-0 flex-1 truncate text-[13px]">{header}</p>
              <img src="/icons/admin/arrow-right-muted.svg" alt="" className="size-[12px]" />
              <div className="relative ml-[16px] w-[220px]">
                <select value={mapping[index] ?? ""} onChange={(e) => setField(index, e.target.value)} className={"w-full cursor-pointer appearance-none rounded-[8px] border bg-white py-[7px] pl-[10px] pr-[28px] text-[13px] outline-none " + (isEmpty ? "border-[#D97706] text-[#B45309]" : "border-[#D9D9D6]")}>
                  <option value="">— tanlanmagan</option>
                  {FIELDS.map((field) => <option key={field.key} value={field.key}>{field.title}</option>)}
                </select>
                <img src="/icons/admin/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-1/2 size-[12px] -translate-y-1/2" />
              </div>
            </div>
          })}
        </div>

        {missing.length > 0 ? <div className="flex items-center gap-[8px] rounded-[12px] bg-[#FFFBEB] px-[14px] py-[10px] text-[12px] text-[#92400E]">
          <img src="/icons/admin/alert-circle.svg" alt="" className="size-[13px] shrink-0" />
          Majburiy maydonlar moslashtirilmagan: {missing.map((field) => field.title).join(", ")}
        </div> : <div className="flex items-center gap-[8px] rounded-[12px] bg-[#E3F0EE] px-[14px] py-[10px] text-[12px] text-[#1B6E66]">
          <img src="/icons/admin/check-circle.svg" alt="" className="size-[14px] shrink-0" />
          {formatNumber(newCount)} ta yangi so'z qo'shiladi · {formatNumber(existingCount)} tasi allaqachon bor (o'tkazib yuboriladi){invalidRows.length > 0 ? " · " + invalidRows.length + " qatorda xato" : ""}
        </div>}
      </>}

      {step === 3 && file && <>
        <div className="flex gap-[8px]">
          <Pill tone="positive">{formatNumber(validRows.length)} ta to'g'ri qator</Pill>
          <Pill tone={invalidRows.length ? "warning" : "surface"}>{formatNumber(invalidRows.length)} ta xato</Pill>
          <Pill tone="accent">{formatNumber(newCount)} yangi so'z</Pill>
        </div>

        <div className="flex flex-col overflow-hidden rounded-[14px] border border-[#EAEAEA]">
          <div className="flex items-center gap-[8px] bg-[#F5F7F7] px-[14px] py-[10px] text-[11px] font-semibold uppercase tracking-[0.66px] text-[#8C8C88]">
            <p className="w-[28px]">№</p>
            <p className="w-[100px]">So'z</p>
            <p className="w-[44px]">Turi</p>
            <p className="min-w-0 flex-1">Ma'no</p>
            <p className="w-[44px]">CEFR</p>
          </div>
          {previewRows.map((row) => <div key={row.line} className={"flex items-center gap-[8px] border-t border-[#EAEAEA] px-[14px] py-[8px] text-[12px] " + (row.error ? "bg-[#FDECEA]" : "")}>
            <p className="w-[28px] text-[#8C8C88]">{row.line}</p>
            <p className="w-[100px] truncate font-medium">{row.value}</p>
            <p className="w-[44px] truncate text-[#636361]">{row.pos}</p>
            <p className="min-w-0 flex-1 truncate text-[#636361]">{row.error ? <span className="font-medium text-[#B42318]">{row.error}</span> : row.short || row.meaning}</p>
            <p className="w-[44px] uppercase text-[#636361]">{row.cefr}</p>
          </div>)}
          {rows.length > previewRows.length && <p className="border-t border-[#EAEAEA] px-[14px] py-[8px] text-[12px] text-[#8C8C88]">va yana {formatNumber(rows.length - previewRows.length)} ta qator</p>}
        </div>

        {invalidRows.length > previewRows.filter((row) => row.error).length && <div className="flex max-h-[96px] flex-col gap-[4px] overflow-y-auto rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px]">
          {invalidRows.map((row) => <p key={row.line} className="text-[12px] text-[#B42318]">{row.line}-qator: {row.error}</p>)}
        </div>}

        {(isRunning || isFinished) && <div className="flex flex-col gap-[8px]">
          <div className="flex items-center justify-between text-[12px]">
            <p className="font-medium">{isFinished ? "Import yakunlandi" : "Import qilinmoqda..."}</p>
            <p className="text-[#636361]">{progress} / {validRows.length}</p>
          </div>
          <div className="h-[6px] overflow-hidden rounded-full bg-[#F5F7F7]">
            <div className="h-full rounded-full bg-[#1B6E66]" style={{width: percent + "%"}} />
          </div>
          {isFinished && <p className="text-[12px] text-[#1B6E66]">{created.words} so'z, {created.meanings} ma'no, {created.examples} misol qo'shildi</p>}
          {rowErrors.length > 0 && <div className="flex max-h-[110px] flex-col gap-[4px] overflow-y-auto rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px]">
            {rowErrors.map((item) => <p key={item.line} className="text-[12px] text-[#B42318]">{item.line}-qator: {item.message}</p>)}
          </div>}
        </div>}
      </>}

      <div className="flex items-center justify-between gap-[10px]">
        <button type="button" onClick={() => download("namuna.csv", SAMPLE)} className="text-[13px] font-semibold text-[#1B6E66]">Namuna faylni yuklab olish</button>
        <div className="flex gap-[10px]">
          {isFinished ? <button type="button" onClick={onClose} className="rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#155A53]">Yopish</button> : <>
            {step > 1 && <button type="button" onClick={() => setStep(step - 1)} disabled={isRunning} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] py-[12px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:opacity-40">Orqaga</button>}
            {step === 1 && <button type="button" onClick={onClose} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] py-[12px] text-[14px] font-medium hover:bg-[#F5F7F7]">Bekor qilish</button>}
            {step > 1 && <button
              type="button"
              onClick={next}
              disabled={isRunning || missing.length > 0 || (step === 3 && validRows.length === 0)}
              className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <img src="/icons/admin/arrow-right.svg" alt="" className="size-[16px]" />
              {step === 2 ? "Davom etish" : isRunning ? "Import qilinmoqda..." : "Import qilish"}
            </button>}
          </>}
        </div>
      </div>
    </div>
  </>
}
