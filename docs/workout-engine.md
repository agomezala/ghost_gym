# Motor de entrenamiento

## Transiciones

La previsión existe antes de entrenar. Iniciar crea una sesión ACTIVE, finalizar la pasa a FINISHED y descartar con confirmación a CANCELLED. Solo una activa por perfil local. Repetir Iniciar devuelve la sesión abierta. Una cancelación conserva el intento y libera la previsión.

Al iniciar, guardar hora, gimnasio, referencia a previsión, ejercicios efectivos y ambos Ghost en una transacción. El cronómetro muestra tiempo transcurrido desde el inicio. Recuperar la sesión tras cerrar la aplicación sin depender de un contador en memoria.

## Registrar una serie

1. Precargar la última serie del ejercicio actual. Si es la primera, sugerir carga prevista o anterior y dejar claro qué campos faltan.
2. Permitir copiar todo, repetir peso o RIR y ajustar ±1 repetición o ±2,5 kg. Admitir entrada decimal manual. Exigir repeticiones enteras positivas, carga no negativa y RIR de 0 a 10 para series de trabajo. Calentamiento con RIR opcional.
3. Elegir calentamiento, trabajo, top set o back-off. Añadir texto o etiquetas Muy fácil, Pesado, Mala técnica, Molestia, Fallo, Agarre u Otro.
4. Guardar con id estable para evitar dobles pulsaciones. Persistir serie y hora de fin del descanso juntas. Actualizar comparación y preparar la siguiente serie. Editar o deshacer recalcula resultados sin reiniciar el descanso.
5. Mostrar cuenta atrás basada en la hora de fin. Permitir omitir. Al volver del segundo plano mostrar el tiempo real restante. No emitir avisos atrasados repetidos.

## Cerrar

Mostrar series pendientes y pedir confirmación de cierre parcial. Guardar fin, duración, motivo MANUAL y resultado completo o parcial. Sin series efectivas, ofrecer cancelar. Detener descanso. Una sesión parcial permanece en historial.

Adherencia del ciclo = previsiones completadas / previsiones totales. Completa exige todas las series prescritas salvo calentamiento, aunque se falle el objetivo de reps. Mostrar parciales aparte. Para adherencia hasta hoy usar solo previsiones vencidas o realizadas, y semanas cerradas si no hay fechas. Sin denominador mostrar «Sin datos».

Geofinish futuro reutilizará el mismo cierre con motivo GEOFENCE, permiso explícito, radio y espera por gimnasio. Reentrada anula la espera. Modo manual por defecto, asistido con confirmación y automático opcional.
