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
  id: "2026-12-18-ordem-vencimentos",
  intro: "A lista de contas a pagar ficou mais confiável para acompanhar os vencimentos sem alterar lançamentos existentes.",
  items: [
    { description: "As contas agora aparecem pela data real do vencimento, da mais próxima para a mais distante, sem intercalar datas por distância até hoje.", title: "Ordem dos vencimentos corrigida" },
    { description: "A ordenação continua respeitando as datas quando você usa o cabeçalho Vencimento ou inverte a lista.", title: "Filtros e ordenação mais previsíveis" },
    { description: "Nenhum lançamento antigo foi recriado, duplicado ou alterado nesta atualização.", title: "Dados financeiros preservados" },
    { description: "Gráficos mês a mês, ranking por categoria, fornecedor e loja, comparativo recebido x pago e previsão de vencimentos em 7, 15, 30 dias, meses e 1 ano.", title: "Aba Relatórios com gráficos" },
    { description: "Filtre o que foi pago, a pagar ou recebido por fornecedor, loja, categoria e período, e exporte em planilha.", title: "Consulta e exportação" },
    { description: "Envie nota fiscal, boleto ou cartão CNPJ e a IA preenche o cadastro. O CNPJ também busca os dados da empresa sozinho.", title: "Leitura de documentos por IA" },
    { description: "Fornecedores, Contas a pagar, Contas a receber e Despesas fixas ganharam um resumo com ranking e valores por prazo.", title: "Resumo em cada aba" },
    { description: "Despesas fixas aparecem como previstas nos próximos meses, sem somar nos totais até virarem conta.", title: "Despesas fixas previstas" },
    { description: "Listas mais compactas no celular, filtros de 7, 15 e 30 dias e opção de desfazer uma baixa.", title: "Mais praticidade" },
  ],
  publishedAt: "18/12/2026",
  releaseLabel: "Contas a pagar",
  title: "Novidades do Orquestra Hub",
  version: "0.3.1",
};
