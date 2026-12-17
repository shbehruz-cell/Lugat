import {redirect} from "react-router"

export const API_PREFIX = "/api"

export type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE"

interface Dictionary {
  id: number | string
  is_active?: boolean
}

export function getToken(): string | null {
  return localStorage.getItem("token") ?? sessionStorage.getItem("token")
}

export function saveToken(token: string, isRemembered: boolean) {
  clearToken()
  ;(isRemembered ? localStorage : sessionStorage).setItem("token", token)
}

export function clearToken() {
  localStorage.removeItem("token")
  sessionStorage.removeItem("token")
}

export async function request<T>(url: string, method: Method = "GET", body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  const response = await fetch(API_PREFIX + url, {
    method,
    headers: isForm ? {Authorization: "Bearer " + getToken()} : {
      Authorization: "Bearer " + getToken(),
      "Content-Type": "application/json",
    },
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  })

  if (response.status === 401) {
    clearToken()
    throw redirect("/login")
  }

  const result = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(toMessage(result?.message, response.status))
  }

  return result?.data
}

function toMessage(message: unknown, status: number): string {
  if (Array.isArray(message)) {
    return "Ma'lumotlar noto'g'ri: " + message.join("; ")
  }

  if (typeof message === "string" && message) {
    return message
  }

  return status >= 500 ? "Serverda xatolik yuz berdi. Keyinroq urinib ko'ring." : "So'rov bajarilmadi (" + status + ")"
}

export function getErrorMessage(e: unknown): string {
  if (e instanceof Response) {
    window.location.assign(e.headers.get("Location") ?? "/login")
    return ""
  }

  return e instanceof Error ? e.message : "Noma'lum xatolik"
}

export function requireAuth() {
  return getToken() ? null : redirect("/login")
}

const ADMIN_RESOURCES = ["languages", "parts-of-speech", "property-categories", "properties", "pronunciation-categories", "dictionaries", "words", "meanings", "examples", "pronunciations"]

function getPayload(): {username: string,permissions?: string[],roles?: string[]} {
  try {
    const part = (getToken() ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    const bytes = Uint8Array.from(atob(part), (char) => char.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return {username: "", permissions: []}
  }
}

export function getUsername(): string {
  return getPayload().username
}

export function getRoles(): string[] {
  return getPayload().roles ?? []
}

export function hasPermission(permission: string): boolean {
  return (getPayload().permissions ?? []).includes(permission)
}

export function isAdmin(): boolean {
  return ADMIN_RESOURCES.some((resource) => hasPermission(resource + ":create"))
}

export function pickDictionary<T extends Dictionary>(dictionaries: T[], id: string | null): T | undefined {
  return (
    dictionaries.find((dictionary) => String(dictionary.id) === id) ||
    dictionaries.find((dictionary) => dictionary.is_active) ||
    dictionaries[0]
  )
}
