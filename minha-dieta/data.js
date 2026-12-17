/* Plano padrão — transcrito do PDF "Plano alimentar flexível" (17/12/2026).
   Tudo aqui é editável dentro do app; este arquivo só é usado na primeira
   abertura e no botão "Restaurar plano original". */
(function () {
  const I = (name, qty, unit, extra) => Object.assign({ name, qty, unit }, extra || {});
  const ALL = ['treinoA', 'treinoB', 'descanso'];

  window.DEFAULT_PLAN = {
    settings: {
      profile: '19 anos · 61–62 kg · 1,69 m · musculação 4x por semana',
      metaKcal: 2900,
      metaProt: 125,
      gainMin: 150,
      gainMax: 300,
      lastBump: null,
      // índice 0 = domingo … 6 = sábado
      weekdayMap: ['descanso', 'treinoA', 'treinoA', 'descanso', 'treinoB', 'treinoB', 'descanso']
    },
    dayTypes: [
      { id: 'treinoA', name: 'Treino · seg/ter', training: '09:30' },
      { id: 'treinoB', name: 'Treino · qui/sex', training: '06:30' },
      { id: 'descanso', name: 'Descanso', training: '' }
    ],
    meals: [
      {
        id: 'pre',
        name: 'Pré-treino',
        target: 0,
        days: ['treinoB'],
        times: { treinoB: '06:20' },
        note: 'Se tolerar, coma a banana do café antes do treino. Ela já está contada no café: não conte duas vezes.',
        options: [
          { id: 'pre-banana', name: 'Banana do café (antecipada)', kcalMin: 0, kcalMax: 0, prot: null, items: [], note: 'Já contada no café da manhã.' }
        ]
      },
      {
        id: 'cafe',
        name: 'Café da manhã',
        target: 500,
        days: ALL,
        times: { treinoA: '08:45', treinoB: '08:00' },
        note: 'Seg/ter: funciona como pré-treino.',
        options: [
          { id: 'cafe-tapioca', name: 'Tapioca recheada', kcalMin: 430, kcalMax: 510, prot: null, note: '',
            items: [I('Goma de tapioca hidratada', 70, 'g'), I('Ovo', 2, 'un'), I('Frango desfiado', 30, 'g'), I('Requeijão', 20, 'g'), I('Banana', 1, 'un')] },
          { id: 'cafe-pao', name: 'Pão com ovos', kcalMin: 480, kcalMax: 560, prot: null, note: 'Ovos mexidos.',
            items: [I('Pão francês', 2, 'un'), I('Ovo', 2, 'un'), I('Banana', 1, 'un')] },
          { id: 'cafe-cuscuz', name: 'Cuscuz com ovos', kcalMin: 480, kcalMax: 550, prot: null, note: '',
            items: [I('Cuscuz (flocão) preparado', 150, 'g'), I('Ovo', 2, 'un'), I('Leite integral', 200, 'ml'), I('Banana', 1, 'un')] }
        ]
      },
      {
        id: 'lanche-manha',
        name: 'Lanche da manhã / pós-treino',
        target: 100,
        days: ALL,
        times: { treinoA: '11:00', treinoB: '10:30' },
        note: 'Mantenha leve para preservar o apetite no almoço.',
        options: [
          { id: 'lm-banana', name: 'Banana', kcalMin: 70, kcalMax: 110, prot: null, note: 'Média ou grande.', items: [I('Banana', 1, 'un')] },
          { id: 'lm-leite', name: 'Leite', kcalMin: 100, kcalMax: 115, prot: null, note: '', items: [I('Leite integral', 170, 'ml')] },
          { id: 'lm-ovo', name: 'Ovo com fruta', kcalMin: 105, kcalMax: 125, prot: null, note: 'Ovo cozido.', items: [I('Ovo', 1, 'un'), I('Banana', 0.5, 'un')] }
        ]
      },
      {
        id: 'almoco',
        name: 'Almoço livre',
        target: 500,
        days: ALL,
        times: { treinoA: '12:30', treinoB: '12:30' },
        note: 'Arroz e feijão como base + proteína e o que tiver em casa. Não precisa pesar.',
        options: [
          { id: 'almoco-livre', name: 'Almoço de casa', kcalMin: 500, kcalMax: 500, prot: null, note: '',
            items: [I('Arroz', null, ''), I('Feijão', null, ''), I('Proteína do almoço (frango/carne/ovo)', null, ''), I('Verduras e legumes', null, '')] }
        ]
      },
      {
        id: 'tarde',
        name: 'Lanche da tarde',
        target: 650,
        days: ALL,
        times: { treinoA: '15:00', treinoB: '15:00' },
        note: 'A vitamina facilita bater a energia do dia.',
        options: [
          { id: 'tarde-vitamina', name: 'Vitamina de banana', kcalMin: 620, kcalMax: 700, prot: null, note: 'Sem o leite em pó, o total cai cerca de 125 kcal.',
            items: [I('Leite integral', 300, 'ml'), I('Banana', 2, 'un'), I('Aveia', 50, 'g'), I('Leite em pó integral', 25, 'g', { optional: true, kcal: 125 })] },
          { id: 'tarde-vit-pao', name: 'Vitamina com pão', kcalMin: 590, kcalMax: 690, prot: null, note: '',
            items: [I('Leite integral', 300, 'ml'), I('Banana', 2, 'un'), I('Aveia', 40, 'g'), I('Pão francês', 1, 'un')] },
          { id: 'tarde-panqueca', name: 'Panqueca de banana', kcalMin: 620, kcalMax: 700, prot: null, note: 'Amasse as bananas, misture com ovos e aveia e prepare na frigideira. Leite para acompanhar.',
            items: [I('Banana', 2, 'un'), I('Ovo', 2, 'un'), I('Aveia', 50, 'g'), I('Leite integral', 250, 'ml')] }
        ]
      },
      {
        id: 'apos',
        name: 'Após o trabalho',
        target: 500,
        days: ALL,
        times: { treinoA: '18:15', treinoB: '18:15' },
        note: 'Divida em duas porções se necessário.',
        options: [
          { id: 'apos-pao', name: 'Pão com ovo', kcalMin: 470, kcalMax: 530, prot: null, note: '',
            items: [I('Pão francês', 2, 'un'), I('Ovo', 2, 'un'), I('Requeijão', 20, 'g')] },
          { id: 'apos-sanduiche', name: 'Sanduíche de frango', kcalMin: 470, kcalMax: 530, prot: null, note: '',
            items: [I('Pão francês', 2, 'un'), I('Frango desfiado', 100, 'g'), I('Requeijão', 15, 'g'), I('Tomate', null, '')] },
          { id: 'apos-tapioca', name: 'Tapioca com queijo', kcalMin: 460, kcalMax: 540, prot: null, note: '',
            items: [I('Goma de tapioca hidratada', 100, 'g'), I('Ovo', 2, 'un'), I('Queijo', 30, 'g'), I('Óleo ou azeite', 1, 'col. chá')] }
        ]
      },
      {
        id: 'ceia',
        name: 'Ceia',
        target: 650,
        days: ALL,
        times: { treinoA: '21:00', treinoB: '21:00' },
        note: 'Não precisa ser um jantar tradicional. Se ficar pesada, passe parte para outro horário.',
        options: [
          { id: 'ceia-hamburguer', name: 'Hambúrguer caseiro', kcalMin: 600, kcalMax: 750, prot: null, note: 'Prepare e congele em porções. Cozinhe completamente antes de comer.',
            items: [I('Pão francês', 1, 'un'), I('Carne moída (crua)', 120, 'g'), I('Ovo', 1, 'un'), I('Queijo', 30, 'g'), I('Maionese', 10, 'g', { optional: true, kcal: 70 }), I('Alface', null, ''), I('Tomate', null, ''), I('Leite integral', 150, 'ml')] },
          { id: 'ceia-natural', name: 'Sanduíche natural', kcalMin: 580, kcalMax: 660, prot: null, note: 'Pode usar pão de forma equivalente.',
            items: [I('Pão francês', 2, 'un'), I('Frango desfiado', 100, 'g'), I('Requeijão', 30, 'g'), I('Alface', null, ''), I('Tomate', null, ''), I('Leite integral', 150, 'ml')] },
          { id: 'ceia-omelete', name: 'Pão com omelete', kcalMin: 620, kcalMax: 690, prot: null, note: '',
            items: [I('Pão francês', 2, 'un'), I('Ovo', 2, 'un'), I('Queijo', 30, 'g'), I('Leite integral', 200, 'ml')] }
        ]
      }
    ]
  };
})();
