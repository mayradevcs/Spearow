## Verificação Visual no Localhost

Sempre que alterar layout, CSS ou componentes visuais no frontend:

1. Verifique se o servidor Vite já está rodando na porta `5173` (`lsof -i :5173` ou `ss -tulpn | grep 5173`).
2. Se não estiver rodando, inicie em background sem travar o terminal:
   `nohup bun run dev -- --port 5173 > /tmp/spearow-vite.log 2>&1 &` e aguarde 2 segundos.
3. Abra `http://localhost:5173` na ferramenta de Browser/Preview integrada.
4. Verifique se há erros no console do navegador e inspecione visualmente a hierarquia, alinhamento, espaçamento e contraste da tela renderizada (em desktop e mobile).
5. Se houver espaço morto excessivo, texto quebrado ou visual genérico de tabela, corrija o CSS e revalide no browser antes de concluir a tarefa.
