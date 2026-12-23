# Sistema do Caçador

App pessoal que transforma treinos e afazeres de casa em missões de RPG. Funciona no navegador,
pode ser instalado na tela inicial e abre sem internet. Não tem dependências nem etapa de build.

- **Abrir no computador:** `python3 -m http.server` nesta pasta e acesse `http://localhost:8000`.
- **Publicar:** qualquer hospedagem de arquivos com HTTPS. A cada mudança, troque a versão em `sw.js`, `js/status.js` e `package.json`, e anote em `VERSOES.md`.
- **Testes:** `npm test` (regras) e `npm run test:ui` (telas, precisa do Playwright).
- **Dados:** ficam só no aparelho. Faça backup na aba Status.

## Onde fica cada coisa
- `js/core.js`: regras (missões, XP, masmorras, treinos). `js/stats.js`: histórico, recordes e conquistas. `js/store.js`: gravação e backup.
- `js/app.js`: junta tudo e trata os toques. `js/home.js`, `gym.js`, `session.js`, `dungeons.js`, `status.js`: uma tela cada.
- `js/ui.js`: ícones e gráficos. `js/fx.js`: sons. `tools/build_exercises.py`: gera a base de exercícios.

## Créditos
- Exercícios e fotos: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense)
- Tradução: [exercicios-bd-ptbr](https://github.com/joao-gugel/exercicios-bd-ptbr) (CC0)
- Fonte Rajdhani: SIL Open Font License, em `fonts/LICENSE`
