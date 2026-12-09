import { useState } from "react";
import { Link, useLoaderData, useNavigate, useRevalidator } from "react-router";
import { request } from "../api.js";

export async function listLoader({ params }) {
    const [list, items] = await Promise.all([
        request("/word-lists/" + params.id),
        request("/word-lists/" + params.id + "/items"),
    ]);

    return { list, items };
}

function ListPage() {
    const { list, items } = useLoaderData();
    const navigate = useNavigate();
    const revalidator = useRevalidator();
    const [error, setError] = useState("");

    async function removeWord(wordId) {
        try {
            await request("/word-lists/" + list.id + "/items/" + wordId, "DELETE");
            revalidator.revalidate();
        } catch (e) {
            setError(e.message);
        }
    }

    async function deleteList() {
        try {
            await request("/word-lists/" + list.id, "DELETE");
            navigate("/lists");
        } catch (e) {
            setError(e.message);
        }
    }

    return <div className="flex flex-col gap-[28px]">
        <Link to="/lists" className="text-[13px] font-medium text-[#636361]">← Ro'yxatlarim</Link>

        <div className="flex items-start gap-[16px]">
            <div className="flex flex-1 flex-col gap-[10px]">
                <h1 className="font-['Instrument_Serif'] text-[56px] leading-none tracking-[-0.02em]">{list.title}</h1>
                <div className="flex gap-[8px]">
                    <p className="rounded-full bg-[#F3F3F3] px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">{list.category?.title ?? "Kategoriyasiz"}</p>
                    <p className="rounded-full bg-[#E3F0EE] px-[9px] py-[2px] text-[12px] font-medium text-[#1B6E66]">{items.length} ta so'z</p>
                </div>
                {list.description && <p className="text-[14px] text-[#636361]">{list.description}</p>}
            </div>
            <button type="button" onClick={deleteList} className="rounded-[12px] border border-[#D9D9D6] px-[16px] py-[10px] text-[14px] font-medium text-[#C0392B]">Ro'yxatni o'chirish</button>
        </div>

        {error && <p className="text-[13px] text-[#C0392B]">{error}</p>}

        <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">So'zlar</p>

            <div className="flex flex-col gap-[8px]">
                {items.map((item) => <div key={item.word_id} className="flex items-center gap-[14px] rounded-[16px] bg-white px-[16px] py-[12px]">
                    <Link to={"/words/" + item.word_id} className="flex flex-1 flex-col gap-[2px]">
                        <p className="text-[15px] font-semibold">{item.word.value}</p>
                        <p className="text-[12px] text-[#636361]">{item.word.part_of_speech.title}{item.word.meanings[0] && " · " + (item.word.meanings[0].short_value || item.word.meanings[0].value)}</p>
                    </Link>
                    <button type="button" onClick={() => removeWord(item.word_id)} className="rounded-[10px] px-[12px] py-[6px] text-[13px] font-medium text-[#636361] hover:bg-[#F3F3F3]">Olib tashlash</button>
                </div>)}

                {items.length === 0 && <p className="py-[20px] text-center text-[14px] text-[#636361]">Ro'yxat bo'sh. So'z sahifasidan so'z qo'shing.</p>}
            </div>
        </div>
    </div>
}

export default ListPage
