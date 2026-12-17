import {type ChangeEvent,type ReactNode,type SyntheticEvent,useEffect,useState} from "react"

const inputClass = "w-full rounded-[12px] border border-[#D9D9D6] bg-white py-[12px] pl-[14px] pr-[12px] text-[14px] leading-[1.45] outline-none placeholder:text-[#8C8C88] focus:border-[#1B6E66] focus:shadow-[0_0_0_0.5px_#1B6E66,0_0_0_4px_#1b6e661f]"

function Label({label, value, maxLength}: {label: string,value?: string,maxLength?: number}) {
  return <div className="flex items-start justify-between">
    <p className="text-[13px] font-medium">{label}</p>
    {maxLength && <p className="text-[12px] text-[#8C8C88]">{value?.length ?? 0} / {maxLength}</p>}
  </div>
}

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
  maxLength?: number
}

export function Field({label, value, onChange, placeholder, type = "text", required, maxLength}: FieldProps) {
  return <label className="flex min-w-0 flex-1 flex-col gap-[8px]">
    <Label label={label} value={value} maxLength={maxLength} />
    <input
      type={type}
      value={value}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      maxLength={maxLength}
      className={inputClass}
    />
  </label>
}

export function TextArea({label, value, onChange, placeholder, required}: FieldProps) {
  return <label className="flex flex-col gap-[8px]">
    <Label label={label} />
    <textarea
      value={value}
      onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      className={inputClass + " h-[84px] resize-none"}
    />
  </label>
}

interface SelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  icon?: string
  required?: boolean
  children: ReactNode
}

export function Select({label, value, onChange, icon, required, children}: SelectProps) {
  return <label className="flex min-w-0 flex-1 flex-col gap-[8px]">
    <Label label={label} />
    <div className="relative">
      {icon && <img src={icon} alt="" className="pointer-events-none absolute left-[14px] top-1/2 size-[16px] -translate-y-1/2" />}
      <select
        value={value}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
        required={required}
        className={inputClass + " cursor-pointer appearance-none pr-[36px] " + (icon ? "pl-[40px]" : "")}
      >
        {children}
      </select>
      <img src="/icons/admin/chevron-down.svg" alt="" className="pointer-events-none absolute right-[12px] top-1/2 size-[14px] -translate-y-1/2" />
    </div>
  </label>
}

interface FilterSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: {value: string,title: string}[]
}

export function FilterSelect({label, value, onChange, options}: FilterSelectProps) {
  return <div className="relative">
    <select
      value={value}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
      className="cursor-pointer appearance-none rounded-[10px] border border-[#D9D9D6] bg-white py-[8px] pl-[12px] pr-[32px] text-[13px] font-medium outline-none focus:border-[#1B6E66]"
    >
      {options.map((option) => <option key={option.value} value={option.value}>{label}: {option.title}</option>)}
    </select>
    <img src="/icons/admin/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-1/2 size-[14px] -translate-y-1/2" />
  </div>
}

export function SearchInput({value, onChange, placeholder}: {value: string,onChange: (value: string) => void,placeholder: string}) {
  return <div className="flex items-center gap-[8px] rounded-[10px] border border-[#D9D9D6] px-[12px] py-[9px] focus-within:border-[#1B6E66]">
    <img src="/icons/admin/search.svg" alt="" className="size-[15px]" />
    <input
      type="text"
      value={value}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-[260px] text-[13px] outline-none placeholder:text-[#8C8C88]"
    />
  </div>
}

export function Toolbar({search, children}: {search: ReactNode,children?: ReactNode}) {
  return <div className="flex items-center justify-between gap-[12px]">
    {search}
    <div className="flex gap-[8px]">{children}</div>
  </div>
}

export function Switch({checked, onChange}: {checked: boolean,onChange?: () => void}) {
  return <button type="button" onClick={onChange} disabled={!onChange} className="h-[20px] w-[34px] shrink-0">
    <img src={checked ? "/icons/admin/switch-on.svg" : "/icons/admin/switch-off.svg"} alt={checked ? "Yoqilgan" : "O'chirilgan"} className="h-[20px] w-[34px]" />
  </button>
}

export function ToggleRow({title, description, checked, onChange}: {title: string,description: string,checked: boolean,onChange: (checked: boolean) => void}) {
  return <div className="flex items-center gap-[12px] rounded-[12px] bg-[#F5F7F7] px-[14px] py-[12px]">
    <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
      <p className="text-[14px] font-semibold">{title}</p>
      <p className="text-[12px] text-[#636361]">{description}</p>
    </div>
    <Switch checked={checked} onChange={() => onChange(!checked)} />
  </div>
}

const pillTones = {
  surface: "bg-[#F5F7F7] text-[#636361]",
  accent: "bg-[#E3F0EE] text-[#1B6E66]",
  warning: "bg-[#FFFBEB] text-[#92400E]",
  positive: "bg-[#DCFAE5] text-[#04250E]",
}

export function Pill({children, tone = "surface", small}: {children: ReactNode,tone?: keyof typeof pillTones,small?: boolean}) {
  return <p className={"shrink-0 whitespace-nowrap rounded-full px-[10px] py-[4px] font-medium " + (small ? "text-[11px] " : "text-[12px] ") + pillTones[tone]}>
    {children}
  </p>
}

export function Presets({items}: {items: {title: string,isActive: boolean,onClick: () => void}[]}) {
  if (items.length === 0) {
    return null
  }

  return <div className="flex flex-wrap items-center gap-[6px]">
    <p className="text-[12px] text-[#8C8C88]">Tez tanlash:</p>
    {items.map((item) => <button
      key={item.title}
      type="button"
      onClick={item.onClick}
      className={"rounded-full px-[10px] py-[5px] text-[12px] font-medium " + (item.isActive ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#F5F7F7] text-[#636361] hover:bg-[#EDEDED]")}
    >
      {item.title}
    </button>)}
  </div>
}

export function IconCircle({icon, size = 34, isActive = true}: {icon: string,size?: number,isActive?: boolean}) {
  return <div style={{width: size, height: size}} className={"flex shrink-0 items-center justify-center rounded-full " + (isActive ? "bg-[#E3F0EE]" : "bg-[#F5F7F7]")}>
    <img src={icon} alt="" className={size > 34 ? "size-[18px]" : "size-[16px]"} />
  </div>
}

export function ErrorBox({error}: {error: string}) {
  if (!error) {
    return null
  }

  return <div className="flex items-center gap-[10px] rounded-[12px] bg-[#FEECEB] px-[14px] py-[12px] text-[13px] font-medium text-[#B42318]">
    <div className="size-[8px] shrink-0 rounded-full bg-[#B42318]" />
    {error}
  </div>
}

interface TableProps {
  head: [string, string][]
  count: number
  children: ReactNode
}

export function Table({head, count, children}: TableProps) {
  return <div className="flex w-full flex-col rounded-[18px] border border-[#EAEAEA] bg-white">
    <div className="flex items-center gap-[12px] rounded-t-[18px] bg-[#F5F7F7] py-[12px] pl-[20px] pr-[16px]">
      {head.map(([title, width]) => <p key={title} className={"shrink-0 text-[11px] font-semibold uppercase tracking-[0.66px] text-[#8C8C88] " + width}>{title}</p>)}
    </div>
    {children}
    {count === 0 && <p className="border-t border-[#EAEAEA] py-[28px] text-center text-[14px] text-[#636361]">Hech narsa topilmadi</p>}
  </div>
}

export function TableRow({children}: {children: ReactNode}) {
  return <div className="flex items-center gap-[12px] border-t border-[#EAEAEA] py-[14px] pl-[20px] pr-[16px]">{children}</div>
}

export function Cell({width, children}: {width: string,children: ReactNode}) {
  return <div className={"flex min-w-0 shrink-0 items-center gap-[8px] " + width}>{children}</div>
}

export function TitleCell({width, icon, isActive, title, subtitle}: {width: string,icon?: string,isActive?: boolean,title: ReactNode,subtitle?: ReactNode}) {
  return <Cell width={width}>
    {icon && <IconCircle icon={icon} isActive={isActive} />}
    <div className="flex min-w-0 flex-col gap-[2px]">
      <p className="truncate text-[14px] font-semibold">{title}</p>
      {subtitle && <p className="truncate text-[12px] text-[#8C8C88]">{subtitle}</p>}
    </div>
  </Cell>
}

export interface IMenuItem {
  title: string
  description?: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
  icon?: string
  locked?: boolean
}

export function RowActions({onEdit, items, canEdit = true}: {onEdit: () => void,items: IMenuItem[],canEdit?: boolean}) {
  const [isOpen, setIsOpen] = useState(false)
  return <div className="flex flex-1 items-center justify-end gap-[6px]">
    <button type="button" onClick={onEdit} disabled={!canEdit} title={canEdit ? undefined : "Tahrirlash uchun ruxsat yo'q"} className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white">
      <img src="/icons/admin/pencil.svg" alt="" className="size-[16px]" />
      Tahrirlash
    </button>

    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={"flex size-[38px] items-center justify-center rounded-full " + (isOpen ? "bg-[#1F201D]" : "bg-[#F5F7F7] hover:bg-[#EDEDED]")}
      >
        <img src="/icons/admin/ellipsis.svg" alt="Boshqa amallar" className={"size-[16px] " + (isOpen ? "invert" : "")} />
      </button>

      {isOpen && <>
        <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
        <div className="absolute right-0 top-[44px] z-20 flex w-[260px] animate-[fade-down_160ms_ease-out] flex-col rounded-[14px] border border-[#EAEAEA] bg-white p-[6px] shadow-[0_12px_24px_-4px_rgba(15,26,36,0.16)]">
          {items.map((item) => <button
            key={item.title}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              setIsOpen(false)
              item.onClick()
            }}
            className={"flex items-center gap-[10px] rounded-[10px] px-[10px] py-[8px] text-left hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent " + (item.danger ? "mt-[4px] border-t border-[#EAEAEA] text-[#B42318]" : "")}
          >
            {item.icon && <img src={item.icon} alt="" className="size-[16px] shrink-0" />}
            <div className="flex min-w-0 flex-1 flex-col gap-[1px]">
              <p className="text-[13px] font-medium">{item.title}</p>
              {item.description && <p className={"text-[11px] " + (item.danger ? "text-[#E08A80]" : "text-[#8C8C88]")}>{item.description}</p>}
            </div>
            {item.locked && <img src="/icons/admin/lock.svg" alt="" className="size-[14px] shrink-0" />}
          </button>)}
        </div>
      </>}
    </div>
  </div>
}

interface ModalProps {
  icon: string
  title: string
  description: string
  error: string
  onClose: () => void
  onSubmit: (e: SyntheticEvent<HTMLFormElement>) => void
  submitText: string
  isSide?: boolean
  isDanger?: boolean
  isPending?: boolean
  children?: ReactNode
  subtitle?: string
  tabs?: {title: string,isActive: boolean,onClick: () => void,isDanger?: boolean}[]
  isDirty?: boolean
  footerLeft?: ReactNode
  submitIcon?: string
  submitDisabled?: boolean
}

export function Modal({icon, title, description, error, onClose, onSubmit, submitText, isSide, isDanger, isPending, children, subtitle, tabs, isDirty, footerLeft, submitIcon, submitDisabled}: ModalProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  return <>
    <div className="fixed inset-0 z-40 animate-[fade-in_180ms_ease-out] bg-[#11131673]" onClick={onClose} />
    <form
      onSubmit={onSubmit}
      className={"fixed z-50 flex flex-col gap-[20px] overflow-y-auto bg-white px-[28px] pb-[24px] pt-[26px] shadow-[0_24px_48px_-8px_#00000040] " +
        (isSide ? "right-0 top-0 h-screen w-[500px] animate-[slide-in-right_240ms_ease-out] rounded-l-[24px]" : "left-1/2 top-1/2 max-h-[92vh] w-[560px] -translate-x-1/2 -translate-y-1/2 animate-[fade-in_200ms_ease-out] rounded-[24px]")}
    >
      <div className="flex items-start gap-[14px]">
        <div className={"flex size-[42px] shrink-0 items-center justify-center rounded-full " + (isDanger ? "bg-[#FEECEB]" : "bg-[#E3F0EE]")}>
          <img src={icon} alt="" className="size-[18px]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
          <p className="font-['Instrument_Serif'] text-[28px] leading-[1.1]">{title}</p>
          <p className="text-[13px] leading-[1.45] text-[#636361]">{subtitle ?? description}</p>
        </div>
        <button type="button" onClick={onClose} className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#F5F7F7] hover:bg-[#EDEDED]">
          <img src="/icons/admin/x.svg" alt="Yopish" className="size-[14px]" />
        </button>
      </div>

      {tabs && <div className="-mt-[6px] flex gap-[20px] border-b border-[#EAEAEA]">
        {tabs.map((tab) => <button
          key={tab.title}
          type="button"
          onClick={tab.onClick}
          className={"-mb-px pb-[10px] text-[14px] " + (tab.isActive ? "border-b-2 border-[#1B6E66] font-semibold " : "font-medium text-[#636361] hover:text-[#1F201D] ") + (tab.isDanger ? "text-[#B42318] hover:text-[#B42318]" : "")}
        >
          {tab.title}
        </button>)}
      </div>}

      <ErrorBox error={error} />

      {children && <div className="flex flex-col gap-[20px]">{children}</div>}

      <div className={"flex items-center gap-[10px] " + (isSide ? "mt-auto justify-between border-t border-[#EAEAEA] pt-[18px]" : "justify-end")}>
        {footerLeft ?? (isSide && isDirty ? <div className="flex items-center gap-[8px]">
          <div className="size-[6px] rounded-full bg-[#D97706]" />
          <p className="text-[12px] text-[#B45309]">Saqlanmagan o'zgarishlar bor</p>
        </div> : isSide ? <div /> : null)}
        <div className={"flex gap-[10px] " + (footerLeft && !isSide ? "ml-auto" : "")}>
          <button type="button" onClick={onClose} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] py-[12px] text-[14px] font-medium hover:bg-[#F5F7F7]">
            Bekor qilish
          </button>
          <button type="submit" disabled={isPending || submitDisabled} className={"flex items-center gap-[8px] rounded-[12px] px-[18px] py-[12px] text-[14px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 " + (isDanger ? "bg-[#B42318] hover:bg-[#9A1D14]" : "bg-[#1B6E66] hover:bg-[#155A53]")}>
            {(submitIcon || (!isDanger && !isSide)) && <img src={submitIcon ?? "/icons/admin/plus.svg"} alt="" className="size-[16px]" />}
            {isPending ? "Saqlanmoqda..." : submitText}
          </button>
        </div>
      </div>
    </form>
  </>
}

interface ConfirmDeleteProps {
  name: string
  error: string
  onClose: () => void
  onConfirm: () => void
  isPending?: boolean
  title?: string
  warnings?: string[]
  requireName?: boolean
  footerLeft?: ReactNode
}

export function ConfirmDelete({name, error, onClose, onConfirm, isPending, title, warnings, requireName, footerLeft}: ConfirmDeleteProps) {
  const [typed, setTyped] = useState("")
  function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    onConfirm()
  }

  return <Modal
    icon="/icons/admin/trash.svg"
    title={title ?? "O'chirishni tasdiqlang"}
    description={"«" + name + "» butunlay o'chiriladi. Bu amalni ortga qaytarib bo'lmaydi."}
    error={error}
    onClose={onClose}
    onSubmit={submit}
    submitText={requireName ? "Butunlay o'chirish" : "Ha, o'chirish"}
    submitIcon={requireName ? "/icons/admin/trash-white.svg" : undefined}
    submitDisabled={Boolean(requireName) && typed.trim() !== name}
    footerLeft={footerLeft}
    isDanger
    isPending={isPending}
  >
    {warnings && warnings.length > 0 && <div className="flex flex-col gap-[8px] rounded-[12px] bg-[#FDECEA] px-[14px] py-[12px]">
      {warnings.map((warning) => <div key={warning} className="flex items-center gap-[8px] text-[12px] text-[#B42318]">
        <img src="/icons/admin/alert-circle.svg" alt="" className="size-[13px] shrink-0" />
        {warning}
      </div>)}
    </div>}
    {requireName && <label className="flex flex-col gap-[8px]">
      <p className="text-[13px] font-medium">Tasdiqlash uchun lug'at nomini yozing</p>
      <input
        value={typed}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setTyped(e.target.value)}
        className={inputClass + " border-[#B42318] focus:border-[#B42318]"}
      />
    </label>}
  </Modal>
}
