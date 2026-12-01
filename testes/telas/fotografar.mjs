// Teste de telas (D-072): fotografa as telas do atendimento nos dois temas com o Chrome headless e confere cada uma.
//
// Uso, a partir de aplicacao/ (servidor local no ar em http://localhost:3000):
//   npm run telas                       tudo, nos dois temas
//   npm run telas -- --tema escuro      só o escuro
//   npm run telas -- --telas lista,ticket --ticket 54 --saida C:\temp\fotos --estrito
//
// O que confere em cada tela e tema (falha = exit 1):
//   - o tema pedido foi mesmo aplicado (cor do fundo);
//   - tema escuro sem nenhum elemento roxo (D-071); sem erro do Next, 5xx, exceção ou erro no console;
//   - sem rolagem horizontal; seletores "deve" visíveis e "naoDeve" ausentes (ex.: barra lateral).
// Aviso (só falha com --estrito): texto abaixo do contraste WCAG (4,5:1; 3:1 em texto grande).
//
// Regras do usuário para o navegador: só chrome.exe, --user-data-dir temporário único, PID exato, try/finally com
// taskkill /PID <pid> /T /F (nunca pelo nome) e remoção da pasta temporária. Dados reais não vão para o repositório:
// as fotos vão para a pasta temporária do sistema, fora do projeto, salvo --saida.
//
// Login: conta fictícia `.exemplo` (D-046). Como as fictícias estão excluídas logicamente, a conta é reativada só durante
// a execução e volta ao valor original no `finally` (e em Ctrl+C). A senha vem de SENHA_DEMONSTRACAO no .env e nunca é exibida.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const APP = resolve(AQUI, "../../aplicacao");
const require = createRequire(join(APP, "package.json"));
require("dotenv").config({ path: join(APP, ".env"), quiet: true });
const { Client } = require("pg");

function lerArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const chave = argv[i].slice(2);
    const prox = argv[i + 1];
    if (prox === undefined || prox.startsWith("--")) o[chave] = true;
    else {
      o[chave] = prox;
      i++;
    }
  }
  return o;
}
const args = lerArgs(process.argv.slice(2));
const BASE = process.env.TELAS_URL ?? "http://localhost:3000";
const CONTA = typeof args.conta === "string" ? args.conta : "admin@conciliadorcontabil.exemplo";
const CHROME = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ESPERA = Number(args.espera ?? 3500);
const TEMAS = args.tema === "claro" ? ["claro"] : args.tema === "escuro" ? ["escuro"] : ["claro", "escuro"];
const SAIDA = typeof args.saida === "string" ? resolve(args.saida) : join(tmpdir(), "chamados-telas");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

if (!CONTA.endsWith(".exemplo")) throw new Error("Só conta fictícia (.exemplo): este script reativa a conta durante a execução.");
if (!existsSync(CHROME)) throw new Error(`Chrome não encontrado em ${CHROME} (defina CHROME_PATH).`);
if (!process.env.SENHA_DEMONSTRACAO || !process.env.DATABASE_URL) throw new Error("Faltam SENHA_DEMONSTRACAO e DATABASE_URL no aplicacao/.env.");
try {
  await fetch(BASE, { redirect: "manual" });
} catch {
  throw new Error(`Servidor fora do ar em ${BASE}. Suba com "npm run dev" em aplicacao/.`);
}

const roteiro = JSON.parse(readFileSync(typeof args.roteiro === "string" ? resolve(args.roteiro) : join(AQUI, "telas.json"), "utf8")).telas;
const pedidas = typeof args.telas === "string" ? args.telas.split(",") : null;
const telas = pedidas ? roteiro.filter((t) => pedidas.includes(t.nome)) : roteiro;
if (!telas.length) throw new Error(`Nenhuma tela com esses nomes. Disponíveis: ${roteiro.map((t) => t.nome).join(", ")}`);

async function comBanco(fn) {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** Reativa a conta fictícia e devolve o valor original de excluidoEm (texto) para restaurar depois. */
async function reativar(email) {
  return comBanco(async (c) => {
    const r = await c.query('select "excluidoEm"::text as original from pessoa where email = $1', [email]);
    if (!r.rows.length) throw new Error(`A conta ${email} não existe no banco local.`);
    if (r.rows[0].original !== null) await c.query('update pessoa set "excluidoEm" = null where email = $1', [email]);
    return r.rows[0].original;
  });
}
async function restaurar(email, original) {
  if (original === null) return;
  await comBanco((c) => c.query('update pessoa set "excluidoEm" = $2::timestamp where email = $1', [email, original]));
}

async function numeroDoTicket() {
  if (args.ticket && args.ticket !== true) return String(args.ticket);
  return comBanco(async (c) => {
    const teste = await c.query(`select numero from chamado where assunto like '[Teste]%' and "organizacaoId" is not null order by numero desc limit 1`);
    if (teste.rows.length) return String(teste.rows[0].numero);
    return String((await c.query("select max(numero) as n from chamado")).rows[0].n);
  });
}

/** Pessoa (solicitante) e empresa do ticket, para as telas de Pessoa e de Empresa ({pessoa} e {empresa} no roteiro). */
async function fichaDoTicket(numero) {
  return comBanco(async (c) => {
    const r = await c.query(`select "solicitanteId" as pessoa, "organizacaoId" as empresa from chamado where numero = $1`, [Number(numero)]);
    return r.rows[0] ?? { pessoa: null, empresa: null };
  });
}

// Roda dentro da página (serializada com toString). Devolve achados; nada aqui toca o servidor.
function auditar({ tema, deve, naoDeve, semTexto }) {
  const tela = document.createElement("canvas");
  tela.width = tela.height = 1;
  const g = tela.getContext("2d", { willReadFrequently: true });
  const memo = new Map();
  const lerCor = (v) => {
    if (!v || v === "transparent") return null;
    if (memo.has(v)) return memo.get(v);
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = "#000000";
    g.fillStyle = v;
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    const c = [d[0], d[1], d[2], d[3] / 255];
    memo.set(v, c);
    return c;
  };
  const hsl = ([r, gg, b]) => {
    const [R, G, B] = [r / 255, gg / 255, b / 255];
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    return { h: (h * 60 + 360) % 360, s, l };
  };
  const ehRoxo = (c) => {
    if (!c || c[3] < 0.05) return false;
    const { h, s, l } = hsl(c);
    return h >= 250 && h <= 320 && s >= 0.12 && l >= 0.06 && l <= 0.94;
  };
  const lum = ([r, gg, b]) => {
    const f = (v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b);
  };
  const razao = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const sobre = (f, b) => [f[0] * f[3] + b[0] * (1 - f[3]), f[1] * f[3] + b[1] * (1 - f[3]), f[2] * f[3] + b[2] * (1 - f[3]), 1];
  const visivel = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  const nome = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""}`.slice(0, 90);

  const corpo = getComputedStyle(document.body);
  const fundo = lerCor(corpo.backgroundColor) ?? [255, 255, 255, 1];
  const roxos = new Map();
  const baixos = new Map();
  let analisados = 0;
  for (const el of [document.body, ...document.querySelectorAll("body *")]) {
    if (!visivel(el)) continue;
    analisados++;
    const cs = getComputedStyle(el);
    const textoProprio = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

    if (tema === "escuro") {
      const olhar = (propriedade, valor) => {
        if (!ehRoxo(lerCor(valor))) return;
        const chave = `${propriedade} ${valor}`;
        const x = roxos.get(chave) ?? { propriedade, valor, quantos: 0, exemplo: nome(el) };
        x.quantos++;
        roxos.set(chave, x);
      };
      olhar("fundo", cs.backgroundColor);
      if (textoProprio || el.tagName.toLowerCase() === "svg") olhar("texto", cs.color);
      for (const lado of ["Top", "Right", "Bottom", "Left"]) if (parseFloat(cs[`border${lado}Width`]) > 0 && cs[`border${lado}Style`] !== "none") olhar("borda", cs[`border${lado}Color`]);
      if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) olhar("contorno", cs.outlineColor);
    }

    if (textoProprio && !el.closest(":disabled,[aria-disabled='true'],[aria-hidden='true']") && cs.backgroundImage === "none") {
      const fg = lerCor(cs.color);
      if (!fg) continue;
      const camadas = [];
      let opacidade = 1;
      for (let p = el; p; p = p.parentElement) {
        const ps = getComputedStyle(p);
        opacidade *= parseFloat(ps.opacity);
        const c = lerCor(ps.backgroundColor);
        if (c && c[3] > 0) camadas.push(c);
        if (c && c[3] >= 0.99) break;
      }
      let base = camadas.length && camadas[camadas.length - 1][3] >= 0.99 ? camadas.pop() : fundo;
      base = [base[0], base[1], base[2], 1];
      while (camadas.length) base = sobre(camadas.pop(), base);
      const texto = sobre([fg[0], fg[1], fg[2], fg[3] * opacidade], base);
      const tamanho = parseFloat(cs.fontSize);
      const grande = tamanho >= 24 || (tamanho >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
      const minimo = grande ? 3 : 4.5;
      const r = razao(texto, base);
      if (r < minimo - 0.05) {
        const chave = `${cs.color}|${base.map(Math.round)}|${minimo}`;
        const x = baixos.get(chave) ?? { razao: Math.round(r * 100) / 100, minimo, cor: cs.color, quantos: 0, exemplo: `${nome(el)} "${el.textContent.trim().slice(0, 28)}"` };
        x.quantos++;
        baixos.set(chave, x);
      }
    }
  }
  const lista = (m) => [...m.values()].sort((a, b) => b.quantos - a.quantos).slice(0, 8);
  const falhaSeletor = [];
  for (const s of deve ?? []) if (![...document.querySelectorAll(s)].some(visivel)) falhaSeletor.push(`deveria aparecer: ${s}`);
  for (const s of naoDeve ?? []) if ([...document.querySelectorAll(s)].some(visivel)) falhaSeletor.push(`não deveria aparecer: ${s}`);
  const texto = document.body.innerText;
  for (const s of semTexto ?? []) if (texto.includes(s)) falhaSeletor.push(`texto que não deveria aparecer: "${s}"`);
  return {
    corpo: corpo.backgroundColor,
    luminanciaFundo: Math.round(lum(fundo) * 1000) / 1000,
    esquema: getComputedStyle(document.documentElement).colorScheme,
    analisados,
    roxos: { total: [...roxos.values()].reduce((s, x) => s + x.quantos, 0), itens: lista(roxos) },
    contraste: { total: [...baixos.values()].reduce((s, x) => s + x.quantos, 0), itens: lista(baixos) },
    rolagemHorizontal: document.documentElement.scrollWidth > window.innerWidth + 1 ? `${document.documentElement.scrollWidth}px em ${window.innerWidth}px` : null,
    // <nextjs-portal> existe sempre no dev (indicador "N"); erro de verdade abre um diálogo dentro dele.
    erroDoNext: !!document.querySelector("nextjs-portal")?.shadowRoot?.querySelector('[role="dialog"], [data-nextjs-dialog]') || /Application error|This page could not be found|Unhandled Runtime Error/i.test(texto),
    seletores: falhaSeletor,
    vazia: texto.trim().length < 20,
  };
}

mkdirSync(SAIDA, { recursive: true });
const ticket = await numeroDoTicket();
const ficha = await fichaDoTicket(ticket);
const original = await reativar(CONTA);
let restaurado = false;
const devolver = async () => {
  if (restaurado) return;
  restaurado = true;
  await restaurar(CONTA, original);
};
process.on("SIGINT", async () => {
  await devolver();
  process.exit(130);
});

const pasta = mkdtempSync(join(tmpdir(), "chrome-telas-"));
const porta = 9300 + Math.floor(Math.random() * 500);
let chrome;
let ws;
const resultados = [];
try {
  const login = await fetch(`${BASE}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ email: CONTA, password: process.env.SENHA_DEMONSTRACAO }),
  });
  if (!login.ok) throw new Error(`Login falhou (${login.status}). Limite de 5 tentativas por minuto: espere e tente de novo.`);
  const cookies = login.headers.getSetCookie().map((c) => c.split(";")[0].split("="));

  chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${porta}`, `--user-data-dir=${pasta}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore" });
  if (!chrome.pid) throw new Error("O Chrome não iniciou.");
  let alvo;
  for (let i = 0; i < 50 && !alvo; i++) {
    await esperar(200);
    try {
      alvo = (await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json()).find((t) => t.type === "page");
    } catch {}
  }
  if (!alvo) throw new Error("O Chrome não respondeu no CDP.");

  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let seq = 0;
  const pendentes = new Map();
  let problemas = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pendentes.has(m.id)) return pendentes.get(m.id)(m);
    if (m.method === "Runtime.exceptionThrown") problemas.push(`exceção: ${m.params.exceptionDetails.exception?.description?.split("\n")[0] ?? m.params.exceptionDetails.text}`);
    else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") problemas.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 160)}`);
    else if (m.method === "Network.responseReceived" && m.params.response.status >= 500 && m.params.response.url.startsWith(BASE)) problemas.push(`HTTP ${m.params.response.status}: ${m.params.response.url.replace(BASE, "")}`);
  });
  const cdp = (method, params = {}) =>
    new Promise((r) => {
      const id = ++seq;
      pendentes.set(id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const avaliar = async (expressao) => {
    const r = await cdp("Runtime.evaluate", { expression: expressao, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "erro ao avaliar na página");
    return r.result?.result?.value;
  };

  await cdp("Network.enable");
  await cdp("Runtime.enable");
  await cdp("Page.enable");
  for (const [name, ...v] of cookies) await cdp("Network.setCookie", { name, value: v.join("="), domain: new URL(BASE).hostname, path: "/" });

  for (const tema of TEMAS) {
    await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: tema === "escuro" ? "dark" : "light" }] });
    for (const t of telas) {
      const largura = t.largura ?? 1400;
      const celular = largura < 800;
      await cdp("Emulation.setDeviceMetricsOverride", { width: largura, height: celular ? 844 : 900, deviceScaleFactor: 1, mobile: celular });
      problemas = [];
      for (const [marca, valor] of [["{pessoa}", ficha.pessoa], ["{empresa}", ficha.empresa]]) {
        if (t.caminho.includes(marca) && !valor) throw new Error(`A tela "${t.nome}" pede ${marca}, mas o ticket ${ticket} não tem. Use --ticket com um ticket de empresa.`);
      }
      const caminho = t.caminho.replace("{ticket}", ticket).replace("{pessoa}", ficha.pessoa).replace("{empresa}", ficha.empresa);
      const nav = await cdp("Page.navigate", { url: `${BASE}${caminho}` });
      if (nav.error) throw new Error(JSON.stringify(nav.error));
      for (let i = 0; i < 120; i++) {
        if ((await avaliar("document.readyState")) === "complete") break;
        await esperar(250);
      }
      await esperar(ESPERA);
      if (t.js?.startsWith("navegar:")) {
        // Navegação feita pelo próprio app (sem recarregar), como o clique do usuário: pega o bug da página anterior escondida.
        const destino = t.js.slice("navegar:".length);
        await avaliar(`(() => { const a = document.querySelector('a[href="${destino}"]'); if (a) a.click(); else if (window.next?.router) window.next.router.push("${destino}"); })()`);
        await esperar(ESPERA);
      } else if (t.js) {
        await avaliar(t.js);
        await esperar(1500);
      }
      const achados = await avaliar(`(${auditar.toString()})(${JSON.stringify({ tema, deve: t.deve, naoDeve: t.naoDeve, semTexto: t.semTexto })})`);
      const foto = await cdp("Page.captureScreenshot", { format: "png" });
      const arquivo = join(SAIDA, `${t.nome}-${tema}.png`);
      writeFileSync(arquivo, Buffer.from(foto.result.data, "base64"));

      const falhas = [];
      const esperadoEscuro = tema === "escuro";
      if (esperadoEscuro ? achados.luminanciaFundo > 0.2 : achados.luminanciaFundo < 0.6) falhas.push(`tema ${tema} não aplicado (fundo ${achados.corpo})`);
      if (achados.roxos.total) falhas.push(`${achados.roxos.total} uso(s) de roxo no escuro`);
      if (achados.erroDoNext) falhas.push("página com erro do Next");
      if (achados.vazia) falhas.push("página vazia");
      if (achados.rolagemHorizontal) falhas.push(`rolagem horizontal (${achados.rolagemHorizontal})`);
      falhas.push(...achados.seletores);
      falhas.push(...[...new Set(problemas)].slice(0, 5));
      const avisos = achados.contraste.total ? [`${achados.contraste.total} texto(s) abaixo do contraste WCAG`] : [];
      resultados.push({ tela: t.nome, tema, caminho, arquivo, falhas, avisos, achados });
      const marca = falhas.length ? "FALHA" : avisos.length ? "aviso" : "ok   ";
      console.log(`${marca}  ${t.nome} · ${tema}${falhas.length ? "  → " + falhas.join("; ") : ""}${avisos.length ? "  (" + avisos.join("; ") + ")" : ""}`);
    }
  }
} finally {
  try {
    ws?.close();
  } catch {}
  if (chrome?.pid) {
    try {
      execFileSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  await esperar(500);
  try {
    rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {}
  await devolver();
}

writeFileSync(join(SAIDA, "relatorio.json"), JSON.stringify(resultados, null, 2));
const falharam = resultados.filter((r) => r.falhas.length || (args.estrito && r.avisos.length));
console.log(`\n${resultados.length} foto(s) em ${SAIDA}\nRelatório: ${join(SAIDA, "relatorio.json")}`);
for (const r of resultados.filter((x) => x.achados.roxos.itens.length || x.achados.contraste.itens.length)) {
  for (const i of r.achados.roxos.itens) console.log(`  roxo · ${r.tela} (${r.tema}): ${i.quantos}× ${i.propriedade} ${i.valor} em ${i.exemplo}`);
  if (args.detalhes) for (const i of r.achados.contraste.itens) console.log(`  contraste · ${r.tela} (${r.tema}): ${i.razao}:1 (mín. ${i.minimo}) ${i.quantos}× ${i.cor} em ${i.exemplo}`);
}
console.log(falharam.length ? `\n${falharam.length} tela(s) com problema.` : "\nTodas as telas passaram.");
process.exit(falharam.length ? 1 : 0);
