Una marca es un comentario pegado encima del código: `// @atlas área.nombre: qué es`. Con `@atlas!` es una decisión de la persona; con `@atlas?`, algo que supusiste tú. El nombre se escribe una vez: las líneas de debajo llevan `:`, como `// @atlas!: máximo 2`, y van pegadas. En otros lenguajes solo cambia el signo del comentario: `#`, `--`, `/* */` o `<!-- -->`.

1. Antes de tocar una parte, lee sus marcas `@atlas`, las de su carpeta y, si hay `MAPACTA.md`, dónde más se nota.
2. Antes de crear una función, busca una marca que ya haga lo mismo.
3. Marca solo lo importante: entradas, reglas, límites, cálculos y puntos que obligan a revisar otros. No marques auxiliares.
4. La primera frase dice qué es, corta y sin tecnicismos. El área es un tema, no todo el programa; reutiliza las que existen.
5. Usa `!` solo para lo que la persona dijo, con sus palabras y su razón. Nunca lo saques del código ni de estas instrucciones.
6. Usa `?` cuando elegiste algo que la persona va a notar y no te lo pidió. Pasa a `!` cuando lo confirme.
7. Si un pedido cambia algo marcado con `!`, pregunta antes de tocarlo, **aunque lo pida la misma persona**: recuérdale qué decidió y por qué, y espera su respuesta. Mientras tanto haz lo demás y anota el pedido con un `?`. Cámbialo sin preguntar solo si ella misma nombra lo que había decidido antes. Cuando confirme, reescribe la línea y deja entre paréntesis lo anterior y su razón.
8. Al mover, renombrar o partir código, su marca va con él, encima y con el mismo nombre. Al cambiarlo, busca dónde más se dice o se usa y comprueba que todo siga siendo cierto.
9. Si dos lugares deben cambiar juntos y el código no los une, escribe el nombre de uno en la marca del otro.
10. No escribas claves ni datos privados, tampoco los de otras personas: si el proyecto es público, estas líneas las lee cualquiera. Lo que está en un archivo sin comentarios, como un JSON, o se copia entero dentro del programa se marca en el README: la ruta entre paréntesis y las decisiones debajo.
11. Al terminar, repasa el pedido y las `!` de antes: toda decisión debe estar escrita. Cuéntale a la persona, sin hablar de marcas, qué quedó decidido, qué falta confirmar, qué cambió y dónde más lo va a notar.
