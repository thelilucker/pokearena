# PokéArena — Prisma da Liga

**Jogue no navegador:** https://thelilucker.github.io/pokearena/ (computador com teclado ou controle)

Jogo de luta **3D em tempo real** no navegador, em terceira pessoa, inspirado em arena fighters como *Naruto Ultimate Ninja Storm* e *Dragon Ball Z: Budokai Tenkaichi 3*. Escolha entre **23 lutadores** — de Pikachu, Charmander, Squirtle e Bulbasaur a pesados como Aggron, Metagross, Salamence e Scizor, além de Umbreon —, cada um com tipo, atributos, combo básico, quatro habilidades únicas e um golpe especial de agarrão, e enfrente uma IA em quatro dificuldades (incluindo o modo Treino, com o bot parado) em uma de oito arenas com tema próprio. Também é possível montar um **duelo espelhado**: o mesmo Pokémon dos dois lados.

> **Projeto aberto, de fã e sem fins comerciais.** Pokémon, os modelos 3D e as texturas de jogo são propriedade da Nintendo / Creatures Inc. / GAME FREAK inc. Este projeto não é afiliado nem endossado por essas empresas. Veja [Créditos e licenças](#créditos-e-licenças).

---

## Como jogar

A **engrenagem** do menu e da pausa abre as configurações: volumes (geral, música, ambiente e golpes), comandos do teclado, mouse e controle, e créditos. Tudo fica salvo no navegador. As tabelas abaixo mostram os comandos padrão; ao usar uma tecla que já era de outra ação, as duas trocam.

| Comando | Ação |
| --- | --- |
| `W A S D` | Mover (relativo à câmera) |
| `Mouse` | Girar a câmera / mirar |
| `Clique esquerdo` | Combo básico de 3 golpes (sempre disponível) |
| `Q E R F` | Habilidades elementais (com cooldown) |
| `Espaço` | Pulo (pressione de novo no ar para pulo duplo) |
| `Shift` | Esquiva / dash com invulnerabilidade breve |
| `G` ou `botão direito` | Segurar a guarda (defesa ativa; a barra de guarda se esgota e quebra) |
| Clique segurando a guarda | Agarrão: quebra a guarda na hora e inicia o ataque especial |
| `Tab` | Travar / liberar a câmera no adversário |
| `Setas` | Girar a câmera pelo teclado; no menu, movem o cursor por dificuldade, LUTAR, lutadores e mapas |
| `Esc` | Pausar / retomar |
| `M` | Ligar / desligar o som |
| `Enter` | Confirmar o item destacado; sem cursor, começa a luta |
| Clique / `Espaço` / `Enter` | Pular a entrada da luta |

### Controle (nomes do Xbox)

Um controle ligado joga como **P1 contra o bot**, junto com o teclado. **Start** no menu transforma esse controle em **P2 local** (Start ou `B` de novo sai). Com um só controle, o P1 fica no teclado e mouse; com dois, cada um usa o seu, e o **Start** do P1 começa a luta. Se um controle desligar, a luta pausa; ao religar, basta apertar um botão. Na entrada da luta, `A` ou `B` pula a cutscene de abertura.

O jogo reconhece **Xbox, PlayStation, Switch e genérico**, e cada jogador vê as legendas do seu. No Switch, confirmar é o `A` (à direita) e voltar é o `B`. Em Configurações > Controles dá para trocar as legendas de cada controle e, se os botões saírem trocados, usar **Mapear**: o jogo pede um botão por vez e guarda onde cada um chega. A escolha de comandos vale para todos os controles.

| Botão | Menu | Luta |
| --- | --- | --- |
| Alavanca esquerda / direcional | Mover o cursor | Mover (alavanca) |
| Alavanca direita | | Câmera (só contra o bot) |
| `A` / `B` | Confirmar / voltar | Pulo / esquiva |
| `X` / `Y` | Quantidade de rounds / lutador aleatório | Combo / habilidade 4 |
| `LB` `RB` | Escolher para P1 / P2 | Habilidades 1 e 2 |
| `RT` / `LT` | Dificuldade acima / abaixo | Habilidade 3 / guarda (`LT + X` agarra) |
| `Start` | Entrar ou sair como P2 (P1, com o P2 na mesa: lutar) | Pausar |
| `R3` | | Travar a câmera |

### Online

O globo, no alto do menu, abre a sala: **Criar sala** mostra um código de quatro letras e **Copiar convite** copia o endereço que já entra nela; do outro lado, digite o código (no controle, cima e baixo trocam a letra). Quem cria é o P1 e escolhe arena e rounds; quem entra é o P2. Cada um escolhe o próprio Pokémon e treinador, e a luta começa quando os dois apertam **PRONTO**. A revanche também espera os dois.

Os dois PCs precisam da **mesma versão do jogo**. O `Esc` abre o menu, mas a luta não para. O número em ms é a ida e volta entre os dois: até uns 80 é confortável.

### Rounds e sequência

No alto do menu se escolhe **melhor de 1, 3 ou 5**. As marcas ao lado do relógio mostram os rounds vencidos; as estatísticas e o tempo do resultado somam a partida toda. Quem vence duas ou mais partidas seguidas ganha uma **chama com o número**, no menu e no resultado. Contra o bot há uma sequência por dificuldade, com recorde, guardada no navegador (Treino não conta, e sair no meio não quebra a sequência); entre dois jogadores ela vale até o P2 sair.

**Dicas de combate**

- O anel colorido no chão sob cada lutador e o tipo de cada Pokémon são visuais: a vantagem elemental está desativada (`TYPE_ADVANTAGE_ENABLED = false` em `config.js`), então todos os golpes causam dano neutro, sem "super efetivo" nem "pouco efetivo".
- A barra de habilidades mostra o cooldown de cada golpe; buffs ativos (velocidade, dano, proteção, lentidão) aparecem como ícones ao lado da vida, com o tempo restante em volta; o escudo é a linha azul sob a barra.
- O dash (`Shift`) atravessa projéteis e interrompe a mira de feixes contínuos.
- A **guarda** (`G` ou botão direito) absorve golpes frontais e converte o dano em desgaste do medidor roxo; quando ele zera, a guarda **quebra** (o lutador cambaleia e leva dano extra). Ficar sem defender regenera o medidor depois de um instante.
- **Quem acerta primeiro interrompe o outro**, e os três golpes do combo se encaixam. Dois golpes no mesmo instante **se chocam**: ninguém se fere e os dois são empurrados.
- **Errar ou bater na guarda** deixa a pessoa aberta por um instante, principalmente no finalizador: é a hora do contra-ataque.
- **Defesa perfeita**: erguer a guarda no instante do golpe anula o dano e desequilibra quem atacou de perto.
- Dentro de uma mesma sequência o dano vai caindo, e quem é lançado fica protegido ao cair.
- O **agarrão** (atacar segurando a guarda) ignora a guarda, quebra a defesa do rival e dispara uma cutscene de ataque especial (câmera cinematográfica, golpes encadeados e arremesso). Dash com invulnerabilidade escapa do agarrão. Cada Pokémon tem o seu especial de agarrão, listado na tabela de lutadores.
- O rival também defende e agarra, com frequência que cresce conforme a dificuldade.
- O rival troca de estratégia conforme a dificuldade (Fácil, Normal, Difícil): reação, agressividade, esquivas e frequência de habilidades mudam.
- No modo **Treino** o bot fica parado de propósito, sem atacar, defender ou usar habilidades, para praticar combos e golpes.
- Escolha o mesmo Pokémon para os dois lados para um **duelo espelhado** — na tela de resultado, você está sempre à esquerda.

---

## Lutadores

| Lutador | Tipo | Estilo | Habilidades (`Q` / `E` / `R` / `F`) | Agarrão |
| --- | --- | --- | --- | --- |
| **Pikachu** | Elétrico | Velocista de combo rápido | Choque do Trovão · Cauda de Ferro · Tempestade · Agilidade | Trovão Devastador |
| **Charmander** | Fogo | Atacante explosivo de alcance médio | Bola de Fogo · Garra de Fogo · Explosão Solar · Chama Vital | Fúria Flamejante |
| **Squirtle** | Água | Tanque com escudo e feixe contínuo | Jato d'Água · Bolha Protetora · Hidro Canhão · Redemoinho | Maremoto |
| **Bulbasaur** | Planta | Controle, dreno de vida e feixe solar | Chicote de Cipó · Semente Sanguessuga · Raio Solar · Síntese | Prisão de Vinhas |
| **Ursaring** | Normal | Brigão resistente de golpes pesados | Garras Demolidoras · Grito de Guerra · Estrondo Sísmico · Segundo Fôlego | Abraço Esmagador |
| **Heracross** | Lutador | Guerreiro de chifre que cresce na briga | Chifre Lança · Fúria de Batalha · Queda do Besouro · Onda de Choque | Chifre Arremessador |
| **Noctowl** | Voador | Estrategista aéreo de longo alcance | Rajada de Vento · Voo Rasante · Ciclone · Penas Curativas | Voo Noturno |
| **Croagunk** | Veneno | Trapaceiro ágil e tóxico | Bomba de Lodo · Golpe Traiçoeiro · Nuvem Venenosa · Camuflagem | Abraço Venenoso |
| **Marowak** | Terrestre | Guerreiro ossudo de alcance surpreendente | Bumerangue de Osso · Dança do Osso · Terremoto · Fúria Ancestral | Marretada de Osso |
| **Aggron** | Pedra | Fortaleza blindada com a maior vida do elenco | Rocha Veloz · Investida de Aço · Deslizamento de Rochas · Pele de Ferro | Prensa de Aço |
| **Scizor** | Inseto | Ceifador de aço veloz | Investida de Pinça · Lâmina de Vento · Fúria de Aço · Instinto Selvagem | Tesoura de Aço |
| **Mismagius** | Fantasma | Feiticeira etérea de dreno e maldições | Esfera Sombria · Canto Sombrio · Maldição · Bênção Fúnebre | Maldição Eterna |
| **Skarmory** | Aço | Lâmina alada de longo alcance | Penas-Metralha · Voo Cortante · Chuva de Espinhos · Plumagem Blindada | Tesoura de Aço |
| **Magmortar** | Fogo | Artilharia ambulante de magma | Bola de Fogo · Investida Flamejante · Coluna de Magma · Fogo Interior | Fornalha Viva |
| **Feraligatr** | Água | Predador aquático de mordida e feixe | Jato d'Água · Mordida Aquática · Jorro Torrencial · Fúria do Jacaré | Rolo Compressor |
| **Cacturne** | Planta | Espantalho do deserto com dreno e resistência | Chicote de Espinhos · Espinhos Sanguessugas · Tempestade de Espinhos · Fotossíntese | Abraço de Espinhos |
| **Elekid** | Elétrico | Pequeno velocista elétrico | Choque Rápido · Investida Elétrica · Raio Caçador · Pilha Recarregada | Descarga em Cascata |
| **Metagross** | Psíquico | Computador de batalha pesado | Onda Psíquica · Investida Meteórica · Explosão Psíquica · Cálculo Frio | Compressão Psíquica |
| **Aurorus** | Gelo | Gigante glacial de longo alcance | Rajada de Gelo · Avalanche · Raio Congelante · Aurora Curativa | Inverno Eterno |
| **Salamence** | Dragão | Dragão impetuoso de investidas e sopro | Presas de Dragão · Sopro do Dragão · Ira do Dragão · Asas do Dragão | Fúria do Dragão |
| **Houndoom** | Sombrio | Caçador rápido de chamas sombrias | Lança-Chamas Sombrio · Mordida Sombria · Fogo Fátuo · Instinto de Caça | Cerco de Fogo Negro |
| **Granbull** | Fada | Brutamontes resistente de presas e pisões | Presas Encantadas · Sopro Feérico · Pisotear · Carinho Curativo | Abraço de Contos de Fada |
| **Umbreon** | Sombrio | Predador lunar veloz e resistente, de sombras e dreno | Orbe Sombria · Investida Noturna · Círculo Lunar · Sangue Frio | Cerco Lunar |

O elenco cobre os 18 tipos do jogo: Elétrico, Fogo, Água, Planta e Sombrio têm dois representantes cada, e os outros 13 tipos têm um. Cada lutador tem vida, velocidade, pulo, alcance e combo básico de três golpes próprios (dois golpes leves + um finalizador que lança o oponente). No menu, o ícone do tipo e os quatro ícones de habilidade de cada lado mostram o elemento e o kit do lutador selecionado.

---

## Arenas

Todas são geradas por código em `arenas.js`, com geometria, texturas, luz e partículas próprias.

| Arena | Cenário |
| --- | --- |
| **Estádio** | Coliseu com camarotes, cobertura treliçada, telão central, LEDs, tochas e torcida que reage aos golpes |
| **Nave** | Convés panorâmico de uma nave estelar, com galáxias, planetas e buraco negro nas janelas; salto espacial no K.O. |
| **Floresta** | Santuário na mata fechada, com terraços, riacho e passarelas; a grama se curva com os golpes |
| **Cidade** | Praça portuária em dia de sol, com vitrines, toldos, bonde, táxis e fogos no K.O. |
| **Deserto** | Templo entre dunas, seis espécies de cacto e quatro colossos de pedra |
| **Neve** | Lago congelado diante de uma vila, sob a aurora |
| **Caverna** | Geodo com paredões em terraços, cascatas, lago e ponte de trilhos |
| **Praia** | Arquipélago com vilas de bangalôs, farol, arcos marinhos e veleiros |

### Aparência dos cenários

`paint-textures.js` gera texturas pintadas com relevo (rocha, casca, telha, tijolo, madeira, grama…) e os cartões de folhas. `arena-kit.js` aplica essas texturas por projeção triplanar e cuida de rochas, árvores, grama, terreno e céu com nuvens. Se o jogo ficar abaixo de 48 quadros por segundo por 3 s, `main.js` reduz a resolução aos poucos.

### Obstáculos

Cada arena tem 12 objetos espelhados pelo centro: quebráveis, explosivos (com brilho) e coberturas sólidas.

- Bloqueiam projéteis e feixes. Golpes, áreas e investidas danificam ou quebram.
- Ser arremessado contra um objeto causa dano extra. Explosivos ferem **os dois** lutadores e podem gerar reação em cadeia.
- Os marcados com `top: true` em `obstacles.js` (caixas, rochas, geradores, barris...) servem de plataforma: pule em cima e lute dali. O rival também sobe. O que quebra volta depois de 22 s.
- Valores em `PROPS` (`config.js`); modelos e disposição em `obstacles.js`; regras em `battle-obstacles.js`.

### Treinadores e entrada da luta

São 13 treinadores: Red, Blue, Chase, Elaine, Brock, Misty, Erika, Joy, Jenny, Cavalheiro, Campista, Rocket e Lance. Cada lado escolhe o seu no menu: clique na foto ou no nome do treinador, embaixo dos dados do Pokémon, ou use `View`/`Select` no controle. A lista fecha sozinha depois da escolha (com dois jogadores, quando os dois escolherem); `Esc`, `B` ou o mesmo botão também fecham. A escolha fica salva. Padrão: Red e Chase.

Eles ficam no chão a ±27,4 do centro, em todas as arenas. Dão uma ordem a cada habilidade, comemoram, sofrem com golpes fortes, ficam tensos com o Pokémon abaixo de 30% da vida e reagem à vitória ou à derrota.

- `trainer-cast.js`: quem é cada um, altura e quais movimentos usa em cada situação.
- `trainer-clips.js`: os movimentos, em poses-chave. `touchR`/`touchL` levam a mão a um ponto do corpo e se ajustam a cada modelo.
- `trainer-face.js`: expressões (`FACES`) e em que instante de cada movimento elas entram (`CUES`). O rosto de quem espera é o `mood` da ficha.
- `battle-trainers.js`: quando cada reação acontece.

Para adicionar um: coloque `<id>.glb` em `public/models/trainers/` (com os mesmos nomes de ossos), o rosto em `public/icones/treinadores/<id>.webp` e a ficha em `CAST`.

Antes da luta começa a **entrada**: o treinador do P1 manda o Pokémon dele em uma Pokébola e o do P2, em uma Great Ball, com planos de câmera, voo, estouro e a aparição dos dois lutadores. A cutscene dura cerca de 4,5 s e pode ser pulada com clique, `Espaço`, `Enter` ou `A`/`B` do controle; depois vem a contagem 3, 2, 1, LUTE!. O código fica em `battle-intro.js`; as Pokébolas, em `public/models/pokeballs/` e `trainer-models.js`.

### Carregamento

`preload()` em `main.js` monta modelos, arenas e efeitos antes do menu e desenha cada arena uma vez, para enviar tudo à placa de vídeo e tirar as miniaturas. As oito ficam prontas em `world.js`; trocar é mostrar uma e esconder a outra. Todas têm o mesmo número de luzes (`POINT_LIGHTS`), para nenhum material ser recompilado durante o jogo.

---

## Executando o projeto

Requisitos: **Node.js 20+** (ou compatível) e um navegador com WebGL 2.

```bash
npm install       # instala as dependências
npm run dev       # servidor de desenvolvimento (http://localhost:5173)
npm run build     # build de produção em dist/
npm run preview   # serve o build de produção localmente
```

### Publicação

Cada envio para a `main` monta o jogo e atualiza o site no GitHub Pages (`.github/workflows/publicar.yml`). Os caminhos são relativos (`base` em `vite.config.js`), então arquivos de `public/` precisam ser carregados com `import.meta.env.BASE_URL` na frente.

### Jogar sem internet

O botão **Baixar**, no menu do site, guarda o jogo inteiro no navegador (uns 46 MB) e, no Chrome e no Edge, pode instalá-lo como aplicativo. Depois disso o mesmo endereço abre sem internet; quem já baixou recebe a versão nova sozinho. O código está em `src/game/offline.js` e `public/sw.js`; a lista de arquivos (`arquivos.json`) é feita por `vite.config.js` no `npm run build`. O modo online continua precisando de internet.

### Tecnologias

- [Three.js](https://threejs.org/) (`three@^0.187`) — renderização 3D, animação por esqueleto (`AnimationMixer`), carregamento de glTF com Draco (`GLTFLoader`, `DRACOLoader`, `SkeletonUtils`).
- [Vite](https://vite.dev/) — servidor de desenvolvimento e build.
- CSS puro para HUD, menu, pausa e tela de resultado (fontes Bungee e Outfit via `@fontsource`).
- Efeitos e som ambiente sintetizados em tempo real com WebAudio. Cada arena tem sua música em `src/assets/music/` (`praia.mp3`, `cidade.mp3`…), com o volume nivelado em `TRACK_GAIN` (`audio.js`). A do menu é original, composta em código: `node scripts/musica-menu.mjs menu.wav` gera o áudio e `scripts/wav-para-mp3.ps1` converte para `menu.mp3`.
- Sem framework de UI. Os únicos arquivos de mídia externos são os modelos 3D dos lutadores (`public/models/`).

### Estrutura

```
public/
  models/*.glb        modelos 3D dos 23 lutadores (Pokémon 3D API)
  models/trainers/    modelos 3D dos 13 treinadores (Let's Go)
  icones/treinadores/ rostos dos treinadores no menu
  models/pokeballs/   Pokébola e Great Ball (Let's Go)
  draco/*             decodificador Draco (wasm/js) usado pelo GLTFLoader
src/
  main.js             inicialização, showcase do lobby e loop principal
  style.css           visual do menu, HUD, pausa, resultado e carregamento
  game/
    config.js         personagens, tipos (vantagem elemental desativada), arenas, dificuldades e habilidades
    characters.js     fachada dos modelos (GLB real ou procedural como fallback)
    glbModels.js      pré-carga, normalização, poses e animações dos GLBs
    boneAnim.js       animação procedural por ossos dos bípedes sem clipes: ações, dano, guarda, pulo e K.O.
    animVariants.js   arquétipos de corpo (bípede/quadrúpede) e sorteio de variantes de pulo
    quadPoses.js      coreografia procedural dos quadrúpedes (Bulbasaur, Aurorus, Houndoom e Umbreon): galope, guarda, golpes, pulo e K.O.
    models.js         modelos procedurais de reserva + bolha de escudo
    portraits.js      geração dos retratos 3D (cards, HUD e resultado)
    arenas.js         as oito arenas
    paint-textures.js texturas pintadas e folhas geradas por código
    arena-kit.js      malhas fundidas, terreno, piso, grama, água e partículas
    arena-builds.js   casa na árvore, chalé, guardião, templo, obelisco e cascata
    arena-cosmos.js   Nave: casco, convés, tripulação e o espaço lá fora
    arena-grand.js    Estádio, fogos de artifício e chamas
    arena-wilds.js    colossos, cactos, túneis, cascatas, ilhas, bangalôs e barcos
    arena-life.js     moradores, ciclistas, táxis e pombos da cidade
    trainers.js       treinadores em cena: posicionamento, troca e reações
    trainer-cast.js   ficha de cada treinador
    trainer-clips.js  movimentos dos treinadores em poses-chave
    trainer-face.js   sorriso, boca aberta, olhos e piscadas dos treinadores
    trainer-models.js modelos dos treinadores (GLB) e das Pokébolas (DAE)
    obstacles.js      modelos, disposição e destroços dos obstáculos
    battle-obstacles.js colisão, cobertura, dano e impacto nos obstáculos
    battle-trainers.js ordens e reações durante a luta
    world.js          troca de arena, barreira e ciclo de vida do cenário
    world-kit.js      céu, piso, anéis, luzes e utilitários compartilhados das arenas
    world-anime.js    direção de arte Anime 2.5D: cel-shading toon e contorno de tinta
    world-weather.js  céus noturnos, aurora, estrelas e climas das arenas
    actor.js          lutador (física, estados e animação processual)
    battle.js         núcleo da batalha, câmera (shake/FOV/zoom) e ciclo de vida
    battle-combat.js  dano, combo, guarda, buffs, escudo e condições de vitória
    battle-cinematic.js agarrão, cutscene de ataque especial e câmera cinematográfica
    battle-projectiles.js projéteis, feixes, áreas e perigos
    abilities.js      execução das habilidades
    ai.js             IA do rival (4 dificuldades, incluindo Treino; com defesa e agarrão)
    input.js          teclado, mouse, controles e pointer lock
    pads.js           tipos de controle, legendas e mapeamento dos que fogem do padrão
    record.js         sequência de vitórias e recordes
    net.js            ligação entre dois PCs (PeerJS/WebRTC), código da sala e ping
    netplay.js        luta online: troca de comandos em passos de 1/60 s, atraso e conferência
    online.js         sala: escolhas, pronto, largada, revanche e quedas
    ui-online.js      painel da sala
    audio.js          efeitos sintetizados e música do menu e das arenas (WebAudio)
    effects.js        efeitos por elemento: impacto, erupção, carga, corte, raio, feixe
    fx-sprites.js / fx-shapes.js        formas dos efeitos desenhadas em shader (sprites instanciados; raio, feixe, coluna, pontas)
    flames.js         fogo no corpo (cauda do Charmander; labaredas do Magmortar na própria malha)
    trainer-body.js / trainer-moves.js  corpo e movimentos dos treinadores (arremesso, ordens, reações, espera)
    battle-intro.js / burst-fx.js       entrada da luta com Pokébolas, aparição dos lutadores e luzes da bola
    gaits.js          jeito de correr ou voar de cada Pokémon (campo gait em glbModels.js)
    body-solver.js    pés presos ao chão, passada por cinemática inversa e braços que desviam do tronco
    styles.js         postura, peso, ritmo e família de golpes de cada Pokémon
    choreo.js         motor de poses-chave (pulo duplo e agarrão)
    air-moves.js      pulo duplo de cada Pokémon
    grab-moves.js     cena de agarrão de cada Pokémon: poses, golpes, câmera e arremesso
    attacks.js        combos básicos por família (garra, pinça, osso, chifre, canhão, asa, mordida, pisão...)
    quirks.js         bochechas do Croagunk, élitros do Heracross, asas do Scizor
    arena-split.js    fatia as malhas grandes para não desenhar o que está atrás da câmera
    shadow-cache.js   guarda a sombra do cenário parado
    idle-life.js      gestos na tela de seleção
    poke-life.js      jeito de cada Pokémon na luta: guarda, apresentação e vitória
    poke-fall.js      pose de derrota de cada Pokémon
    body-contact.js   colisão dos braços com o corpo e apoio do corpo caído no chão
    auto-rig.js       esqueleto dos modelos que vieram sem ossos
    settings.js       volumes e comandos salvos no navegador
    ui.js / ui-hud.js / ui-settings.js / ui-icons.js  menu, HUD, pausa, resultado e configurações
```

---

## Modelos 3D e créditos

Os lutadores usam modelos `.glb` reais obtidos do repositório aberto **[Pokemon-3D-api/assets](https://github.com/Pokemon-3D-api/assets)** (categoria `regular`, um arquivo por número da Pokédex — por exemplo, `25.glb` → Pikachu, `1.glb` → Bulbasaur, `212.glb` → Scizor, `197.glb` → Umbreon, `210.glb` → Granbull), otimizados com Draco + WebP. Os 23 arquivos ficam em `public/models/<id>.glb` e o decodificador Draco em `public/draco/`.

Os modelos dos **treinadores**, da **Pokébola** e da **Great Ball** foram extraídos da ROM de *Pokémon: Let's Go, Pikachu!* fornecida pelo autor do projeto, para uso pessoal neste projeto de fã, e ficam em `public/models/trainers/` e `public/models/pokeballs/`.

- **Modelos 3D e ambientes**: propriedade de **Nintendo / Creatures Inc. / GAME FREAK inc.**, disponibilizados pelo repositório citado (`regular`) e pelo acervo de cenários 3D do jogo para uso em projetos de fã. O pipeline de otimização do repositório é licenciado em MIT; a licença do repositório **não** transfere a propriedade intelectual dos personagens nem dos cenários. Os GLBs de `public/models/environments/` foram reprocessados offline por `bake-env-glb.mjs` (hierarquia assada em espaço de mundo, LODs e skins removidos) para servir como peças modulares das arenas.
- **Animação dos lutadores**: todos são animados por ossos, em código: poses em `boneAnim.js` e `quadPoses.js`, marchas em `gaits.js`, golpes em `attacks.js` e acabamento em `body-solver.js`. O `AnimationMixer` continua disponível para um GLB novo que traga clipes (`anims`).
- **Fallback**: se algum `.glb` de lutador não carregar (offline, arquivo ausente, erro de WebGL etc.), o jogo usa automaticamente os modelos procedurais reserva de `models.js`: os quatro clássicos têm modelos próprios e os demais usam o reserva genérico até o GLB carregar, mantendo rig, animações e retratos. Se um GLB de ambiente falhar, a arena continua com as construções procedurais, props e piso.
- **Arenas**, efeitos, HUD, sons e textos foram criados do zero para este projeto: os oito cenários são montados por código em `arenas.js` e nos arquivos `arena-*.js`.

### Ajustando os modelos

A altura de cada Pokémon fica em `HEIGHTS` (em `src/game/config.js`), em unidades do jogo: pequenos 1–2, médios 2,5–3,5 e grandes 4–5. O `height` de `MODEL_DEFS` é só o tamanho em que o esqueleto é animado.

O comportamento de cada modelo fica em `MODEL_DEFS` (em `src/game/glbModels.js`):

- `height`: altura final em unidades do jogo (pés em `y = 0`, olhando para `+Z`).
- `rot`: correção de orientação do arquivo original (aplicada antes de medir e centralizar).
- `yaw`: giro final em torno do eixo Y.
- `lift`: eleva o modelo do chão, se necessário.
- `body`: arquétipo de corpo — `'biped'` (padrão: fica em pé, ataca com braços e pernas) ou `'quadruped'` (anda sobre as quatro patas). Pode ser declarado aqui ou em `rig.body`; o valor resolvido fica em `rig.body`. Quadrúpedes usam `quadPoses.js`; bípedes usam `boneAnim.js`.
- `pose`: lista `[osso, graus]` girada em torno do eixo Z do modelo (asas do Noctowl e do Skarmory). Braços comuns não precisam: a pose neutra vem de `arms` em `styles.js`.
- `rig`: mapa dos ossos usados pela animação procedural: `spine` (um osso ou lista), `hips`, `head`, `neck`, `jaw`, `armL/armR`, `foreL/foreR`, `handL/handR`, `thighL/thighR`, `shinL/shinR`, `footL/footR`, `tails` (lista ordenada da base para a ponta), `ears` e `feelers` (listas). Em bípedes, `arm*` são braços e `thigh*` pernas; em quadrúpedes, `arm*/fore*/hand*` são as patas dianteiras e `thigh*/shin*/foot*` as traseiras. Ossos listados como `null`/ausentes apenas desligam aquele membro; nomes que não existem no GLB geram aviso no console (`missing`). Modelos com esqueleto e sem clipes precisam do mapa completo; modelos estáticos (sem esqueleto) ficam sem `rig`; modelos com clipes (como o Bulbasaur, Feraligatr, Scizor, Mismagius e Granbull) podem viver sem ele, e se o tiverem recebem os movimentos como camada aditiva por cima do clipe (só reações, acentos e molas, sem brigar com o `AnimationMixer`).
- `anims`: expressões regulares que associam clipes do GLB aos estados `idle`, `run`, `walk`, `attack`, `cast`, `jumpL`, `jumpS`, `jumpE` e `ko`.

#### Variantes de pulo

Pulos simples e pulos duplos sorteiam variantes com sacola embaralhada (`animVariants.js`): a mesma variante nunca sai duas vezes seguida e todas aparecem antes de qualquer repetição.

- **Pulo simples** (`SINGLE_JUMP_VARIANTS`): `impulso` (braços sobem no impulso, um joelho recolhe) e `felino` (passada de ar com tronco inclinado e pata/perna oposta à frente).
- **Ícones próprios**: um arquivo `public/icones/<nome>.webp` (ou `.png` e `.svg`, com o mesmo nome do `.glb`) substitui o retrato 3D na seleção, na luta e no resultado.
- **Regras do corpo a corpo e duração da luta**: `COMBAT` em `config.js`. **Equilíbrio**: `BALANCE`, com [vida, dano] de cada um, medido em torneios bot contra bot (todos contra todos).
- **Medidor de desempenho**: `F3` mostra quadros por segundo, tempo de processador por quadro, resolução e placa de vídeo.
- **Pulo duplo** (`src/game/air-moves.js`): cada Pokémon tem o seu, com poses-chave e efeitos com hora marcada; a altura e a duração do pulo são iguais para todos. O formato das poses está explicado no topo de `choreo.js`.
- O giro/deslocamento do corpo em torno do centro fica em `airVariantTransform()` (`animVariants.js`) e é aplicado em três lugares: `boneAnim.js` (bípedes procedurais), `quadPoses.js` (quadrúpedes procedurais) e `actor.js` (modelos com clipes, como o Bulbasaur). A física e a duração do pulo não mudam entre variantes.
- Para criar uma variante nova: adicione o nome na lista correspondente em `animVariants.js`, o giro em `airVariantTransform()` (se houver) e a pose nos três lugares (ou nos que o arquétipo usar).

#### Adicionando um novo Pokémon

1. Coloque o GLB em `public/models/<id>.glb`, registre o personagem em `src/game/config.js` (`CHARACTERS` e `CHARACTER_ORDER`) e crie a entrada em `MODEL_DEFS` (`glbModels.js`).
2. Preencha `height`, `rot`, `yaw`, `lift` e `body` (`'biped'` ou `'quadruped'`). O padrão de `body` é `'biped'`.
3. **Com clipes**: informe `anims` (regex por estado; o Bulbasaur é o exemplo quadrúpede) e, se quiser a camada aditiva, o `rig`. **Sem clipes, com esqueleto**: informe o mapa `rig` completo (veja acima) e a lista `pose` se os braços vierem abertos. **Sem esqueleto**: deixe `anims: {}` e não declare `rig`; o corpo inteiro passa a ser animado como bloco rígido.
4. O arquétipo escolhe a coreografia automaticamente: `boneAnim.js` para bípedes e `quadPoses.js` para quadrúpedes (postura de luta, respiração, galope/passada lateral/recuo, guarda, guarda quebrada, arremesso, dash, combo de três golpes com giro no finalizador, habilidades, atordoamento, pulo, pulo duplo e K.O.). Se o GLB faltar, o fallback procedural de `models.js` continua funcionando, e os modelos procedurais de `characters.js` podem usar o mesmo sistema.
5. Ossos secundários extras (caudas, orelhas, gavinhas) listados em `tails`, `ears` ou `feelers` ganham molas amortecidas automaticamente em `buildBoneRig()`; o `neck` distribui o movimento da cabeçada e o `jaw` abre a boca nos esforços.

---

## Limitações conhecidas

- O jogo foi pensado para **desktop** (teclado + mouse com pointer lock); em telas estreitas/retrato aparece um aviso para girar o dispositivo, mas não há controles de toque.
- Pular/rolar a página ou trocar de aba durante a luta pausa a batalha automaticamente.
- Os retratos 3D são gerados em tempo de execução com um renderer temporário; em GPUs muito antigas o carregamento inicial pode demorar alguns segundos.
- Ursaring, Croagunk, Elekid, Skarmory, Magmortar e Salamence vieram sem esqueleto; `auto-rig.js` cria os ossos no carregamento.
- O online é só entre dois jogadores e depende da rede de cada um: em redes muito fechadas (empresa, algumas operadoras móveis) a ligação pode não completar. O elenco tem 23 lutadores (os dois lados podem inclusive escolher o mesmo).
