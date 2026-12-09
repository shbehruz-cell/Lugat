import { useState } from "react";
import { Link, useLoaderData, useNavigate, useRevalidator, useSearchParams } from "react-router";
import { request } from "../api.js";

export async function wordListsLoader({ request: req }) {
    const categoryId = new URL(req.url).searchParams.get("category");

    const [categories, lists] = await Promise.all([
        request("/word-list-categories"),
        request("/word-lists" + (categoryId ? "?category_id=" + categoryId : "")),
    ]);

    return { categories, lists };
}

function WordLists() {
    const { categories, lists } = useLoaderData();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const revalidator = useRevalidator();
    const categoryId = searchParams.get("category") || "";
    const [title, setTitle] = useState("");
    const [newCategoryId, setNewCategoryId] = useState("");
    const [categoryTitle, setCategoryTitle] = useState("");
    const [error, setError] = useState("");

    async function send(url, method, body) {
        try {
            setError("");
            await request(url, method, body);
            revalidator.revalidate();
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        }
    }

    async function createList(e) {
        e.preventDefault();
        const body = { title };
        if (newCategoryId) {
            body.category_id = Number(newCategoryId);
        }
        if (await send("/word-lists", "POST", body)) {
            setTitle("");
        }
    }

    async function createCategory(e) {
        e.preventDefault();
        if (await send("/word-list-categories", "POST", { title: categoryTitle })) {
            setCategoryTitle("");
        }
    }

    async function deleteCategory() {
        if (await send("/word-list-categories/" + categoryId, "DELETE")) {
            navigate("/lists");
        }
    }

    return <div className="flex flex-col gap-[28px]">
        <div className="flex flex-col gap-[14px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">O'rganish</p>
            <h1 className="font-['Instrument_Serif'] text-[48px] leading-[1.08] tracking-[-0.02em]">Mening ro'yxatlarim</h1>
        </div>

        {error && <p className="text-[13px] text-[#C0392B]">{error}</p>}

        <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">Kategoriyalar</p>

            <div className="flex flex-wrap gap-[8px]">
                <Link to="/lists" className={"rounded-full px-[14px] py-[6px] text-[13px] font-medium " + (categoryId ? "bg-white text-[#636361]" : "bg-[#1F201D] text-white")}>Barchasi</Link>
                {categories.map((category) => <Link
                    key={category.id}
                    to={"/lists?category=" + category.id}
                    className={"rounded-full px-[14px] py-[6px] text-[13px] font-medium " + (String(category.id) === categoryId ? "bg-[#1F201D] text-white" : "bg-white text-[#636361]")}
                >
                    {category.title}
                </Link>)}
            </div>

            <div className="flex gap-[12px]">
                <form onSubmit={createCategory} className="flex flex-1 gap-[8px]">
                    <input
                        type="text"
                        value={categoryTitle}
                        onChange={(e) => setCategoryTitle(e.target.value)}
                        placeholder="Yangi kategoriya nomi"
                        className="flex-1 rounded-[12px] border border-[#D9D9D6] bg-white px-[14px] py-[10px] text-[14px] outline-none placeholder:text-[#8C8C88] focus:border-[#1B6E66]"
                    />
                    <button type="submit" disabled={!categoryTitle.trim()} className="rounded-[12px] bg-[#1F201D] px-[16px] text-[14px] font-medium text-white disabled:opacity-40">Qo'shish</button>
                </form>
                {categoryId && <button type="button" onClick={deleteCategory} className="rounded-[12px] border border-[#D9D9D6] bg-white px-[16px] text-[14px] font-medium text-[#C0392B]">Kategoriyani o'chirish</button>}
            </div>
        </div>

        <form onSubmit={createList} className="flex gap-[12px]">
            <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Yangi ro'yxat nomi"
                className="flex-1 rounded-[14px] border border-[#D9D9D6] px-[18px] py-[15px] text-[14px] outline-none placeholder:text-[#8C8C88] focus:border-[#1B6E66]"
            />

            <div className="relative">
                <select
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="h-full cursor-pointer appearance-none rounded-[12px] border border-[#D9D9D6] bg-white pl-[14px] pr-[36px] text-[14px] font-medium outline-none"
                >
                    <option value="">Kategoriyasiz</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.title}</option>)}
                </select>
                <img src="/icons/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[18px] size-[14px]" />
            </div>

            <button type="submit" disabled={!title.trim()} className="rounded-[12px] bg-[#1F201D] px-[22px] text-[14px] font-medium text-white disabled:opacity-40">Yaratish</button>
        </form>

        <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">Ro'yxatlar · {lists.length} ta</p>

            <div className="flex flex-col gap-[8px]">
                {lists.map((list) => <Link
                    key={list.id}
                    to={"/lists/" + list.id}
                    className="flex items-center gap-[14px] rounded-[16px] bg-white px-[16px] py-[12px] hover:bg-[#EEF3F3]"
                >
                    <div className="flex flex-1 flex-col gap-[2px]">
                        <p className="text-[15px] font-semibold">{list.title}</p>
                        <p className="text-[12px] text-[#636361]">{categories.find((category) => category.id === list.category_id)?.title ?? "Kategoriyasiz"}</p>
                    </div>
                    <p className="rounded-full bg-[#E3F0EE] px-[9px] py-[2px] text-[12px] font-medium text-[#1B6E66]">{list._count.items} ta so'z</p>
                </Link>)}

                {lists.length === 0 && <p className="py-[20px] text-center text-[14px] text-[#636361]">Ro'yxat yo'q</p>}
            </div>
        </div>
    </div>
}

export default WordLists
