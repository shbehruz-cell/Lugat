export interface IPerson {
  id: number
  username: string
  first_name: string
  last_name: string
  profile_image?: string | null
}

export interface IFriend {
  id: number
  since: string
  user: IPerson
}

export interface IFriendRequest {
  id: number
  created_at: string
  user: IPerson
}

export interface IFriendRequests {
  incoming: IFriendRequest[]
  outgoing: IFriendRequest[]
}

export type Relation = "none" | "friend" | "outgoing" | "incoming"

export interface ISearchUser extends IPerson {
  relation: Relation
  request_id: number | null
}

export type NotificationType = "friend_request" | "friend_accepted" | "room_invite"

export interface INotification {
  id: number
  type: NotificationType
  is_read: boolean
  created_at: string
  actor: IPerson | null
  room: {id: number,code: string,game: RoomGame,mode: RoomMode,status: RoomStatus} | null
}

export interface INotifications {
  unread: number
  items: INotification[]
}

export type RoomGame = "race" | "truth" | "duel"

export type RoomMode = "classic" | "fastest" | "survival"

export type RoomStatus = "waiting" | "playing" | "finished"

export type RoomPhase = "lobby" | "countdown" | "question" | "reveal" | "finished"

export interface IRoomItem {
  id: number
  code: string
  game: RoomGame
  mode: RoomMode
  status: RoomStatus
  has_password: boolean
  max_players: number
  rounds: number
  round_time: number
  player_count: number
  created_at: string
  dictionary: {id: number,title: string}
  owner: IPerson
}

export interface IRoomPlayer extends IPerson {
  score: number
  correct: number
  lives: number
  is_owner: boolean
  is_me: boolean
  is_online: boolean
  has_answered: boolean
}

export interface IRoomAnswer {
  user_id: number
  answer: string
  is_correct: boolean
  points: number
}

export interface IRoomQuestion {
  word: string | null
  meaning: string | null
  part_of_speech: string
  pronunciation: string | null
  audio: string | null
  shown: string | null
  hint: string | null
  options: string[] | null
  answer: string | null
}

export interface IRoomState {
  room: {
    id: number
    code: string
    game: RoomGame
    mode: RoomMode
    status: RoomStatus
    owner_id: number
    is_owner: boolean
    has_password: boolean
    max_players: number
    rounds: number
    round_time: number
    cefr_level: string | null
    dictionary: {id: number,title: string}
    current_round: number
    total_rounds: number
  }
  phase: RoomPhase
  server_time: string
  round_started_at: string | null
  round_ends_at: string | null
  reveal_ends_at: string | null
  players: IRoomPlayer[]
  question: IRoomQuestion | null
  my_answer: IRoomAnswer | null
  answers: IRoomAnswer[]
  history: {word: string,meaning: string,shown: string | null,answer: string}[]
}

export interface IRoomSettings {
  game: RoomGame
  mode: RoomMode
  rounds: number
  round_time: number
  max_players: number
  cefr_level: string
  password: string
}

export const ROOM_GAMES: {key: RoomGame,title: string,description: string,rules: string}[] = [
  {key: "race", title: "Tezkor viktorina", description: "Hamma bir vaqtda bitta so'zni ko'radi. 4 ta ma'nodan to'g'risini eng tez topgan ko'proq ball oladi.", rules: "4 ta variant"},
  {key: "truth", title: "Rostmi?", description: "So'z va ma'no ko'rsatiladi. Ular mos kelsa «Rost», aks holda «Yolg'on» ni bosing.", rules: "2 ta variant"},
  {key: "duel", title: "Imlo jangi", description: "Ma'no va birinchi harf beriladi. So'zni to'g'ri yozib, raqiblardan oldin yuboring.", rules: "So'zni yozish"},
]

export const ROOM_MODES: {key: RoomMode,title: string,description: string}[] = [
  {key: "classic", title: "Klassik", description: "Har bir to'g'ri javob 100 ball, tezlik uchun yana 100 ballgacha bonus"},
  {key: "fastest", title: "Kim birinchi", description: "Raundni faqat birinchi to'g'ri javob bergan oladi: 200 ball"},
  {key: "survival", title: "Omon qolish", description: "3 ta jon. Xato yoki javobsiz qolish jonni oladi, oxirgi qolgan g'olib"},
]

export const DEFAULT_SETTINGS: IRoomSettings = {game: "race", mode: "classic", rounds: 10, round_time: 15, max_players: 8, cefr_level: "", password: ""}

export function fullName(person: IPerson): string {
  return (person.first_name + " " + person.last_name).trim() || person.username
}

export function gameTitle(game: RoomGame): string {
  return ROOM_GAMES.find((item) => item.key === game)?.title ?? game
}

export function modeTitle(mode: RoomMode): string {
  return ROOM_MODES.find((item) => item.key === mode)?.title ?? mode
}

export function timeAgo(value: string): string {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) {
    return "hozir"
  }

  if (minutes < 60) {
    return minutes + " daqiqa oldin"
  }

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return hours + " soat oldin"
  }

  return Math.floor(hours / 24) + " kun oldin"
}

export interface IPublicProfile extends IPerson {
  created_at: string
  is_me: boolean
  is_private: boolean
  is_visible: boolean
  relation: Relation | "me"
  request_id: number | null
  stats: {
    learned_count: number
    streak_days: number
    list_count: number
    friend_count: number
    room_games: number
    room_wins: number
    games: {game: string,best: number,plays: number}[]
    recent_rooms: {id: number,game: RoomGame,mode: RoomMode,finished_at: string,place: number,players: number,score: number}[]
  } | null
}

export function profileLink(username: string): string {
  return "/users/" + encodeURIComponent(username)
}

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"]

export function formatJoined(value: string): string {
  const date = new Date(value)
  return date.getFullYear() + "-yil " + MONTHS[date.getMonth()] + "dan beri a'zo"
}
