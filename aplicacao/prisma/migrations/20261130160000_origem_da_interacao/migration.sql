-- D-064: canal de cada mensagem (Sistema ou E-mail na tela). Só inclui a coluna: as mensagens anteriores ficam sem
-- valor e aparecem como Sistema, que era o único canal até aqui.
ALTER TABLE "interacao" ADD COLUMN "origem" "OrigemChamado";
