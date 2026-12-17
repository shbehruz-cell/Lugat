import {useState} from "react"
import {Link,type LoaderFunctionArgs,useLoaderData,useNavigate,useRevalidator} from "react-router"
import {getErrorMessage,request} from "../common/request.ts"
import {type IWordList,type IWordListItem} from "../common/types.ts"
interface IProgress {
  word_id: number
  status: "learning" | "learned"
  learned_at: string | null
}

export async function listLoader({params}: LoaderFunctionArgs) {
  const [list, items] = await Promise.all([
    request<IWordList>("/word-lists/" + params.id),
    request<IWordListItem[]>("/word-lists/" + params.id + "/items"),
  ])
  const progress = items.length
    ? await request<IProgress[]>("/word-progress?word_ids=" + items.map((item) => item.word_id).join(","))
    : []
  return {list, items, progress}
}

export default function ListPage() {
  const {list, items, progress} = useLoaderData<typeof listLoader>()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [error, setError] = useState("")
  const [isPending, setIsPending] = useState(false)
  const statusOf = new Map(progress.map((item) => [item.word_id, item.status]))
  const learned = items.filter((item) => statusOf.get(item.word_id) === "learned").length
  const percent = items.length ? Math.round(learned / items.length * 100) : 0
  async function run(action: () => Promise<void>) {
    if (isPending) {
      return
    }

    setIsPending(true)
    try {
      setError("")
      await action()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setIsPending(false)
    }
  }

  function removeWord(wordId: number) {
    return run(async () => {
      await request("/word-lists/" + list.id + "/items/" + wordId, "DELETE")
      await revalidator.revalidate()
    })
  }

  function setStatus(wordId: number, status: "learning" | "learned") {
    return run(async () => {
      await request("/word-progress", "POST", {word_id: wordId, status})
      await revalidator.revalidate()
    })
  }

  function deleteList() {
    if (!confirm("«" + list.title + "» ro'yxati o'chirilsinmi?")) {
      return
    }

    return run(async () => {
      await request("/word-lists/" + list.id, "DELETE")
      navigate("/lists")
    })
  }

  return <div className="flex flex-col gap-[28px] font-['Instrument_Sans'] text-[#1F201D]">
    <Link to="/lists" className="flex items-center gap-[6px] text-[13px] font-medium text-[#636361]">
      <img src="/icons/lists/arrow-right.svg" alt="" className="size-[14px] rotate-180" />
      Ro'yxatlarim
    </Link>

    <div className="flex items-start gap-[16px]">
      <div className="flex flex-1 flex-col gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">{list.category?.title ?? "Kategoriyasiz"}</p>
        <h1 className="font-['Instrument_Serif'] text-[48px] leading-[1.08] tracking-[-0.02em]">{list.title}</h1>
        {list.description && <p className="text-[14px] text-[#636361]">{list.description}</p>}
        <p className="text-[13px] text-[#636361]">{items.length} ta so'z · {learned} tasi o'zlashtirilgan</p>
      </div>
      <button type="button" onClick={deleteList} disabled={isPending} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[10px] text-[14px] font-medium text-[#B42318] disabled:opacity-50">Ro'yxatni o'chirish</button>
    </div>

    <div className="flex flex-col gap-[10px] rounded-[20px] border border-[#EAEAEA] bg-white p-[20px]">
      <div className="flex justify-between text-[13px] text-[#636361]">
        <p>{learned} / {items.length} o'zlashtirildi</p>
        <p className="font-semibold text-[#1F201D]">{percent}%</p>
      </div>
      <div className="h-[6px] overflow-hidden rounded-full bg-[#EAEAEA]">
        <div className="h-full rounded-full bg-[#1B6E66]" style={{width: percent + "%"}} />
      </div>
    </div>

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">{error}</p>}

    <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
      <p className="text-[15px] font-semibold">So'zlar</p>

      <div className="flex flex-col gap-[8px]">
        {items.map((item) => {
          const isLearned = statusOf.get(item.word_id) === "learned"
          return <div key={item.word_id} className="flex items-center gap-[14px] rounded-[16px] bg-white px-[16px] py-[12px]">
            <Link to={"/words/" + item.word_id} className="flex flex-1 flex-col gap-[2px]">
              <p className="text-[15px] font-semibold">{item.word.value}</p>
              <p className="text-[12px] text-[#636361]">{item.word.part_of_speech.title}{item.word.meanings[0] && " · " + (item.word.meanings[0].short_value || item.word.meanings[0].value)}</p>
            </Link>
            <button
              type="button"
              onClick={() => setStatus(item.word_id, isLearned ? "learning" : "learned")}
              disabled={isPending}
              className={"rounded-full px-[12px] py-[5px] text-[12px] font-medium disabled:opacity-50 " + (isLearned ? "bg-[#E3F0EE] text-[#1B6E66]" : "border border-[#D9D9D6] text-[#636361]")}
            >
              {isLearned ? "O'zlashtirilgan" : "O'rganilmoqda"}
            </button>
            <button type="button" onClick={() => removeWord(item.word_id)} disabled={isPending} className="rounded-[10px] px-[12px] py-[6px] text-[13px] font-medium text-[#636361] hover:bg-[#F5F7F7] disabled:opacity-50">Olib tashlash</button>
          </div>
        })}

        {items.length === 0 && <p className="py-[20px] text-center text-[14px] text-[#636361]">Ro'yxat bo'sh. So'z sahifasidan so'z qo'shing.</p>}
      </div>
    </div>
  </div>
}
