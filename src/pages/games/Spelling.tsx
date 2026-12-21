import {useEffect,useEffectEvent,useState} from "react"
import {type FinishHandler,type IAnswer,type ISpellingTask} from "../../common/games.ts"

type Status = "idle" | "wrong" | "right" | "revealed"

export default function Spelling({tasks, onFinish}: {tasks: ISpellingTask[],onFinish: FinishHandler}) {
  const [index, setIndex] = useState(0)
  const [placed, setPlaced] = useState<number[]>([])
  const [status, setStatus] = useState<Status>("idle")
  const [isHinted, setHinted] = useState(false)
  const [answers, setAnswers] = useState<IAnswer[]>([])
  const task = tasks[index]
  const isLocked = status !== "idle"
  const slots = task.letters.map((letter, i) => ({letter, i})).filter((slot) => slot.letter !== " ")
  const typed = placed.map((id) => task.tiles.find((tile) => tile.id === id)?.letter ?? "")

  function finishWord(isCorrect: boolean, delay: number) {
    const next = [...answers, {word: task.word, isCorrect}]
    setAnswers(next)
    setTimeout(() => {
      if (index === tasks.length - 1) {
        onFinish(next, next.filter((answer) => answer.isCorrect).length, tasks.length)
        return
      }

      setIndex(index + 1)
      setPlaced([])
      setStatus("idle")
      setHinted(false)
    }, delay)
  }

  function place(next: number[]) {
    setPlaced(next)
    if (next.length !== task.tiles.length) {
      return
    }

    const value = next.map((id) => task.tiles.find((tile) => tile.id === id)?.letter ?? "").join("")
    if (value.toLowerCase() === slots.map((slot) => slot.letter).join("").toLowerCase()) {
      setStatus("right")
      if (task.word.audio) {
        new Audio(task.word.audio).play().catch(() => null)
      }
      finishWord(!isHinted, 900)
      return
    }

    setStatus("wrong")
    setTimeout(() => {
      setPlaced([])
      setStatus("idle")
    }, 700)
  }

  function pick(id: number) {
    if (!isLocked && !placed.includes(id)) {
      place([...placed, id])
    }
  }

  function remove(position: number) {
    if (!isLocked) {
      setPlaced(placed.filter((_, i) => i !== position))
    }
  }

  function hint() {
    if (isLocked || placed.length >= task.tiles.length - 1) {
      return
    }

    setHinted(true)
    const count = slots.findIndex((slot, i) => typed[i]?.toLowerCase() !== slot.letter.toLowerCase())
    place(slots.slice(0, count + 1).map((slot) => slot.i))
  }

  function skip() {
    if (isLocked) {
      return
    }

    setPlaced(slots.map((slot) => slot.i))
    setStatus("revealed")
    finishWord(false, 1600)
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (isLocked) {
      return
    }

    if (e.key === "Backspace") {
      setPlaced(placed.slice(0, -1))
      return
    }

    if (e.key.length === 1) {
      const tile = task.tiles.find((item) => !placed.includes(item.id) && item.letter.toLowerCase() === e.key.toLowerCase())
      if (tile) {
        place([...placed, tile.id])
      }
    }
  })

  useEffect(() => {
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const slotTone = status === "right" ? "border-[#1B6E66] bg-[#E3F0EE] text-[#1B6E66]" : status === "wrong" ? "border-[#B42318] bg-[#FDECEA] text-[#B42318]" : status === "revealed" ? "border-[#D97706] bg-[#FFFBEB] text-[#92400E]" : "border-[#1F201D] bg-white"

  return <div className="flex flex-col gap-[18px]">
    <div className="flex items-center gap-[6px]">
      {tasks.map((item, i) => <div
        key={item.word.id}
        className={"h-[6px] flex-1 rounded-full transition-colors duration-300 " + (i < answers.length ? answers[i].isCorrect ? "bg-[#1B6E66]" : "bg-[#E08A80]" : i === index ? "bg-[#1F201D]" : "bg-[#EDEDED]")}
      />)}
    </div>

    <div className="flex items-center justify-between text-[13px]">
      <p className="font-medium text-[#636361]">So'z {index + 1} / {tasks.length}</p>
      {isHinted && <p className="rounded-full bg-[#FFFBEB] px-[10px] py-[4px] text-[12px] font-semibold text-[#92400E]">Yordam ishlatildi</p>}
    </div>

    <div key={task.word.id} className="flex animate-[fade-up_260ms_ease-out] flex-col items-center gap-[22px] rounded-[26px] bg-[#F5F7F7] px-[28px] py-[32px] text-center">
      <div className="flex flex-col items-center gap-[10px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Shu ma'noli so'zni yig'ing</p>
        <p className="font-['Instrument_Serif'] text-[44px] leading-[1.1]">{task.word.meaning}</p>
        <div className="flex items-center gap-[8px]">
          {task.word.audio && <button type="button" onClick={() => new Audio(task.word.audio as string).play().catch(() => null)} className="flex cursor-pointer items-center gap-[8px] rounded-full bg-[#1F201D] py-[5px] pl-[6px] pr-[12px] text-[12px] font-medium text-white transition-transform duration-200 hover:scale-105">
            <span className="flex size-[22px] items-center justify-center rounded-full bg-white/15">
              <img src="/icons/volume.svg" alt="" className="size-[12px]" />
            </span>
            Eshitish
          </button>}
          <p className="rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">{task.word.part_of_speech.title}</p>
          <p className="rounded-full bg-white px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">{slots.length} ta harf</p>
        </div>
        {task.hint && <p className="font-['Instrument_Serif'] text-[20px] italic text-[#636361]">{task.hint}</p>}
      </div>

      <div className={"flex flex-wrap justify-center gap-[8px] " + (status === "wrong" ? "animate-[shake_360ms_ease-in-out]" : "")}>
        {task.letters.map((letter, i) => {
          if (letter === " ") {
            return <span key={i} className="w-[18px]" />
          }

          const position = slots.findIndex((slot) => slot.i === i)
          const value = typed[position]
          return <button
            key={i}
            type="button"
            onClick={() => remove(position)}
            disabled={value === undefined || isLocked}
            className={"flex h-[58px] w-[48px] cursor-pointer items-center justify-center rounded-[14px] border-2 font-['Instrument_Serif'] text-[30px] transition-colors duration-200 disabled:cursor-default " + (value === undefined ? "border-dashed border-[#D9D9D6] bg-white/60" : slotTone)}
          >
            {status === "revealed" ? letter : value}
          </button>
        })}
      </div>

      <div className="flex flex-wrap justify-center gap-[8px]">
        {task.tiles.map((tile) => {
          const isUsed = placed.includes(tile.id)
          return <button
            key={tile.id}
            type="button"
            onClick={() => pick(tile.id)}
            disabled={isUsed || isLocked}
            className={"flex size-[48px] cursor-pointer items-center justify-center rounded-[14px] text-[20px] font-semibold transition-all duration-200 " + (isUsed ? "scale-90 bg-[#EDEDED] text-transparent" : "bg-white shadow-[0_2px_0_#D9D9D6] hover:-translate-y-[2px] hover:shadow-[0_4px_0_#1B6E66]")}
          >
            {tile.letter}
          </button>
        })}
      </div>
    </div>

    <div className="flex items-center justify-between">
      <div className="flex gap-[8px]">
        <button type="button" onClick={hint} disabled={isLocked} className="flex cursor-pointer items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-40">
          <img src="/icons/games/lightbulb.svg" alt="" className="size-[16px]" />
          Yordam
        </button>
        <button type="button" onClick={() => setPlaced([])} disabled={isLocked || placed.length === 0} className="flex cursor-pointer items-center gap-[8px] rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] py-[11px] text-[14px] font-medium hover:bg-[#F5F7F7] disabled:cursor-not-allowed disabled:opacity-40">
          <img src="/icons/games/delete.svg" alt="" className="size-[16px]" />
          Tozalash
        </button>
      </div>
      <button type="button" onClick={skip} disabled={isLocked} className="cursor-pointer rounded-[12px] px-[16px] py-[11px] text-[14px] font-medium text-[#636361] hover:bg-[#F5F7F7] hover:text-[#1F201D] disabled:cursor-not-allowed disabled:opacity-40">O'tkazib yuborish</button>
    </div>
  </div>
}
