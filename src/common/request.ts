import {redirect} from "react-router"

export const API_PREFIX = "/api"

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE"

interface Dictionary {
  id: number | string
  is_active?: boolean
}

export async function request<T>(url: string, method: Method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(API_PREFIX + url, {
    method,
    headers: {
      Authorization: "Bearer " + localStorage.getItem("token"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  if (response.status === 401) {
    localStorage.removeItem("token")
    throw redirect("/login")
  }

  const result = await response.json()

  if (!response.ok) {
    throw new Error(result.message)
  }

  return result.data
}

export function requireAuth() {
  return localStorage.getItem("token") ? null : redirect("/login")
}

export function getUsername(): string {
  const token = localStorage.getItem("token") as string
  return JSON.parse(atob(token.split(".")[1])).username
}

export function pickDictionary<T extends Dictionary>(dictionaries: T[], id: string | null): T {
  return (
    dictionaries.find((dictionary) => String(dictionary.id) === id) ||
    dictionaries.find((dictionary) => dictionary.is_active) ||
    dictionaries[0]
  )
}
