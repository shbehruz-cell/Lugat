import {useEffect} from "react"
import {Outlet,useLoaderData,useLocation,useNavigate,useNavigation,useSearchParams} from "react-router"
import Sidebar,{type ISidebarSection} from "../common/Sidebar.tsx"
import {pickDictionary,request} from "../common/request.ts"
import {type IDictionary,type IWordList} from "../common/types.ts"

interface ILayoutData {
  dictionaries: IDictionary[]
  lists: IWordList[]
}

export async function layoutLoader(): Promise<ILayoutData> {
  const [dictionaries,lists] = await Promise.all([
    request<IDictionary[]>("/dictionaries"),
    request<IWordList[]>("/word-lists").catch(() => [] as IWordList[]),
  ])
  return {dictionaries,lists}
}

export default function Layout() {
  const {dictionaries,lists} = useLoaderData<typeof layoutLoader>()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const dictionary = pickDictionary(dictionaries,searchParams.get("dictionary"))
  const navigation = useNavigation()
  const pathname = navigation.location?.pathname ?? location.pathname
  const isWordPage = pathname.startsWith("/words/")
  const section = isWordPage ? sessionStorage.getItem("lastSection") ?? "/" : pathname

  useEffect(() => {
    if (!isWordPage) {
      sessionStorage.setItem("lastSection", location.pathname)
    }
  }, [isWordPage, location.pathname])

  function isOn(path: string) {
    return path === "/" ? section === "/" : section === path || section.startsWith(path + "/")
  }

  const active: ISidebarSection = isOn("/") ? "home" : isOn("/lists") ? "lists" : isOn("/search") ? "search" : isOn("/thesaurus") ? "thesaurus" : isOn("/games") ? "games" : isOn("/profile") ? "profile" : ""

  function changeDictionary(id: string) {
    const next = new URLSearchParams(location.search)
    next.set("dictionary",id)
    navigate({pathname: location.pathname,search: next.toString()})
  }

  return <div className="flex min-h-screen bg-white font-['Instrument_Sans'] text-[#1F201D]">
    <Sidebar dictionaries={dictionaries} current={dictionary} active={active} listCount={lists.length} onChangeDictionary={changeDictionary} />

    <main className="min-w-0 flex-1 px-[48px] pb-[64px] pt-[44px]">
      <div key={location.pathname} className="animate-[fade-in_260ms_ease-out]">
        <Outlet />
      </div>
    </main>
  </div>
}
