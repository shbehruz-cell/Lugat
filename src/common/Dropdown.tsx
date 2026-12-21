import {useEffect,useRef,useState} from "react"

interface IDropdownProps<T extends string | number> {
  label: string
  value: T
  options: {value: T,title: string,hint?: string}[]
  onChange: (value: T) => void
  icon?: string
  isDisabled?: boolean
  align?: "left" | "right"
}

export default function Dropdown<T extends string | number>({label, value, options, onChange, icon, isDisabled, align = "left"}: IDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = options.find((option) => option.value === value)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function onClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [isOpen])

  function pick(item: T) {
    setIsOpen(false)
    if (item !== value) {
      onChange(item)
    }
  }

  return <div ref={ref} className="relative min-w-0">
    <button
      type="button"
      onClick={() => setIsOpen(!isOpen)}
      disabled={isDisabled}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-label={label}
      className={"flex w-full cursor-pointer items-center gap-[10px] rounded-[14px] border bg-white py-[9px] pl-[12px] pr-[10px] text-left transition-[border-color,box-shadow] duration-200 disabled:cursor-default disabled:opacity-60 " + (isOpen ? "border-[#1B6E66] shadow-[0_0_0_4px_rgba(27,110,102,0.12)]" : "border-[#EAEAEA] hover:border-[#D9D9D6]")}
    >
      {icon && <img src={icon} alt="" className="size-[16px] shrink-0" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[11px] font-medium tracking-[0.04em] text-[#8C8C88]">{label}</span>
        <span className="truncate text-[14px] font-semibold">{current?.title ?? "—"}</span>
      </span>
      <img src="/icons/admin/chevron-down.svg" alt="" className={"size-[14px] shrink-0 transition-transform duration-200 " + (isOpen ? "rotate-180" : "")} />
    </button>

    {isOpen && <div role="listbox" className={"absolute top-[calc(100%+6px)] z-30 flex min-w-full animate-[fade-down_160ms_ease-out] flex-col gap-[2px] rounded-[14px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_12px_28px_-8px_rgba(15,26,36,0.22)] " + (align === "right" ? "right-0" : "left-0")}>
      {options.map((option) => {
        const isActive = option.value === value
        return <button
          key={option.value}
          type="button"
          role="option"
          aria-selected={isActive}
          onClick={() => pick(option.value)}
          className={"flex cursor-pointer items-center gap-[10px] whitespace-nowrap rounded-[10px] px-[10px] py-[8px] text-left text-[14px] " + (isActive ? "bg-[#E3F0EE] font-semibold text-[#1B6E66]" : "hover:bg-[#F5F7F7]")}
        >
          <span className="flex-1">{option.title}</span>
          {option.hint && <span className="text-[12px] text-[#8C8C88]">{option.hint}</span>}
          {isActive && <img src="/icons/games/check.svg" alt="" className="size-[14px]" />}
        </button>
      })}
    </div>}
  </div>
}
