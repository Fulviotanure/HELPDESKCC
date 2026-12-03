"use client";
import Image from "next/image";
import Link from "next/link";
import { useEstrutura } from "./EstruturaAtendimento";

/** Logo no topo (leva a `href`: atendimento ou portal) da barra; com a barra recolhida, só o símbolo (recorte da esquerda do logo), como no desenho. */
export function LogoBarra({ href = "/atendimento" }: { href?: string }) {
  const { recolhida } = useEstrutura();
  return (
    <Link
      href={href}
      className={`mb-3 flex h-16 items-center ${recolhida ? "justify-center" : "px-2"}`}
      aria-label="Conciliador Contábil — início"
    >
      <Image
        src="/marca/logo_horizontal_branco_verde.png"
        alt=""
        width={1313}
        height={462}
        className={recolhida ? "h-11 w-11 object-cover object-left" : "h-12 w-auto"}
        priority
      />
    </Link>
  );
}
