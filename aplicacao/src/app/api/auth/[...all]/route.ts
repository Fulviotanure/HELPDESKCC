import { toNextJsHandler } from "better-auth/next-js";
import { autenticacao } from "@/lib/autenticacao";

// Rotas do Better Auth (/api/auth/*). Limite de tentativas vale aqui (D-023).
export const { GET, POST } = toNextJsHandler(autenticacao);
