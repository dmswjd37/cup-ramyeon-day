import Link from "next/link";
import { pagePath } from "@/lib/pages/catalog";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-xl space-y-5 px-4 py-16 text-center">
      <h1 className="text-3xl font-black">이 뚜껑 아래에는 아무것도 없어요</h1>
      <p>주소가 바뀌었거나 없는 페이지예요.</p>
      <p className="flex flex-wrap justify-center gap-4 font-bold">
        <Link href="/" className="underline underline-offset-2">첫 화면으로</Link>
        <Link href={pagePath.cups()} className="underline underline-offset-2">컵라면 모두 보기</Link>
      </p>
    </main>
  );
}
