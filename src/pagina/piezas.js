// @atlas página.piezas: lo que usan varias partes para dibujar: enlaces, signos, colores y botones de copiar
// @atlas: los textos entran siempre como texto, nunca como HTML: pueden venir de cualquier proyecto

// Lo que se escribe aquí lo dicen en voz alta los lectores de pantalla.
const dicho = document.getElementById('dicho');
// Los colores que hay en estilos.css y el que le toca a cada tema.
const TONOS = 8;
const tonos = repartirTonos(areas.map(({ nombre }) => nombre));

// ── Crear elementos ──

/** Crea un elemento: `p.tenue` es un <p class="tenue">. Con append, un texto nunca se lee como HTML. */
function crear(tipo, ...hijos) {
  const [etiqueta, ...clases] = tipo.split('.');
  const elemento = document.createElement(etiqueta);
  elemento.className = clases.join(' ');
  elemento.append(...hijos.filter(Boolean));
  return elemento;
}

/** Un enlace a otra vista. Con `actual`, dice que es la que se está viendo, también en voz alta. */
function crearEnlace(clase, destino, ...hijos) {
  const enlace = crear(`a.${clase}`, ...hijos);
  enlace.href = direccion(destino);
  if (destino.actual) enlace.setAttribute('aria-current', 'true');
  return enlace;
}

/** Un enlace que, si lo suyo ya se está viendo, lo cierra. */
function crearInterruptor(clase, destino, ...hijos) {
  const yaSeVe = direccion(destino) === direccion(vista);
  return crearEnlace(clase, yaSeVe ? { ...vistaDeAtras(vista), actual: true } : destino, ...hijos);
}

// ── Signos, números y colores ──

function dibujarIcono(nombre) {
  const { content } = document.getElementById('iconos');
  return content.querySelector(`[data-icono="${nombre}"]`).cloneNode(true);
}

/** Cuántos lugares, en corto, y lo mismo entero para el ratón. */
function dibujarCuantos(enCifras, entero) {
  const cuantos = crear('span.cuantos', enCifras);
  cuantos.title = entero;
  return cuantos;
}

/** La inicial de un tema, en su color. */
function dibujarSello(area) {
  const sello = crear(`span.sello.${tonoDe(area)}`, [...comoTitulo(area)][0]);
  sello.setAttribute('aria-hidden', 'true');
  return sello;
}

const tonoDe = (area) => `tono${tonos.get(area)}`;

/** El color sale del nombre, para que apenas cambie al añadir temas. Si ya está usado, vale el siguiente. */
function repartirTonos(nombres) {
  const usos = Array(TONOS).fill(0);
  return new Map(nombres.sort().map((nombre) => {
    const primero = [...nombre].reduce((suma, letra) => (suma * 31 + letra.codePointAt(0)) % 9973, 7);
    const enOrden = usos.map((_, i) => (primero + i) % TONOS);
    const tono = enOrden.find((uno) => usos[uno] === Math.min(...usos));
    usos[tono] += 1;
    return [nombre, tono];
  }));
}

/**
 * El signo de cada lista en la que sale algo, con su nombre para el ratón y los lectores de pantalla. Casi
 * todos los temas tienen alguna decisión dentro: su candado solo sale si se decidió algo sobre él entero.
 */
function senalesDe(cosa, dentro = [cosa]) {
  const saleEn = (clave) => (clave === 'decisiones' ? [cosa] : dentro).some((una) => estaEn(clave, una));
  return Object.keys(LISTAS).filter(saleEn).map((clave) => {
    const delTema = clave === 'decisiones' && cosa.clase === 'area';
    const rotulo = delTema ? T.mapa.temaDecidido : LISTAS[clave].titulo;
    // El primer carácter no se ve: pega el signo a la última palabra, para que no caiga solo.
    const senal = crear('span.senal', '\u2060', dibujarIcono(clave), crear('span.oculto', ` (${rotulo}) `));
    senal.title = rotulo;
    return senal;
  });
}

// ── Copiar ──

/** Un botón y, escondido a su lado, el texto que copia: si el navegador no deja, queda seleccionado. */
function dibujarBotonDeCopiar(texto, rotulo, alCopiar) {
  const escondido = crear('pre.oculto', texto);
  escondido.setAttribute('aria-hidden', 'true');
  const etiqueta = crear('span', rotulo);
  const boton = crear('button.boton', dibujarIcono('copiar'), etiqueta);
  boton.type = 'button';
  boton.addEventListener('click', async () => {
    etiqueta.textContent = await copiar(escondido) ? alCopiar : T.panel.copialoTu;
    dicho.textContent = etiqueta.textContent;
  });
  return [boton, escondido];
}

async function copiar(elemento) {
  try {
    await navigator.clipboard.writeText(elemento.textContent);
    return true;
  } catch {
    getSelection().selectAllChildren(elemento);
    return document.execCommand('copy');
  }
}
