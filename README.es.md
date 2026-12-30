# Mapacta

[English](README.md) · **Español**

**Mapacta les ayuda a ti y a tu IA a recordar cómo funciona tu código y por qué lo hiciste así.** Es un plugin gratuito para Claude y ChatGPT. Mientras escribe el código, la IA deja en él anotaciones cortas. Mapacta las convierte en un mapa que abres en el navegador y en un resumen para tu próxima conversación.

Las anotaciones separan **lo que decidiste tú** de **lo que supuso la IA**. Si más adelante pides algo que contradice una decisión, Mapacta le indica a la IA que te recuerde el motivo y te pregunte antes de cambiarla. Mientras tanto, puede avanzar con el resto de tu pedido. Por ejemplo:

> **Tú:** Que la app avise como máximo una vez al día, para no molestar.
>
> *Semanas después*
>
> **Tú:** Avisa cada vez que haya un cambio.
>
> **Tu IA:** Elegiste un solo aviso al día para no molestar. ¿Quieres cambiarlo?

![El mapa de una app del tiempo. Está elegido el límite de avisos al día, con la decisión, su motivo, lo que falta confirmar y dónde puede notarse un cambio.](https://raw.githubusercontent.com/Tamecdose/mapacta/main/imagenes/mapa.es.png)

**No es un tablero de tareas.** Cada cuadro es una parte del código y cada columna es una zona del proyecto. Nada se mueve. Elige un cuadro para ver qué hace, qué decidiste sobre él y qué más puede notarse si lo cambias.

## Instalación

**Claude en la web o en la aplicación de escritorio**

1. Abre [claude.ai/plugins](https://claude.ai/plugins) y elige **Add** → **Add marketplace**.
2. Elige **Add from a repository** y pega `https://github.com/Tamecdose/mapacta`.
3. Añade **Mapacta** desde el nuevo catálogo. En **Settings → Capabilities**, comprueba que Claude pueda ejecutar código y crear archivos.

**Claude Code**

Instala [Node.js 22 o posterior](https://nodejs.org/) y escribe este comando en Claude Code.

```text
/plugin install mapacta --marketplace Tamecdose/mapacta
```

Si Claude pide permiso para ejecutar `mapacta.cjs`, ese es el generador de mapas que incluye el plugin.

**ChatGPT en la web**

1. Descarga [mapacta-chatgpt.zip](https://github.com/Tamecdose/mapacta/raw/main/descargas/mapacta-chatgpt.zip) y no lo descomprimas.
2. Abre [chatgpt.com/plugins](https://chatgpt.com/plugins), elige **Add ZIP file** y selecciona ese archivo. Algunas cuentas no tienen esta opción.
3. En cada chat nuevo, escribe `@` y elige **Mapacta**. Después adjunta tu proyecto en un ZIP o cuéntale qué quieres crear.

ChatGPT no actualiza Mapacta por su cuenta. Cuando haya una versión nueva, descarga el ZIP y añádelo otra vez.

## Abre tu primer mapa

**¿Empiezas desde cero?** Cuéntale a la IA qué quieres crear y por qué te importan ciertos requisitos. Ella anota esos motivos mientras escribe el código.

**¿Ya tienes un proyecto?** Ábrelo en Claude Code o adjunta el ZIP en tu chat. Puedes empezar con este mensaje.

> Muéstrame el mapa de este proyecto. ¿Qué decisiones hemos anotado y qué me falta confirmar?

Abre `MAPACTA.html` en el navegador y busca con tus propias palabras. El mapa se genera **en español o en inglés** y conserva el idioma de las anotaciones del proyecto.

| En el mapa | Qué puedes hacer |
|---|---|
| **Lo que decidiste** | Revisa una decisión y el motivo que diste. |
| **Por confirmar** | Comprueba qué supuso la IA y dile en qué estás de acuerdo. |
| **Qué cambió** | Encuentra decisiones modificadas o eliminadas y partes del código cuya descripción podría estar desactualizada. |
| **Conexiones** | Sigue el efecto de un cambio. Pulsa **Copiar para mi IA**, pega el texto en el chat y completa tu pedido. |

Mapacta identifica conexiones en JavaScript y TypeScript, incluso dentro de archivos HTML. Algunas pueden pasar inadvertidas. En otros lenguajes y en archivos `.vue`, `.svelte` y `.astro`, muestra las anotaciones y su ubicación.

## Antes de compartirlo

**Asegúrate de que no se haya colado ninguna contraseña.** Mapacta deja fuera del mapa los valores del código, pero en casos raros puede aparecer una contraseña o una clave que esté escrita en él. Revisa el mapa, el resumen y el código antes de publicarlos. Quien pueda abrirlos también podrá leer tus decisiones.

## Continúa en una conversación nueva

Conserva el ZIP más reciente con la carpeta oculta `.mapacta/`. Comparte el proyecto con la próxima IA y pídele que revise tus decisiones antes de editar.

> Lee `MAPACTA.md` antes de editar el código. Dime qué decisiones debo tener en cuenta para este cambio.

Otra IA puede leer el resumen sin tener Mapacta instalado. La próxima vez que trabajes con Mapacta, el mapa se actualizará a partir de las anotaciones del proyecto.

<details>
<summary><strong>Qué añade Mapacta a tu proyecto</strong></summary>

Si tu proyecto ya existe y aún no tiene anotaciones de Mapacta, la IA te pide permiso antes de añadirlas, salvo que tú le pidas el mapa.

| Archivo o anotación | Para qué sirve |
|---|---|
| `MAPACTA.html` | El mapa interactivo que abres en el navegador. |
| `MAPACTA.md` | El resumen para la próxima IA. |
| `.mapacta/indice.json` | El índice que permite detectar cambios desde la última actualización. |
| Comentarios `@atlas` en el código y en el README | Descripciones, decisiones (`@atlas!`) y supuestos (`@atlas?`). La IA crea el README si hace falta. |
| `AGENTS.md` y `CLAUDE.md` | La IA añade a cada archivo existente una línea que indica leer `MAPACTA.md`. Si no existe ninguno, crea `AGENTS.md`. |

Leer el resumen y escribir las anotaciones consume parte de tu cuota de uso.

</details>

<details>
<summary><strong>Privacidad</strong></summary>

El generador del mapa se ejecuta donde trabaja la IA. Funciona sin conectarse a internet y solo escribe dentro del proyecto. Los archivos que compartas con Claude o ChatGPT siguen sujetos a la configuración de datos de esa cuenta.

Al analizar el código, Mapacta omite archivos ocultos como `.env`, pero puede leer archivos incluidos en `.gitignore`.

</details>

<details>
<summary><strong>Solución de problemas y desinstalación</strong></summary>

| Problema | Qué puedes hacer |
|---|---|
| El mapa está vacío | Pide a la IA que marque las partes principales del proyecto y vuelva a generar el mapa. |
| Faltan conexiones o aparecen avisos | Pide a la IA que revise el código correspondiente y los avisos de Mapacta. |
| Aparece `node: command not found` o la versión de Node.js es antigua | Instala Node.js 22 o posterior y vuelve a abrir Claude Code. Mientras tanto, Claude puede seguir anotando el código. |
| ChatGPT describe el mapa, pero no te da archivos | Pregúntale si pudo ejecutar el generador incluido y escribir archivos. Necesita Node.js 22 o posterior en su propio entorno, así que instalarlo en tu computador no sirve. |
| Un archivo `MAPACTA.md` o `MAPACTA.html` impide generar el mapa | Si el archivo era tuyo, cámbiale el nombre y vuelve a pedir el mapa. |

Para quitar los archivos y las anotaciones, dile a la IA «Quita Mapacta de este proyecto». Guarda las decisiones que quieras conservar antes de confirmar. Si desinstalas el plugin, en la página donde lo añadiste o con `/plugin` en Claude Code, los archivos de tus proyectos se conservan.

</details>

[Guía de desarrollo](https://github.com/Tamecdose/mapacta/blob/main/DESARROLLO.md) · [Licencia Apache 2.0](LICENSE)

© 2026 Autores de Mapacta. Incluye TypeScript de Microsoft, también bajo licencia Apache 2.0.
