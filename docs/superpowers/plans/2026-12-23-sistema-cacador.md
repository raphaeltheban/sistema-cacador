# Sistema do Caçador Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** App web instalável que transforma treinos e afazeres em missões de RPG, para um único usuário.

**Architecture:** O registro de conclusões (`log`) é a única fonte de verdade; XP, nível, rank, atributos e sequência são sempre calculados dele, então não há como duplicar XP. Regras puras em `js/core.js`, gravação em `js/store.js`, tela em `js/app.js`.

**Tech Stack:** HTML, CSS e JavaScript (módulos ES), sem dependências nem build. `node --test`; Playwright para o teste de tela.

**Spec:** `docs/superpowers/specs/2026-12-23-sistema-cacador-design.md`

## Global Constraints
- Interface em português; nome, textos e arte próprios.
- Dados só no aparelho; nenhuma chamada de rede além dos arquivos do app.
- Sem IA, ranking online, pagamentos ou contas. Recuperação nunca pede exercício extra.
- Dia vira à meia-noite local; semana começa na segunda.
- XP: fácil 30, média 50, difícil 80, épica 120. Etapa de masmorra 30, bônus 100.
- Nível n para n+1 custa 100 + 25(n-1). Ranks por nível: E1 D10 C20 B35 A50 S70.
- Atributo = 10 + 1 a cada 100 XP nele. Treino: FOR/AGI. Casa: DIS/VIT.
- Dia mantido = ao menos uma missão ou etapa concluída.

## Review Focus
1. App aberto na virada da meia-noite: lista reinicia sem marcar no dia errado (Tarefa 3).
2. Gravação corrompida ou bloqueada: recupera a cópia anterior ou avisa (Tarefa 2).
3. Arquivo de backup inválido: recusado sem tocar no progresso (Tarefa 2).
4. Editar ou excluir missão já concluída: XP antigo permanece (Tarefa 1).
5. Título com HTML ou muito longo: aparece como texto, sem quebrar a tela (Tarefa 3).

### Task 1: Regras do jogo
**Files:** `js/core.js`, `tests/core.test.js`, `package.json`
**Produces:** `dayKey(date)`, `shiftDay(key,n)`, `weekKey(key)`, `newState()`,
`toggleQuest(state,id,today)`, `isDone(state,quest,today)`, `toggleStep(state,dungeonId,stepId,today)`,
`dungeonView(state,dungeon,today)`, `reopenDungeon(state,id,today)`, `recovery(state,today)`,
`toggleRecovery(state,today)`, `summary(state,today)`, `saveQuest(state,quest)`, `removeQuest(state,id)`,
`saveDungeon(state,dungeon)`, `removeDungeon(state,id)`. Funções que mudam estado devolvem um novo.
- [ ] Testes que falham: marcar/desmarcar/marcar rende XP uma vez; diária reinicia no dia seguinte; semanal só na segunda; editar e excluir preservam XP; bônus some ao desmarcar etapa; reabrir masmorra só no dia seguinte; recuperação salva a sequência de um dia perdido e não a de dois.
- [ ] Implementar, ver passar, commit.

### Task 2: Gravação e backup
**Files:** `js/store.js`, `tests/store.test.js`
**Produces:** `createStore(storage)` com `load() -> {state, notice}`, `save(state) -> boolean`; `exportText(state)`; `parseBackup(text) -> state` (lança erro em português).
- [ ] Testes que falham: ida e volta; principal corrompido usa a cópia anterior; armazenamento bloqueado devolve `false`; backup inválido recusado.
- [ ] Implementar, ver passar, commit.

### Task 3: Telas
**Files:** `index.html`, `css/style.css`, `js/app.js`, `fonts/`, `tests/ui.mjs`
- [ ] Abas Missões, Masmorras e Status; criar/editar/excluir; janela do "Sistema" ao subir de nível; contador; backup.
- [ ] Teste no navegador em tamanho de iPhone: marcar, recarregar, criar, virar a meia-noite, título hostil, sem rolagem lateral. Commit.

### Task 4: Instalação e uso offline
**Files:** `manifest.webmanifest`, `sw.js`, `icons/`, `README.md`
- [ ] Teste: após a primeira visita, abre sem rede com o progresso. Commit.
