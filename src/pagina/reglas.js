// @atlas página.reglas: cómo se busca, se resume y se reparte cada cosa en la página
// @atlas: no dibuja nada; tests/reglas.test.mjs lo prueba con Node

const PALABRAS_VACIAS = new Set(T.palabrasVacias.split(' '));

// Lo que cabe en una fila sin cortarse, y lo que ocupa de eso «y 12 más».
const LARGO_DE_UNA_FILA = 60;
const LARGO_DE_Y_MAS = 10;

// ── Buscar ──

/**
 * Lo que mejor coincide con lo escrito: lo que tiene más de sus palabras y, entre iguales, primero lo que las
 * lleva en el título. A una tarea le basta con más de la mitad: una frase suele decir también sobre qué.
 */
function buscar(escrito, lugares, tareas) {
  const palabras = palabrasDe(escrito);
  const aciertos = (texto) => palabras.filter((palabra) => palabra.test(texto)).length;
  const cuantas = ({ buscable }) => aciertos(buscable);
  const enTitulo = ({ titulo }) => aciertos(normalizar(titulo));
  const maximo = (cosas) => Math.max(1, ...cosas.map(cuantas));
  const con = (minimo, cosas) => cosas.filter((cosa) => cuantas(cosa) >= minimo)
    .sort((una, otra) => cuantas(otra) - cuantas(una) || enTitulo(otra) - enTitulo(una));
  const mejor = maximo(lugares);
  const mayoria = Math.floor(palabras.length / 2) + 1;
  return {
    aciertos,
    // Lo que se queda cerca también sale, detrás.
    halladas: con(Math.ceil(mejor * 0.6), lugares),
    relacionadas: con(Math.max(maximo(tareas), Math.min(mejor, mayoria)), tareas),
  };
}

/** Los patrones que hay que buscar, sin palabras vacías y sin el plural: «quiero los cupos» da / cupo/. */
function palabrasDe(escrito) {
  return escrito.split(/[\s'’]+/).map(normalizar)
    .filter((palabra) => palabra.trim() && !PALABRAS_VACIAS.has(palabra.trim()))
    .map((palabra) => T.raiz(palabra))
    // Basta con el principio de una palabra, salvo si es corta: «pan» no es «pantalla» ni «3» es «30».
    .map((palabra) => new RegExp(palabra.trim().length > 3 ? palabra : `${palabra}(?:e?s)?(?: |$)`, 'u'));
}

/** Sin tildes, sin signos y con un espacio delante de cada palabra: así «hora» no aparece en «ahora». */
function normalizar(texto) {
  const letras = texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return ` ${letras.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`;
}

/** «maxPorSemana» → «max por semana»; «exportarPDF» → «exportar PDF». */
function separarPalabras(nombre) {
  return nombre.replace(/(\p{Ll})(\p{Lu})(?=(\p{Ll}?))/gu,
    (_, antes, mayuscula, minuscula) => `${antes} ${minuscula ? mayuscula.toLowerCase() : mayuscula}`);
}

// ── Decir algo en poco sitio ──

/** De una frase larga, lo primero que dice: hasta donde hace una pausa. Entera se lee en el panel. */
function fraseCorta(frase) {
  if (frase.length <= LARGO_DE_UNA_FILA) return frase;
  const hastaLaPausa = new RegExp(`^.{12,${LARGO_DE_UNA_FILA}}(?=[;:.]\\s|\\s\\()`, 'u');
  return hastaLaPausa.exec(frase)?.[0] ?? frase;
}

/** Los primeros de una lista y cuántos quedan: «a, b y 3 más», sin que el número caiga solo a otra línea. */
function losPrimeros(textos, cuantos) {
  const quedan = textos.length - cuantos;
  return textos.slice(0, cuantos).join(', ') + (quedan > 0 ? ` ${T.yMas(quedan).replaceAll(' ', '\u00a0')}` : '');
}

/** Los nombres que caben en una fila, y al menos uno. Si solo queda uno fuera, no se esconde. */
function enumerar(nombres) {
  const largoDe = (cuantos) => nombres.slice(0, cuantos).join(', ').length;
  let caben = 1;
  while (caben < nombres.length && largoDe(caben + 1) <= LARGO_DE_UNA_FILA - LARGO_DE_Y_MAS) caben += 1;
  return losPrimeros(nombres, nombres.length === caben + 1 ? nombres.length : caben);
}

/** «a, b y c». Con más de ocho, los primeros y cuántos quedan. */
function juntar(nombres) {
  if (nombres.length > 8) return losPrimeros(nombres, 6);
  if (nombres.length < 2) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} ${T.y(nombres.at(-1))} ${nombres.at(-1)}`;
}

/** «revisar reservas.cupo y datos/salas.json» no añade nada: esos lugares ya salen, en orden, debajo. */
function soloEnumera(frase, lugares) {
  const sinLugares = lugares.reduce((resto, { marca, ruta }) => resto.replace(marca ?? ruta, ''), frase);
  return !/\p{L}/u.test(sinLugares.replace(T.soloEnumera, ' '));
}

/** «1 lugar», «3 lugares». */
const contar = (cuantos, [uno, varios]) => `${cuantos} ${cuantos === 1 ? uno : varios}`;

// ── Nombres ──

const comoTitulo = (nombre) => conMayuscula(separarPalabras(nombre.replace(/[-_.]/g, ' ')));

/** Pone la mayúscula si empieza por una palabra corriente: «src/pagos» y «cupoMaximo» siguen igual. */
function conMayuscula(texto) {
  return texto.replace(/^\p{Ll}(?=\p{Ll}*(?:[\s,;:]|$))/u, (letra) => letra.toUpperCase());
}

/** El código sin marca, por su nombre; si es un trozo entero, como `$('x').focus()`, por su sitio. */
function comoSeLlama({ elemento, donde }) {
  return elemento && !/[('"`[]|^default$/.test(elemento) ? elemento : donde;
}

// ── Repartir el mapa ──

/** Un grupo que no cabe en la pantalla se parte en varios parecidos, y los que siguen lo dicen. */
function partirSiEsLargo(grupo, caben) {
  const { cosas } = grupo;
  const partes = Math.max(1, Math.ceil(cosas.length / caben));
  const largo = Math.ceil(cosas.length / partes);
  return Array.from({ length: partes }, (_, i) => (
    { ...grupo, sigue: i > 0, cosas: cosas.slice(i * largo, (i + 1) * largo) }));
}

/** Qué grupos van en cada columna: en orden, en las que caben y con la más alta lo más baja posible. */
function repartir(grupos, caben) {
  // El título ocupa como una fila.
  const altoDe = ({ cosas }) => cosas.length + 1;
  for (let tope = Math.max(0, ...grupos.map(altoDe)); ; tope += 1) {
    const columnas = [];
    let llena = Infinity;
    for (const grupo of grupos) {
      if (llena + altoDe(grupo) > tope) {
        columnas.push([]);
        llena = 0;
      }
      columnas.at(-1).push(grupo);
      llena += altoDe(grupo);
    }
    if (columnas.length <= caben) return columnas;
  }
}
