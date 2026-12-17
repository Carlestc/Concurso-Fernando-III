# Concurso IES FERNANDO III

**▶ [Jugar ahora](https://carlestc.github.io/Concurso-Fernando-III/)**

Juego de preguntas por equipos al estilo Baamboozle para repasar la informática de 4º de ESO. Hay 50 preguntas sobre representación de la información, unidades de medida, hardware y sistemas operativos, de las que 12 son difíciles. Además, hay eventos sorpresa que suman, quitan, roban o intercambian puntos.

## Desarrollo

El proyecto no necesita dependencias de JavaScript. Hay que servirlo por HTTP, ya que usa módulos:

```bash
python3 -m http.server 4173
npm test
```

Abre `http://localhost:4173`. La estructura está separada en `index.html`, `styles.css`, `js/data.js`, `js/game-engine.js` y `js/app.js`.

## Cómo se juega

1. Inicia el servidor local indicado arriba o entra en la página de GitHub Pages.
2. En **Ajustes** elige:
   - un banco de preguntas incluido o compartido;
   - el número de preguntas, desde 5 hasta las disponibles en el banco;
   - el número de eventos sorpresa, de 0 a 30;
   - el tiempo por pregunta, de 0 (sin tiempo) a 60 segundos;
   - el número de equipos, de 2 a 6, y sus nombres.
3. Por turnos, cada equipo elige una casilla del tablero.
   - **Pregunta:** las normales valen 10 puntos y las difíciles 20. Si un equipo falla, otro puede rebotar por la mitad de puntos.
   - **Evento sorpresa:** puntos gratis, comodín, mala suerte, reinicio, doble, mitad, bomba, revolución, Robin Hood, ladrón, intercambio o regalo.
4. Al terminar todas las casillas, aparece qué equipo ha ganado.

**Deshacer** anula la última jugada. Los botones **−5** y **+5** de cada equipo sirven para corregir los puntos a mano. La partida se guarda en el navegador, así que puedes recargar la página sin perderla.


## Bancos compartidos con Supabase

Los bancos compartidos se consultan desde cualquier dispositivo con conexión. Las preguntas y sus respuestas son públicas: no deben contener información privada. El banco original de informática sigue incluido en `js/data.js` y está disponible sin conexión. Cada partida guarda una copia de sus preguntas en el navegador, por lo que cambiar un banco no altera una partida en curso.

Para configurar el proyecto:

1. En Supabase, abre **SQL Editor** y ejecuta el contenido de `supabase/schema.sql`. Activa la API de datos si no está habilitada.
2. En **Authentication**, desactiva el registro público y crea tu usuario administrador desde el panel. No introduzcas tu contraseña en el código ni la compartas.
3. Copia el UUID de ese usuario desde **Authentication > Users**. En **SQL Editor**, ejecuta el siguiente comando sustituyendo el UUID:

   ```sql
   insert into public.game_admins (user_id)
   values ('00000000-0000-0000-0000-000000000000');
   ```

4. Abre **Administrar bancos** en el juego e inicia sesión con esa cuenta. Desde ahí puedes crear y editar bancos y preguntas. Cada banco necesita al menos cinco preguntas para jugar.

Para añadir varias preguntas a la vez, edita un banco y abre **Añadir varias preguntas a la vez**. Escribe una por línea como `Pregunta, Respuesta` y elige una dificultad para todo el lote. Si una pregunta contiene comas, ponla entre comillas dobles: `"Pregunta, con coma", Respuesta`. Para incluir comillas dobles dentro de un campo entrecomillado, escríbelas dos veces (`""`). Se valida todo el lote antes de enviarlo.

Solo los usuarios añadidos a `game_admins` pueden modificar datos; la comprobación se aplica en las políticas RLS de PostgreSQL, no solo en la interfaz. Para autorizar a otro profesor en el futuro, crea su usuario y añade su UUID de la misma manera. La URL y la clave publicable del proyecto están en `js/supabase.js`; nunca pongas ahí la clave secreta ni `service_role`.

El acceso de administración dura mientras la aplicación esté abierta y el token siga vigente. Si caduca, vuelve a iniciar sesión. Las partidas y el historial de deshacer siguen siendo locales al navegador; solo los bancos se comparten.
