declare const cron: any, correo: any;

// @atlas avisos.lleno: mensaje que recibe quien no alcanzó lugar
export const textoLleno = 'Los 12 lugares ya están tomados. Quedaste en la lista de espera.';

// @atlas avisos.enviar: manda un mensaje a un socio
export function enviar(socio: string, texto: string) {
  correo.enviar(socio, texto);
}

// @atlas! avisos.recordatorio: sale a las 20:00, antes nadie lo leía
cron.schedule('0 20 * * *', () => enviar('todos', 'Mañana tienes clase'));
