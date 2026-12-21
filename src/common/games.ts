export type GameKey = "quiz" | "match" | "spelling"

export interface IGameWord {
  id: number
  value: string
  part_of_speech: {id: number,title: string}
  meaning: string
  cefr_level: string | null
  example: string | null
  pronunciation: string | null
  audio: string | null
}

export interface IGameStat {
  game: GameKey
  best: number
  plays: number
}

export interface IGameResult {
  id: number
  game: GameKey
  score: number
  correct: number
  total: number
  duration: number
  created_at: string
}

export interface ISavedResult extends IGameResult {
  best: number
  is_record: boolean
}

export interface IAnswer {
  word: IGameWord
  isCorrect: boolean
}

export type FinishHandler = (answers: IAnswer[], correct: number, total: number) => void

export interface IQuizQuestion {
  word: IGameWord
  isReverse: boolean
  options: string[]
  answer: number
}

export interface ISpellingTask {
  word: IGameWord
  letters: string[]
  tiles: {id: number,letter: string}[]
  hint: string | null
}

export const GAMES: {key: GameKey,title: string,description: string,rules: string,count: number,min: number}[] = [
  {key: "quiz", title: "Ma'noni top", description: "So'zni ko'ring va 4 ta variantdan to'g'ri ma'nosini tanlang. Ketma-ket to'g'ri javoblar seriya beradi.", rules: "10 savol · har biriga 15 soniya", count: 10, min: 4},
  {key: "match", title: "Juftliklar", description: "So'zlarni ularning ma'nolari bilan imkon qadar tez va xatosiz juftlang.", rules: "6 juftlik · vaqt va xatolar hisoblanadi", count: 6, min: 4},
  {key: "spelling", title: "So'zni yig'", description: "Ma'no va talaffuzga qarab, aralashgan harflardan so'zni to'g'ri yig'ing.", rules: "8 so'z · klaviaturadan ham yozish mumkin", count: 8, min: 1},
]

export type GameSource = "all" | "list" | "category" | "status" | "words"

export const SOURCES: {key: GameSource,title: string}[] = [
  {key: "all", title: "Butun lug'at"},
  {key: "list", title: "Ro'yxat"},
  {key: "category", title: "Kategoriya"},
  {key: "status", title: "O'rganish holati"},
  {key: "words", title: "O'zim tanlayman"},
]

export const GAME_PARAMS = ["source", "list", "category", "status", "words", "cefr", "pos"]

export function gameQuery(params: URLSearchParams): string {
  const source = params.get("source") ?? "all"
  const query = new URLSearchParams()
  if (source === "list" && params.get("list")) {
    query.set("list_id", params.get("list") as string)
  }
  if (source === "category" && params.get("category")) {
    query.set("list_category_id", params.get("category") as string)
  }
  if (source === "status" && params.get("status")) {
    query.set("status", params.get("status") as string)
  }
  if (source === "words" && params.get("words")) {
    query.set("word_ids", params.get("words") as string)
  }
  if (source === "all" && params.get("cefr")) {
    query.set("cefr_level", params.get("cefr") as string)
  }
  if (source === "all" && params.get("pos")) {
    query.set("part_of_speech_id", params.get("pos") as string)
  }
  return query.toString() ? "&" + query.toString() : ""
}

export function keepParams(params: URLSearchParams): string {
  const query = new URLSearchParams()
  for (const key of ["dictionary", ...GAME_PARAMS]) {
    if (params.get(key)) {
      query.set(key, params.get(key) as string)
    }
  }
  return query.toString() ? "?" + query.toString() : ""
}

export function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function buildQuiz(words: IGameWord[]): IQuizQuestion[] {
  return words.map((word, i) => {
    const isReverse = i % 3 === 2
    const title = (item: IGameWord) => isReverse ? item.value : item.meaning
    const others = shuffle(words.filter((item) => item.id !== word.id && title(item) !== title(word)))
      .map(title)
      .filter((value, index, all) => all.indexOf(value) === index)
      .slice(0, 3)
    const options = shuffle([title(word), ...others])
    return {word, isReverse, options, answer: options.indexOf(title(word))}
  })
}

export function buildSpelling(words: IGameWord[]): ISpellingTask[] {
  return words.map((word) => {
    const letters = word.value.split("")
    const tiles = shuffle(letters.map((letter, id) => ({id, letter})).filter((tile) => tile.letter !== " "))
    const pattern = new RegExp(word.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")
    const hint = word.example?.toLowerCase().includes(word.value.toLowerCase()) ? word.example.replace(pattern, "_____") : null
    return {word, letters, tiles, hint}
  })
}

export function formatTime(seconds: number): string {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}
