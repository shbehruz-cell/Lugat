import {type ChangeEvent,type SyntheticEvent,useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate,useSearchParams} from "react-router"
import {request} from "../common/request.ts"
import {useSend} from "../common/useSend.ts"
import {formatNumber} from "../common/utils.ts"
import {type IWordList,type IWordListCategory,type IWordListItem} from "../common/types.ts"
interface IProgress {
  word_id: number
  status: "learning" | "learned"
  learned_at: string | null
}

interface ISummary {
  daily_goal: number
  today_count: number
  streak_days: number
  total_learned: number
}

export interface IListCard {
  list: IWordList
  preview: string[]
  total: number
  learned: number
}

export async function wordListsLoader({request: req}: LoaderFunctionArgs) {
  const dictionary = new URL(req.url).searchParams.get("dictionary")
  const [categories, lists, progress, summary] = await Promise.all([
    request<IWordListCategory[]>("/word-list-categories"),
    request<IWordList[]>("/word-lists"),
    request<IProgress[]>("/word-progress"),
    request<ISummary>("/word-progress/summary"),
  ])
  const learnedIds = new Set(progress.filter((item) => item.status === "learned").map((item) => item.word_id))
  const cards: IListCard[] = await Promise.all(lists.map(async (list) => {
    const items = await request<IWordListItem[]>("/word-lists/" + list.id + "/items")
    return {
      list,
      preview: items.slice(0, 3).map((item) => item.word.value),
      total: items.length,
      learned: items.filter((item) => learnedIds.has(item.word_id)).length,
    }
  }))
  return {categories, cards, summary, dictionary}
}

export default function WordLists() {
  const {categories, cards, summary, dictionary} = useLoaderData<typeof wordListsLoader>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const {error, setError, isPending, send} = useSend()
  const categoryId = searchParams.get("category") || ""
  const [query, setQuery] = useState("")
  const [isNewestFirst, setIsNewestFirst] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [menuId, setMenuId] = useState<number | null>(null)
  const [title, setTitle] = useState("")
  const [newCategoryId, setNewCategoryId] = useState("")
  const [categoryTitle, setCategoryTitle] = useState("")
  const suffix = dictionary ? "dictionary=" + dictionary : ""
  const visible = cards
    .filter((card) => !categoryId || String(card.list.category_id) === categoryId)
    .filter((card) => card.list.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => isNewestFirst ? b.list.id - a.list.id : a.list.id - b.list.id)
  const totalWords = cards.reduce((sum, card) => sum + card.total, 0)
  const totalLearned = cards.reduce((sum, card) => sum + card.learned, 0)

  function categoryLink(id: string) {
    const parts = [id ? "category=" + id : "", suffix].filter(Boolean)
    return "/lists" + (parts.length ? "?" + parts.join("&") : "")
  }

  async function createList(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const body: {title: string,category_id?: number} = {title}
    if (newCategoryId) {
      body.category_id = Number(newCategoryId)
    }
    if (await send("/word-lists", "POST", body)) {
      setTitle("")
      setIsCreating(false)
    }
  }

  async function createCategory(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (await send("/word-list-categories", "POST", {title: categoryTitle})) {
      setCategoryTitle("")
      setIsAddingCategory(false)
    }
  }

  async function deleteCategory() {
    if (!confirm("Kategoriya o'chirilsinmi? Undagi ro'yxatlar kategoriyasiz qoladi.")) {
      return
    }

    if (await send("/word-list-categories/" + categoryId, "DELETE")) {
      navigate(categoryLink(""))
    }
  }

  async function deleteList(card: IListCard) {
    setMenuId(null)
    if (!confirm("«" + card.list.title + "» ro'yxati o'chirilsinmi?")) {
      return
    }

    await send("/word-lists/" + card.list.id, "DELETE")
  }

  function countOf(id: number) {
    return cards.filter((card) => card.list.category_id === id).length
  }

  function openCreate() {
    setError("")
    setNewCategoryId(categoryId)
    setIsCreating(true)
  }

  return <div className="flex flex-col gap-[28px] font-['Instrument_Sans'] text-[#1F201D]">
    <div className="flex items-end justify-between gap-[16px]">
      <div className="flex flex-col gap-[6px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">O'rganish</p>
        <h1 className="font-['Instrument_Serif'] text-[48px] leading-[1.08] tracking-[-0.02em]">Ro'yxatlarim</h1>
        <p className="text-[13px] text-[#636361]">{cards.length} ta ro'yxat · {formatNumber(totalWords)} ta so'z · {formatNumber(totalLearned)} tasi o'zlashtirilgan</p>
      </div>

      <button type="button" onClick={openCreate} className="flex items-center gap-[8px] rounded-[12px] bg-[#1F201D] px-[16px] py-[11px] text-[14px] font-medium text-white">
        <img src="/icons/lists/folder-plus.svg" alt="" className="size-[16px]" />
        Yangi ro'yxat
      </button>
    </div>

    <div className="flex items-center justify-between gap-[24px] rounded-[26px] px-[28px] py-[28px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
      <div className="flex flex-col gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9FD3CC]">Bugun o'rganish</p>
        <p className="font-['Instrument_Serif'] text-[36px] leading-none">{summary.today_count} / {summary.daily_goal} ta so'z</p>
        <p className="text-[13px]">Kunlik maqsadingizga {Math.max(summary.daily_goal - summary.today_count, 0)} ta so'z qoldi</p>
      </div>

      <div className="flex gap-[32px]">
        <div className="flex flex-col gap-[2px]">
          <p className="font-['Instrument_Serif'] text-[32px] leading-none">{summary.streak_days}</p>
          <p className="text-[12px] text-[#9FB8B4]">kunlik seriya</p>
        </div>
        <div className="flex flex-col gap-[2px]">
          <p className="font-['Instrument_Serif'] text-[32px] leading-none">{formatNumber(summary.total_learned)}</p>
          <p className="text-[12px] text-[#9FB8B4]">o'zlashtirilgan</p>
        </div>
      </div>
    </div>

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{error}</p>}

    {isCreating && <form onSubmit={createList} className="flex flex-wrap gap-[12px] rounded-[18px] bg-[#F5F7F7] p-[16px]">
      <input
        type="text"
        value={title}
        autoFocus
        onChange={(e: ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
        placeholder="Yangi ro'yxat nomi"
        className="min-w-[200px] flex-1 rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] outline-none placeholder:text-[#8C8C88] focus:border-[#1B6E66]"
      />

      <div className="relative">
        <select
          value={newCategoryId}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setNewCategoryId(e.target.value)}
          className="h-full cursor-pointer appearance-none rounded-[12px] border border-[#D9D9D6] bg-white pl-[14px] pr-[36px] text-[14px] font-medium outline-none"
        >
          <option value="">Kategoriyasiz</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.title}</option>)}
        </select>
        <img src="/icons/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[18px] size-[14px]" />
      </div>

      <button type="submit" disabled={!title.trim() || isPending} className="rounded-[12px] bg-[#1F201D] px-[22px] text-[14px] font-medium text-white disabled:opacity-40">Yaratish</button>
      <button type="button" onClick={() => setIsCreating(false)} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] text-[14px] font-medium text-[#636361]">Bekor qilish</button>
    </form>}

    <div className="flex items-center justify-between gap-[16px]">
      <div className="flex flex-wrap items-center gap-[8px]">
        <Link to={categoryLink("")} className={"flex items-center gap-[6px] rounded-full border px-[14px] py-[7px] text-[13px] font-medium " + (categoryId ? "border-[#D9D9D6] bg-white" : "border-[#1F201D] bg-[#1F201D] text-white")}>
          Barchasi <span className="text-[12px] opacity-60">{cards.length}</span>
        </Link>
        {categories.map((category) => <Link
          key={category.id}
          to={categoryLink(String(category.id))}
          className={"flex items-center gap-[6px] rounded-full border px-[14px] py-[7px] text-[13px] font-medium " + (String(category.id) === categoryId ? "border-[#1F201D] bg-[#1F201D] text-white" : "border-[#D9D9D6] bg-white")}
        >
          {category.title} <span className="text-[12px] opacity-60">{countOf(category.id)}</span>
        </Link>)}

        {isAddingCategory
          ? <form onSubmit={createCategory} className="flex items-center gap-[6px]">
            <input
              type="text"
              value={categoryTitle}
              autoFocus
              onChange={(e: ChangeEvent<HTMLInputElement>) => setCategoryTitle(e.target.value)}
              placeholder="Toifa nomi"
              className="w-[140px] rounded-full border border-[#D9D9D6] bg-white px-[14px] py-[6px] text-[13px] outline-none placeholder:text-[#8C8C88] focus:border-[#1B6E66]"
            />
            <button type="submit" disabled={!categoryTitle.trim() || isPending} className="rounded-full bg-[#1F201D] px-[14px] py-[7px] text-[13px] font-medium text-white disabled:opacity-40">Qo'shish</button>
            <button type="button" onClick={() => setIsAddingCategory(false)} className="px-[6px] text-[13px] text-[#636361]">Bekor</button>
          </form>
          : <button type="button" onClick={() => setIsAddingCategory(true)} className="flex items-center gap-[6px] rounded-full border border-dashed border-[#D9D9D6] px-[14px] py-[7px] text-[13px] font-medium text-[#636361]">
            <img src="/icons/lists/plus.svg" alt="" className="size-[14px]" />
            Toifa
          </button>}

        {categoryId && <button type="button" onClick={deleteCategory} disabled={isPending} className="rounded-full px-[10px] py-[7px] text-[13px] font-medium text-[#B42318] disabled:opacity-50">Toifani o'chirish</button>}
      </div>

      <div className="flex items-center gap-[8px]">
        <div className="flex items-center gap-[8px] rounded-[10px] border border-[#D9D9D6] bg-white px-[12px] py-[8px]">
          <img src="/icons/lists/search.svg" alt="" className="size-[15px]" />
          <input
            type="text"
            value={query}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
            placeholder="Ro'yxatdan qidirish"
            className="w-[150px] text-[13px] outline-none placeholder:text-[#8C8C88]"
          />
        </div>

        <button type="button" onClick={() => setIsNewestFirst(!isNewestFirst)} className="flex items-center gap-[8px] rounded-[10px] border border-[#D9D9D6] bg-white px-[12px] py-[8px] text-[13px] font-medium">
          <img src="/icons/lists/arrow-up-down.svg" alt="" className="size-[14px]" />
          {isNewestFirst ? "Oxirgi o'zgargan" : "Eng eskisi"}
        </button>
      </div>
    </div>

    <div className="grid grid-cols-3 gap-[16px]">
      {visible.map((card) => {
        const percent = card.total ? Math.round(card.learned / card.total * 100) : 0
        return <div key={card.list.id} className="relative flex flex-col gap-[16px] rounded-[20px] border border-[#EAEAEA] bg-white p-[20px]">
          <div className="flex items-start gap-[12px]">
            <div className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-[#E3F0EE]">
              <img src="/icons/lists/folder.svg" alt="" className="size-[18px]" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <p className="truncate text-[16px] font-semibold">{card.list.title}</p>
              <p className="text-[12px] text-[#636361]">{card.list.category?.title ?? "Kategoriyasiz"} · {card.total} ta so'z</p>
            </div>
            <button type="button" onClick={() => setMenuId(menuId === card.list.id ? null : card.list.id)} className="rounded-[8px] p-[2px] hover:bg-[#F5F7F7]">
              <img src="/icons/lists/ellipsis.svg" alt="" className="size-[18px]" />
            </button>
          </div>

          {menuId === card.list.id && <div className="absolute right-[16px] top-[56px] z-10 flex flex-col rounded-[12px] border border-[#EAEAEA] bg-white p-[4px] shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
            <button type="button" onClick={() => deleteList(card)} disabled={isPending} className="rounded-[8px] px-[12px] py-[8px] text-left text-[13px] font-medium text-[#B42318] hover:bg-[#FDECEA] disabled:opacity-50">Ro'yxatni o'chirish</button>
          </div>}

          <div className="flex min-h-[26px] flex-wrap gap-[6px]">
            {card.preview.map((word) => <span key={word} className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] text-[#636361]">{word}</span>)}
            {card.total > card.preview.length && <span className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] text-[#8C8C88]">+{card.total - card.preview.length}</span>}
          </div>

          <div className="flex flex-col gap-[8px]">
            <div className="flex justify-between text-[12px] text-[#636361]">
              <p>{card.learned} / {card.total} o'zlashtirildi</p>
              <p className="font-semibold text-[#1F201D]">{percent}%</p>
            </div>
            <div className="h-[6px] overflow-hidden rounded-full bg-[#EAEAEA]">
              <div className="h-full rounded-full bg-[#1B6E66]" style={{width: percent + "%"}} />
            </div>
          </div>

          <div className="flex justify-end">
            <Link to={"/lists/" + card.list.id + (suffix ? "?" + suffix : "")} className="flex items-center gap-[6px] text-[13px] font-semibold text-[#1B6E66]">
              Ochish
              <img src="/icons/lists/arrow-right.svg" alt="" className="size-[14px]" />
            </Link>
          </div>
        </div>
      })}

      <button type="button" onClick={openCreate} className="flex min-h-[190px] flex-col items-center justify-center gap-[10px] rounded-[20px] border border-dashed border-[#D9D9D6] p-[20px]">
        <div className="flex size-[44px] items-center justify-center rounded-full bg-[#F5F7F7]">
          <img src="/icons/lists/plus.svg" alt="" className="size-[18px]" />
        </div>
        <p className="text-[15px] font-semibold">Yangi ro'yxat yaratish</p>
      </button>
    </div>

    {visible.length === 0 && <p className="text-center text-[14px] text-[#636361]">Ro'yxat topilmadi</p>}
  </div>
}
