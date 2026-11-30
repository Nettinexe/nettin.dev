/**
 * ÚLTIMOS VÍDEOS — FALLBACK ESTÁTICO.
 *
 * A seção é alimentada automaticamente por /api/instagram-feed (Instagram →
 * API oficial da Meta → função serverless → cache). Esta lista só é usada
 * quando a API não responde E não existe nenhum cache — por exemplo, antes
 * de o token ser configurado ou ao abrir o site localmente sem a Netlify.
 * Mantenha aqui CINCO vídeos reais: é o que o visitante vê no pior caso.
 * Reels copiados do Instagram em 30/11/2026. Item sem imagem e sem link
 * não é exibido.
 *
 * ---------------------------------------------------------------------------
 * COMO CONFIGURAR
 * ---------------------------------------------------------------------------
 * A lista tem SEMPRE cinco itens, em ordem cronológica (mais recente
 * primeiro). Eles aparecem lado a lado, da esquerda para a direita:
 *
 *   [0]  vídeo mais recente      ->  card 1 (esquerda)
 *   [1]  segundo mais recente    ->  card 2
 *   [2]  terceiro                ->  card 3
 *   [3]  quarto                  ->  card 4
 *   [4]  quinto                  ->  card 5 (direita)
 *
 * Nenhum card tem tratamento especial: para trocar a ordem, basta
 * reordenar os objetos aqui — o script cuida do resto.
 *
 * ---------------------------------------------------------------------------
 * CAMPOS
 * ---------------------------------------------------------------------------
 * thumbnail  Caminho da imagem. Use WebP e salve em assets/videos/.
 *            Enquanto o arquivo não existir, deixe como está: o card é
 *            renderizado sem imagem, sem quebrar o layout.
 *
 * url        Link do vídeo na plataforma original (Instagram, YouTube,
 *            TikTok…). ENQUANTO ESTIVER VAZIO o card aparece, mas NÃO é
 *            clicável — não é gerado href="#" nem link morto. Assim que
 *            você colar o link real, ele vira link automaticamente.
 *
 * title      OPCIONAL. Só preencha se for o título real do vídeo. Vazio =
 *            nenhum texto é exibido sobre a thumbnail (nada de placeholder).
 *
 * width      Dimensões REAIS do arquivo de thumbnail, em pixels. Servem para
 * height     o navegador reservar o espaço certo antes da imagem carregar
 *            (evita o layout "pular"). O padrão 1080×1920 é o de um vídeo
 *            vertical 9:16 — ajuste se a sua thumbnail tiver outra proporção.
 *            No desktop o card é 9:16 e a imagem preenche o card com
 *            object-fit: cover (sem distorcer) — prepare as thumbnails em
 *            9:16 para não haver recorte.
 */
window.BRASIL_JUMBOS_LATEST_VIDEOS = [
  {
    /* 1 */
    thumbnail: "assets/videos/video-01.webp",
    url: "https://www.instagram.com/reel/DgYOELCTMYn/",
    title: "Chegou a época dos tucunarés!! 😳",
    width: 394,
    height: 699,
  },
  {
    /* 2 */
    thumbnail: "assets/videos/video-02.webp",
    url: "https://www.instagram.com/reel/DgX8oDyhQva/",
    title: "Pense bem antes de se aproximar desse Peixe!! 😳",
    width: 394,
    height: 699,
  },
  {
    /* 3 */
    thumbnail: "assets/videos/video-03.webp",
    url: "https://www.instagram.com/reel/DgVnh6oTw0v/",
    title: "Moreia faminta ataca Baiacu de forma impressionante!! 😳",
    width: 394,
    height: 699,
  },
  {
    /* 4 */
    thumbnail: "assets/videos/video-04.webp",
    url: "https://www.instagram.com/reel/DgS3A-9h46G/",
    title: "O que está acontecendo nesse aquário assusta muita gente! 😳",
    width: 394,
    height: 699,
  },
  {
    /* 5 */
    thumbnail: "assets/videos/video-05.webp",
    url: "https://www.instagram.com/reel/DgSwacQB3Mg/",
    title: "Idosa fica cercada de enguias elétricas? 😳😨",
    width: 394,
    height: 699,
  },
];
