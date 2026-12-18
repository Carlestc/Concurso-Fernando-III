export const EV = [
  { n:"¡Puntos gratis!", s:"+15", d:"Tu equipo gana 15 puntos.", kind:"points", amount:15 },
  { n:"Comodín de oro", s:"+25", d:"Tu equipo gana 25 puntos.", kind:"points", amount:25 },
  { n:"Mala suerte", s:"−10", d:"Tu equipo pierde 10 puntos.", kind:"points", amount:-10 },
  { n:"Reinicio", s:"0", d:"Los puntos de tu equipo vuelven a cero.", kind:"reset" },
  { n:"Doble", s:"×2", d:"Tu equipo duplica sus puntos (si los tiene en positivo).", kind:"double" },
  { n:"A la mitad", s:"÷2", d:"Tu equipo se queda con la mitad de sus puntos (si los tiene en positivo).", kind:"half" },
  { n:"Bomba", s:"−10", d:"Todos los demás equipos pierden 10 puntos.", kind:"bomb" },
  { n:"Revolución", s:"↻", d:"Las puntuaciones giran: cada equipo se queda con la del equipo anterior.", kind:"revolution" },
  { n:"Robin Hood", s:"⇄", d:"El equipo que va primero da 15 puntos al que va último.", kind:"robinHood" },
  { n:"Ladrón", s:"15", d:"Elige a qué equipo le robas 15 puntos.", kind:"steal", target:true },
  { n:"Intercambio", s:"⇆", d:"Elige con qué equipo intercambias la puntuación.", kind:"swap", target:true },
  { n:"Regalo", s:"10", d:"Elige a qué equipo le regalas 10 de tus puntos.", kind:"gift", target:true }
];

export const COL = ["#ff5a5f","#ffc93c","#2ec4b6","#b48cff","#ff9f45","#7ed6ff"];
