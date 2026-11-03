export type ReleaseNote = {
  description: string;
  title: string;
};

export type ReleaseNotes = {
  id: string;
  intro: string;
  items: ReleaseNote[];
  publishedAt: string;
  releaseLabel: string;
  title: string;
  version: string;
};

// Troque o id sempre que uma nova versão relevante for publicada.
export const currentReleaseNotes: ReleaseNotes = {
  id: "2026-11-03-contas-a-receber",
  intro: "O Orquestra Hub agora possui um módulo separado para registrar e acompanhar valores a receber.",
  items: [
    { description: "Cadastre pagadores, categorias, documentos, lojas, parcelas e vencimentos individuais.", title: "Novo módulo de recebimentos" },
    { description: "Registre recebimentos parciais ou totais com data, forma recebida e conta destino.", title: "Baixa detalhada" },
    { description: "Acompanhe vencidos e próximos vencimentos em uma área de alertas compacta.", title: "Alertas financeiros" },
    { description: "Use filtros por categoria, período, loja e status, além da exportação do módulo.", title: "Filtros e relatórios" },
    { description: "Os recebimentos entram no backup, na auditoria e no comparativo entre valores recebidos e pagos.", title: "Histórico e comparação" },
  ],
  publishedAt: "03/11/2026",
  releaseLabel: "Contas a receber",
  title: "Novidades do Orquestra Hub",
  version: "0.2.7",
};
