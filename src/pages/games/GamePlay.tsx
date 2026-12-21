import {useEffect,useRef,useState} from "react"
import {Link,type LoaderFunctionArgs,redirect,useLoaderData,useRevalidator} from "react-router"
import {getErrorMessage,pickDictionary,request} from "../../common/request.ts"
import {type IDictionary} from "../../common/types.ts"
import {buildQuiz,buildSpelling,formatTime,GAMES,type IAnswer,type IGameWord,type ISavedResult,shuffle} from "../../common/games.ts"
import Quiz from "./Quiz.tsx"
import Match from "./Match.tsx"
import Spelling from "./Spelling.tsx"

export async function gameLoader({params, request: req}: LoaderFunctionArgs) {
  const game = GAMES.find((item) => item.key === params.game)
  if (!game) {
    throw redirect("/games")
  }

  const url = new URL(req.url)
  const dictionaries = await request<IDictionary[]>("/dictionaries")
  const dictionary = pickDictionary(dictionaries, url.searchParams.get("dictionary")) ?? null
  const list = url.searchParams.get("list")
  const data = dictionary
    ? await request<{total: number,items: IGameWord[]}>("/games/words?dictionary_id=" + dictionary.id + "&count=" + game.count + (list ? "&list_id=" + list : ""))
    : {total: 0, items: [] as IGameWord[]}
  return {
    game,
    dictionary,
    list,
    words: data.items,
    quiz: game.key === "quiz" ? buildQuiz(data.items) : [],
    spelling: game.key === "spelling" ? buildSpelling(data.items) : [],
    order: shuffle(data.items).map((word) => word.id),
    seed: Date.now(),
  }
}

interface IFinished {
  answers: IAnswer[]
  correct: number
  total: number
  duration: number
}

export default function GamePlay() {
  const {game, dictionary, list, words, quiz, spelling, order, seed} = useLoaderData<typeof gameLoader>()
  const revalidator = useRevalidator()
  const [finished, setFinished] = useState<IFinished | null>(null)
  const [saved, setSaved] = useState<ISavedResult | null>(null)
  const [error, setError] = useState("")
  const [elapsed, setElapsed] = useState(0)
  const [lastSeed, setLastSeed] = useState(seed)
  const startedAt = useRef(0)
  const back = "/games" + (dictionary ? "?dictionary=" + dictionary.id + (list ? "&list=" + list : "") : "")
  if (lastSeed !== seed) {
    setLastSeed(seed)
    setFinished(null)
    setSaved(null)
    setError("")
    setElapsed(0)
  }

  useEffect(() => {
    if (finished) {
      return
    }

    startedAt.current = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [finished, seed])

  async function finish(answers: IAnswer[], correct: number, total: number) {
    const duration = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000))
    setFinished({answers, correct, total, duration})
    if (!dictionary) {
      return
    }

    try {
      setSaved(await request<ISavedResult>("/games/results", "POST", {dictionary_id: dictionary.id, game: game.key, correct, total, duration}))
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  const accuracy = finished ? Math.round(finished.correct / finished.total * 100) : 0
  const title = accuracy >= 90 ? "Ajoyib natija!" : accuracy >= 60 ? "Yaxshi harakat!" : "Mashq qilishda davom eting"

  return <div className="mx-auto flex max-w-[860px] flex-col gap-[22px] font-['Instrument_Sans'] text-[#1F201D]">
    <div className="flex items-center justify-between gap-[16px]">
      <Link to={back} className="flex w-fit items-center gap-[8px] rounded-[10px] py-[4px] pr-[10px] text-[13px] font-medium text-[#636361] hover:text-[#1F201D]">
        <img src="/icons/word/arrow-left.svg" alt="" className="size-[14px]" />
        O'yinlar
      </Link>
      <div className="flex items-center gap-[10px]">
        <div className="flex items-center gap-[10px] rounded-full bg-[#F5F7F7] py-[5px] pl-[5px] pr-[14px]">
          <span className="flex size-[30px] items-center justify-center rounded-full bg-[#1F201D]">
            <img src={"/icons/games/" + game.key + "-white.svg"} alt="" className="size-[15px]" />
          </span>
          <p className="text-[14px] font-semibold">{game.title}</p>
        </div>
        {!finished && words.length >= game.min && <p className="flex items-center gap-[6px] rounded-full bg-[#F5F7F7] px-[12px] py-[8px] text-[13px] font-semibold tabular-nums text-[#636361]">
          <img src="/icons/games/timer.svg" alt="" className="size-[14px]" />
          {formatTime(elapsed)}
        </p>}
      </div>
    </div>

    {words.length < game.min && <div className="flex flex-col items-center gap-[12px] rounded-[26px] border border-dashed border-[#D9D9D6] px-[28px] py-[48px] text-center">
      <p className="font-['Instrument_Serif'] text-[32px] leading-[1.15]">So'zlar yetarli emas</p>
      <p className="max-w-[420px] text-[14px] text-[#636361]">Bu o'yin uchun ma'nosi kiritilgan kamida {game.min} ta so'z kerak. Boshqa lug'at yoki ro'yxatni tanlab ko'ring.</p>
      <Link to={back} className="rounded-[12px] bg-[#1F201D] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-black">O'yinlarga qaytish</Link>
    </div>}

    {!finished && words.length >= game.min && <div key={seed}>
      {game.key === "quiz" && <Quiz questions={quiz} onFinish={finish} />}
      {game.key === "match" && <Match words={words} order={order} onFinish={finish} />}
      {game.key === "spelling" && <Spelling tasks={spelling} onFinish={finish} />}
    </div>}

    {finished && <div className="flex animate-[fade-up_260ms_ease-out] flex-col gap-[16px]">
      <div className="relative flex flex-col items-center gap-[14px] overflow-hidden rounded-[26px] px-[28px] py-[36px] text-center text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
        {saved?.is_record && <p className="flex animate-[pop-in_260ms_ease-out] items-center gap-[6px] rounded-full bg-[#8FC9C2] px-[12px] py-[5px] text-[12px] font-semibold text-[#16302E]">
          <img src="/icons/games/trophy.svg" alt="" className="size-[14px]" />
          Yangi rekord!
        </p>}
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8FC9C2]">{title}</p>
        <p className="font-['Instrument_Serif'] text-[72px] leading-none">{saved ? saved.score : "..."}</p>
        <p className="text-[13px] text-white/70">ball{saved ? " · eng yaxshi natija " + saved.best : ""}</p>
        <div className="mt-[8px] flex gap-[36px]">
          <div className="flex flex-col gap-[2px]">
            <p className="font-['Instrument_Serif'] text-[32px] leading-none">{finished.correct} / {finished.total}</p>
            <p className="text-[12px] text-[#9FB8B4]">{game.key === "match" ? "juftlik / urinish" : "to'g'ri javob"}</p>
          </div>
          <div className="flex flex-col gap-[2px]">
            <p className="font-['Instrument_Serif'] text-[32px] leading-none">{accuracy}%</p>
            <p className="text-[12px] text-[#9FB8B4]">aniqlik</p>
          </div>
          <div className="flex flex-col gap-[2px]">
            <p className="font-['Instrument_Serif'] text-[32px] leading-none">{formatTime(finished.duration)}</p>
            <p className="text-[12px] text-[#9FB8B4]">vaqt</p>
          </div>
        </div>
      </div>

      {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-[13px] text-[#B42318]">Natija saqlanmadi: {error}</p>}

      <div className="flex flex-col gap-[8px] rounded-[22px] bg-[#F5F7F7] p-[16px]">
        <p className="px-[6px] pb-[4px] text-[15px] font-semibold">O'yindagi so'zlar</p>
        {finished.answers.map((answer) => <Link key={answer.word.id} to={"/words/" + answer.word.id + "?dictionary=" + dictionary?.id} className="flex items-center gap-[12px] rounded-[14px] bg-white px-[16px] py-[11px] hover:shadow-[0_6px_16px_-8px_rgba(31,32,29,0.25)]">
          <span className={"flex size-[26px] shrink-0 items-center justify-center rounded-full " + (answer.isCorrect ? "bg-[#E3F0EE]" : "bg-[#FDECEA]")}>
            <img src={answer.isCorrect ? "/icons/games/check.svg" : "/icons/games/x.svg"} alt={answer.isCorrect ? "To'g'ri" : "Xato"} className="size-[14px]" />
          </span>
          <p className="font-['Instrument_Serif'] text-[22px] leading-none">{answer.word.value}</p>
          <p className="flex-1 truncate text-[13px] text-[#636361]">{answer.word.meaning}</p>
          <img src="/icons/word/chevron-right.svg" alt="" className="size-[14px]" />
        </Link>)}
      </div>

      <div className="flex justify-center gap-[10px]">
        <Link to={back} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[18px] py-[12px] text-[14px] font-medium hover:bg-[#F5F7F7]">Boshqa o'yin</Link>
        <button type="button" onClick={() => revalidator.revalidate()} disabled={revalidator.state === "loading"} className="flex cursor-pointer items-center gap-[8px] rounded-[12px] bg-[#1B6E66] px-[18px] py-[12px] text-[14px] font-semibold text-white hover:bg-[#155A53] disabled:opacity-60">
          <img src="/icons/games/play-white.svg" alt="" className="size-[16px]" />
          Yana o'ynash
        </button>
      </div>
    </div>}
  </div>
}
