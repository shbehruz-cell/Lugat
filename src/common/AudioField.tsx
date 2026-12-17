import {type ChangeEvent,type DragEvent,useRef,useState} from "react"
import {getErrorMessage,request} from "./request.ts"

interface IUploaded {
  url: string
  name: string
}

interface AudioFieldProps {
  value: string
  onChange: (value: string) => void
  onBusyChange?: (isBusy: boolean) => void
}

const MAX_SIZE = 5 * 1024 * 1024

function fileName(url: string) {
  return decodeURIComponent(url.split("/").pop() ?? url)
}

export default function AudioField({value, onChange, onBusyChange}: AudioFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState("")
  const [error, setError] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  async function upload(file: File) {
    setError("")
    if (!file.type.startsWith("audio/")) {
      setError("Faqat audio fayl tanlang (mp3, wav, ogg, m4a)")
      return
    }

    if (file.size > MAX_SIZE) {
      setError("Fayl hajmi 5 MB dan oshmasligi kerak")
      return
    }

    const body = new FormData()
    body.append("file", file)
    setIsUploading(true)
    onBusyChange?.(true)
    try {
      const uploaded = await request<IUploaded>("/pronunciations/audio", "POST", body)
      setName(file.name)
      onChange(uploaded.url)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsUploading(false)
      onBusyChange?.(false)
    }
  }

  function onSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (file) {
      upload(file)
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) {
      upload(file)
    }
  }

  function remove() {
    setName("")
    setError("")
    onChange("")
  }

  return <div className="flex flex-col gap-[8px]">
    <p className="text-[13px] font-medium">Audio (ixtiyoriy)</p>
    <input ref={inputRef} type="file" accept="audio/*" onChange={onSelect} className="hidden" />

    {value
      ? <div className="flex animate-[fade-in_200ms_ease-out] flex-col gap-[10px] rounded-[14px] border border-[#EAEAEA] bg-[#F5F7F7] p-[12px]">
        <div className="flex items-center gap-[10px]">
          <span className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-[#1F201D]">
            <img src="/icons/volume.svg" alt="" className="size-[14px]" />
          </span>
          <p className="min-w-0 flex-1 truncate text-[13px] font-medium">{name || fileName(value)}</p>
          <button type="button" onClick={() => inputRef.current?.click()} className="cursor-pointer rounded-[8px] px-[10px] py-[6px] text-[13px] font-medium text-[#1B6E66] transition-colors duration-200 hover:bg-[#E3F0EE]">Almashtirish</button>
          <button type="button" onClick={remove} aria-label="Audioni olib tashlash" className="flex size-[30px] cursor-pointer items-center justify-center rounded-[8px] transition-colors duration-200 hover:bg-[#FDECEA]">
            <img src="/icons/admin/trash.svg" alt="" className="size-[16px]" />
          </button>
        </div>
        <audio key={value} src={value} controls preload="metadata" className="h-[36px] w-full" />
      </div>
      : <div
        role="button"
        tabIndex={0}
        onClick={() => !isUploading && inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={"flex cursor-pointer flex-col items-center gap-[6px] rounded-[14px] border border-dashed px-[16px] py-[18px] text-center transition-colors duration-200 " + (isDragging ? "border-[#1B6E66] bg-[#E3F0EE]" : "border-[#D9D9D6] hover:border-[#1B6E66] hover:bg-[#F5F7F7]")}
      >
        {isUploading
          ? <span className="size-[22px] animate-spin rounded-full border-2 border-[#D9D9D6] border-t-[#1B6E66]" />
          : <img src="/icons/admin/upload-accent.svg" alt="" className="size-[22px]" />}
        <p className="text-[13px] font-medium">{isUploading ? "Yuklanmoqda..." : "Audio faylni tanlang yoki shu yerga tashlang"}</p>
        <p className="text-[12px] text-[#8C8C88]">MP3, WAV, OGG, M4A · 5 MB gacha</p>
      </div>}

    {error && <p className="text-[12px] text-[#B42318]">{error}</p>}
  </div>
}
