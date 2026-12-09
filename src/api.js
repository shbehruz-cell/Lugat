import { redirect } from "react-router";

export async function request(url, method = "GET", body) {
    const response = await fetch("/api" + url, {
        method,
        headers: {
            Authorization: "Bearer " + localStorage.getItem("token"),
            "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
    });

    if (response.status === 401) {
        localStorage.removeItem("token");
        throw redirect("/login");
    }

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message);
    }

    return result.data;
}

export function requireAuth() {
    return localStorage.getItem("token") ? null : redirect("/login");
}

export function getUsername() {
    const token = localStorage.getItem("token");
    return JSON.parse(atob(token.split(".")[1])).username;
}

export function pickDictionary(dictionaries, id) {
    return dictionaries.find((dictionary) => String(dictionary.id) === id) || dictionaries.find((dictionary) => dictionary.is_active) || dictionaries[0];
}
