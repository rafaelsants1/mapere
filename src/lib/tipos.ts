// Tipos escritos à mão a partir das colunas do banco (schema public).
// Só as tabelas que a demo usa, sem colunas extras.

export type TipoPlugue = 'tipo_1' | 'tipo_2' | 'ccs1' | 'ccs2' | 'chademo' | 'gbt';

// Enum categoria_veiculo (migração 05). Duas rodas = moto e scooter que recarregam em posto.
export type CategoriaVeiculo = 'carro' | 'duas_rodas';

// Só leitura: a linha nasce pelo trigger quando a pessoa se cadastra no Auth.
export interface Usuario {
  id: string; // = auth.users.id
  nome: string;
  email: string;
  mostrar_nome_checkin: boolean;
  avisar_livre: boolean;
  avisar_ocupado: boolean;
  avisar_defeito: boolean;
  criado_em: string;
}

// Só leitura: catálogo.
export interface ModeloVeiculo {
  id: string;
  marca: string;
  modelo: string;
  ano: number | null;
  potencia_max_kw: number; // pico de recarga DC (só AC: pico AC)
  categoria: CategoriaVeiculo;
}

// Só leitura: plugues de cada modelo do catálogo.
export interface ModeloVeiculoPlugue {
  modelo_id: string;
  tipo_plugue: TipoPlugue;
}

// A demo grava aqui. usuario_id é único: 1 carro por pessoa.
export interface Veiculo {
  id: string;
  usuario_id: string;
  modelo_id: string | null;
  potencia_max_kw: number;
  criado_em: string;
}

// A demo grava aqui os plugues copiados do catálogo. PK (veiculo_id, tipo_plugue).
export interface VeiculoPlugue {
  veiculo_id: string;
  tipo_plugue: TipoPlugue;
}

// Formatos das consultas com relação embutida (as mesmas colunas, só aninhadas).
export type ModeloComPlugues = ModeloVeiculo & {
  modelo_veiculo_plugue: Pick<ModeloVeiculoPlugue, 'tipo_plugue'>[];
};

export type VeiculoComModelo = Veiculo & {
  modelo_veiculo: ModeloVeiculo | null;
};
