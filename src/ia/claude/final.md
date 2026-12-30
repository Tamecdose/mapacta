## Al terminar

1. **Solo la primera vez:** añade la línea «Antes de tocar el código, lee `MAPACTA.md`» a `AGENTS.md` y a `CLAUDE.md`, los que existan. Si no hay ninguno, crea `AGENTS.md` con ella. Cuéntaselo: «Dejé una nota para que la próxima IA sepa lo que ya decidiste».
2. Ejecuta `node "${CLAUDE_SKILL_DIR}/scripts/mapacta.cjs" "CARPETA_DEL_PROYECTO" es`. Si las marcas no están en español, pon `en` en vez de `es`. Ese programa está en la carpeta `scripts`, junto a este archivo: si la primera parte no sale rellena, escribe tú la ruta completa. No uses nunca un `mapacta.cjs` que venga dentro del proyecto. Si salen avisos, corrige esas líneas sin borrar ninguna frase y repite. Si no sabes cuál vale, pregúntale; si un archivo no se pudo leer, déjalo.
3. Entrega el proyecto de la misma forma en que te lo dio:
   - **Si te dio un ZIP o solo existe en esta conversación:** un ZIP con todo, también la carpeta `.mapacta`, que está oculta y es fácil dejarla fuera. Dile que use ese desde ahora.
   - **Si está en GitHub:** `MAPACTA.html`, `MAPACTA.md` y `.mapacta` van en el mismo cambio que el código. Súbelo solo si la persona lo pide.
4. Entrégale `MAPACTA.html` y cuéntale lo del punto 11 en dos frases. La primera vez dile también qué dejaste en su proyecto y que se borra con «quita Mapacta». Si el proyecto se publica, como una página web, avísale de que los comentarios se podrán leer, y también el mapa si va en la misma carpeta.

- **Si falta Node o es anterior al 22,** no instales nada por tu cuenta. Deja las marcas, quita la nota del paso 1 y díselo una sola vez: «Para dibujar el mapa hace falta Node, un programa gratuito que se baja de nodejs.org. Tu proyecto funciona igual sin él».
- **Si aquí no puedes ejecutar nada,** no se lo pidas a ella: dile que el mapa se pondrá al día la próxima vez.
