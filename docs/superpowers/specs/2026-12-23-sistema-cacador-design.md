# Sistema do Caçador (nome provisório): desenho

**Situação:** aprovado pelo usuário na conversa.

## Intenção
App pessoal, em português, que transforma treinos e afazeres domésticos em missões
de RPG, no clima "Sistema" de Solo Leveling. Um único usuário.

## Objetivos (aprovados)
- **Missões:** treinos e tarefas de casa, diárias ou semanais, com XP conforme a dificuldade.
- **Montagem livre:** o usuário cria e ajusta as próprias missões.
- **Atributos:** treino sobe Força e Agilidade; casa sobe Disciplina e Vitalidade.
- **Progressão:** XP, nível, ranks de E a S, sequência de dias, contador até o fim do dia.
- **Masmorras:** desafios maiores com várias etapas ("faxina geral", "treino completo").
- **Dia perdido:** missão de recuperação leve, nunca exercício extra como castigo.
- **Dados:** ficam no aparelho, com backup exportável e importável.

## Fora da primeira versão
IA, ranking online, pagamentos, contas, família, publicação em lojas.

## O que seria um fracasso
- Perder progresso ou sequência (principal reclamação nos apps concorrentes).
- Marcar e desmarcar uma missão gerar XP duplicado.
- Missão concluída aparecer como falha, ou marcação passar de um dia para o outro.
- Exigir cadastro ou questionário antes de usar.

## Visual
Fundo azul quase preto, bordas neon com cantos cortados, ranks em hexágonos, avisos
em janelas do "Sistema". Nome, textos e arte próprios: sem personagens ou logotipos da obra.

## Abordagens
1. **App web instalável (escolhida):** funciona no iPhone e no Android, sem loja nem
   mensalidade. Limite: precisa de um endereço HTTPS para instalar, e o navegador pode
   apagar dados locais; daí o backup.
2. **App nativo:** melhor integração com o aparelho, mas exige loja ou instalação manual.
3. **Página única sem instalação:** mais simples, mas sem ícone próprio nem uso offline.

## Decisões minhas, a corrigir se preciso
- Dia vira à meia-noite no horário do aparelho; semana começa na segunda.
- Já abre com missões de exemplo editáveis.
- Regras de XP e datas separadas da interface, com testes automáticos.
- Onde hospedar será decidido com o usuário na entrega.
