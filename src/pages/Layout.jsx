import { NavLink, Outlet, useLoaderData, useNavigate, useSearchParams } from "react-router";
import { getUsername, pickDictionary, request } from "../api.js";

export function layoutLoader() {
    return request("/dictionaries");
}

function Layout() {
    const dictionaries = useLoaderData();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const dictionary = pickDictionary(dictionaries, searchParams.get("dictionary"));
    const username = getUsername();

    function logout() {
        localStorage.removeItem("token");
        navigate("/login");
    }

    return <div className="flex min-h-screen bg-white font-['Instrument_Sans'] text-[#1F201D]">
        <div className="flex w-[264px] shrink-0 flex-col justify-between border-r border-[#EAEAEA] px-[16px] py-[24px]">
            <div className="flex flex-col gap-[24px]">
                <div className="flex items-center gap-[10px] pl-[6px]">
                    <div className="size-[30px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#F5FAFA_0%,#99C7C4_45%,#125450_100%)] shadow-[0_3px_5px_-1px_rgba(18,84,80,0.35)]" />
                    <p className="font-['Instrument_Serif'] text-[26px] leading-none">BlackPearl</p>
                </div>

                <div className="relative flex flex-col gap-[4px] rounded-[14px] bg-[#F5F7F7] px-[14px] py-[12px]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Lug'at</p>
                    <select
                        value={dictionary?.id ?? ""}
                        onChange={(e) => navigate("/?dictionary=" + e.target.value)}
                        className="w-full cursor-pointer appearance-none bg-transparent pr-[24px] text-[15px] font-semibold outline-none"
                    >
                        {dictionaries.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                    </select>
                    <img src="/icons/chevrons-up-down.svg" alt="" className="pointer-events-none absolute right-[14px] top-[34px] size-[16px]" />
                    <p className="text-[12px] text-[#636361]">{dictionary?.word_count ?? 0} ta so'z</p>
                </div>

                <div className="flex flex-col gap-[2px]">
                    <p className="px-[10px] pb-[6px] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">O'rganish</p>
                    <NavLink
                        to="/"
                        end
                        className={({ isActive }) => "rounded-[10px] px-[10px] py-[8px] text-[14px] font-medium " + (isActive ? "bg-[#F5F7F7] text-[#1F201D]" : "text-[#636361]")}
                    >
                        Bosh sahifa
                    </NavLink>
                    <NavLink
                        to="/lists"
                        className={({ isActive }) => "rounded-[10px] px-[10px] py-[8px] text-[14px] font-medium " + (isActive ? "bg-[#F5F7F7] text-[#1F201D]" : "text-[#636361]")}
                    >
                        Ro'yxatlarim
                    </NavLink>
                </div>
            </div>

            <div className="flex flex-col gap-[2px]">
                <div className="flex items-center gap-[10px] px-[10px] py-[8px]">
                    <div className="flex size-[24px] items-center justify-center rounded-full bg-[#E3F0EE] text-[12px] font-medium text-[#1B6E66]">
                        {username[0].toUpperCase()}
                    </div>
                    <p className="text-[14px] font-medium">{username}</p>
                </div>
                <button type="button" onClick={logout} className="flex items-center gap-[10px] rounded-[10px] px-[10px] py-[8px] text-[14px] font-medium text-[#636361]">
                    <img src="/icons/log-out.svg" alt="" className="size-[18px]" />
                    <p>Chiqish</p>
                </button>
            </div>
        </div>

        <div className="flex-1 px-[48px] pb-[64px] pt-[44px]">
            <Outlet />
        </div>
    </div>
}

export default Layout
