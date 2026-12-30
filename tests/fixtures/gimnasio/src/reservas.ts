import { ajustes } from './ajustes';
import { enviar, textoLleno } from './avisos';

export interface Clase { hora: number; socios: string[]; espera: string[] }

// @atlas reservas.reservar: aparta un lugar o pasa a la persona a la lista de espera
// @atlas!: nadie reserva dos clases a la misma hora
export function reservar(socio: string, clase: Clase, otras: Clase[]) {
  if (otras.some((c) => c.hora === clase.hora && c.socios.includes(socio))) return 'choca con otra clase';
  if (clase.socios.length >= ajustes.cupo) return pasarAEspera(socio, clase);
  clase.socios.push(socio);
  return 'reservada';
}

function pasarAEspera(socio: string, clase: Clase) {
  clase.espera.push(socio);
  enviar(socio, textoLleno);
  return 'en espera';
}

// @atlas? reservas.espera: supuse que entra quien lleva más tiempo esperando
export function siguienteEnEspera(clase: Clase) {
  return clase.espera.shift();
}

export function cancelar(socio: string, clase: Clase, ahora: number) {
  if (clase.hora - ahora < ajustes.horasParaCancelar) return 'ya es tarde';
  clase.socios = clase.socios.filter((s) => s !== socio);
  const entra = siguienteEnEspera(clase);
  if (entra) clase.socios.push(entra);
  return 'cancelada';
}
