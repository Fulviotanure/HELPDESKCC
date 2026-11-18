"use client";
import { createAuthClient } from "better-auth/react";

/** Cliente do Better Auth no navegador: login, "esqueci a senha" e Google passam pelas rotas HTTP (com limite). */
export const clienteAutenticacao = createAuthClient();
