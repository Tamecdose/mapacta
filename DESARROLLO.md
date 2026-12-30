<!-- @atlas proyecto: lee las marcas que la IA deja en el código y dibuja con ellas el mapa del proyecto -->
<!-- @atlas!: simple pero robusto -->
<!-- @atlas!: marca y deja rastro, no vigila: cómo marcar y qué hacer después es cosa de la persona y de su IA -->
<!-- @atlas!: lo principal es el orden: el código agrupado, comentado y compacto, sin funciones repetidas, para que se pueda mantener -->
<!-- @atlas textos: todo lo que Mapacta escribe, en una carpeta por idioma (src/idiomas/) -->
<!-- @atlas!: en español y en inglés -->
<!-- @atlas!: un proyecto ya empezado sigue en su idioma -->
<!-- @atlas!: si la persona habla un tercer idioma, los títulos y botones del mapa salen en inglés -->
<!-- @atlas salidas.skill: lo que lee la IA que ayuda a la persona: cuándo usar Mapacta y cómo hablarle (src/SKILL.md, src/ia/) -->
<!-- @atlas!: la gente también tiene que poder usarlo en ChatGPT -->
<!-- @atlas tarea.cambiar-como-se-escribe-una-marca: revisar DESARROLLO.md, src/idiomas/es/regla.md, src/idiomas/en/regla.md, lector.marcas, lector.código y salidas.skill -->
<!-- @atlas tarea.agregar-un-dato-al-mapa: revisar índice.construir, salidas.resumen, página.datos y página.panel -->
<!-- @atlas tarea.cambiar-un-texto: revisar src/idiomas/es/ y src/idiomas/en/ -->
<!-- @atlas tarea.cambiar-la-página: revisar página.armazón, página.estilos, página.mapa, página.conexiones y página.panel -->

# Cómo está hecho Mapacta

## Las marcas

Una marca es un comentario pegado encima del código:

```js
// @atlas reservas.cupo: cuántas personas caben en una clase
// @atlas!: máximo 12, porque la sala no da para más
// @atlas?: supuse que el profesor no cuenta
const CUPO = 12;
```

| Signo | Significa |
|---|---|
| `@atlas` | Esto es lo que hace |
| `@atlas!` | Esto lo decidió la persona. No se cambia sin preguntarle |
| `@atlas?` | Esto lo supuso la IA. Falta que la persona lo confirme |

El nombre lleva un área y un nombre propio, y se escribe una sola vez. En otros lenguajes solo cambia el signo del comentario: `#`, `--`, `/* */` o `<!-- -->`. La regla completa que sigue la IA está en [`src/idiomas/es/regla.md`](src/idiomas/es/regla.md) y, en inglés, en [`src/idiomas/en/regla.md`](src/idiomas/en/regla.md).

## Los archivos

| Archivo | Hace |
|---|---|
| `src/marcas.mjs` | Entiende una línea `@atlas` |
| `src/codigo.mjs` | Recorre el proyecto y dice de qué lugar habla cada marca |
| `src/javascript.mjs` | Reconoce funciones, ajustes y rutas en JavaScript y TypeScript |
| `src/conexiones.mjs` | Dice quién usa a quién en esos dos lenguajes |
| `src/impacto.mjs` | Dice dónde más se nota si algo cambia |
| `src/huella.mjs` | Resume un código en 12 letras y números, para saber si cambió |
| `src/indice.mjs` | Junta todo en el índice |
| `src/avisos.mjs` | Avisa de lo que no cuadra |
| `src/memoria.mjs` | Compara con la vez anterior y anota qué cambió |
| `src/resumen.mjs` | Escribe `MAPACTA.md` |
| `src/pagina.mjs` y `src/pagina/` | Escriben `MAPACTA.html`: cada archivo de la carpeta es una parte de la página |
| `src/guardar.mjs` | Lee el índice de la vez anterior y escribe los archivos de Mapacta |
| `src/textos.mjs` | Elige el idioma, limpia lo que Mapacta muestra y lee los textos que viajan con él |
| `src/idiomas/` | Una carpeta por idioma: `pagina.js`, los textos de la página; `ia.mjs`, lo que lee la IA y los avisos, que también salen en la página; y `regla.md`, la regla de las marcas |
| `src/mapacta.mjs` | El comando que los une |
| `src/SKILL.md` | Lo que lee la IA que ayuda a la persona, sea cual sea |
| `src/ia/` | Una carpeta por IA, `claude` y `chatgpt`, con lo que cambia en esas instrucciones. La de ChatGPT lleva también la ficha de su plugin |
| `herramientas/empaquetar.mjs` | Rellena `plugin/`, lo que se instala en Claude, y crea `descargas/mapacta-chatgpt.zip`, lo que se instala en ChatGPT, y `dist/mapacta.skill`, la skill suelta |

Lo que hay en `plugin/skills/` y en `descargas/`, y los README y la licencia de `plugin/`, se generan: no se editan a mano.

**Los textos:** ninguno se escribe dentro del código. Cada uno está en `src/idiomas/`, con el mismo nombre en todos los idiomas. Para añadir un idioma, copia la carpeta de otro, tradúcela, ponla en `src/textos.mjs` y nómbralo en `src/SKILL.md` y en los README. Las pruebas dicen si falta algún texto en la carpeta.

## Trabajar en él

Hacen falta Node 22 o posterior y, para empaquetar y probar, `zip`, `unzip` y `git`.

1. `npm install`
2. `npm run empaquetar`, después de cambiar algo de `src/`, los README o la licencia.
3. `npm test`, que también comprueba que `plugin/` y `descargas/` están al día.

**Límites del código de `src/` y `herramientas/`:** cada cosa se escribe una sola vez, ninguna función pasa de 25 líneas y toda la que tiene 10 o más lleva su comentario. Ningún archivo pasa de 400 líneas.

## Qué no hace

En JavaScript y TypeScript, también dentro de un `.html`, reconoce funciones, ajustes y rutas, sabe quién usa a quién y nota si el código cambió. En otros lenguajes, y en `.vue`, `.svelte` y `.astro`, solo lee las marcas y las sitúa por su línea.
