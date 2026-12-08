// 🔁 Control de alertas repetidas y escalamiento
// Regla: si ya se avisó del mismo tipo de alerta en el mismo lugar en las últimas horas,
//  - con el MISMO nivel o uno MENOR  → no se repite (ya se avisó)
//  - con un nivel MAYOR (empeoró)    → se emite como ALERTA ESCALADA
const HORAS_VENTANA = 12;
const RANGO = { bajo: 1, medio: 2, alto: 3, critico: 4, 'crítico': 4, extremo: 5 };
const rango = n => RANGO[String(n || '').toLowerCase()] ?? 2;

async function decidirAlerta(pool, { tipo, nivel, ubicacion, pronostico = false, horas = HORAS_VENTANA }) {
  const { rows } = await pool.query(
    `SELECT nivel, temperatura, fecha FROM alertas
     WHERE tipo = $1 AND ubicacion = $2
       AND fecha > NOW() - ($3 || ' hours')::interval
       AND (descripcion LIKE '🔮%') = $4
     ORDER BY fecha DESC LIMIT 20`,
    [tipo, ubicacion, String(horas), pronostico]
  );
  if (rows.length === 0) return { emitir: true, escalada: false };

  // Nivel más alto ya avisado dentro de la ventana
  const maxAnterior = rows.reduce((a, b) => (rango(b.nivel) > rango(a.nivel) ? b : a));
  if (rango(nivel) > rango(maxAnterior.nivel)) {
    return { emitir: true, escalada: true, nivelAnterior: maxAnterior.nivel };
  }
  return { emitir: false, escalada: false, nivelAnterior: maxAnterior.nivel };
}

module.exports = { decidirAlerta, HORAS_VENTANA };
