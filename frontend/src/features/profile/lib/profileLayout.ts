export type BlocoId = "favoritos" | "destaques" | "diario" | "arquetipos" | "quero" | "telemetria";
export const ORDEM: BlocoId[] = ["favoritos", "destaques", "diario", "arquetipos", "quero", "telemetria"];
export const NOMES: Record<BlocoId, string> = {
  favoritos: "Favoritos",
  destaques: "Destaques",
  diario: "Diário",
  arquetipos: "Arquétipos",
  quero: "Quero Jogar",
  telemetria: "Telemetria",
};

export const VAO = 40;
const COLUNA = 48;
export const CANDIDATOS: BlocoId[] = ["favoritos", "destaques", "arquetipos", "quero"];
const GRUPOS: BlocoId[][] = [
  ["favoritos", "destaques"],
  ["favoritos", "destaques", "quero"],
  ["favoritos", "destaques", "arquetipos"],
  ["destaques"],
  ["destaques", "quero"],
  ["favoritos", "arquetipos", "quero"],
  ["favoritos", "arquetipos"],
  ["favoritos", "quero"],
  ["destaques", "arquetipos"],
  ["arquetipos", "quero"],
];
const LADO_MINIMO = 420;

export const DIARIO = { titulo: 56, rodape: 36, ano: 32, linha: 76, folga: 6 };
export function fileiras<T>(itens: T[], max: number): T[][] {
  const total = Math.ceil(itens.length / Math.max(1, max));
  const saida: T[][] = [];
  let inicio = 0;
  for (let i = 0; i < total; i++) {
    const tamanho = Math.ceil((itens.length - inicio) / (total - i));
    saida.push(itens.slice(inicio, inicio + tamanho));
    inicio += tamanho;
  }
  return saida;
}

export function trilhas(largura: number) {
  const aside = largura >= 1200 ? 340 : 280;
  const metade = (largura - COLUNA) / 2;
  return {
    lado: largura - aside - COLUNA,
    metade,
    colunas: `${metade}px ${COLUNA}px ${metade - COLUNA - aside}px ${COLUNA}px ${aside}px`,
  };
}
export function escolherLado(alturas: Partial<Record<BlocoId, number>>, zerados: number, anos: number, topo = 0): { ids: BlocoId[]; altura: number } | null {
  const natural = DIARIO.titulo + DIARIO.rodape + anos * DIARIO.ano + zerados * DIARIO.linha;
  const minimo = DIARIO.titulo + DIARIO.rodape + DIARIO.ano + Math.min(5, zerados) * DIARIO.linha;
  for (const ids of GRUPOS) {
    if (ids.some((id) => alturas[id] === undefined)) continue;
    const coluna = ids.reduce((soma, id) => soma + alturas[id]!, 0) + VAO * (ids.length - 1);
    const altura = coluna - (topo ? topo + VAO : 0);
    if (coluna >= LADO_MINIMO && altura >= minimo && altura <= natural + zerados * DIARIO.folga) return { ids, altura };
  }
  return null;
}
export function emparelhar(ids: BlocoId[], curtos: Set<BlocoId>, flexiveis: Set<BlocoId>): BlocoId[][] {
  const pequenos = ids.filter((id) => curtos.has(id));
  if (pequenos.length % 2 === 1) {
    const parceiro = ids.find((id) => flexiveis.has(id) && !curtos.has(id));
    if (parceiro) pequenos.push(parceiro);
    else pequenos.pop();
  }
  const pares = fileiras(ids.filter((id) => pequenos.includes(id)), 2);
  const feitos = new Set<BlocoId>();
  return ids.flatMap((id) => {
    if (feitos.has(id)) return [];
    const par = pares.find((p) => p.includes(id)) ?? [id];
    par.forEach((p) => feitos.add(p));
    return [par];
  });
}
