import { cancelar, reservar } from './reservas';

declare const app: any;

// @atlas reservas.entrada: recibe la reserva que llega desde la pantalla
app.post('/api/reservas', (pedido: any, respuesta: any) => respuesta.send(reservar(pedido.socio, pedido.clase, pedido.otras)));

app.post('/api/cancelar', (pedido: any, respuesta: any) => respuesta.send(cancelar(pedido.socio, pedido.clase, Date.now())));
