import { useState } from "react";
import { Link, useLoaderData } from "react-router";
import { getUsername, pickDictionary, request } from "../api.js";

export async function wordsLoader({ request: req }) {
    const dictionaries = await request("/dictionaries");
    const dictionary = pickDictionary(dictionaries, new URL(req.url).searchParams.get("dictionary"));

    if (!dictionary) {
        return { dictionary: null, words: [], partsOfSpeech: [] };
    }

    const [words, partsOfSpeech] = await Promise.all([
        request("/words?dictionary_id=" + dictionary.id),
        request("/parts-of-speech?language_id=" + dictionary.source_language_id),
    ]);

    return { dictionary, words, partsOfSpeech };
}

function WordsList() {
    const { dictionary, words, partsOfSpeech } = useLoaderData();
    const [search, setSearch] = useState("");
    const [partOfSpeech, setPartOfSpeech] = useState("");

    const visibleWords = words.filter((word) =>
        (!partOfSpeech || String(word.part_of_speech_id) === partOfSpeech) &&
        word.value.toLowerCase().includes(search.toLowerCase())
    );

    return <div className="flex flex-col gap-[28px]">
        <div className="flex flex-col gap-[14px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Lug'at: {dictionary?.title}</p>
            <h1 className="font-['Instrument_Serif'] text-[48px] leading-[1.08] tracking-[-0.02em]">
                Xush kelibsiz, {getUsername()}.<br />Lug'atni tanlang va so'zlarni ko'ring.
            </h1>
        </div>

        <div className="flex gap-[12px]">
            <div className="flex flex-1 items-center gap-[12px] rounded-[14px] border border-[#D9D9D6] px-[18px] py-[15px] focus-within:border-[#1B6E66]">
                <img src="/icons/search.svg" alt="" className="size-[20px]" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Lug'atdan so'z qidiring"
                    className="w-full text-[14px] outline-none placeholder:text-[#8C8C88]"
                />
            </div>

            <div className="relative">
                <select
                    value={partOfSpeech}
                    onChange={(e) => setPartOfSpeech(e.target.value)}
                    className="h-[40px] cursor-pointer appearance-none rounded-[12px] border border-[#D9D9D6] bg-white pl-[14px] pr-[36px] text-[14px] font-medium outline-none"
                >
                    <option value="">Barcha turlar</option>
                    {partsOfSpeech.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
                <img src="/icons/chevron-down.svg" alt="" className="pointer-events-none absolute right-[10px] top-[13px] size-[14px]" />
            </div>
        </div>

        <div className="flex flex-col gap-[14px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">So'zlar · {visibleWords.length} ta</p>

            <div className="flex flex-col gap-[8px]">
                {visibleWords.map((word) => <Link
                    key={word.id}
                    to={"/words/" + word.id}
                    className="flex items-center gap-[14px] rounded-[16px] bg-white px-[16px] py-[12px] hover:bg-[#EEF3F3]"
                >
                    <div className="flex flex-1 flex-col gap-[2px]">
                        <p className="text-[15px] font-semibold">{word.value}</p>
                        <p className="text-[12px] text-[#636361]">{partsOfSpeech.find((item) => item.id === word.part_of_speech_id)?.title}</p>
                    </div>
                </Link>)}

                {visibleWords.length === 0 && <p className="py-[20px] text-center text-[14px] text-[#636361]">So'z topilmadi</p>}
            </div>
        </div>
    </div>
}

export default WordsList
