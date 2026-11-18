/** Erro de regra de negócio com mensagem que pode ser mostrada à pessoa (ex.: "CNPJ inválido"). */
export class ErroValidacao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroValidacao";
  }
}
