import { useState } from "react";
import { useNavigate } from "react-router";

function Login() {
    const navigate = useNavigate();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password }),
            });
            const result = await response.json();

            if (!response.ok) {
                setError("Login yoki parol xato");
                return;
            }

            localStorage.setItem("token", result.data.access_token);
            navigate("/");
        } catch {
            setError("Serverga ulanib bo'lmadi");
        } finally {
            setLoading(false);
        }
    }

    return <div className="flex min-h-screen bg-white p-[16px] font-['Instrument_Sans'] text-[#1F201D]">
        <div className="flex w-[560px] shrink-0 flex-col items-center justify-between px-[40px] py-[16px]">
            <div className="flex w-full items-center justify-between">
                <div className="flex items-center gap-[10px]">
                    <div className="size-[30px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#F5FAFA_0%,#99C7C4_45%,#125450_100%)] shadow-[0_3px_5px_-1px_rgba(18,84,80,0.35)]" />
                    <p className="font-['Instrument_Serif'] text-[22px] leading-none">BlackPearl</p>
                </div>

                <button
                    type="button"
                    className="flex items-center gap-[8px] rounded-full border border-[#EAEAEA] py-[8px] pl-[12px] pr-[10px] text-[13px] font-medium text-[#636361]"
                >
                    <img src="/icons/globe.svg" alt="" className="size-[16px]" />
                    <p>O'zbekcha</p>
                    <img src="/icons/chevron-down.svg" alt="" className="size-[14px]" />
                </button>
            </div>

            <form onSubmit={handleSubmit} className="flex w-[400px] flex-col gap-[32px]">
                <div className="flex flex-col gap-[10px]">
                    <h1 className="font-['Instrument_Serif'] text-[44px] leading-[1.05]">Xush kelibsiz</h1>
                    <p className="text-[14px] leading-[1.45] text-[#636361]">
                        Hisobingizga kiring va so'zlaringizni davom ettiring.
                    </p>
                </div>

                <div className="flex flex-col gap-[18px]">
                    {error && <div className="rounded-[12px] bg-[#FEECEB] px-[14px] py-[12px] text-[12px] font-medium text-[#B42318]">
                        {error}
                    </div>}

                    <div className="flex flex-col gap-[8px]">
                        <label htmlFor="username" className="text-[13px] font-medium">Foydalanuvchi nomi</label>
                        <div className="flex items-center gap-[10px] rounded-[12px] border border-[#D9D9D6] px-[14px] py-[13px] focus-within:border-[#1B6E66]">
                            <img src="/icons/user.svg" alt="" className="size-[18px]" />
                            <input
                                id="username"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="foydalanuvchi nomi"
                                maxLength={64}
                                required
                                className="w-full text-[14px] outline-none placeholder:text-[#8C8C88]"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-[8px]">
                        <label htmlFor="password" className="text-[13px] font-medium">Parol</label>
                        <div className="flex items-center gap-[10px] rounded-[12px] border border-[#D9D9D6] px-[14px] py-[13px] focus-within:border-[#1B6E66]">
                            <img src="/icons/lock.svg" alt="" className="size-[18px]" />
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                maxLength={72}
                                required
                                className="w-full text-[14px] outline-none placeholder:text-[#8C8C88]"
                            />
                            <button type="button" onClick={() => setShowPassword(!showPassword)}>
                                <img src="/icons/eye.svg" alt="Parolni ko'rsatish" className="size-[18px]" />
                            </button>
                        </div>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center justify-center gap-[10px] rounded-[12px] bg-[#1F201D] px-[20px] py-[14px] text-[14px] font-medium text-white hover:bg-black disabled:opacity-60"
                >
                    <p>{loading ? "Kutilmoqda..." : "Kirish"}</p>
                    <img src="/icons/arrow-right.svg" alt="" className="size-[18px]" />
                </button>
            </form>

            <div className="flex w-full items-center justify-between text-[12px] text-[#8C8C88]">
                <p>© 2026 BlackPearl</p>
                <p>Yordam kerakmi? Administratorga murojaat qiling</p>
            </div>
        </div>
        <div className="relative flex-1 rounded-[28px] bg-[#F5F7F7] p-[56px]">
            <h2 className="font-['Instrument_Serif'] text-[56px] leading-[1.05]">
                So'zni toping.<br />Ma'nosini tushuning.<br />Eslab qoling.
            </h2>

            <div className="absolute bottom-[64px] left-[56px] flex w-[400px] flex-col gap-[16px] rounded-[22px] bg-white p-[28px] shadow-[0_12px_24px_-4px_rgba(15,26,36,0.12)]">
                <div className="flex items-center justify-between">
                    <div className="flex flex-col gap-[4px]">
                        <p className="font-['Instrument_Serif'] text-[40px] leading-none">light</p>
                        <p className="text-[13px] text-[#636361]">/laɪt/ · UK</p>
                    </div>
                    <button type="button" className="flex size-[44px] items-center justify-center rounded-full bg-[#1F201D]">
                        <img src="/icons/volume.svg" alt="Talaffuz" className="size-[20px]" />
                    </button>
                </div>

                <div className="flex gap-[8px]">
                    <p className="rounded-full bg-[#F5F7F7] px-[10px] py-[4px] text-[12px] font-medium text-[#636361]">noun</p>
                    <p className="rounded-full bg-[#E3F0EE] px-[10px] py-[4px] text-[12px] font-medium text-[#1B6E66]">B1</p>
                </div>

                <div className="h-px w-full bg-[#EAEAEA]" />

                <p className="text-[15px] font-semibold">yorug'lik</p>
            </div>
        </div>
    </div>
}

export default Login
