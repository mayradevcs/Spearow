Refatore APENAS o arquivo referenciado acima, dividindo suas responsabilidades em arquivos menores e coesos dentro da mesma pasta (ou em uma subpasta com o nome do domínio/feature, se forem mais de 3 arquivos).

REGRAS OBRIGATÓRIAS:

1. MANTENHA exatamente o mesmo `namespace`, os mesmos nomes públicos (classes, records, métodos, propriedades, rotas) e a mesma assinatura de tudo que já é usado fora desse arquivo, para não quebrar outros arquivos nem testes.
2. NÃO altere nenhuma regra de negócio, lógica condicional, contrato JSON, status code, ordem de middlewares ou consulta EF Core. Isso é apenas extração estrutural.
3. NÃO crie abstrações desnecessárias (interfaces de uso único, factories, DI extra) nem adicione pacotes NuGet.
4. NÃO edite nenhum arquivo fora do escopo dessa divisão (apenas crie os novos arquivos e enxugue ou remova o arquivo original).
5. Preserve guardas de segurança e ambiente (`IsDevelopment()`, validações de CORS, auth, seeders).
6. Ao final, liste apenas: (a) arquivos criados, (b) o que foi movido para cada um e (c) se o arquivo original ficou só como orquestrador ou foi removido. Não rode build nem testes.
