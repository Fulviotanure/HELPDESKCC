/**
 * Leitor de CSV para planilhas exportadas do Movidesk (separador ";", aspas duplas, quebras de linha dentro de
 * campos entre aspas). Puro: não lê arquivo nem banco.
 */

export function lerCsv(texto: string, separador = ";"): string[][] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let entreAspas = false;
  const conteudo = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;

  for (let i = 0; i < conteudo.length; i++) {
    const c = conteudo[i];
    if (entreAspas) {
      if (c !== '"') campo += c;
      else if (conteudo[i + 1] === '"') {
        campo += '"';
        i++;
      } else entreAspas = false;
    } else if (c === '"') entreAspas = true;
    else if (c === separador) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && conteudo[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

/**
 * Converte as linhas em registros pelo nome da coluna do cabeçalho. Colunas repetidas (ex.: "CustomField") ficam com
 * o primeiro valor; células ausentes viram "".
 */
export function registrosCsv(linhas: string[][]): Record<string, string>[] {
  const [cabecalho, ...dados] = linhas;
  if (!cabecalho) return [];
  const nomes = cabecalho.map((n) => n.trim());
  return dados
    .filter((l) => l.some((v) => v.trim() !== ""))
    .map((l) => {
      const registro: Record<string, string> = {};
      nomes.forEach((nome, i) => {
        if (nome && !(nome in registro)) registro[nome] = (l[i] ?? "").trim();
      });
      return registro;
    });
}
