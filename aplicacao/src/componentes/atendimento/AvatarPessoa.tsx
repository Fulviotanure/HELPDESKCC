import { iniciais } from "@/lib/iniciais";

/** Círculo da pessoa: a foto, se tiver, senão as iniciais (D-069). Decorativo: o nome vem ao lado ou no rótulo do botão. */
export function AvatarPessoa({ nome, foto, className = "size-10 text-xs" }: { nome: string; foto: string | null; className?: string }) {
  if (foto) {
    // Foto privada, servida pela rota autenticada do Perfil: o otimizador de imagens do Next não se aplica.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={foto} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-primaria font-semibold text-primaria-texto ${className}`}>
      {iniciais(nome)}
    </span>
  );
}
