-- Extensões usadas pela busca de organizações, pessoas e chamados (documentação central, 4.4)
CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- busca por partes do texto (índices trigram)
CREATE EXTENSION IF NOT EXISTS unaccent;  -- busca sem acento ("conciliacao" encontra "conciliação")
