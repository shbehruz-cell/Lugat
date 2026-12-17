import {type ReactNode,type SyntheticEvent,useEffect,useState} from "react"
import {useLoaderData,useRevalidator} from "react-router"
import {getErrorMessage,hasPermission,request} from "../../common/request.ts"
import {Cell,ErrorBox,Field,FilterSelect,Modal,Pill,Select,Table,TableRow,TitleCell} from "../../common/fields.tsx"

export interface IRole {
  id: number
  title: string
  description: string | null
}

export interface IPermission {
  id: number
  resource: string
  action: string
  description: string | null
}

export interface IAccessUser {
  id: number
  username: string
  first_name: string
  last_name: string
  created_at: string
}

export interface IPasswordRequest {
  id: number
  user_id: number
  is_resolved: boolean
  created_at: string
  user: {id: number,username: string}
}

interface IRolePermission {
  permission_id: number
}

interface IUserRole {
  role_id: number
}

interface IToast {
  title: string
  detail: string
  action?: {title: string,onClick: () => void}
}

type ModalState = "role" | "user" | IPasswordRequest | null

const ACTIONS = [
  {action: "read", title: "Ko'rish"},
  {action: "create", title: "Yaratish"},
  {action: "update", title: "Tahrirlash"},
  {action: "delete", title: "O'chirish"},
]

const RESOURCES: Record<string, {title: string,icon: string}> = {
  dictionaries: {title: "Lug'atlar", icon: "book-open"},
  words: {title: "So'zlar", icon: "languages"},
  meanings: {title: "Ma'nolar", icon: "list"},
  examples: {title: "Misollar", icon: "corner-down"},
  users: {title: "Foydalanuvchilar", icon: "users-muted"},
  roles: {title: "Rollar", icon: "shield-row"},
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const emptyRoleForm = {title: "", description: "", template: ""}
const emptyUserForm = {username: "", first_name: "", last_name: "", phone_number: "", gender: "male", birth_date: "", role_id: ""}
const inputClass = "w-full rounded-[12px] border border-[#D9D9D6] bg-white py-[12px] pl-[14px] pr-[12px] text-[14px] leading-[1.45] outline-none placeholder:text-[#8C8C88] focus:border-[#1B6E66] focus:shadow-[0_0_0_0.5px_#1B6E66,0_0_0_4px_#1b6e661f]"

async function optional<T>(url: string): Promise<T[]> {
  try {
    return (await request<T[]>(url)) ?? []
  } catch (e) {
    if (e instanceof Response) {
      throw e
    }

    return []
  }
}

export async function accessLoader() {
  const [roles, permissions, users, passwordRequests] = await Promise.all([
    optional<IRole>("/roles"),
    optional<IPermission>("/permissions"),
    optional<IAccessUser>("/users"),
    optional<IPasswordRequest>("/password-requests?is_resolved=false"),
  ])
  const [rolePermissions, userRoles] = await Promise.all([
    Promise.all(roles.map((role) => optional<IRolePermission>("/roles/" + role.id + "/permissions"))),
    Promise.all(users.map((user) => optional<IUserRole>("/users/" + user.id + "/roles"))),
  ])
  return {
    roles,
    permissions,
    users,
    passwordRequests,
    permissionIds: Object.fromEntries(roles.map((role, index) => [role.id, rolePermissions[index].map((item) => item.permission_id)])) as Record<number, number[]>,
    roleIds: Object.fromEntries(users.map((user, index) => [user.id, userRoles[index].map((item) => item.role_id)])) as Record<number, number[]>,
  }
}

function generatePassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length])
  return chars.slice(0, 3).join("") + "-" + chars.slice(3, 7).join("") + "-" + chars.slice(7).join("")
}

function resourceTitle(resource: string) {
  return RESOURCES[resource]?.title ?? resource.charAt(0).toUpperCase() + resource.slice(1)
}

function sameSet(a: Set<number>, b: Set<number>) {
  return a.size === b.size && [...a].every((id) => b.has(id))
}

function PasswordBox({value, onRegenerate}: {value: string,onRegenerate: () => void}) {
  const [isCopied, setIsCopied] = useState(false)
  async function copy() {
    await navigator.clipboard.writeText(value)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 1500)
  }

  return <div className="flex flex-col gap-[8px]">
    <p className="text-[13px] font-medium">Vaqtinchalik parol</p>
    <div className="flex items-center gap-[10px] rounded-[12px] border border-[#EAEAEA] bg-[#F5F7F7] py-[8px] pl-[14px] pr-[8px]">
      <img src="/icons/access/key.svg" alt="" className="size-[16px]" />
      <p className="flex-1 text-[14px]">{value}</p>
      <button type="button" onClick={onRegenerate} className="px-[8px] text-[12px] font-medium text-[#636361] hover:text-[#1F201D]">Yangilash</button>
      <button type="button" onClick={copy} className="flex items-center gap-[8px] rounded-[10px] border border-[#D9D9D6] bg-white px-[14px] py-[8px] text-[13px] font-medium hover:bg-[#F5F7F7]">
        <img src="/icons/access/folder.svg" alt="" className="size-[16px]" />
        {isCopied ? "Nusxalandi" : "Nusxa"}
      </button>
    </div>
    <p className="text-[12px] text-[#8C8C88]">Parol faqat hozir ko'rinadi — foydalanuvchiga xavfsiz yo'l bilan yuboring.</p>
  </div>
}

function Checkbox({checked, onChange, disabled}: {checked: boolean,onChange: () => void,disabled: boolean}) {
  return <button
    type="button"
    onClick={onChange}
    disabled={disabled}
    className={"flex size-[22px] items-center justify-center rounded-[6px] disabled:cursor-not-allowed disabled:opacity-50 " + (checked ? "bg-[#1B6E66]" : "border-[1.5px] border-[#D9D9D6] bg-white")}
  >
    {checked && <img src="/icons/access/check.svg" alt="Yoqilgan" className="size-[14px]" />}
  </button>
}

function TabButton({isActive, onClick, children, count}: {isActive: boolean,onClick: () => void,children: ReactNode,count: number}) {
  return <button
    type="button"
    onClick={onClick}
    className={"-mb-px flex shrink-0 items-center gap-[6px] whitespace-nowrap pb-[12px] text-[14px] " + (isActive ? "border-b-2 border-[#1B6E66] font-semibold" : "font-medium text-[#636361] hover:text-[#1F201D]")}
  >
    {children}
    <p className={"rounded-full px-[10px] py-[4px] text-[11px] font-medium " + (isActive ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#F5F7F7] text-[#8C8C88]")}>{count}</p>
  </button>
}

export default function Access() {
  const {roles, permissions, users, passwordRequests, permissionIds, roleIds} = useLoaderData<typeof accessLoader>()
  const revalidator = useRevalidator()
  const [tab, setTab] = useState("roles")
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, number[]>>({})
  const [isSaved, setIsSaved] = useState(false)
  const [modal, setModal] = useState<ModalState>(null)
  const [roleForm, setRoleForm] = useState(emptyRoleForm)
  const [userForm, setUserForm] = useState(emptyUserForm)
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isPending, setIsPending] = useState(false)
  const [toast, setToast] = useState<IToast | null>(null)
  const canCreateRole = hasPermission("roles:create")
  const canCreateUser = hasPermission("users:create")
  const canAssign = hasPermission("roles:assign-permission")
  const canAssignRole = hasPermission("users:assign-role")
  const canResolve = hasPermission("password-requests:update")
  const canResetPassword = hasPermission("users:update")
  const role = roles.find((item) => item.id === selectedId) ?? roles[0]
  const saved = new Set(role ? permissionIds[role.id] ?? [] : [])
  const current = new Set(role ? drafts[role.id] ?? [...saved] : [])
  const isDirty = !sameSet(saved, current)
  const userCount = (roleId: number) => users.filter((user) => roleIds[user.id]?.includes(roleId)).length
  const resources = [...new Set(permissions.map((permission) => permission.resource))]
    .sort((a, b) => (Object.keys(RESOURCES).indexOf(a) + 1 || 99) - (Object.keys(RESOURCES).indexOf(b) + 1 || 99) || a.localeCompare(b))
  const hasExtra = permissions.some((permission) => !ACTIONS.some((item) => item.action === permission.action))
  const dangerous = resources.filter((resource) => permissions.some((permission) => permission.resource === resource && permission.action === "delete" && current.has(permission.id)))

  useEffect(() => {
    if (!toast) {
      return
    }

    const timer = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(timer)
  }, [toast])

  function find(resource: string, action: string) {
    return permissions.find((permission) => permission.resource === resource && permission.action === action)
  }

  async function run(action: () => Promise<void>) {
    if (isPending) {
      return false
    }

    setIsPending(true)
    setError("")
    try {
      await action()
      return true
    } catch (e) {
      setError(getErrorMessage(e))
      return false
    } finally {
      await revalidator.revalidate()
      setIsPending(false)
    }
  }

  async function apply(roleId: number, add: number[], remove: number[]) {
    for (const id of add) {
      await request("/roles/" + roleId + "/permissions", "POST", {permission_id: id})
    }

    for (const id of remove) {
      await request("/roles/" + roleId + "/permissions/" + id, "DELETE")
    }
  }

  function toggle(permissionId: number) {
    if (!role || !canAssign) {
      return
    }

    const next = new Set(current)
    if (!next.delete(permissionId)) {
      next.add(permissionId)
    }

    setDrafts({...drafts, [role.id]: [...next]})
    setIsSaved(false)
  }

  function discard() {
    if (!role) {
      return
    }

    setDrafts(Object.fromEntries(Object.entries(drafts).filter(([id]) => Number(id) !== role.id)))
    setError("")
  }

  async function save() {
    if (!role) {
      return
    }

    const add = [...current].filter((id) => !saved.has(id))
    const remove = [...saved].filter((id) => !current.has(id))
    const target = role
    if (await run(() => apply(target.id, add, remove))) {
      discard()
      setIsSaved(true)
      setToast({
        title: target.title + " roli yangilandi",
        detail: userCount(target.id) ? userCount(target.id) + " foydalanuvchiga darhol ta'sir qiladi" : "Hali foydalanuvchi biriktirilmagan",
        action: {
          title: "Bekor qilish",
          onClick: async () => {
            setToast(null)
            await run(() => apply(target.id, remove, add))
            setIsSaved(false)
          },
        },
      })
    }
  }

  function openRole() {
    setError("")
    setRoleForm({...emptyRoleForm, template: "empty"})
    setModal("role")
  }

  function openUser() {
    setError("")
    setPassword(generatePassword())
    setUserForm({...emptyUserForm, role_id: String((roles.find((item) => item.title === "learner") ?? roles[0])?.id ?? "")})
    setModal("user")
  }

  function openReset(passwordRequest: IPasswordRequest) {
    setError("")
    setPassword(generatePassword())
    setModal(passwordRequest)
  }

  function closeModal() {
    setError("")
    setModal(null)
  }

  async function submitRole(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const title = roleForm.title.trim()
    if (!/^[a-z]+(-[a-z]+)*$/.test(title)) {
      setError("Rol nomi faqat kichik lotin harflari va tiredan iborat bo'lishi kerak")
      return
    }

    const template = permissionIds[Number(roleForm.template)] ?? []
    let created: IRole | undefined
    if (await run(async () => {
      created = await request<IRole>("/roles", "POST", {title, ...(roleForm.description.trim() && {description: roleForm.description.trim()})})
      await apply(created.id, template, [])
    })) {
      if (created) {
        setSelectedId(created.id)
      }

      setTab("roles")
      setIsSaved(false)
      setModal(null)
      setToast({title: title + " roli yaratildi", detail: "Endi ruxsatlarni sozlashingiz mumkin"})
    }
  }

  async function submitUser(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const username = userForm.username.trim()
    if (users.some((user) => user.username === username)) {
      setError("Bu foydalanuvchi nomi band")
      return
    }

    const generated = password
    if (await run(async () => {
      const created = await request<{id: number}>("/users", "POST", {
        username,
        first_name: userForm.first_name.trim(),
        last_name: userForm.last_name.trim(),
        phone_number: userForm.phone_number.trim(),
        gender: userForm.gender,
        birth_date: userForm.birth_date,
        password: generated,
      })
      if (userForm.role_id && canAssignRole) {
        await request("/users/" + created.id + "/roles", "POST", {role_id: Number(userForm.role_id)})
      }
    })) {
      setModal(null)
      setToast({
        title: username + " yaratildi",
        detail: "Vaqtinchalik parol: " + generated,
        action: {title: "Nusxa", onClick: () => navigator.clipboard.writeText(generated)},
      })
    }
  }

  async function submitReset(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (typeof modal !== "object" || modal === null) {
      return
    }

    const target = modal
    const generated = password
    if (await run(async () => {
      await request("/users/" + target.user_id, "PATCH", {password: generated})
      await request("/password-requests/" + target.id, "PATCH", {is_resolved: true})
    })) {
      setModal(null)
      setToast({
        title: target.user.username + " uchun yangi parol berildi",
        detail: "Vaqtinchalik parol: " + generated,
        action: {title: "Nusxa", onClick: () => navigator.clipboard.writeText(generated)},
      })
    }
  }

  async function resolve(passwordRequest: IPasswordRequest) {
    await run(async () => {
      await request("/password-requests/" + passwordRequest.id, "PATCH", {is_resolved: true})
    })
  }

  async function changeRole(userId: number, value: string) {
    const previous = roleIds[userId] ?? []
    await run(async () => {
      for (const id of previous) {
        await request("/users/" + userId + "/roles/" + id, "DELETE")
      }

      if (value) {
        await request("/users/" + userId + "/roles", "POST", {role_id: Number(value)})
      }
    })
  }

  const username = userForm.username.trim()
  const isTaken = users.some((user) => user.username === username)

  return <div className="flex flex-col gap-[22px]">
    <div className="flex items-end justify-between">
      <div className="flex flex-col gap-[8px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.88px] text-[#8C8C88]">Boshqaruv</p>
        <h1 className="font-['Instrument_Serif'] text-[52px] leading-[1.05]">Kirish huquqlari</h1>
        <p className="text-[14px] text-[#636361]">Kim nimani ko'ra va o'zgartira olishini bir joyda boshqaring.</p>
      </div>
      <div className="flex gap-[8px]">
        <button
          type="button"
          onClick={openUser}
          disabled={!canCreateUser}
          className="flex items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <img src="/icons/access/users.svg" alt="" className="size-[16px]" />
          Foydalanuvchi qo'shish
        </button>
        <button
          type="button"
          onClick={openRole}
          disabled={!canCreateRole}
          className="flex items-center gap-[8px] rounded-[12px] bg-[#1F201D] px-[16px] py-[11px] text-[14px] font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          <img src="/icons/access/plus-white.svg" alt="" className="size-[16px]" />
          Rol qo'shish
        </button>
      </div>
    </div>

    <div className="flex gap-[22px] border-b border-[#EAEAEA]">
      <TabButton isActive={tab === "roles"} onClick={() => setTab("roles")} count={roles.length}>Rollar</TabButton>
      <TabButton isActive={tab === "permissions"} onClick={() => setTab("permissions")} count={permissions.length}>Ruxsatlar</TabButton>
      <TabButton isActive={tab === "users"} onClick={() => setTab("users")} count={users.length}>Foydalanuvchilar</TabButton>
    </div>

    {!modal && <ErrorBox error={error} />}

    {passwordRequests.length > 0 && <div className="flex flex-col gap-[8px] rounded-[18px] bg-[#FFFBEB] px-[20px] py-[16px]">
      <div className="flex items-center gap-[8px]">
        <img src="/icons/access/alert-triangle.svg" alt="" className="size-[15px]" />
        <p className="text-[14px] font-semibold text-[#92400E]">Parolni tiklash so'rovlari · {passwordRequests.length}</p>
      </div>
      {passwordRequests.map((item) => <div key={item.id} className="flex items-center gap-[10px] rounded-[12px] bg-white py-[10px] pl-[14px] pr-[12px]">
        <p className="flex-1 text-[13px]"><span className="font-semibold">{item.user.username}</span> parolni tiklashni so'rayapti · {item.created_at.slice(0, 10)}</p>
        <button type="button" onClick={() => openReset(item)} disabled={!canResetPassword || !canResolve} className="rounded-[10px] bg-[#1B6E66] px-[14px] py-[7px] text-[13px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:opacity-40">
          Yangi parol berish
        </button>
        <button type="button" onClick={() => resolve(item)} disabled={!canResolve || isPending} className="rounded-[10px] border border-[#D9D9D6] bg-white px-[14px] py-[7px] text-[13px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-40">
          Hal qilindi
        </button>
      </div>)}
    </div>}

    {tab === "roles" && <div className="flex items-start gap-[22px]">
      <div className="flex w-[300px] shrink-0 flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] px-[14px] pb-[14px] pt-[16px]">
        <p className="text-[15px] font-semibold">Rollar</p>
        {roles.map((item) => {
          const isSelected = item.id === role?.id
          const tone = item.title === "admin" ? "danger" : isSelected ? "accent" : "muted"
          const count = userCount(item.id)
          return <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedId(item.id)
              setIsSaved(false)
              setError("")
            }}
            className={"flex items-center gap-[12px] rounded-[14px] bg-white p-[12px] text-left " + (isSelected ? "border-[1.5px] border-[#1B6E66]" : "border-[1.5px] border-transparent hover:border-[#EAEAEA]")}
          >
            <div className={"flex size-[34px] shrink-0 items-center justify-center rounded-full " + (tone === "danger" ? "bg-[#B423181F]" : tone === "accent" ? "bg-[#1B6E661F]" : "bg-[#6363611F]")}>
              <img src={"/icons/access/shield-" + tone + ".svg"} alt="" className="size-[16px]" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <p className="truncate text-[14px] font-semibold">{item.title}</p>
              <p className="truncate text-[12px] text-[#636361]">{item.description || "Tavsif yo'q"}</p>
            </div>
            <Pill small>{count} kishi</Pill>
          </button>
        })}
        <button type="button" onClick={openRole} disabled={!canCreateRole} className="flex items-center justify-center gap-[8px] rounded-[14px] border border-dashed border-[#D9D9D6] py-[12px] text-[13px] font-medium text-[#636361] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">
          <img src="/icons/admin/plus.svg" alt="" className="size-[14px] invert-[0.45]" />
          Yangi rol
        </button>
      </div>

      {role ? <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[#EAEAEA] bg-white">
        <div className="flex items-center justify-between py-[16px] pl-[20px] pr-[16px]">
          <div className="flex flex-col gap-[2px]">
            <p className="text-[16px] font-semibold">{role.title} — ruxsatlar</p>
            <p className={"text-[12px] " + (isSaved && !isDirty ? "text-[#1B6E66]" : "text-[#636361]")}>
              {current.size} / {permissions.length} ruxsat yoqilgan{isDirty ? " · o'zgarishlar saqlanmagan" : isSaved ? " · hammasi saqlangan" : ""}
            </p>
          </div>
          <div className="flex gap-[8px]">
            <button type="button" onClick={discard} disabled={!isDirty || isPending} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white">
              Bekor qilish
            </button>
            <button type="button" onClick={save} disabled={!isDirty || isPending || !canAssign} className="flex items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[16px] py-[11px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:cursor-not-allowed disabled:bg-[#99C7C4]">
              <img src="/icons/access/save.svg" alt="" className="size-[16px]" />
              {isPending ? "Saqlanmoqda..." : "Saqlash"}
            </button>
          </div>
        </div>

        <div className="flex items-center bg-[#F5F7F7] py-[10px] pl-[20px] pr-[16px]">
          <p className="w-[240px] shrink-0 text-[11px] font-semibold uppercase tracking-[0.66px] text-[#8C8C88]">Resurs</p>
          {ACTIONS.map((item) => <p key={item.action} className="w-[110px] shrink-0 text-center text-[11px] font-semibold uppercase tracking-[0.66px] text-[#8C8C88]">{item.title}</p>)}
          {hasExtra && <p className="min-w-0 flex-1 pl-[12px] text-[11px] font-semibold uppercase tracking-[0.66px] text-[#8C8C88]">Boshqa</p>}
        </div>

        {resources.map((resource) => <div key={resource} className="flex items-center border-t border-[#EAEAEA] py-[12px] pl-[20px] pr-[16px]">
          <div className="flex w-[240px] shrink-0 items-center gap-[12px]">
            <div className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-[#F5F7F7]">
              <img src={"/icons/access/" + (RESOURCES[resource]?.icon ?? "shield-row") + ".svg"} alt="" className="size-[15px]" />
            </div>
            <div className="flex min-w-0 flex-col gap-[1px]">
              <p className="truncate text-[14px] font-semibold">{resourceTitle(resource)}</p>
              <p className="truncate text-[12px] text-[#8C8C88]">{resource}</p>
            </div>
          </div>
          {ACTIONS.map((item) => {
            const permission = find(resource, item.action)
            return <div key={item.action} className="flex w-[110px] shrink-0 items-center justify-center">
              {permission ? <Checkbox checked={current.has(permission.id)} onChange={() => toggle(permission.id)} disabled={!canAssign} /> : <p className="text-[13px] text-[#D9D9D6]">—</p>}
            </div>
          })}
          {hasExtra && <div className="flex min-w-0 flex-1 flex-wrap gap-[6px] pl-[12px]">
            {permissions.filter((permission) => permission.resource === resource && !ACTIONS.some((item) => item.action === permission.action)).map((permission) => <button
              key={permission.id}
              type="button"
              disabled={!canAssign}
              onClick={() => toggle(permission.id)}
              className={"rounded-full px-[10px] py-[4px] text-[11px] font-medium disabled:cursor-not-allowed " + (current.has(permission.id) ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#F5F7F7] text-[#8C8C88] hover:bg-[#EDEDED]")}
            >
              {permission.action}
            </button>)}
          </div>}
        </div>)}

        {dangerous.length > 0 && <div className="flex items-center gap-[10px] border-t border-[#EAEAEA] bg-[#FFFBEB] px-[20px] py-[12px]">
          <img src="/icons/access/alert-triangle.svg" alt="" className="size-[15px] shrink-0" />
          <p className="text-[12px] text-[#92400E]">
            "{dangerous.map(resourceTitle).join(", ")}: o'chirish" yoqilgan — {role.title} boshqa foydalanuvchilar kiritgan yozuvlarni ham o'chira oladi.
          </p>
        </div>}
        {!canAssign && <p className="border-t border-[#EAEAEA] px-[20px] py-[12px] text-[12px] text-[#8C8C88]">Ruxsatlarni o'zgartirish uchun roles:assign-permission ruxsati kerak.</p>}
      </div> : <p className="flex-1 rounded-[22px] border border-[#EAEAEA] py-[40px] text-center text-[14px] text-[#636361]">Hech qanday rol yo'q</p>}
    </div>}

    {tab === "permissions" && <Table head={[["Resurs", "w-[200px]"], ["Amal", "w-[160px]"], ["Tavsif", "w-[320px]"], ["Rollar", "w-[200px]"]]} count={permissions.length}>
      {permissions.map((permission) => <TableRow key={permission.id}>
        <TitleCell width="w-[200px]" title={resourceTitle(permission.resource)} subtitle={permission.resource} />
        <Cell width="w-[160px]"><Pill tone={permission.action === "delete" ? "warning" : "surface"}>{permission.action}</Pill></Cell>
        <Cell width="w-[320px]"><p className="truncate text-[13px] text-[#636361]">{permission.description || "—"}</p></Cell>
        <Cell width="w-[200px]"><p className="text-[13px] font-medium">{roles.filter((item) => permissionIds[item.id]?.includes(permission.id)).map((item) => item.title).join(", ") || "—"}</p></Cell>
      </TableRow>)}
    </Table>}

    {tab === "users" && <Table head={[["Foydalanuvchi", "w-[300px]"], ["Yaratilgan", "w-[130px]"], ["Rol", "w-[220px]"]]} count={users.length}>
      {users.map((user) => <TableRow key={user.id}>
        <TitleCell width="w-[300px]" icon="/icons/access/user.svg" title={user.first_name + " " + user.last_name} subtitle={user.username} />
        <Cell width="w-[130px]"><p className="text-[13px] text-[#636361]">{user.created_at.slice(0, 10)}</p></Cell>
        <Cell width="w-[220px]">
          {canAssignRole ? <FilterSelect
            label="Rol"
            value={String(roleIds[user.id]?.[0] ?? "")}
            onChange={(value) => changeRole(user.id, value)}
            options={[{value: "", title: "Rolsiz"}, ...roles.map((item) => ({value: String(item.id), title: item.title}))]}
          /> : <Pill>{roles.filter((item) => roleIds[user.id]?.includes(item.id)).map((item) => item.title).join(", ") || "Rolsiz"}</Pill>}
        </Cell>
      </TableRow>)}
    </Table>}

    {modal === "role" && <Modal
      icon="/icons/access/shield-accent.svg"
      title="Yangi rol"
      description="Rol — ruxsatlar to'plami. Uni keyin foydalanuvchilarga biriktirasiz."
      error={error}
      isPending={isPending}
      onClose={closeModal}
      onSubmit={submitRole}
      submitText="Yaratish va ruxsatlarni sozlash"
    >
      <div className="flex flex-col gap-[8px]">
        <Field label="Rol nomi" value={roleForm.title} onChange={(title) => setRoleForm({...roleForm, title})} placeholder="moderator" required maxLength={128} />
        <p className="text-[12px] text-[#8C8C88]">Faqat kichik lotin harflari va tire</p>
      </div>
      <Field label="Tavsif" value={roleForm.description} onChange={(description) => setRoleForm({...roleForm, description})} placeholder="Misollarni tekshiradi va tasdiqlaydi" />
      <div className="flex flex-col gap-[8px]">
        <p className="text-[13px] font-medium">Shablondan boshlash</p>
        <div className="grid grid-cols-3 gap-[8px]">
          {[...roles.map((item) => ({key: String(item.id), title: item.title + " kabi", count: permissionIds[item.id]?.length ?? 0})), {key: "empty", title: "Bo'sh", count: 0}].map((item) => <button
            key={item.key}
            type="button"
            onClick={() => setRoleForm({...roleForm, template: item.key})}
            className={"flex flex-col items-start gap-[2px] rounded-[12px] px-[14px] py-[10px] text-left " + (roleForm.template === item.key ? "border-[1.5px] border-[#1B6E66] bg-[#E3F0EE] text-[#1B6E66]" : "border border-[#D9D9D6] bg-white")}
          >
            <p className="text-[13px] font-semibold">{item.title}</p>
            <p className="text-[12px] text-[#636361]">{item.count} ruxsat</p>
          </button>)}
        </div>
      </div>
    </Modal>}

    {modal === "user" && <Modal
      icon="/icons/access/users-accent.svg"
      title="Yangi foydalanuvchi"
      description="Login va vaqtinchalik parol yaratiladi. Foydalanuvchi birinchi kirishda parolni almashtiradi."
      error={error}
      isPending={isPending}
      onClose={closeModal}
      onSubmit={submitUser}
      submitText="Foydalanuvchini yaratish"
    >
      <label className="flex flex-col gap-[8px]">
        <div className="flex items-start justify-between">
          <p className="text-[13px] font-medium">Foydalanuvchi nomi</p>
          {username && <p className={"text-[12px] font-medium " + (isTaken ? "text-[#B42318]" : "text-[#1B6E66]")}>{isTaken ? "Band" : "✓ Bo'sh"}</p>}
        </div>
        <div className="relative">
          <img src="/icons/access/user.svg" alt="" className="pointer-events-none absolute left-[14px] top-1/2 size-[16px] -translate-y-1/2" />
          <input
            type="text"
            value={userForm.username}
            onChange={(e) => setUserForm({...userForm, username: e.target.value})}
            placeholder="sardor.m"
            required
            maxLength={64}
            className={inputClass + " pl-[40px]"}
          />
        </div>
      </label>
      <div className="flex gap-[12px]">
        <Field label="Ism" value={userForm.first_name} onChange={(first_name) => setUserForm({...userForm, first_name})} required maxLength={32} />
        <Field label="Familiya" value={userForm.last_name} onChange={(last_name) => setUserForm({...userForm, last_name})} required maxLength={32} />
      </div>
      <div className="flex gap-[12px]">
        <Field label="Telefon" value={userForm.phone_number} onChange={(phone_number) => setUserForm({...userForm, phone_number})} placeholder="+998901234567" required maxLength={32} />
        <Select label="Jins" value={userForm.gender} onChange={(gender) => setUserForm({...userForm, gender})} required>
          <option value="male">Erkak</option>
          <option value="female">Ayol</option>
        </Select>
      </div>
      <Field label="Tug'ilgan sana" type="date" value={userForm.birth_date} onChange={(birth_date) => setUserForm({...userForm, birth_date})} required />
      <Select label="Rol" icon="/icons/access/shield-row.svg" value={userForm.role_id} onChange={(role_id) => setUserForm({...userForm, role_id})}>
        {canAssignRole ? <option value="">Rolsiz</option> : <option value="">Rol biriktirish uchun ruxsat yo'q</option>}
        {canAssignRole && roles.map((item) => <option key={item.id} value={item.id}>{item.title}{item.description ? " — " + item.description : ""}</option>)}
      </Select>
      <PasswordBox value={password} onRegenerate={() => setPassword(generatePassword())} />
    </Modal>}

    {typeof modal === "object" && modal !== null && <Modal
      icon="/icons/access/key.svg"
      title="Parolni tiklash"
      description={modal.user.username + " uchun yangi vaqtinchalik parol o'rnatiladi va so'rov yopiladi."}
      error={error}
      isPending={isPending}
      onClose={closeModal}
      onSubmit={submitReset}
      submitText="Parolni o'rnatish"
    >
      <PasswordBox value={password} onRegenerate={() => setPassword(generatePassword())} />
    </Modal>}

    {toast && <div className="fixed bottom-[32px] right-[32px] z-50 flex items-center gap-[14px] rounded-[16px] bg-[#1F201D] py-[14px] pl-[16px] pr-[20px] text-white shadow-[0_12px_24px_-4px_rgba(15,26,36,0.32)]">
      <img src="/icons/access/check-circle.svg" alt="" className="size-[18px]" />
      <div className="flex flex-col gap-[1px]">
        <p className="text-[14px] font-semibold">{toast.title}</p>
        <p className="text-[11px] text-[#D9D9D6]">{toast.detail}</p>
      </div>
      {toast.action && <button type="button" onClick={toast.action.onClick} className="ml-[10px] text-[13px] font-semibold text-[#99C7C4] hover:text-white">{toast.action.title}</button>}
    </div>}
  </div>
}
