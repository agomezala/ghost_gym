# Modelo lógico propuesto

Cada fila sincronizable lleva UUID generado localmente, userId, createdAt, updatedAt, deviceId del último cambio, version asignada por servidor (0 al crear localmente) y deletedAt opcional. Instantes UTC, fechas de planificación locales, zona IANA por ciclo. Pesos en gramos enteros, tiempos de descanso en segundos. Los objetos incrustados se versionan con su propietario.

## Catálogo y planificación

| Entidad | Campos y relaciones principales |
|---|---|
| User / Device | Identidad local vinculable a cuenta. Un usuario tiene muchos dispositivos con identificador propio. |
| Gym | Nombre y zona. Futuro campo opcional para coordenadas, radio, modo y espera. |
| Equipment | gymId, nombre, tipo, identificador de máquina, límite de carga y cantidad. |
| Exercise | Nombre, músculos primarios y secundarios, patrón, equipo requerido, tipo, unilateralidad, etiquetas, instrucciones y modalidad de carga. |
| ExerciseAlternative / GymExercise | Pares de ejercicios sustituibles y disponibilidad por gimnasio con equipmentId opcional. Sustituible no implica comparable. |
| Methodology | Nombre y distribución ordenada de grupos por día. Catálogo base versionado y variantes del usuario. |
| RoutineTemplate | methodologyId, nombre, días ordenados y revisión. Cada RoutineDay tiene id estable, nombre, grupos y lista de RoutineExercise con id, exerciseId, descanso y bloques de series. |
| ProgressionMethod | Configuración tipada por método y versión, incrustada en la plantilla y copiada al ciclo. |
| TrainingCycle | templateId, revisión de origen, inicio, zona, duración, objetivo, estado y snapshot inmutable de metodología, días, prescripciones, progresión y metadatos de ejercicios utilizados. |
| CycleWeek | cycleId, número desde 1, fecha inicial. Única por ciclo y número. |
| PlannedWorkout | weekId, posición, dayId del snapshot, fecha opcional, estado previsto u omitido. Único por semana y posición. |

Cada bloque prescribe tipo, cantidad positiva, repsMin y repsMax ordenadas, RIR objetivo y carga opcional. Los días y ejercicios de plantilla se incrustan porque se editan juntos. Al crear un ciclo se materializan semanas y previsiones en una transacción. Las propuestas aceptadas se guardan como ajustes separados para futuras previsiones, con valor anterior, nuevo y fecha. Nunca reescribir el snapshot.

## Ejecución y análisis

| Entidad | Campos y relaciones principales |
|---|---|
| WorkoutSession | plannedWorkoutId, gymId, inicio, fin, duración, estado, grado de finalización y motivo. Semana y ciclo se obtienen por la previsión. |
| SessionExercise | sessionId, routineExerciseId, ejercicio real, equipo real, posición y prescripción efectiva congelada. |
| SetEntry | sessionExerciseId, orden, tipo, carga, reps, RIR, etiquetas rápidas, texto y hora. Cada serie se sincroniza por separado. |
| ExerciseNote / SessionNote | Texto permanente por ejercicio y equipo opcional, o comentario de sesión con etiquetas. |
| GhostSnapshot | sessionExerciseId, modo, sesión fuente, valores de referencia y versión del algoritmo. Único por ejercicio de sesión y modo. |
| PRRecord | Proyección reconstruible por usuario, ejercicio, equipo, ámbito y fórmula. Conserva id de serie ganadora y valor. |
| BodyWeightEntry | Fecha, gramos y nota opcional. Futuro registro independiente. |

Una previsión admite varios intentos, pero solo una realización válida para adherencia. Una sesión contiene muchos ejercicios y cada uno muchas series. Validar que las referencias pertenezcan al mismo usuario. Conservar ids de día al duplicar una plantilla y asignar nuevos ids a posiciones nuevas.

La ruta de agregación es serie → ejercicio realizado → sesión → previsión → semana → ciclo → metodología del snapshot. Recalcular métricas al corregir o borrar series. No sincronizar proyecciones como si fueran registros originales. SyncMetadata se reparte entre los campos comunes y las tablas locales de cola, cursor y conflictos.
