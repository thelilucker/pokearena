# PokéArena

Jogo de luta 3D em arena, no navegador, inspirado em *Naruto Storm* e *Dragon Ball Budokai Tenkaichi*. Projeto pessoal de fã do Luiz, sem fins comerciais. Three.js 0.187 + Vite 8, JavaScript puro, sem framework de UI. São 23 lutadores e 8 arenas.

O `README.md` descreve arquivos, comandos, modelos e como adicionar um Pokémon. Leia a seção "Estrutura" antes de procurar algo. (Alguns trechos dele ainda dizem 22 lutadores; são 23.)

## Como trabalhar comigo

- Responda em português do Brasil, curto e direto, sem sermão.
- Também edito com o OpenCode: leia o arquivo atual antes de mudar e não desfaça o que não reconhecer.
- Use git no lugar de pastas de backup. Se a pasta ainda não tiver repositório, proponha criar um (com `node_modules`, `dist`, `_backup*` e `PokeArena-portatil.zip` ignorados).
- Teste rodando o jogo antes de dizer que ficou pronto, e diga o que não deu para testar.
- Mudança visual: veja a tela, não só o código.

## Gosto do projeto

- **Movimento fluido = desenhado à mão**: poses claras, muitos quadros, entrada e saída suaves. Nunca "borracha": sem esticar/achatar, sem passar do ponto, sem quicar nem tremer.
- **Cada Pokémon se move do seu jeito**, conforme o corpo dele. Nada de animação genérica repetida.
- **A Floresta está aprovada**, assim como árvores e grama: não mexer no visual.
- **Interface minimalista**, na linha de Overwatch, Tekken 8 e 2XKO: ícones e pouco texto.
- **Visual anime**: sombreamento em degraus e contorno de tinta iguais em todos os modelos.
- **Aproveite o que o modelo já tem** antes de criar algo por cima. O fogo do Magmortar é a própria malha dele animada (`flames.js`, `auto-rig.js`).

## Já tentado e recusado (não trazer de volta)

- Barra de energia, ímpeto, escape e perseguição.
- Clarão preto e branco nos golpes. O resto do impacto ficou: pausa, tremor de câmera, interrupção.
- Vantagem de tipo: desligada em `TYPE_ADVANTAGE_ENABLED`.
- Ícone do agarrão na barra de golpes.
- Deslize lateral do Pokémon ao ser selecionado.
- Refazer os obstáculos com mais detalhe, ou numa versão simplificada: os originais, de formas simples, são os preferidos.
- Reescrever em Rust: medido em dezembro de 2026, a lógica usa 0,5 a 1 ms dos 16,7 ms de cada quadro. O custo está no desenho.

## Combate

Tudo em `src/game/config.js`:

- `COMBAT`: regras do corpo a corpo. Quem acerta primeiro interrompe o outro; golpes simultâneos se chocam; errar ou bater na guarda deixa aberto; guarda erguida até 0,16 s antes do golpe é defesa perfeita. `vitality` define a duração da luta e `healing` reduz toda cura.
- `BALANCE`: `[vida, dano]` de cada um, medido em torneio.
- `HEIGHTS`: altura em unidades do jogo. Pequenos 1–2, médios 2,5–3,5, grandes 4–5.
- `GUARD`, `GRAB` e `DIFFICULTIES`: guarda, agarrão e IA. A distância do arremesso está em `GRAB.throwOut`, `throwUp` e `throwMin`.
- `BATTLE_TIME`: a luta dura até 3 minutos (180 s), perto da duração das músicas.

No modo Treino o bot fica parado, de propósito.

### Medir o equilíbrio

Última medição (dezembro de 2026, cerca de 2.400 lutas no Estádio, bot contra bot, Normal e Difícil): todos entre 44% e 56% de vitórias, luta mediana de 26 s. Depois do arremesso mais forte do agarrão (1.012 lutas, só Normal): de 40% (Pikachu, Elekid) a 60% (Skarmory), mediana de 31 s e nenhuma passou de 2min02s; `BALANCE` ainda não foi reajustado. Ainda desequilibrados: Bulbasaur vence Aurorus e Mismagius em uns 85% das lutas. Squirtle, Aurorus e Noctowl lutam mais de perto (`ai.minRange`/`maxRange`) para as plantas não vencerem pela cura; Mismagius de perto perde feio de Squirtle.

Para repetir, num navegador automatizado (Playwright):

1. Abra o jogo e espere `__pokearena.state.mode === 'lobby'`. `window.__pokearena` expõe `battle`, `world`, `renderer`, `scene`, `camera`, `ui`.
2. Troque `battle.updateHumanInput` por uma função que chama `updateAI` para os dois lados.
3. `battle.start(a, b, 'normal', { versus: true })`, `battle._finishEntrance()`, `battle.phase = 'fight'`, e chame `battle.update(1/60)` até a fase virar `finish` ou `result`. O agarrão usa a fase `cinematic`: não é fim de luta.
4. Rode todos contra todos, dos dois lados (506 lutas), e ajuste `BALANCE` aos poucos.

Cuidados: reinicie o servidor do Vite depois de editar arquivos, senão um `import()` no teste pega outra cópia do módulo e os ajustes não valem. São só 44 lutas por Pokémon em cada rodada, então diferenças de uns 8 pontos são ruído.

## Desempenho

Alvo do playtest: i3 de 8ª geração, 8 GB de RAM, RX 580, 1080p a 60 fps.

- `F3` mostra fps, tempo de processador, resolução e placa de vídeo.
- A resolução cai sozinha abaixo de 48 fps, até 60%.
- As oito arenas são montadas na abertura, para nada carregar durante o jogo.
- `arena-split.js` recorta o que está atrás da câmera e `shadow-cache.js` guarda a sombra parada. Mantenha os dois funcionando ao criar cenário.
- Mais pesadas para o processador: Nave e Cidade (mais chamadas de desenho). Mais triângulos: Cidade e Estádio.

## Site público

https://thelilucker.github.io/pokearena/, no GitHub Pages. Cada envio para a `main` atualiza o site sozinho. Endereço de arquivo de `public/` sempre com `import.meta.env.BASE_URL` na frente; começar com `/` quebra no site.

## Versão portátil

`PokeArena-portatil.zip` é um aplicativo Electron 45 para Windows: abre com dois cliques, sem Node, navegador ou internet.

- O código da janela está dentro do zip, em `PokeArena/resources/app/main.js`. Vale copiá-lo para o projeto.
- **Atualizar**: `npm run build` e trocar o conteúdo de `PokeArena/resources/app/jogo` pelo de `dist`.
- Os arquivos são servidos pelo endereço interno `jogo://app/`, e as configurações ficam em `dados`, ao lado do `.exe`. Não inclua `dados` ao enviar.
- Envio só particular: o pacote leva modelos e artes oficiais de Pokémon.

## Detalhes que já causaram bug

- Bípedes são animados em `boneAnim.js` e quadrúpedes em `quadPoses.js`. Mudança de guarda, golpe ou passada costuma precisar dos dois.
- Sinais dos ossos: coxa e braço, X positivo = para trás; canela, X positivo = joelho dobra; braço esquerdo, Z positivo = abre; cauda, X positivo = sobe.
- Pé preso ao chão tem limite de arrasto em `body-solver.js`. Sem passada durante o movimento, a perna estica.
- `auto-rig.js` seleciona peças da malha por posição e número de vértices. Ao mudar uma regra, confira o corpo inteiro: a do ombro do Magmortar já pegou as coxas.
- O contorno (`ink-outline.js`) é uma segunda malha: deformação feita no shader do corpo precisa valer para ele também.
- Ícones em `public/icones/<nome>.png`; o recorte no rosto está em `FACE`, em `portraits.js`.

## Próximos passos

1. Teste do `.exe` num Windows de verdade (ainda não confirmado) e playtest com um amigo.
2. Revisar equilíbrio e ritmo com os comentários dele.
3. Ideias em aberto: ensinar guarda, agarrão e pulo duplo na primeira luta; opção de qualidade gráfica; relatório de teste para copiar e colar; melhor de 3.
