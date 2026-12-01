"use client";
import Image from "next/image";
import Link from "next/link";
import { useEstrutura } from "./EstruturaAtendimento";

/** Logo no topo da barra; com a barra recolhida, só o símbolo (recorte da esquerda do logo), como no desenho. */
export function LogoBarra() {
  const { recolhida } = useEstrutura();
  return (
    <Link
      href="/atendimento"
      className={`mb-2 flex h-11 items-center ${recolhida ? "justify-center" : "px-2"}`}
      aria-label="Conciliador Contábil — início"
    >
      <Image
        src="/marca/logo_horizontal_branco_verde.png"
        alt=""
        width={1313}
        height={462}
        className={recolhida ? "h-9 w-9 object-cover object-left" : "h-[30px] w-auto"}
        priority
      />
    </Link>
  );
}
