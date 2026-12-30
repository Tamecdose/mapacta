# Mapacta

> **English:** Mapacta also works in English. [Read this page in English](README.en.md).

Le pides a Claude una app y, a los pocos días, ya no recuerdas qué decidiste ni dónde está cada cosa. Con Mapacta, Claude lo anota mientras programa y te lo dibuja en un mapa que abres en el navegador. Si más adelante le pides algo que choca con lo que decidiste, su regla es recordártelo y preguntarte antes de cambiarlo.

Una vez instalado, tú solo hablas con Claude. El mapa sale en español o en inglés, según en qué idioma empieces el proyecto. Es gratis.

## Instalarlo

- **En Claude, en la web o en la aplicación de escritorio:** abre la [página de plugins](https://claude.ai/plugins), elige *Add* y después *Add marketplace*, pega `https://github.com/Tamecdose/mapacta` y añade Mapacta.
- **En Claude Code:** escribe `/plugin install mapacta --marketplace Tamecdose/mapacta`.

## Pruébalo

Dile a Claude estas tres cosas, una detrás de otra:

1. **«Hazme una página para que los vecinos se anoten a regar la huerta. Máximo 2 veces por semana cada uno, porque siempre riegan los mismos.»** Te entrega la página y el mapa. En «Lo que decidiste» sale el máximo de 2, con tu razón.
2. **«Que puedan regar 3 veces por semana, y pon los nombres por orden alfabético.»** Ordena los nombres y, antes de tocar lo otro, te recuerda por qué elegiste 2.
3. **«¿Qué pasa si cambio el máximo de riegos?»** Te dice dónde más se nota, sin cambiar nada.

¿Tu proyecto ya está empezado? Dile: «Muéstrame el mapa de este proyecto».

También puedes decirle «¿qué decidí sobre los turnos?» o «confirmo lo del lunes», para que algo que supuso pase a ser decisión tuya.

## Qué deja en tu proyecto

| Qué | Para qué |
|---|---|
| Comentarios que empiezan por `@atlas`, en el código y al principio del README (si no hay, lo crea) | Dicen qué es cada parte y qué decidiste. No cambian lo que hace tu programa |
| `MAPACTA.html` | El mapa, para ti |
| `MAPACTA.md` | Lo mismo en texto, para la próxima IA |
| La carpeta `.mapacta` | La memoria: así sabe qué cambió desde la última vez |
| Una línea en `AGENTS.md` y en `CLAUDE.md`, los que existan | Le dice a la próxima IA que lea `MAPACTA.md`. Si no hay ninguno, crea `AGENTS.md` |

Si tu proyecto ya existía, Claude te pide permiso antes de dejar nada, salvo que seas tú quien le pide el mapa.

Puedes seguir con otra IA que no tenga Mapacta: dile que lea `MAPACTA.md` antes de empezar. Ahí se le pide que mantenga los comentarios. El mapa se pone al día cuando vuelves a trabajar con Mapacta.

## Tus datos

- **No usa internet.** No envía tu código, tu conversación ni ningún otro dato a nadie, tampoco a quien lo hizo.
- **No abre los archivos ocultos,** como `.env`, donde suelen ir las claves. Sí lee los demás, también los que Git ignora.
- **Intenta que ninguna clave llegue al mapa:** de una línea anotada guarda el nombre y deja fuera el valor. Aun así, si escribiste una contraseña dentro del código, revisa el mapa antes de compartirlo.
- **No escribe fuera de la carpeta de tu proyecto.**
- **Lo que decides queda escrito en tu proyecto.** Si publicas la página, la carpeta o el repositorio, cualquiera puede leerlo, también los comentarios del código.

## Qué necesita

- **En Claude, en la web o en el escritorio:** tener activada la opción *Code execution and file creation* o *Create and edit files*, en *Settings › Capabilities*. Guarda el ZIP que te entregue y súbelo cuando quieras seguir otro día.
- **En Claude Code:** Node 22 o posterior, que es gratuito y se baja de [nodejs.org](https://nodejs.org). Sin él, Claude programa igual y deja los comentarios, pero no puede dibujar el mapa. Si te pide permiso para ejecutar `mapacta.cjs`, ese es el programa que lo dibuja.

Gasta algo más de tu límite de uso, porque Claude escribe los comentarios y lee el resumen antes de empezar.

## Si algo no va bien

| Qué pasa | Qué hacer |
|---|---|
| «Mapacta necesita Node 22…» o `node: command not found` | Instala Node y abre Claude Code otra vez |
| «Ya existe MAPACTA.md y no lo creó Mapacta» | Ya tenías un archivo con ese nombre. Ponle otro y pide el mapa de nuevo |
| El mapa sale vacío | Dile: «Anota lo principal de este proyecto y muéstrame el mapa» |
| El mapa trae avisos | Dile: «Arregla los avisos de Mapacta» |
| «Mapacta no sabe dónde más puede notarse» | Lo calcula en JavaScript y TypeScript, y no siempre puede. Pídele a Claude que lo busque |

## Quitarlo

- **De un proyecto:** dile a Claude «quita Mapacta». A mano: borra `MAPACTA.html`, `MAPACTA.md`, la carpeta `.mapacta` y la línea de `AGENTS.md` y `CLAUDE.md`. Borra también los comentarios `@atlas`: si los dejas y conservas el plugin, el mapa volverá sin preguntarte.
- **De tu cuenta:** quita el plugin en la misma página donde lo instalaste o, en Claude Code, con `/plugin`. Los proyectos donde ya se usó conservan sus archivos.

## Ayuda

Escribe en [Issues](https://github.com/Tamecdose/mapacta/issues), con una cuenta gratuita de GitHub, y cuenta qué le pediste a Claude y qué salió. No pegues claves ni datos privados: lo que escribas ahí lo ve cualquiera.

Si programas y quieres ver cómo está hecho, empieza por [DESARROLLO.md](https://github.com/Tamecdose/mapacta/blob/main/DESARROLLO.md).

## Licencia

Apache 2.0, © 2026 los autores de Mapacta. Incluye TypeScript, de Microsoft, con la misma licencia.
