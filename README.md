# Concurso IES FERNANDO III

Juego de preguntas por equipos al estilo Baamboozle para repasar la informática de 4º de ESO. Hay 50 preguntas sobre representación de la información, unidades de medida, hardware y sistemas operativos, de las que 12 son difíciles. Además, hay eventos sorpresa que suman, quitan, roban o intercambian puntos.

## Cómo se juega

1. Abre `index.html` en el navegador o entra en la página de GitHub Pages.
2. En **Ajustes** elige:
   - el número de preguntas, de 5 a 50;
   - el número de eventos sorpresa, de 0 a 30;
   - el tiempo por pregunta, de 0 (sin tiempo) a 60 segundos;
   - el número de equipos, de 2 a 6, y sus nombres.
3. Por turnos, cada equipo elige una casilla del tablero.
   - **Pregunta:** las normales valen 10 puntos y las difíciles 20. Si un equipo falla, otro puede rebotar por la mitad de puntos.
   - **Evento sorpresa:** puntos gratis, comodín, mala suerte, reinicio, doble, mitad, bomba, revolución, Robin Hood, ladrón, intercambio o regalo.
4. Al terminar todas las casillas, aparece qué equipo ha ganado.

**Deshacer** anula la última jugada. Los botones **−5** y **+5** de cada equipo sirven para corregir los puntos a mano. La partida se guarda en el navegador, así que puedes recargar la página sin perderla.

## Publicarlo con GitHub Pages

Ve a **Settings → Pages**. En **Branch**, elige `main` y la carpeta `/ (root)`, y pulsa **Save**. Al cabo de un par de minutos el juego estará en `https://carlestc.github.io/concurso-fernando-iii/`.

## Cambiar las preguntas

Las preguntas están en la lista `Q` al principio del `<script>` de `index.html`, con el formato `["pregunta","respuesta"]`. Las que van a partir de la posición `H` (38) cuentan como difíciles.
