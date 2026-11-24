"use client";
import Image from "next/image";
import Link from "next/link";
import { useEstrutura } from "./EstruturaAtendimento";

/** Logo no topo da barra; com a barra recolhida, só as iniciais da marca. */
export function LogoBarra() {
  const { recolhida } = useEstrutura();
  return (
    <Link href="/atendimento" className={`mb-6 flex ${recolhida ? "justify-center" : "px-3"}`} aria-label="Conciliador Contábil — início">
      {recolhida ? (
        <span className="flex h-9 w-9 items-center justify-center rounded-campo bg-destaque text-sm font-bold text-destaque-texto">CC</span>
      ) : (
        <Image src="/marca/logo_horizontal_branco_verde.png" alt="" width={1313} height={462} className="h-auto w-40" priority />
      )}
    </Link>
  );
}
