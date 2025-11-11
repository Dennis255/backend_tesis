def generar_alerta(datos):
    temperatura = datos.get("temperatura")
    humedad = datos.get("humedad")
    lluvia = datos.get("lluvia", 0)

    # Evaluar sequía
    if humedad is not None and humedad < 10 and lluvia == 0:
        return {
            "tipo": "Sequía",
            "nivel": "alto",
            "descripcion": "Humedad muy baja sin precipitaciones"
        }

    # Evaluar helada
    if temperatura is not None:
        if temperatura <= -2:
            return {
                "tipo": "Helada",
                "nivel": "alto",
                "descripcion": "Temperatura extremadamente baja"
            }
        elif -2 < temperatura <= 0:
            return {
                "tipo": "Helada",
                "nivel": "moderado",
                "descripcion": "Temperatura baja con riesgo moderado"
            }

    # Evaluar inundación
    if lluvia >= 50:
        return {
            "tipo": "Inundación",
            "nivel": "alto",
            "descripcion": "Lluvias intensas que superan el umbral crítico"
        }
    elif lluvia >= 30:
        return {
            "tipo": "Inundación",
            "nivel": "moderado",
            "descripcion": "Lluvias significativas con riesgo moderado"
        }

    # No se genera alerta
    return None
