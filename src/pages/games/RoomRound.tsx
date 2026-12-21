import {type ChangeEvent,type SyntheticEvent,useEffect,useEffectEvent,useState} from "react"
import {getErrorMessage,request} from "../../common/request.ts"
import {type IRoomState} from "../../common/social.ts"

interface IRoomRoundProps {
  code: string
  state: IRoomState
  serverNow: number
  isOut: boolean
  onAnswered: () => void
}

const TRUTH = [{value: "true", title: "Rost"}, {value: "false", title: "Yolg'on"}]

export default function RoomRound({code, state, serverNow, isOut, onAnswered}: IRoomRoundProps) {
  const {room, phase, question, players} = state
  const [picked, setPicked] = useState<string | null>(null)
  const [result, setResult] = useState<{is_correct: boolean,points: number} | null>(null)
  const [text, setText] = useState("")
  const [error, setError] = useState("")
  const mine = state.my_answer
  const answer = mine?.answer ?? picked
  const isCorrect = mine?.is_correct ?? result?.is_correct
  const points = mine?.points ?? result?.points ?? 0
  const isRevealed = phase === "reveal"
  const endsAt = state.round_ends_at ? new Date(state.round_ends_at).getTime() : 0
  const startsAt = state.round_started_at ? new Date(state.round_started_at).getTime() : 0
  const timeLeft = Math.max(0, Math.ceil((endsAt - serverNow) / 1000))
  const percent = Math.max(0, Math.min(100, (endsAt - serverNow) / (room.round_time * 10)))
  const canAnswer = phase === "question" && !answer && !isOut && serverNow < endsAt

  async function send(value: string) {
    if (!canAnswer || !value.trim()) {
      return
    }

    setPicked(value)
    setError("")
    try {
      setResult(await request<{is_correct: boolean,points: number}>("/rooms/" + code + "/answers", "POST", {round: room.current_round, answer: value}))
      onAnswered()
    } catch (e) {
      const message = getErrorMessage(e)
      setError(message === "raund tugagan" ? "Raund yakunlandi, javob qabul qilinmadi" : message === "javob berilgan" ? "Siz bu raundda javob bergansiz" : message)
    }
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (room.game === "duel" || !question?.options) {
      return
    }

    const index = Number(e.key) - 1
    if (index >= 0 && index < question.options.length) {
      send(question.options[index])
    }
  })

  useEffect(() => {
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function submitText(e: SyntheticEvent) {
    e.preventDefault()
    send(text)
  }

  function optionClass(option: string) {
    if (isRevealed) {
      if (option === question?.answer) {
        return "border-[#1B6E66] bg-[#E3F0EE]"
      }

      return option === answer ? "border-[#B42318] bg-[#FDECEA]" : "border-[#EAEAEA] bg-white opacity-50"
    }

    if (answer) {
      return option === answer ? "border-[#1F201D] bg-[#1F201D] text-white" : "border-[#EAEAEA] bg-white opacity-50"
    }

    return "border-[#EAEAEA] bg-white hover:-translate-y-[2px] hover:border-[#1B6E66] hover:shadow-[0_8px_20px_-8px_rgba(27,110,102,0.35)]"
  }

  const answered = players.filter((player) => player.has_answered).length

  if (phase === "countdown") {
    const left = Math.max(1, Math.ceil((startsAt - serverNow) / 1000))
    return <div className="flex flex-col items-center justify-center gap-[12px] rounded-[26px] bg-[#F5F7F7] px-[28px] py-[72px] text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">{room.current_round === 0 ? "O'yin boshlanmoqda" : "Keyingi raund"}</p>
      <p key={left} className="animate-[pop-in_300ms_ease-out] font-['Instrument_Serif'] text-[120px] leading-none">{left}</p>
      <p className="text-[14px] text-[#636361]">Tayyor turing!</p>
    </div>
  }

  if (!question) {
    return null
  }

  const correctAnswer = isRevealed ? (room.game === "truth" ? (question.answer === "true" ? "Rost" : "Yolg'on") : question.answer) : null
  const roundAnswers = state.answers

  return <div className="flex flex-col gap-[16px]">
    <div className="flex items-center gap-[12px]">
      <p className="shrink-0 text-[13px] font-medium text-[#636361]">Raund {room.current_round + 1} / {room.total_rounds}</p>
      <div className="h-[8px] flex-1 overflow-hidden rounded-full bg-[#EDEDED]">
        <div className={"h-full rounded-full transition-[width] duration-200 ease-linear " + (isRevealed ? "bg-[#D9D9D6]" : timeLeft <= 3 ? "bg-[#E5484D]" : "bg-[#1B6E66]")} style={{width: (isRevealed ? 0 : percent) + "%"}} />
      </div>
      <p className={"flex shrink-0 items-center gap-[6px] rounded-full px-[10px] py-[4px] text-[12px] font-semibold tabular-nums " + (timeLeft <= 3 && !isRevealed ? "bg-[#FDECEA] text-[#B42318]" : "bg-[#F5F7F7] text-[#636361]")}>
        <img src="/icons/games/timer.svg" alt="" className="size-[14px]" />
        {isRevealed ? "—" : timeLeft + " s"}
      </p>
    </div>

    <div className="flex animate-[fade-up_260ms_ease-out] flex-col items-center gap-[14px] rounded-[26px] bg-[#F5F7F7] px-[28px] py-[32px] text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">{room.game === "race" ? "Bu so'zning ma'nosi qaysi?" : room.game === "truth" ? "Bu ma'no to'g'rimi?" : "Shu ma'noni bildiruvchi so'zni yozing"}</p>
      {room.game === "duel" ? <p className="font-['Instrument_Serif'] text-[48px] leading-[1.05]">{question.meaning}</p> : <p className="font-['Instrument_Serif'] text-[60px] leading-none tracking-[-0.02em]">{question.word}</p>}
      <div className="flex flex-wrap items-center justify-center gap-[8px]">
        {question.pronunciation && <div className="flex items-center gap-[8px] rounded-full bg-white py-[5px] pl-[6px] pr-[12px]">
          {question.audio ? <button type="button" onClick={() => new Audio(question.audio as string).play().catch(() => null)} aria-label="Eshitish" className="flex size-[24px] cursor-pointer items-center justify-center rounded-full bg-[#1F201D] transition-transform duration-200 hover:scale-110">
            <img src="/icons/volume.svg" alt="" className="size-[13px]" />
          </button> : <span className="w-[6px]" />}
          <p className="text-[14px] font-medium">{question.pronunciation}</p>
        </div>}
        <p className="rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">{question.part_of_speech}</p>
        {room.game === "duel" && question.hint && <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-semibold text-[#1B6E66]">{question.hint}</p>}
      </div>
      {room.game === "truth" && <div className="mt-[4px] flex flex-col items-center gap-[4px] rounded-[18px] bg-white px-[24px] py-[14px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Ma'nosi</p>
        <p className="font-['Instrument_Serif'] text-[30px] leading-[1.1]">{question.shown}</p>
      </div>}
      {isRevealed && <p className="animate-[pop-in_260ms_ease-out] rounded-full bg-[#1B6E66] px-[14px] py-[6px] text-[14px] font-semibold text-white">To'g'ri javob: {correctAnswer}{room.game === "truth" && question.meaning !== question.shown ? " · asli: " + question.meaning : ""}</p>}
    </div>

    {room.game === "race" && question.options && <div className="grid grid-cols-2 gap-[12px]">
      {question.options.map((option, i) => <button
        key={option}
        type="button"
        disabled={!canAnswer}
        onClick={() => send(option)}
        className={"flex cursor-pointer items-center gap-[14px] rounded-[18px] border px-[18px] py-[16px] text-left transition-all duration-200 disabled:cursor-default " + optionClass(option)}
      >
        <span className={"flex size-[30px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold " + (isRevealed && option === question.answer ? "bg-[#1B6E66] text-white" : "bg-[#F5F7F7] text-[#636361]")}>
          {isRevealed && option === question.answer ? <img src="/icons/games/check-white.svg" alt="" className="size-[15px]" /> : i + 1}
        </span>
        <p className="text-[16px] font-medium">{option}</p>
      </button>)}
    </div>}

    {room.game === "truth" && <div className="grid grid-cols-2 gap-[12px]">
      {TRUTH.map((item, i) => <button
        key={item.value}
        type="button"
        disabled={!canAnswer}
        onClick={() => send(item.value)}
        className={"flex cursor-pointer items-center justify-center gap-[12px] rounded-[18px] border py-[22px] transition-all duration-200 disabled:cursor-default " + optionClass(item.value)}
      >
        <span className="flex size-[28px] items-center justify-center rounded-full bg-[#F5F7F7] text-[12px] font-semibold text-[#636361]">{i + 1}</span>
        <p className="font-['Instrument_Serif'] text-[30px] leading-none">{item.title}</p>
      </button>)}
    </div>}

    {room.game === "duel" && <form onSubmit={submitText} className="flex gap-[10px]">
      <input
        autoFocus
        value={answer && !isRevealed ? answer : text}
        disabled={!canAnswer}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setText(e.target.value)}
        placeholder="So'zni yozing..."
        aria-label="Javob"
        autoComplete="off"
        className={"flex-1 rounded-[16px] border-[1.5px] bg-white px-[18px] py-[14px] text-center font-['Instrument_Serif'] text-[28px] outline-none transition-colors duration-200 disabled:bg-[#F5F7F7] " + (isRevealed ? isCorrect ? "border-[#1B6E66]" : "border-[#B42318]" : "border-[#D9D9D6] focus:border-[#1B6E66] focus:shadow-[0_0_0_4px_rgba(27,110,102,0.12)]")}
      />
      <button type="submit" disabled={!canAnswer || !text.trim()} className="cursor-pointer rounded-[16px] bg-[#1F201D] px-[24px] text-[15px] font-semibold text-white hover:bg-[#1B6E66] disabled:cursor-default disabled:opacity-50">Yuborish</button>
    </form>}

    {error && <p className="rounded-[12px] bg-[#FDECEA] px-[14px] py-[10px] text-center text-[13px] text-[#B42318]">{error}</p>}

    <div className="flex min-h-[44px] items-center justify-center">
      {isOut ? <p className="rounded-full bg-[#FDECEA] px-[16px] py-[8px] text-[13px] font-semibold text-[#B42318]">Jonlaringiz tugadi. O'yinni kuzatib turing</p>
        : answer && isCorrect !== undefined ? <p key={String(isCorrect) + points} className={"animate-[pop-in_240ms_ease-out] rounded-full px-[16px] py-[8px] text-[14px] font-semibold " + (isCorrect ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#FDECEA] text-[#B42318]")}>
          {isCorrect ? (points ? "To'g'ri! +" + points + " ball" : "To'g'ri, lekin kimdir sizdan tezroq edi") : room.mode === "survival" ? "Noto'g'ri · 1 ta jon ketdi" : "Noto'g'ri"}
        </p>
        : isRevealed ? <p className="rounded-full bg-[#F5F7F7] px-[16px] py-[8px] text-[13px] font-medium text-[#636361]">{room.mode === "survival" && !isOut ? "Javob bermadingiz · 1 ta jon ketdi" : "Javob bermadingiz"}</p>
        : <p className="text-[12px] text-[#8C8C88]">{answered} / {players.length} o'yinchi javob berdi{room.game !== "duel" ? " · 1–" + (question.options?.length ?? 2) + " tugmalarini ham bosishingiz mumkin" : ""}</p>}
    </div>

    {isRevealed && roundAnswers.length > 0 && <div className="flex animate-[fade-in_200ms_ease-out] flex-wrap justify-center gap-[8px]">
      {roundAnswers.map((item) => {
        const player = players.find((entry) => entry.id === item.user_id)
        return <p key={item.user_id} className={"flex items-center gap-[6px] rounded-full px-[12px] py-[5px] text-[12px] font-medium " + (item.is_correct ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#FDECEA] text-[#B42318]")}>
          {player?.username ?? "o'yinchi"}: {room.game === "truth" ? (item.answer === "true" ? "Rost" : "Yolg'on") : item.answer}{item.points ? " · +" + item.points : ""}
        </p>
      })}
    </div>}
  </div>
}
