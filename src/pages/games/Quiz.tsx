import {useEffect,useEffectEvent,useRef,useState} from "react"
import {type FinishHandler,type IAnswer,type IQuizQuestion} from "../../common/games.ts"

const LIMIT = 15

export default function Quiz({questions, onFinish}: {questions: IQuizQuestion[],onFinish: FinishHandler}) {
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [answers, setAnswers] = useState<IAnswer[]>([])
  const [streak, setStreak] = useState(0)
  const [timeLeft, setTimeLeft] = useState(LIMIT)
  const deadline = useRef(0)
  const question = questions[index]
  const isAnswered = selected !== null
  const isLast = index === questions.length - 1

  function choose(option: number) {
    if (isAnswered) {
      return
    }

    const isCorrect = option === question.answer
    const next = [...answers, {word: question.word, isCorrect}]
    setSelected(option)
    setAnswers(next)
    setStreak(isCorrect ? streak + 1 : 0)
    if (isCorrect && question.word.audio) {
      new Audio(question.word.audio).play().catch(() => null)
    }

    setTimeout(() => {
      if (isLast) {
        onFinish(next, next.filter((answer) => answer.isCorrect).length, questions.length)
        return
      }

      setIndex(index + 1)
      setSelected(null)
      setTimeLeft(LIMIT)
    }, isCorrect ? 900 : 1600)
  }

  const onTick = useEffectEvent(() => {
    const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
    setTimeLeft(left)
    if (left === 0) {
      choose(-1)
    }
  })

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const option = Number(e.key) - 1
    if (option >= 0 && option < question.options.length) {
      choose(option)
    }
  })

  useEffect(() => {
    if (isAnswered) {
      return
    }

    deadline.current = Date.now() + LIMIT * 1000
    const timer = setInterval(onTick, 250)
    return () => clearInterval(timer)
  }, [index, isAnswered])

  useEffect(() => {
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function optionClass(option: number) {
    if (!isAnswered) {
      return "border-[#EAEAEA] bg-white hover:-translate-y-[2px] hover:border-[#1B6E66] hover:shadow-[0_8px_20px_-8px_rgba(27,110,102,0.35)]"
    }

    if (option === question.answer) {
      return "border-[#1B6E66] bg-[#E3F0EE]"
    }

    return option === selected ? "animate-[shake_360ms_ease-in-out] border-[#B42318] bg-[#FDECEA]" : "border-[#EAEAEA] bg-white opacity-50"
  }

  return <div className="flex flex-col gap-[18px]">
    <div className="flex items-center gap-[6px]">
      {questions.map((item, i) => <div
        key={item.word.id}
        className={"h-[6px] flex-1 rounded-full transition-colors duration-300 " + (i < answers.length ? answers[i].isCorrect ? "bg-[#1B6E66]" : "bg-[#E08A80]" : i === index ? "bg-[#1F201D]" : "bg-[#EDEDED]")}
      />)}
    </div>

    <div className="flex items-center justify-between text-[13px]">
      <p className="font-medium text-[#636361]">Savol {index + 1} / {questions.length}</p>
      <div className="flex items-center gap-[10px]">
        {streak > 1 && <p key={streak} className="flex animate-[pop-in_220ms_ease-out] items-center gap-[4px] rounded-full bg-[#FFFBEB] px-[10px] py-[4px] text-[12px] font-semibold text-[#92400E]">
          <img src="/icons/games/flame.svg" alt="" className="size-[14px]" />
          {streak} ta ketma-ket
        </p>}
        <p className={"flex items-center gap-[6px] rounded-full px-[10px] py-[4px] text-[12px] font-semibold " + (timeLeft <= 5 && !isAnswered ? "bg-[#FDECEA] text-[#B42318]" : "bg-[#F5F7F7] text-[#636361]")}>
          <img src="/icons/games/timer.svg" alt="" className="size-[14px]" />
          {timeLeft} s
        </p>
      </div>
    </div>

    <div key={question.word.id} className="flex animate-[fade-up_260ms_ease-out] flex-col items-center gap-[14px] rounded-[26px] bg-[#F5F7F7] px-[28px] py-[36px] text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">{question.isReverse ? "Qaysi so'z shu ma'noni bildiradi?" : "Bu so'zning ma'nosi qaysi?"}</p>
      <p className="font-['Instrument_Serif'] text-[64px] leading-none tracking-[-0.02em]">{question.isReverse ? question.word.meaning : question.word.value}</p>
      <div className="flex items-center gap-[8px]">
        {!question.isReverse && question.word.pronunciation && <div className="flex items-center gap-[8px] rounded-full bg-white py-[5px] pl-[6px] pr-[12px]">
          {question.word.audio ? <button type="button" onClick={() => new Audio(question.word.audio as string).play().catch(() => null)} aria-label="Eshitish" className="flex size-[24px] cursor-pointer items-center justify-center rounded-full bg-[#1F201D] transition-transform duration-200 hover:scale-110">
            <img src="/icons/volume.svg" alt="" className="size-[13px]" />
          </button> : <span className="w-[6px]" />}
          <p className="text-[14px] font-medium">{question.word.pronunciation}</p>
        </div>}
        <p className="rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">{question.word.part_of_speech.title}</p>
        {question.word.cefr_level && <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium uppercase text-[#1B6E66]">{question.word.cefr_level}</p>}
      </div>
      {isAnswered && question.word.example && <p className="animate-[fade-in_200ms_ease-out] font-['Instrument_Serif'] text-[20px] italic text-[#636361]">{question.word.example}</p>}
    </div>

    <div className="grid grid-cols-2 gap-[12px]">
      {question.options.map((option, i) => <button
        key={option}
        type="button"
        disabled={isAnswered}
        onClick={() => choose(i)}
        className={"flex cursor-pointer items-center gap-[14px] rounded-[18px] border px-[18px] py-[16px] text-left transition-all duration-200 disabled:cursor-default " + optionClass(i)}
      >
        <span className={"flex size-[30px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold " + (isAnswered && i === question.answer ? "bg-[#1B6E66] text-white" : "bg-[#F5F7F7] text-[#636361]")}>
          {isAnswered && i === question.answer ? <img src="/icons/games/check-white.svg" alt="" className="size-[15px]" /> : i + 1}
        </span>
        <p className={"text-[16px] font-medium " + (question.isReverse ? "font-['Instrument_Serif'] text-[22px]" : "")}>{option}</p>
      </button>)}
    </div>

    <p className="text-center text-[12px] text-[#8C8C88]">{selected === -1 ? "Vaqt tugadi" : "Javob berish uchun 1–" + question.options.length + " tugmalarini ham bosishingiz mumkin"}</p>
  </div>
}
