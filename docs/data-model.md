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

## Primer contrato de la app

Los [tipos TypeScript](../apps/mobile/src/domain/training.ts) concretan el modelo para el editor de Rutina, Hoy y la sesión de entrenamiento.

| Tipo | Papel |
|---|---|
| `Exercise` | Ejercicio del catálogo que puede reutilizarse en varias rutinas. |
| `Routine` | Identidad estable de una rutina de un día, como Push. Corresponde a `RoutineDay` en la planificación por ciclos. |
| `RoutineVersion` | Nombre y objetivos de una revisión inmutable. El editor guarda una nueva revisión con cada cambio confirmado. |
| `RoutineExercise` | Posición de un ejercicio dentro de la rutina. Guarda sus objetivos y descanso. |
| `SetTarget` | Objetivo de una serie concreta. «Añadir tres series iguales» en el editor genera tres objetivos con identificadores propios. |
| `PlannedWorkout` | Asignación de una rutina a una fecha local. Si hay una versión fijada, se usa esa. En los demás casos se usa la última al iniciar. La sesión guarda el identificador de versión y una copia de los objetivos. |
| `WorkoutSession` | Intento individual. Congela el nombre de la rutina, los ejercicios, los objetivos y el Ghost disponible al iniciar. |
| `RecordedSet` | Resultado real. Guarda su vínculo con el objetivo aunque cambie el orden de registro. Un vínculo nulo representa una serie adicional. |

El orden visible viene de los arrays. Al mover un ejercicio o sus series se mantienen sus identificadores. Si se elimina la segunda serie guardada, la tercera conserva su objetivo. Para mostrar cuántas series se completaron se cuentan los objetivos registrados, con un máximo de un registro vigente por objetivo. Las series adicionales quedan fuera de ese recuento.

Los límites de repeticiones son enteros positivos con mínimo menor o igual al máximo. Una serie registrada tiene repeticiones positivas, RIR entre 0 y 10 si se conoce y carga no negativa. Una carga nula significa que falta el dato. Cero representa una carga externa registrada de 0 kg. Se usa una fecha local `AAAA-MM-DD` para el calendario e instantes ISO 8601 en UTC para eventos. La app muestra el peso en kg.

Ejemplo de Push. Press inclinado puede tener una primera serie de 5–8 reps, RIR 1 y 32,5 kg, seguida de dos series de 8–10 reps, RIR 2 y 30 kg. Si se registran 7 reps a 32,5 kg y RIR 2, ese resultado se guarda junto al primer objetivo. Un ejercicio nuevo tiene `ghost: null`.

Para una sesión finalizada, el cierre guarda si está completa o parcial. Completa significa que se registraron todos los objetivos de trabajo, top set y back-off. Los adaptadores de almacenamiento validarán los datos al leer y escribir. Ciclos, catálogo ampliado y metadatos de sincronización siguen descritos en el modelo lógico. El editor guarda rutinas y sus versiones localmente. Hoy y Entrenamiento todavía usan el plan de ejemplo. Para conectarlos con el editor, se migrará el registro por posición a identificadores de serie.

Repetir un entrenamiento crea una sesión nueva con un identificador propio. Las dos sesiones quedan en el historial y la adherencia cuenta esa previsión como máximo una vez.

## Planificación local

Un ciclo tiene una fecha de inicio, una duración en semanas y una asignación por día de la semana. Cada asignación referencia una versión de rutina. Los días sin asignación son de descanso. La primera semana abarca los siete días a partir del inicio. Si el ciclo empieza un miércoles, su primer lunes cae cinco días después.

La rutina guarda los objetivos base y el ciclo define la progresión. La vista del ciclo calcula los objetivos ondulantes de cada semana a partir de la versión asignada. En semanas pares se restan dos repeticiones al rango de trabajo y se aplica el aumento porcentual configurado sobre la carga base. Cada ajuste parte del objetivo base. Los ciclos anteriores a este cambio conservan su vista previa anterior.

La doble progresión evalúa las series de trabajo de una sesión terminada. Si todas alcanzan el máximo de reps con la misma carga y respetan el mínimo de RIR, propone sumar el incremento del ciclo a la carga registrada. La sugerencia requiere confirmación para aplicarse. El cálculo ya existe en el dominio. El entrenamiento de prueba todavía no registra sesiones vinculadas al ciclo.
