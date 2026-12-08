import { useRouteError } from "react-router";

function ErrorPage() {
    const error = useRouteError();

    return <div className="flex min-h-screen flex-col items-center justify-center gap-[10px] font-['Instrument_Sans'] text-[#1F201D]">
        <h1 className="font-['Instrument_Serif'] text-[36px]">Xatolik yuz berdi</h1>
        <p className="text-[14px] text-[#636361]">{error.message}</p>
    </div>
}

export default ErrorPage
