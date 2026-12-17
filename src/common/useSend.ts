import {useRef,useState} from "react"
import {useOutletContext,useRevalidator} from "react-router"
import {getErrorMessage,type Method,request} from "./request.ts"
import {type IAdminContext} from "./types.ts"

export function useSend() {
  const revalidator = useRevalidator()
  const [error, setError] = useState("")
  const [isPending, setIsPending] = useState(false)
  const pending = useRef(false)
  async function send(url: string, method: Method, body?: unknown) {
    if (pending.current) {
      return false
    }

    pending.current = true
    setIsPending(true)
    try {
      setError("")
      await request(url, method, body)
      await revalidator.revalidate()
      return true
    } catch (e) {
      setError(getErrorMessage(e))
      return false
    } finally {
      pending.current = false
      setIsPending(false)
    }
  }

  return {error, setError, isPending, send}
}

export function useCrud<T>(emptyForm: T) {
  const context = useOutletContext<IAdminContext>()
  const {error, setError, isPending, send} = useSend()
  const [form, setForm] = useState(emptyForm)
  const [editId, setEditId] = useState<number | null>(null)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [wasCreating, setWasCreating] = useState(context.isCreating)
  if (wasCreating !== context.isCreating) {
    setWasCreating(context.isCreating)
    setError("")
  }

  function openEdit(id: number, values: T) {
    context.setCreating(false)
    setError("")
    setEditId(id)
    setForm(values)
  }

  function close() {
    context.setCreating(false)
    setError("")
    setEditId(null)
    setForm(emptyForm)
  }

  function openDelete(id: number) {
    setError("")
    setDeleteId(id)
  }

  function closeDelete() {
    setError("")
    setDeleteId(null)
  }

  async function save(url: string, body: unknown) {
    if (await send(editId ? url + "/" + editId : url, editId ? "PATCH" : "POST", body)) {
      close()
    }
  }

  async function confirmDelete(url: string) {
    if (await send(url + "/" + deleteId, "DELETE")) {
      setDeleteId(null)
    }
  }

  return {
    ...context,
    error,
    setError,
    isPending,
    send,
    form,
    setForm,
    editId,
    deleteId,
    isOpen: context.isCreating || editId !== null,
    openEdit,
    close,
    openDelete,
    closeDelete,
    save,
    confirmDelete,
  }
}
