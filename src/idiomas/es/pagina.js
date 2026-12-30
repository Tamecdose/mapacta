// @atlas textos.página: lo que lee la persona en MAPACTA.html, en español, menos los avisos, que están en textos.ia
// @atlas: cada idioma tiene los mismos textos, con los mismos nombres; lo comprueba tests/idiomas.test.mjs

export const T = {
  idioma: 'es',
  // Va al principio de MAPACTA.md y de MAPACTA.html: así sabe Mapacta que son suyos.
  firma: 'Generado por Mapacta',
  // En las marcas: las que no nombran un lugar y las que unen una lista, como «reservas, avisos y pagos».
  palabras: { proyecto: 'proyecto', tarea: 'tarea', zona: 'zona', y: 'y|e' },

  // ── Piezas de una frase ──

  cita: (texto) => `«${texto.replaceAll('«', '“').replaceAll('»', '”')}»`,
  // «Elegir e Índice».
  y: (siguiente) => (/^«?h?[ií](?![aeou])/i.test(siguiente) ? 'e' : 'y'),
  yMas: (cuantos) => `y ${cuantos} más`,
  // Uno y varios.
  lugares: ['lugar', 'lugares'],
  lugaresMas: ['lugar más', 'lugares más'],
  archivos: ['archivo', 'archivos'],
  trozosFuera: ['trozo de código fuera del mapa', 'trozos de código fuera del mapa'],
  // A la izquierda, como lo guarda el índice.
  tipos: {
    archivo: 'archivo', carpeta: 'carpeta', proyecto: 'proyecto', línea: 'línea', función: 'función',
    clase: 'clase', método: 'método', componente: 'componente', constante: 'constante', ajuste: 'ajuste',
    tipo: 'tipo', ruta: 'ruta', evento: 'evento', llamada: 'llamada', 'tarea programada': 'tarea programada',
  },

  // ── El armazón de la página ──

  pagina: {
    pestanas: 'Pestañas',
    mapa: 'Mapa',
    conexiones: 'Conexiones',
    listas: 'Listas',
    detalle: 'Detalle',
    buscar: 'Buscar',
    tecla: 'Pulsa / para escribir aquí',
    tareas: 'Tareas:',
    tareasFrecuentes: 'Tareas frecuentes',
    vacia: 'Todavía no hay nada en el mapa.',
    navegadorAntiguo: 'Este navegador es demasiado antiguo para dibujar el mapa. Lo mismo, en texto, está en '
      + 'MAPACTA.md.',
    sinJavascript: 'Esta página necesita JavaScript. Lo mismo, en texto, está en MAPACTA.md.',
  },

  // ── Buscar ──

  // Las lleva cualquier pregunta y no dicen de qué trata: «qué decidí sobre los menores» busca «menores».
  palabrasVacias: 'a al cada como con cual cuando cuanta cuantas cuanto cuantos de decidi decidimos del donde el en '
    + 'es esta este hace hacer hay la las lo los me mi mis no o para pasa por puede pueden puedo que quiero se si '
    + 'sobre su sus tener tiene un una y',
  // Lo que comparten «cupo» y «cupos».
  raiz: (palabra) => palabra.replace(/(\p{L}{3})e?s$/u, '$1'),
  // Lo que queda de «revisar reservas.cupo y datos/salas.json» al quitarle los lugares.
  soloEnumera: /^revisar\b|\s[ye]\s/giu,

  // ── La pestaña «Mapa» ──

  mapa: {
    titulo: (proyecto) => `Mapa de ${proyecto}`,
    pregunta: '¿Qué quieres hacer? Escríbelo con tus palabras',
    todoElProyecto: 'Todo el proyecto',
    // Son nombres en la dirección de la página: ninguna marca puede llamarse así, porque llevan espacios.
    sinTema: 'sin tema',
    fuera: 'código fuera del mapa',
    loDemas: 'lo demás',
    sigue: (titulo) => `${titulo} (sigue)`,
    tipoEn: (tipo, archivo) => `${tipo} en ${archivo}`,
    temaDecidido: 'Decidiste algo sobre todo este tema',
    seNotaAqui: (titulo) => ` (si cambias «${titulo}», puede notarse aquí)`,
    revisaTambien: ' (revisa también)',
  },

  listas: {
    decisiones: {
      titulo: 'Lo que decidiste',
      ayuda: 'Lo dijiste tú. Tu IA debería preguntarte antes de cambiarlo.',
      vacia: 'Todavía no hay ninguna decisión guardada.',
    },
    dudas: {
      titulo: 'Por confirmar',
      ayuda: 'Lo que supuso tu IA, o lo que pediste y cambia algo que ya habías decidido. Ábrelo para '
        + 'contestarle, o dile cómo lo quieres.',
      vacia: 'No hay nada por confirmar.',
    },
    cambios: {
      titulo: 'Qué cambió',
      ayuda: 'Decisiones que cambiaron o ya no están, y código o datos que cambiaron sin que cambiara su '
        + 'explicación.',
      vacia: 'No hay ningún cambio anotado.',
    },
    avisos: {
      titulo: 'Avisos de Mapacta',
      ayuda: 'Algo que tu IA escribió mal o que Mapacta no pudo leer. Ábrelo para ver qué decirle.',
      vacia: 'No hay ningún aviso.',
    },
  },

  // Lo que dice cada entrada de una lista y qué contestar.
  entradas: {
    dile: (cuando) => `${cuando}, dile a tu IA:`,
    paraArreglarlo: 'Para arreglarlo',
    corrige: (lugar) => `corrige el aviso de ${lugar}`,
    siEstaBien: 'Si está bien',
    siTodoEstaBien: 'Si todo está bien',
    confirmo: (que) => `confirmo ${que}`,
    antes: 'Antes',
    ahora: 'Ahora',
    yaNoEsta: 'ya no está escrita',
  },

  // Qué le pasó a cada lugar de la lista «Qué cambió».
  cambios: {
    decision: 'Cambió una decisión',
    desaparecio: 'Desapareció una decisión',
    codigo: 'Cambió su código',
    archivo: 'Cambió su archivo',
  },

  // ── El panel ──

  panel: {
    inicio: 'Por dónde empezar',
    comoSeUsa: 'Pulsa algo del mapa para ver qué hace, qué decidiste y dónde más se nota si lo cambias.',
    comoSeUsaConTareas: 'Pulsa una tarea para ver qué lugares toca, o algo del mapa para ver qué hace, qué '
      + 'decidiste y dónde más se nota si lo cambias.',
    sinMarcas: 'Pide a tu IA que marque lo importante de tu proyecto y vuelva a generar el mapa.',
    deLaCarpeta: 'Lo que decidiste sobre toda una carpeta',
    deDondeSale: 'Las conexiones salen del código JavaScript y TypeScript: puede faltar alguna.',
    verTodo: (cuantos) => `Ver todo (${cuantos})`,
    enElMapa: 'En el mapa: ',
    resultados: 'Resultados',
    loMejor: 'Primero, lo que mejor coincide.',
    nadaCoincide: (escrito) => (
      `Ningún lugar coincide con «${escrito}». Prueba con otra palabra o pregúntale a tu IA.`),
    tareaRelacionada: 'Tarea relacionada: ',
    noEsta: 'No está en el mapa',
    nadaSeLlama: (nombre) => `Nada se llama «${nombre}». Quizá cambió de nombre: búscalo arriba.`,
    en: 'En ',
    sinExplicar: 'Todavía nadie escribió qué hace.',
    pasosDeTarea: 'Lugares que toca, en orden',
    revisaTambien: 'Revisa también',
    paraPedirla: 'Para pedírsela a tu IA',
    quieroLaTarea: (nombre) => `Quiero hacer la tarea «${nombre}» de MAPACTA.md: `,
    dentro: 'Qué hay dentro',
    vieneDe: 'Viene de ',
    deSuCarpeta: 'Decisión de su carpeta',
    pruebas: 'Pruebas que conviene repetir',
    porQueSale: 'Por qué sale aquí',
    partirDeAqui: 'Partir desde aquí',
    siLoCambias: 'Si lo cambias',
    verConexiones: 'Ver sus conexiones',
    dondeEsta: 'Dónde está',
    explicadoAqui: 'explicado aquí',
    seLlama: 'Para tu IA se llama ',
    linea: (linea) => `, línea ${linea}`,
    cerrar: 'Cerrar',
    volver: 'Volver',
    verEnElMapa: 'Ver en el mapa',
    copiar: 'Copiar',
    copiado: 'Copiado',
    copialoTu: 'Seleccionado: cópialo tú',
  },

  // ── La pestaña «Conexiones» ──

  conexiones: {
    pregunta: '¿Qué quieres cambiar? Escríbelo con tus palabras',
    nada: 'Todavía no hay nada que enseñar.',
    // El título de cada columna; el último vale para todo lo que queda más lejos.
    pasos: ['Puede notarse en', 'Y de ahí, en', 'Y más lejos, en'],
    dependeDe: 'Depende de',
    quieresCambiar: 'Quieres cambiar',
    porEjemplo: 'Por ejemplo',
    volverA: 'Volver a ',
    cuantosDe: (suyos, total) => `${suyos} de ${total}`,
    cuantosDelTema: (suyos, total, tema) => `${suyos} de los ${total} lugares de «${tema}»`,
    por: (lista) => ` por ${lista}`,
    queEsFuera: (titulo) => `Este código usa «${titulo}» y tu IA no lo puso en el mapa. Si cambias «${titulo}», `
      + 'puede notarse aquí.',
    siCambiasRevisa: (titulo) => `Si cambias «${titulo}», revisa`,
    deQueDepende: (titulo) => `«${titulo}» depende de`,
    copiar: 'Copiar para mi IA',
    copiado: 'Copiado: pégalo y termina la frase',
  },

  // Qué pasa si algo cambia, en una frase.
  impacto: {
    seNota: (donde) => `Puede notarse en ${donde}.`,
    siCambias: (titulo, donde) => `Si cambias «${titulo}», puede notarse en ${donde}.`,
    porEjemplo: (titulo, donde) => `Por ejemplo, si cambias «${titulo}», puede notarse en ${donde}.`,
    union: ' y en ',
    unionSiSigue: ', en ',
    // «uno» es si lo de antes es una sola cosa.
    masLejos: (uno, lugares) => ` y, a través de ${uno ? 'él' : 'ellos'}, en ${lugares}`,
    quizaMas: ' Puede haber más: Mapacta no pudo mirarlo todo.',
    noSeSabe: 'Mapacta no sabe dónde más puede notarse: pídele a tu IA que lo busque.',
    soloPruebas: (pero) => `Mapacta solo encontró pruebas donde se note${pero}.`,
    nada: (pero) => `Mapacta no encontró otro lugar del código donde se note${pero}.`,
    sinLeer: (archivos) => `, pero no pudo leer ${archivos}`,
    siEstoCambia: (donde) => `Si esto cambia, puede notarse en ${donde}.`,
    llegaAqui: (desde) => `Si cambia ${desde}, puede notarse aquí.`,
    tambienPor: (lista) => `También llega por ${lista}.`,
    pasaA: (lista) => `De aquí pasa a ${lista}.`,
  },

  // Lo que la persona copia para su IA. La última línea queda a medias, para que ella la termine.
  encargo: {
    quiero: (titulo, sitio) => `Quiero cambiar «${titulo}»: ${sitio}.`,
    quieroElTema: (titulo, sitio) => `Quiero cambiar el tema «${titulo}»: ${sitio}.`,
    queEs: (frase) => `Qué es: ${frase}.`,
    dentro: (lista) => `Dentro tiene: ${lista}.`,
    yaDecidi: (frase) => `Ya decidí esto: ${frase}.`,
    revisa: (lista) => `Revisa también: ${lista}.`,
    seNota: (lista) => `Puede notarse en: ${lista}.`,
    loUsa: (lista) => `Lo usa este código fuera del mapa: ${lista}.`,
    masLejos: (lista) => `Más lejos, puede notarse en: ${lista}.`,
    pruebas: (lista) => `Pruebas que conviene repetir: ${lista}.`,
    revisaTu: 'Revisa tú en el código esos lugares y quién más los usa.',
    noEncontro: 'Mapacta no encontró dónde más se nota: búscalo tú en el código.',
    noSabe: 'Mapacta no sabe dónde más se nota: búscalo tú en el código.',
    final: 'Cuéntame, en pocas palabras y sin tecnicismos, qué voy a notar yo.\n'
      + 'Si algo choca con lo que ya decidí, pregúntame antes de tocarlo.\n'
      + 'Lo que quiero es: ',
  },
};
