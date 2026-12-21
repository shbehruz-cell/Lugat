import {type ReactNode} from "react"
import Avatar from "./Avatar.tsx"
import {formatJoined,type IPerson} from "./social.ts"

interface IProfileHeroProps {
  person: IPerson
  createdAt: string
  badges?: string[]
  stats?: {value: string,label: string}[]
  children?: ReactNode
}

export default function ProfileHero({person, createdAt, badges, stats, children}: IProfileHeroProps) {
  const name = [person.first_name, person.last_name].filter(Boolean).join(" ")
  return <div className="flex flex-col gap-[22px] rounded-[28px] px-[28px] py-[26px] text-white" style={{background: "linear-gradient(155.54deg,#1F201D 0%,#16302E 55%,#125450 100%)"}}>
    <div className="flex items-center gap-[20px]">
      <span className="rounded-full ring-4 ring-white/10">
        <Avatar person={person} size={80} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-[8px]">
        <h1 className="truncate font-['Instrument_Serif'] text-[44px] leading-none">{name || person.username}</h1>
        <div className="flex flex-wrap items-center gap-[8px]">
          <p className="text-[14px] text-white/75">@{person.username}</p>
          <span className="size-[3px] rounded-full bg-white/40" />
          <p className="text-[13px] text-white/60">{formatJoined(createdAt)}</p>
          {badges?.map((badge) => <p key={badge} className="rounded-full bg-white/12 px-[10px] py-[3px] text-[12px] font-medium text-white">{badge}</p>)}
        </div>
      </div>
      {children && <div className="flex shrink-0 items-center gap-[8px]">{children}</div>}
    </div>

    {stats && <div className="grid gap-[1px] overflow-hidden rounded-[18px] bg-white/10" style={{gridTemplateColumns: "repeat(" + stats.length + ",minmax(0,1fr))"}}>
      {stats.map((item) => <div key={item.label} className="flex flex-col gap-[2px] bg-[#1A2B29]/60 px-[18px] py-[14px]">
        <p className="font-['Instrument_Serif'] text-[32px] leading-none">{item.value}</p>
        <p className="text-[12px] text-[#9FD3CC]">{item.label}</p>
      </div>)}
    </div>}
  </div>
}
