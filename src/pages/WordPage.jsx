import { useState } from "react";
import { Link, useLoaderData, useRevalidator } from "react-router";
import { request } from "../api.js";

export async function wordLoader({ params }) {
    const word = await request("/words/" + params.id);

    const [partOfSpeech, dictionary, pronunciations, categories, meanings, propertyCategories, lists, wordLists] = await Promise.all([
        request("/parts-of-speech/" + word.part_of_speech_id),
        request("/dictionaries/" + word.dictionary_id),
        request("/pronunciations?word_id=" + word.id),
        request("/pronunciation-categories"),
        request("/meanings?word_id=" + word.id),
        request("/parts-of-speech/" + word.part_of_speech_id + "/property-categories"),
        request("/word-lists"),
        request("/word-lists?word_id=" + word.id),
    ]);

    meanings.sort((a, b) => a.position - b.position);
    const examples = await Promise.all(meanings.map((meaning) => request("/examples?meaning_id=" + meaning.id)));

    return { word, partOfSpeech, dictionary, pronunciations, categories, meanings, examples, propertyCategories, lists, wordLists };
}

function WordPage() {
    const { word, partOfSpeech, dictionary, pronunciations, categories, meanings, examples, propertyCategories, lists, wordLists } = useLoaderData();
    const revalidator = useRevalidator();
    const [error, setError] = useState("");

    function playAudio(audio) {
        new Audio(audio).play();
    }

    async function toggleList(list, isAdded) {
        try {
            setError("");
            if (isAdded) {
                await request("/word-lists/" + list.id + "/items/" + word.id, "DELETE");
            } else {
                await request("/word-lists/" + list.id + "/items", "POST", { word_id: word.id });
            }
            revalidator.revalidate();
        } catch (e) {
            setError(e.message);
        }
    }

    return <div className="flex flex-col gap-[28px]">
        <Link to={"/?dictionary=" + dictionary.id} className="text-[13px] font-medium text-[#636361]">← So'zlar ro'yxati</Link>

        <div className="flex flex-col gap-[10px]">
            <h1 className="font-['Instrument_Serif'] text-[72px] leading-none tracking-[-0.02em]">{word.value}</h1>
            <div className="flex gap-[8px]">
                <p className="rounded-full bg-[#F3F3F3] px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">{partOfSpeech.title}</p>
                <p className="rounded-full bg-[#F3F3F3] px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">{dictionary.title}</p>
            </div>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">Ro'yxatlarga qo'shish</p>

            {error && <p className="text-[13px] text-[#C0392B]">{error}</p>}

            <div className="flex flex-col gap-[8px]">
                {lists.map((list) => {
                    const isAdded = wordLists.some((item) => item.id === list.id);

                    return <div key={list.id} className="flex items-center gap-[12px] rounded-[14px] bg-white py-[10px] pl-[14px] pr-[12px]">
                        <p className="flex-1 text-[15px] font-medium">{list.title}</p>
                        <button
                            type="button"
                            onClick={() => toggleList(list, isAdded)}
                            className={"rounded-full px-[14px] py-[6px] text-[13px] font-medium " + (isAdded ? "bg-[#E3F0EE] text-[#1B6E66]" : "bg-[#1F201D] text-white")}
                        >
                            {isAdded ? "Qo'shilgan · olib tashlash" : "Qo'shish"}
                        </button>
                    </div>
                })}

                {lists.length === 0 && <p className="text-[13px] text-[#636361]">Ro'yxat yo'q. <Link to="/lists" className="font-medium text-[#1B6E66]">Ro'yxat yarating</Link></p>}
            </div>
        </div>

        <div className="flex flex-col gap-[12px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">Talaffuz</p>

            <div className="flex flex-col gap-[8px]">
                {pronunciations.map((pronunciation) => <div key={pronunciation.id} className="flex items-center gap-[12px] rounded-[14px] bg-white py-[10px] pl-[14px] pr-[12px]">
                    <p className="rounded-full bg-[#F3F3F3] px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">
                        {categories.find((category) => category.id === pronunciation.category_id)?.title}
                    </p>
                    <p className="flex-1 text-[15px] font-medium">{pronunciation.value}</p>

                    {pronunciation.audio
                        ? <button type="button" onClick={() => playAudio(pronunciation.audio)} className="flex size-[36px] items-center justify-center rounded-full bg-[#1F201D]">
                            <img src="/icons/volume.svg" alt="Eshitish" className="size-[16px]" />
                        </button>
                        : <div className="flex items-center gap-[8px]">
                            <img src="/icons/ban.svg" alt="" className="size-[18px]" />
                            <p className="text-[12px] text-[#636361]">Audio yo'q</p>
                        </div>}
                </div>)}

                {pronunciations.length === 0 && <p className="text-[13px] text-[#636361]">Talaffuz kiritilmagan</p>}
            </div>
        </div>

        {meanings.map((meaning, i) => <div key={meaning.id} className="flex flex-col gap-[18px] rounded-[22px] bg-[#F5F7F7] p-[24px]">
            <div className="flex items-center gap-[12px]">
                <p className="font-['Instrument_Serif'] text-[44px] leading-none text-[#8C8C88]">{i + 1}</p>
                <p className="flex-1 font-['Instrument_Serif'] text-[36px] leading-[1.1] tracking-[-0.01em]">{meaning.short_value || meaning.value}</p>
                {meaning.cefr_level && <p className="rounded-full bg-[#E3F0EE] px-[9px] py-[2px] text-[12px] font-medium uppercase text-[#1B6E66]">{meaning.cefr_level}</p>}
            </div>

            {meaning.short_value && <p className="text-[14px] leading-[1.45]">{meaning.value}</p>}

            {meaning.notes && <div className="flex items-center gap-[10px]">
                <img src="/icons/info.svg" alt="" className="size-[18px]" />
                <p className="text-[13px] text-[#636361]">{meaning.notes}</p>
            </div>}

            {examples[i].length > 0 && <div className="flex flex-col gap-[12px]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C8C88]">Misollar</p>
                <div className="flex flex-col gap-[8px]">
                    {examples[i].map((example) => <div key={example.id} className="flex items-center gap-[12px] rounded-[14px] bg-white py-[12px] pl-[16px] pr-[14px]">
                        <p className="flex-1 font-['Instrument_Serif'] text-[20px] italic">{example.value}</p>
                        <p className="rounded-full bg-[#F3F3F3] px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">{example.usage}</p>
                    </div>)}
                </div>
            </div>}
        </div>)}

        {meanings.length === 0 && <p className="text-[14px] text-[#636361]">Ma'nolar kiritilmagan</p>}

        {propertyCategories.length > 0 && <div className="flex flex-col gap-[12px] rounded-[22px] bg-[#F5F7F7] p-[20px]">
            <p className="text-[15px] font-semibold">Xususiyatlar</p>
            <div className="flex flex-wrap gap-[8px]">
                {propertyCategories.map((item) => <p key={item.property_category_id} className="rounded-full bg-[#F3F3F3] px-[9px] py-[2px] text-[12px] font-medium text-[#636361]">
                    {item.property_category.title}
                </p>)}
            </div>
        </div>}
    </div>
}

export default WordPage
