/** Расширенная запись справочника ФККО (локальный каталог EcoDesk) */
export interface FkkoEntry {
  id: number;
  code?: string;
  name?: string;
  fkko_code?: string;
  hazard_class?: number | null;
  production?: string;
  process?: string;
  aggregate_state?: string;
  criterion?: string;
  document_basis?: string;
  recycling_technology?: string;
  economic_note?: string;
}

export interface FkkoRowSource {
  code?: string;
  name?: string;
  fkko_code?: string;
  hazard_class?: number | null;
  production?: string;
  process?: string;
  aggregate_state?: string;
  criterion?: string;
  document_basis?: string;
  recycling_technology?: string;
  economic_note?: string;
}
