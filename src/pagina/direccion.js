// @atlas página.dirección: la dirección guarda lo que se está viendo, y de ella sale todo lo que cambia
// @atlas: `marca` o `area` es lo elegido, en las dos pestañas; `mira`, lo que se mira partiendo de ello

const CLAVES = ['ver', 'tarea', 'buscar', 'lista', 'area', 'marca', 'mira'];

let vista = leerDireccion();

function leerDireccion() {
  const partes = new URLSearchParams(location.hash.slice(1));
  const leer = (clave) => (partes.get(clave) ?? '').normalize('NFC');
  const leida = Object.fromEntries(CLAVES.map((clave) => [clave, leer(clave)]));
  // Lo que encuentra lo escrito: lo usan el mapa, el ejemplo de «Conexiones» y el panel.
  leida.busqueda = buscar(leida.buscar, [...areas, ...marcas], tareas);
  // Lo que no es «Conexiones» es el mapa, y en el mapa solo se abre.
  return leida.ver === 'conexiones' ? leida : { ...leida, ver: '', mira: '' };
}

/** La dirección de una vista. Si no dice en qué pestaña, es la que ya está abierta. */
function direccion(destino) {
  const completo = { ver: vista.ver, ...destino };
  const llenas = CLAVES.filter((clave) => completo[clave]);
  // Una dirección vacía llevaría la página arriba del todo.
  return `#${String(new URLSearchParams(llenas.map((clave) => [clave, completo[clave]]))) || 'todo'}`;
}

/** Por dónde se llegó a algo del mapa: la tarea, la búsqueda o la lista que se está mirando. */
const contextoDe = ({ tarea, buscar, lista }) => ({ ver: '', tarea, buscar, lista });

/** A dónde se vuelve: de lo que se mira, a su punto de partida; de él, al mapa; de ahí, a donde se estaba. */
function vistaDeAtras(actual) {
  if (actual.mira || (actual.ver && actual.buscar)) return { ...actual, mira: '', buscar: '' };
  if (actual.ver) return { ...actual, ver: '' };
  return actual.area || actual.marca ? contextoDe(actual) : { ver: '' };
}

const estaElegida = ({ clase, nombre }) => vista[clase] === nombre;

/** Lo que está elegido, que es lo mismo en las dos pestañas. */
const loElegido = () => [...marcas, ...areas].find(estaElegida);
