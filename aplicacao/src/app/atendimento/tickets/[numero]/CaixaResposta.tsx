"use client";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { EditorView } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import { useActionState, useRef, useState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import { Icone, type NomeIcone } from "@/componentes/Icones";
import { SelecaoFlutuante } from "@/componentes/SelecaoFlutuante";
import { type Armazenamento, criarArmazenamento } from "@/lib/armazenamento-local";
import { ehImagem, enviarImagem, ImagemDaConversa } from "./imagem-no-editor";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
type Aba = "publica" | "interna";

const rascunhos = new Map<string, Armazenamento>();
/** Rascunho por ticket e por aba, no navegador: não se perde ao trocar de aba ou recarregar. */
function rascunhoDe(numero: number, aba: Aba) {
  const chave = `atendimento-rascunho-${numero}-${aba}`;
  if (!rascunhos.has(chave)) rascunhos.set(chave, criarArmazenamento(chave));
  return rascunhos.get(chave)!;
}

const botao = "rounded-campo px-4 py-2 text-sm font-semibold disabled:opacity-60";

function Ferramenta({ editor, icone, rotulo, ativo, aoClicar }: { editor: Editor | null; icone: NomeIcone; rotulo: string; ativo?: boolean; aoClicar: () => void }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={ativo}
      disabled={!editor}
      // Sem roubar o foco do editor (a seleção continua onde estava).
      onMouseDown={(e) => e.preventDefault()}
      onClick={aoClicar}
      className="rounded p-1.5 text-texto-secundario hover:bg-selecao hover:text-texto aria-pressed:bg-selecao aria-pressed:text-texto disabled:opacity-40"
    >
      <Icone nome={icone} className="h-4 w-4" />
    </button>
  );
}

/**
 * Caixa de resposta (D-051/D-052, D-062, D-126): fica recolhida em um balão flutuante no canto inferior direito da conversa, para dar
 * mais área de leitura, e só abre ao clicar (nunca sozinha). Aberta, mostra as abas Ação pública e Ação interna, o
 * editor com formatação, o seletor de status e "Adicionar ação"; o editor cresce com o texto, com rolagem interna
 * depois do limite. Recolhe de novo ao enviar. O HTML vai ao servidor, que limpa e decide (D-012). Ctrl+Enter envia.
 * Macros: só o botão esqueleto (D-064); a funcionalidade vem depois. Imagem dentro da conversa (D-124): colar, arrastar
 * ou o botão Imagem; vai na hora ao servidor e entra no texto, com alças nos cantos para mudar o tamanho.
 */
export function CaixaResposta({
  numero,
  acaoResponder,
  acaoNota,
  versao,
  encerrado,
}: {
  numero: number;
  acaoResponder: Acao;
  acaoNota: Acao;
  versao: number;
  encerrado: boolean;
}) {
  const [aba, setAba] = useState<Aba>(encerrado ? "interna" : "publica");
  const rascunho = rascunhoDe(numero, aba);
  // Rascunho guardado em qualquer aba: o balão avisa ("Continuar resposta"), mas a caixa só abre ao clicar (D-062).
  // Lido pelo armazenamento (no servidor não há rascunho: sem diferença na hidratação).
  const rascunhoPublica = rascunhoDe(numero, "publica").useValor() !== null;
  const rascunhoInterna = rascunhoDe(numero, "interna").useValor() !== null;
  const temRascunho = rascunhoPublica || rascunhoInterna;
  const [aberta, setAberta] = useState(false);
  const [html, setHtml] = useState("");
  const [depoisDeEnviar, setDepoisDeEnviar] = useState("RESPONDER");
  const formulario = useRef<HTMLFormElement>(null);
  const campoImagem = useRef<HTMLInputElement>(null);
  const [enviandoImagens, setEnviandoImagens] = useState(0);
  const [erroImagem, setErroImagem] = useState<string | null>(null);

  /** D-124: envia cada imagem e a põe no texto (no cursor ou onde foi solta), pela própria vista do editor. */
  const inserirImagens = (vista: EditorView, arquivos: File[], posicao?: number) => {
    setErroImagem(null);
    for (const arquivo of arquivos) {
      setEnviandoImagens((n) => n + 1);
      enviarImagem(numero, arquivo)
        .then((attrs) => {
          if (vista.isDestroyed) return;
          const no = vista.state.schema.nodes.image.create(attrs);
          const tr = posicao === undefined ? vista.state.tr.replaceSelectionWith(no) : vista.state.tr.replaceRangeWith(posicao, posicao, no);
          vista.dispatch(tr.scrollIntoView());
          vista.focus();
        })
        .catch((e: unknown) => setErroImagem(e instanceof Error ? e.message : "Não foi possível enviar a imagem."))
        .finally(() => setEnviandoImagens((n) => n - 1));
    }
  };

  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({
          heading: false,
          codeBlock: false,
          horizontalRule: false,
          link: { openOnClick: false, autolink: true, defaultProtocol: "https", protocols: ["http", "https", "mailto"] },
        }),
        ImagemDaConversa,
      ],
      content: rascunho.ler() ?? "",
      onCreate: ({ editor: e }) => setHtml(e.isEmpty ? "" : e.getHTML()),
      onUpdate: ({ editor: e }) => {
        const atual = e.isEmpty ? "" : e.getHTML();
        setHtml(atual);
        rascunho.gravar(atual || null);
      },
      editorProps: {
        attributes: {
          // D-126: com texto ou imagem grande, a caixa cresce até perto de 85% da conversa antes de rolar por dentro.
          class: "conteudo-rico min-h-20 max-lg:max-h-[max(8rem,calc(85dvh-15rem))] overflow-y-auto px-3 py-2 text-sm focus:outline-none",
          "aria-label": aba === "publica" ? "Ação pública: resposta ao cliente" : "Ação interna: só a equipe vê",
          "aria-multiline": "true",
          role: "textbox",
        },
        // D-124: imagem colada (print) ou arrastada para o texto vai ao servidor e entra onde estava o cursor ou onde foi solta.
        handlePaste: (view, evento) => {
          const arquivos = Array.from(evento.clipboardData?.files ?? []).filter(ehImagem);
          if (arquivos.length === 0) return false;
          inserirImagens(view, arquivos);
          return true;
        },
        handleDrop: (view, evento, _fatia, movida) => {
          if (movida) return false;
          const arquivos = Array.from(evento.dataTransfer?.files ?? []).filter(ehImagem);
          if (arquivos.length === 0) return false;
          evento.preventDefault();
          inserirImagens(view, arquivos, view.posAtCoords({ left: evento.clientX, top: evento.clientY })?.pos);
          return true;
        },
        handleKeyDown: (_view, evento) => {
          if (evento.key === "Enter" && (evento.ctrlKey || evento.metaKey)) {
            formulario.current?.requestSubmit();
            return true;
          }
          return false;
        },
      },
    },
    [aba, numero],
  );

  const marcas = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      negrito: e?.isActive("bold") ?? false,
      italico: e?.isActive("italic") ?? false,
      sublinhado: e?.isActive("underline") ?? false,
      pontos: e?.isActive("bulletList") ?? false,
      numeros: e?.isActive("orderedList") ?? false,
      citacao: e?.isActive("blockquote") ?? false,
      link: e?.isActive("link") ?? false,
    }),
  });

  const [estado, enviar, enviando] = useActionState<EstadoFormulario, FormData>(async (anterior, dados) => {
    const r = await (dados.get("aba") === "interna" ? acaoNota : acaoResponder)(anterior, dados);
    if (r.ok) {
      editor?.commands.clearContent();
      rascunho.gravar(null);
      setHtml("");
      setDepoisDeEnviar("RESPONDER");
      setAberta(false);
    }
    return r;
  }, {});

  const trocarAba = (nova: Aba) => {
    setAba(nova);
    setAberta(true);
  };
  const editarLink = () => {
    if (!editor) return;
    const atual = (editor.getAttributes("link").href as string | undefined) ?? "https://";
    const endereco = window.prompt("Endereço do link (http, https ou mailto). Deixe vazio para tirar o link.", atual);
    if (endereco === null) return;
    if (!endereco.trim()) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: endereco.trim() }).run();
  };

  const interna = aba === "interna";
  const c = () => editor?.chain().focus();

  if (!aberta) {
    // D-126: o balão flutua por cima da conversa (sem faixa própria embaixo), no canto inferior direito do quadro; a área de
    // rolagem deixa folga para ele. No celular, fica fixo no canto da tela.
    return (
      <div className="pointer-events-none fixed bottom-5 right-5 z-20 lg:absolute lg:bottom-4 lg:right-6">
        <button
          type="button"
          aria-expanded="false"
          onClick={() => {
            setAberta(true);
            requestAnimationFrame(() => editor?.commands.focus());
          }}
          className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-[1.5rem_1.5rem_0.4rem_1.5rem] bg-primaria px-5 py-3 text-sm font-bold text-primaria-texto shadow-lg hover:bg-primaria-hover"
        >
          <Icone nome="mensagemMais" />
          {encerrado ? "Ação interna" : temRascunho ? "Continuar resposta" : "Responder"}
          {temRascunho && <span className="h-2.5 w-2.5 rounded-full border-2 border-primaria-texto bg-destaque" aria-label="com rascunho" />}
        </button>
      </div>
    );
  }

  return (
    <section
      className={`sticky bottom-0 z-10 flex min-h-0 flex-col overflow-hidden rounded-b-cartao border-t-2 lg:static ${interna ? "border-nota-borda bg-nota-fundo" : "border-primaria bg-superficie"}`}
      aria-label="Caixa de resposta"
    >
      <div className="flex shrink-0 items-center justify-between px-3 pt-2">
        <div role="tablist" className="flex gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={!interna}
            disabled={encerrado}
            onClick={() => trocarAba("publica")}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${!interna ? "border-primaria text-texto" : "border-transparent text-texto-secundario"}`}
          >
            Ação pública
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={interna}
            onClick={() => trocarAba("interna")}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm font-semibold ${interna ? "border-nota-borda text-texto" : "border-transparent text-texto-secundario"}`}
          >
            Ação interna
          </button>
          {/* D-109: terceiro canal, ainda sem envio. Liga quando a API oficial do WhatsApp for configurada (Configurações > WhatsApp). */}
          <button
            type="button"
            role="tab"
            aria-selected={false}
            disabled
            title="Em breve: responder e receber pelo WhatsApp, pela API oficial (Configurações > WhatsApp)."
            className="-mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-3 py-1.5 text-sm font-semibold text-texto-secundario disabled:opacity-60"
          >
            WhatsApp
            <span className="rounded-full bg-st-novo-bg px-1.5 py-px text-[10px] font-bold text-st-novo-fg">Em breve</span>
          </button>
        </div>
        <button type="button" onClick={() => setAberta(false)} className="rounded p-1 text-texto-secundario hover:bg-selecao" aria-label="Recolher caixa de resposta" title="Recolher">
          <Icone nome="expandir" className="h-4 w-4 rotate-90" />
        </button>
      </div>

      <form ref={formulario} action={enviar} className="flex min-h-0 flex-col gap-2 px-3 pb-3">
        <MensagemEstado estado={estado} />
        {erroImagem && (
          <p role="alert" className="rounded-campo border border-erro px-3 py-2 text-sm text-erro">
            {erroImagem}
          </p>
        )}
        <input type="hidden" name="aba" value={aba} />
        <input type="hidden" name="html" value={html} />
        <input type="hidden" name="texto" value={editor?.getText() ?? ""} />
        <input type="hidden" name="versao" value={versao} />
        <div className={`flex min-h-0 flex-col rounded-campo border bg-superficie focus-within:outline-2 focus-within:outline-foco ${interna ? "border-nota-borda" : "border-borda"}`}>
          <EditorContent editor={editor} className="flex min-h-0 flex-col" />
        </div>
        <p className="shrink-0 text-xs text-texto-secundario">
          {interna ? "Só a equipe vê. Nunca chega ao cliente." : "Fica na conversa do cliente. O envio por e-mail chega na Etapa 4."}
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Formatação">
            <button
              type="button"
              disabled
              title="Macros chegam em breve"
              aria-label="Macros (em breve)"
              className="flex items-center gap-1 rounded border border-borda-forte px-2 py-1 text-xs font-semibold text-link disabled:opacity-60"
            >
              <Icone nome="raio" className="h-4 w-4" />
              Macros
            </button>
            <span className="mx-1 h-5 w-px bg-borda" aria-hidden="true" />
            <Ferramenta editor={editor} icone="negrito" rotulo="Negrito (Ctrl+B)" ativo={marcas?.negrito} aoClicar={() => c()?.toggleBold().run()} />
            <Ferramenta editor={editor} icone="italico" rotulo="Itálico (Ctrl+I)" ativo={marcas?.italico} aoClicar={() => c()?.toggleItalic().run()} />
            <Ferramenta editor={editor} icone="sublinhado" rotulo="Sublinhado (Ctrl+U)" ativo={marcas?.sublinhado} aoClicar={() => c()?.toggleUnderline().run()} />
            <Ferramenta editor={editor} icone="listaPontos" rotulo="Lista" ativo={marcas?.pontos} aoClicar={() => c()?.toggleBulletList().run()} />
            <Ferramenta editor={editor} icone="listaNumeros" rotulo="Lista numerada" ativo={marcas?.numeros} aoClicar={() => c()?.toggleOrderedList().run()} />
            <Ferramenta editor={editor} icone="citacao" rotulo="Citação" ativo={marcas?.citacao} aoClicar={() => c()?.toggleBlockquote().run()} />
            <Ferramenta editor={editor} icone="link" rotulo="Link" ativo={marcas?.link} aoClicar={editarLink} />
            <Ferramenta editor={editor} icone="limpar" rotulo="Limpar formatação" aoClicar={() => c()?.unsetAllMarks().clearNodes().run()} />
            <Ferramenta editor={editor} icone="imagem" rotulo="Imagem (também dá para colar ou arrastar)" aoClicar={() => campoImagem.current?.click()} />
            <input
              ref={campoImagem}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                if (editor) inserirImagens(editor.view, Array.from(e.currentTarget.files ?? []).filter(ehImagem));
                e.currentTarget.value = "";
              }}
            />
            {enviandoImagens > 0 && (
              <span className="px-1 text-xs text-texto-secundario" role="status">
                Enviando imagem…
              </span>
            )}
            <span className="mx-1 h-5 w-px bg-borda" aria-hidden="true" />
            <button type="button" disabled title="Anexos chegam com a Etapa 4 (armazenamento de arquivos)" aria-label="Anexar arquivo (disponível na Etapa 4)" className="rounded p-1.5 text-texto-secundario disabled:opacity-40">
              <Icone nome="anexo" className="h-4 w-4" />
            </button>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {!interna && (
              <SelecaoFlutuante
                rotulo="Status depois de enviar"
                ocultarRotulo
                name="acao"
                className="w-60"
                valor={depoisDeEnviar}
                aoEscolher={setDepoisDeEnviar}
                opcoes={[
                  { valor: "RESPONDER", rotulo: "Manter o status atual" },
                  { valor: "AGUARDAR_CLIENTE", rotulo: "Aguardar cliente" },
                  { valor: "RESOLVER", rotulo: "Resolver" },
                ]}
              />
            )}
            <button
              type="submit"
              disabled={enviando || !html || enviandoImagens > 0}
              className={`${botao} ${interna ? "border border-nota-borda bg-superficie hover:bg-selecao" : "bg-primaria text-primaria-texto hover:bg-primaria-hover"}`}
            >
              {enviando ? "Enviando…" : "Adicionar ação"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
