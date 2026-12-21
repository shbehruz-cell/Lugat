import {useState} from "react"
import {type FinishHandler,type IGameWord} from "../../common/games.ts"

export default function Match({words, order, onFinish}: {words: IGameWord[],order: number[],onFinish: FinishHandler}) {
  const [left, setLeft] = useState<number | null>(null)
  const [right, setRight] = useState<number | null>(null)
  const [matched, setMatched] = useState<number[]>([])
  const [wrong, setWrong] = useState<number[]>([])
  const [missed, setMissed] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const meanings = order.flatMap((id) => words.filter((word) => word.id === id))

  function check(leftId: number, rightId: number) {
    if (leftId === rightId) {
      const next = [...matched, leftId]
      const word = words.find((item) => item.id === leftId)
      setMatched(next)
      setLeft(null)
      setRight(null)
      if (word?.audio) {
        new Audio(word.audio).play().catch(() => null)
      }

      if (next.length === words.length) {
        setTimeout(() => onFinish(words.map((item) => ({word: item, isCorrect: !missed.includes(item.id)})), words.length, words.length + mistakes), 500)
      }
      return
    }

    setWrong([leftId, rightId])
    setMistakes(mistakes + 1)
    setMissed(missed.includes(leftId) ? missed : [...missed, leftId])
    setTimeout(() => {
      setWrong([])
      setLeft(null)
      setRight(null)
    }, 600)
  }

  function pickLeft(id: number) {
    if (wrong.length || matched.includes(id)) {
      return
    }

    setLeft(id)
    if (right !== null) {
      check(id, right)
    }
  }

  function pickRight(id: number) {
    if (wrong.length || matched.includes(id)) {
      return
    }

    setRight(id)
    if (left !== null) {
      check(left, id)
    }
  }

  function cardClass(id: number, selected: number | null, side: number) {
    if (matched.includes(id)) {
      return "pointer-events-none border-[#1B6E66] bg-[#E3F0EE] opacity-60"
    }

    if (wrong[side] === id) {
      return "animate-[shake_360ms_ease-in-out] border-[#B42318] bg-[#FDECEA]"
    }

    return selected === id ? "border-[#1F201D] bg-white shadow-[0_8px_20px_-8px_rgba(31,32,29,0.35)]" : "border-[#EAEAEA] bg-white hover:-translate-y-[2px] hover:border-[#1B6E66]"
  }

  return <div className="flex flex-col gap-[18px]">
    <div className="flex items-center justify-between text-[13px]">
      <p className="font-medium text-[#636361]">Juftlangan: {matched.length} / {words.length}</p>
      <p className={"rounded-full px-[10px] py-[4px] text-[12px] font-semibold " + (mistakes ? "bg-[#FDECEA] text-[#B42318]" : "bg-[#F5F7F7] text-[#636361]")}>Xatolar: {mistakes}</p>
    </div>

    <div className="h-[6px] overflow-hidden rounded-full bg-[#EDEDED]">
      <div className="h-full rounded-full bg-[#1B6E66] transition-[width] duration-500" style={{width: matched.length / words.length * 100 + "%"}} />
    </div>

    <div className="grid grid-cols-2 gap-[16px] rounded-[26px] bg-[#F5F7F7] p-[20px]">
      <div className="flex flex-col gap-[10px]">
        <p className="pl-[4px] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">So'zlar</p>
        {words.map((word) => <button
          key={word.id}
          type="button"
          onClick={() => pickLeft(word.id)}
          className={"flex min-h-[64px] cursor-pointer items-center justify-between gap-[10px] rounded-[16px] border px-[18px] py-[12px] text-left transition-all duration-200 " + cardClass(word.id, left, 0)}
        >
          <p className="font-['Instrument_Serif'] text-[26px] leading-[1.1]">{word.value}</p>
          {matched.includes(word.id) ? <img src="/icons/games/check.svg" alt="" className="size-[18px]" /> : <p className="text-[11px] text-[#8C8C88]">{word.part_of_speech.title}</p>}
        </button>)}
      </div>

      <div className="flex flex-col gap-[10px]">
        <p className="pl-[4px] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Ma'nolar</p>
        {meanings.map((word) => <button
          key={word.id}
          type="button"
          onClick={() => pickRight(word.id)}
          className={"flex min-h-[64px] cursor-pointer items-center justify-between gap-[10px] rounded-[16px] border px-[18px] py-[12px] text-left transition-all duration-200 " + cardClass(word.id, right, 1)}
        >
          <p className="text-[15px] font-medium">{word.meaning}</p>
          {matched.includes(word.id) && <img src="/icons/games/check.svg" alt="" className="size-[18px]" />}
        </button>)}
      </div>
    </div>

    <p className="text-center text-[12px] text-[#8C8C88]">Avval so'zni, keyin uning ma'nosini tanlang. Xato juftlik natijani pasaytiradi.</p>
  </div>
}
