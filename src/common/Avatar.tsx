import {type IPerson} from "./social.ts"

const COLORS = ["#1B6E66", "#7C3AED", "#D97706", "#2563EB", "#DB2777", "#0F766E"]

export default function Avatar({person, size = 36, isOnline}: {person: IPerson,size?: number,isOnline?: boolean}) {
  const color = COLORS[person.id % COLORS.length]
  return <span className="relative shrink-0" style={{width: size, height: size}}>
    <span
      style={{width: size, height: size, background: color, fontSize: Math.round(size / 2)}}
      className="flex items-center justify-center rounded-full font-['Instrument_Serif'] leading-none text-white"
    >
      {(person.username[0] ?? "?").toUpperCase()}
    </span>
    {isOnline !== undefined && <span className={"absolute bottom-0 right-0 size-[10px] rounded-full border-2 border-white " + (isOnline ? "bg-[#22C55E]" : "bg-[#D9D9D6]")} />}
  </span>
}
