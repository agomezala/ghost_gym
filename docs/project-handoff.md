# Gym Ghost · Decisiones y traspaso del proyecto

Actualizado el 23 de diciembre de 2026. Estado de referencia del código funcional: commit `5500332` de `main`.

Este documento reúne las decisiones tomadas durante el diseño y las iteraciones de la aplicación. Es el punto de entrada para continuar el proyecto desde otro equipo, otro entorno de trabajo o con otro asistente. Los documentos iniciales de `docs/` conservan requisitos, propuestas y detalles de diseño. Cuando una propuesta anterior difiera de lo descrito aquí, prevalecen las decisiones y el comportamiento actual de este documento. El código y las pruebas determinan qué está realmente implementado.

## 1. Objetivo del producto

Gym Ghost es una aplicación de entrenamiento de fuerza e hipertrofia centrada en progresar contra el propio historial. Su diferenciador es el Ghost, que permite comparar cada serie y ejercicio con una sesión previa comparable y entender por qué ha cambiado el rendimiento.

- El iPhone es el dispositivo principal durante el entrenamiento. El ordenador se utilizará para configurar rutinas y consultar el historial con comodidad.
- La prioridad es registrar sesiones con muy pocos toques, incluso cuando falta conexión, y conservar los datos a largo plazo.
- El usuario elige los ejercicios, los objetivos y el ciclo. La aplicación calcula sugerencias de progresión. El usuario decide si las aplica.
- Se trabaja mediante iteraciones pequeñas, comprobadas en la web móvil y publicadas en una URL estable para recabar feedback rápido.
- El producto empieza como una aplicación personal con posibilidad de publicación futura. Quedan fuera del alcance inicial la red social, nutrición, rankings, recompensas agresivas, generación de rutinas con IA y app de reloj.

## 2. Estado actual y acceso

| Área | Estado |
|---|---|
| Ejercicios | Catálogo local editable y agrupado por músculos, búsqueda, incremento de peso y archivado de referencias usadas. |
| Rutinas | Creación y edición, selección desde el catálogo, objetivos base, colores, alternativas en la plantilla PPL y versiones. |
| Ciclos | Fecha inicial y final calculada, duración, asignación semanal, días opcionales, estrategia de progresión, edición y eliminación con conservación de sesiones. |
| Hoy | Calendario conectado con los ciclos reales, navegación por semana y por día, estado de sesión y traslado de ejercicios pendientes. |
| Entrenamiento | Inicio confirmado, registro de reps, RIR y kg, edición, borrado, notas, descanso, pausa, descarte y cierre parcial o completo. |
| Ghost | Última ejecución comparable, referencia por serie y diferencia porcentual. |
| Progresión | Doble progresión con aceptación explícita, básica y ondulante simplificada. |
| Progreso | Comparación de periodos anuales, sesiones registradas, adherencia, series por músculo y e1RM por ejercicio. |
| Infraestructura | Aplicación web publicada, almacenamiento local, TypeScript y ESLint. Sin sincronización de cuenta. |

- Repositorio GitHub: [agomezala/ghost_gym](https://github.com/agomezala/ghost_gym)
- Web estable: [Gym Ghost](https://agomezala.github.io/ghost_gym/)
- Ruta de trabajo original: `~/Projects/gym_app`.
- Rama de trabajo y publicación: `main`.
- Proyecto de la aplicación: `apps/mobile`.
- La URL de red local `http://192.168.1.10:8765/` fue una dirección de pruebas. No constituye el despliegue actual y puede no estar disponible.

La aplicación publicada guarda los datos en el navegador de cada dispositivo. La demo de la IP local y la web pública tienen almacenes distintos. Una publicación nueva en la misma URL mantiene los datos locales si siguen presentes en el navegador.

## 3. Tecnología y arquitectura

Se eligió React Native con Expo y TypeScript. La alternativa de Rust y Tauri se evaluó por robustez y reutilización del dominio. Expo se escogió por el enfoque iPhone, la facilidad de desarrollo multiplataforma y la posibilidad de compilar iOS desde Linux con infraestructura en la nube.

| Capa | Decisión |
|---|---|
| Aplicación | Expo SDK 58, React 19, React Native 0.88, TypeScript estricto. |
| Web | React Native Web y Metro. Una interfaz común para teléfono y navegador. |
| Navegación | Expo Router como entrada. El prototipo aún controla las pantallas con estado en `App.tsx`. |
| Diseño | Componentes React Native, StyleSheet, Expo Glass Effect con alternativa web, Expo Linear Gradient y Lucide. |
| Persistencia actual | `localStorage` en la web y adaptador `expo-sqlite/kv-store` en el código nativo. |
| Backend futuro | Supabase gestionado con Auth y PostgreSQL. Diseñar sincronización local-first y posibilidad de migración posterior. |
| Distribución actual | GitHub Pages por GitHub Actions, a partir de `main`. |
| Distribución futura | EAS Build para iOS y TestFlight cuando proceda. EAS Update para cambios compatibles con el binario. |

La elección de Supabase es una decisión arquitectónica, no una integración existente. No hay tablas remotas, cuentas ni sincronización activa. Tampoco se ha distribuido una compilación nativa del proyecto. El objetivo sigue siendo poder reutilizar el dominio y sustituir adaptadores sin rehacer todas las pantallas.

### Mapa del código

| Archivo | Responsabilidad actual |
|---|---|
| `apps/mobile/App.tsx` | Estado y acciones de Hoy, entrenamiento y navegación. Presentación del Ghost y sugerencias. Es un archivo grande que conviene dividir cuando se estabilicen las funciones. |
| `apps/mobile/Calendar.tsx` | Calendario mensual y selección de fechas, también utilizado en ciclos. |
| `apps/mobile/Routines.tsx` | Catálogo, editor de rutinas, almacenamiento de la biblioteca y coordinación de ciclos. |
| `apps/mobile/ExerciseVault.tsx` | Sección visible Ejercicios, altas, cambios de ficha, búsqueda e incrementos. |
| `apps/mobile/Cycles.tsx` | Configuración y consulta semanal de ciclos. |
| `apps/mobile/MoveExercises.tsx` | Selector de origen, destino y ejercicio pendiente para trasladar. |
| `apps/mobile/WorkoutDayMark.tsx`, `routineColors.ts` | Representación común de los estados y colores del calendario. |
| `apps/mobile/ProgressOverview.tsx`, `progressMetrics.ts` | Comparación anual, agregación por músculo y fuerza. |
| `apps/mobile/scheduledWorkouts.ts` | Agenda, objetivos por semana, snapshots, conservación del historial, preparación del Ghost, aceptación de cargas y traslados. |
| `apps/mobile/src/domain/training.ts` | Contratos TypeScript del dominio. |
| `apps/mobile/src/domain/planning.ts` | Fechas y reglas de planificación y progresión. |
| `apps/mobile/src/domain/pplPreset.ts` | Importación de la plantilla PPL acordada. |
| `apps/mobile/sessionStore.ts`, `sessionStore.native.ts` | Adaptadores de almacenamiento síncrono. |
| `.github/workflows/pages.yml`, `apps/mobile/app.config.js` | Exportación y despliegue web con prefijo de URL. |

## 4. Navegación y dirección visual

El diseño de referencia es claro, sobrio, inspirado en la jerarquía de Apple Salud y Fitness. Se priorizan la legibilidad y el uso con una mano.

- Modo claro como base. Fondo gris perla, tarjetas blancas, bordes suaves y tipografía del sistema.
- Turquesa para acciones principales y selección, rojo para eliminar o detener, tonos distintos para la valoración del Ghost.
- El efecto Liquid Glass se reserva para controles y navegación. En navegador se aproxima con transparencias y desenfoques. El efecto nativo queda pendiente de comprobar en el iPhone.
- La barra inferior tiene tres destinos, **Hoy · Plan · Progreso**. Plan agrupa Ejercicios, Rutinas y Ciclos. Se llamó Rutina en versiones anteriores y se renombró para reflejar su función real.
- Evitar advertencias visuales redundantes, etiquetas innecesarias y tablas duplicadas entre pantallas.
- Acompañar el color con iconos o estados textuales. Mantener tamaños táctiles adecuados y nombres de accesibilidad. Los gestos son atajos que deben coexistir con acciones accesibles.

## 5. Modelo de datos y planificación

La metodología, la rutina, la progresión y el ciclo tienen responsabilidades distintas.

- **Metodología** organiza la distribución de músculos en días, como PPL, Upper/Lower o Full Body. Por ahora PPL existe como plantilla importable y las demás distribuciones se pueden construir manualmente.
- **Ejercicio** es una ficha reutilizable identificada de forma estable. Tiene nombre, músculo principal, secundarios y un incremento de peso opcional.
- **Rutina** representa un día de entrenamiento. Conserva un identificador y una lista de versiones, con ejercicios ordenados.
- **Objetivo de serie** define un rango de repeticiones, RIR objetivo, carga en gramos y tipo. Cada objetivo tiene un identificador distinto que debe conservarse cuando proceda.
- **Ciclo** asigna versiones de rutinas a días de la semana, tiene fecha de inicio, número de semanas y estrategia de progresión. La semana 1 empieza en la fecha elegida y abarca siete días. La fecha final es la fecha inicial más `semanas × 7 − 1` días. Los días sin asignación son descanso.
- **Entrenamiento previsto** representa una ocurrencia concreta de la planificación en una fecha local. Su identificador actual es `<cycleId>:<AAAA-MM-DD>`.
- **Sesión registrada** conserva resultados reales, notas, tiempos, plan efectivo y Ghost. Debe sobrevivir a cambios de planificación.

Las fechas del calendario usan el día local. Los identificadores distinguen las entidades aunque cambie su nombre. El peso de dominio se expresa en gramos enteros y se muestra en kg. La carga o el RIR nulos representan un valor sin registrar. El RIR 0 es válido. Los límites de repeticiones deben ser enteros positivos y estar ordenados.

### Ejercicios

- El catálogo permite crear, buscar, filtrar por grupo principal o secundario, editar y quitar fichas. Se muestran agrupados por músculo principal; las fichas antiguas sin grupo aparecen en Sin clasificar.
- Si se elimina un ejercicio referenciado por versiones de rutinas, se archiva para conservar su identidad y sus antecedentes. No se ofrece como nueva selección.
- Renombrar mantiene el ID y actualiza nombres mostrados en rutinas, agenda y sesiones vinculadas. Los datos de rendimiento se conservan.
- Puede configurarse el incremento de carga de cada ejercicio con opciones 0,5, 1, 2,5, 5 y 10 kg o un valor personalizado. Si no está configurado, la doble progresión utiliza el incremento del ciclo; el selector de entrenamiento utiliza 2,5 kg como último valor por defecto.
- Los distintos equipos o variantes deberían ser ejercicios distintos siempre que sus cargas no sean comparables. Falta un catálogo formal de gimnasios y equipo.

### Rutinas y versiones

1. Crear la ficha en Ejercicios antes de usarla en una rutina. En el selector de rutina, buscar y elegir por grupo muscular. El botón + abre la creación de ejercicio y vuelve a la rutina con el nuevo ejercicio seleccionado y el borrador conservado.
2. Configurar objetivos base. El editor actual aplica la misma prescripción a todas las series de un ejercicio. El contrato de dominio permite objetivos individuales, cuya edición avanzada todavía no está implementada.
3. En una rutina guardada, tocar o mantener pulsado un ejercicio o sus tres puntos muestra Editar o sustituir y Quitar. El formulario de edición abre debajo. La sustitución mantiene los valores de series y reps disponibles, deja el peso vacío si cambia el ejercicio y genera identidad nueva para la posición, evitando mezclar sus marcas.
4. Guardar crea una versión. Si la rutina está asignada a ciclos, se ofrece actualizar próximas sesiones, marcado por defecto. Se conservan las fechas anteriores y sesiones ya iniciadas. Las modificaciones manuales por fecha tienen prioridad sobre la planificación general.
5. El color se guarda en la rutina y se refleja también en los ciclos existentes. Es un atributo visual; una modificación por sí sola puede generar versión con el editor actual.
6. Quitar un ejercicio de la rutina no borra el catálogo ni las versiones previas.

### Ciclos y sesiones especiales

- Crear ciclo con fecha seleccionada desde calendario, duración en semanas, estrategia y enlace a una rutina por día de lunes a domingo. La primera semana puede empezar en un día distinto de lunes.
- Los días pueden marcarse opcionales. Se conserva el color de la rutina y se utiliza un contorno discontinuo. Si se realizan, sus series cuentan en las estadísticas. Si no se hacen, no perjudican la adherencia.
- El detalle incluye inicio, fin y consulta por semanas con los objetivos individuales previstos.
- Editar o eliminar ciclos conserva las sesiones ya iniciadas o registradas. Eliminar retira las previsiones restantes.
- Si se solapan ocurrencias, Hoy prioriza el ciclo con inicio más reciente que tenga entrenamiento previsto. Aún no hay selector completo de varias sesiones en la misma fecha.
- Mover ejercicios desde Hoy permite elegir fecha de origen y destino, y trasladar un ejercicio sin series registradas a otra sesión sin alterar la rutina ni los demás días. Se trasladan borrador y nota; las series de las dos sesiones se conservan. Se puede crear una sesión extra opcional en un día de descanso dentro de un ciclo.
- El destino no puede estar finalizado. No se traslada todavía un ejercicio con series ya registradas ni se añade dos veces la misma posición a la sesión de destino.
- La decisión de producto para repetir un entrenamiento es crear un intento nuevo y contar una única realización para adherencia. El prototipo aún persiste un registro por ocurrencia y no soporta plenamente varios intentos reales.

## 6. Plantilla PPL de partida

La plantilla disponible en Plan → Rutinas → Añadir plantilla PPL crea cuatro rutinas y los ejercicios de catálogo necesarios. La carga inicial queda sin definir. En rangos de cantidad de series se materializa el mínimo y se conserva el máximo como metadato. Las alternativas se muestran como referencia y se eligen manualmente.

| Día | Ejercicio | Objetivo |
|---|---|---|
| Push | Press inclinado en máquina o mancuernas | 3 × 6–10, RIR 2 |
| Push | Press plano en máquina o mancuernas | 3 × 8–12, RIR 1–2 |
| Push | Cruce de poleas o aperturas | 2–3 × 10–15, RIR 1–2 |
| Push | Elevaciones laterales | 3–4 × 12–20, RIR 1–2 |
| Push | Extensión de tríceps en polea | 3 × 10–15, RIR 1–2 |
| Pull | Dominadas o jalón al pecho | 3 × 6–10, RIR 2 |
| Pull | Remo con barra, T-bar o máquina | 3 × 6–10, RIR 2 |
| Pull | Remo secundario | 2–3 × 8–12, RIR 1–2 |
| Pull | Deltoide posterior o reverse fly | 3 × 12–20, RIR 1–2 |
| Pull | Curl de bíceps principal | 3 × 8–12, RIR 1–2 |
| Pull | Curl secundario | 2 × 10–15, RIR 1–2 |
| Legs | Sentadilla, hack squat o prensa | 3 × 6–10, RIR 2 |
| Legs | Peso muerto rumano | 3 × 6–10, RIR 2 |
| Legs | Curl femoral | 3 × 10–15, RIR 1–2 |
| Legs | Extensión de cuádriceps o zancadas | 2–3 × 10–15, RIR 1–2 |
| Legs | Gemelos | 3 × 12–20, RIR 1–2 |
| Hombros + brazos (opcional) | Laterales | 3–4 × 12–20 |
| Hombros + brazos (opcional) | Deltoide posterior | 3 × 12–20 |
| Hombros + brazos (opcional) | Bíceps | 4–5 series, 10–15 reps propuestas |
| Hombros + brazos (opcional) | Tríceps | 4–5 series, 10–15 reps propuestas |

La recomendación acordada es doble progresión, evitando aumentar carga obligatoriamente cada semana. El día opcional se añade únicamente cuando la recuperación lo permite. Sus RIR no quedaron definidos. Las repeticiones propuestas para brazos del día opcional son ajustables.

## 7. Pantallas y reglas aceptadas

### Hoy

- Resumen de lo que toca en la fecha elegida, semana del ciclo, nombre y color de la rutina, estado, progreso de series y tiempo si está iniciada.
- La tabla diaria es deliberadamente sencilla: nombres de ejercicios y número de series. Durante la sesión muestra hechas/previstas y un ✓ al completarse. El ejercicio activo tiene un borde turquesa de 2 px con interior transparente.
- Pulsar el título de la fecha abre el calendario mensual. El carrusel de lunes a domingo cambia una semana entera al deslizar sobre él. Mantiene el día de la semana seleccionado. Deslizar horizontalmente desde el bloque de entrenamiento cambia un día. Un arrastre nunca debe disparar también un toque en una fecha o el inicio de sesión.
- Rutinas previstas tienen marca de su color. Completada ✓, parcial −, no realizada ×. Las opcionales usan perímetro discontinuo y no reciben una marca de incumplimiento por omisión.
- Iniciar está a la derecha del nombre de la rutina. Al comenzar se pide confirmación tanto desde el botón como desde una fila. Durante una sesión abierta cambia a Detener con color rojo. Detener confirma finalización o descarte si aún no hay series.
- Tocar una fila reanuda el ejercicio correspondiente o abre sus resultados si la sesión está finalizada. El ejercicio pendiente puede empezar en cualquier posición.

### Entrenamiento

- Vista del ejercicio con cronómetro, menú de tres puntos a la derecha, objetivo visible en una línea, nota plegable guardada automáticamente y tabla de Serie, Reps, RIR y Kg.
- La referencia de la sesión anterior se muestra inmediatamente debajo de cada serie, alineada con las columnas, en gris y con un pequeño icono de historial. Si no hay RIR o peso registrado se muestra un guion.
- Las series guardadas se reconocen por el ✓. Solo se resalta la fila seleccionada o la actual.
- Tocar Reps, RIR o Kg selecciona qué modificar mediante el mismo control inferior − / +. Reps cambia de uno en uno, RIR de 0 a 10, kg según el incremento personalizado. El contador de kg admite introducción manual y coma decimal.
- Al abrir una sesión se precargan los pesos por serie de las ejecuciones anteriores del mismo ejercicio, conservando la identidad de la posición y el tipo de serie. En una nueva rutina o ciclo, si se indicó expresamente una carga base, se respeta. Los valores planificados aparecen también en las filas pendientes. Los ajustes de progresión tienen prioridad y una subida sugerida se aplica únicamente al confirmarla.
- Guardar serie avanza el registro. Si se edita una serie guardada se puede pulsar Editar para salir o Borrar para quitarla. Borrar ocupa un tercio de la fila de botones, con fondo rojo y esquinas redondeadas.
- Deslizar lateralmente cambia al ejercicio anterior o siguiente. Deslizar hacia abajo debe empezar por encima de la tabla para minimizar; hacerlo dentro de la tabla no debe cerrar la vista.
- El menú ofrece pausa, finalización, deshacer la última serie del ejercicio y descarte. Minimizar y volver a Hoy mantiene el registro.
- Descanso: se calcula por marcas de tiempo, configurable en el modelo, con 150 segundos por defecto si no hay valor. Se puede omitir desde la vista del ejercicio.
- Finalización: resumen y confirmación de guardar, admitiendo sesiones parciales. Si no hay series, se ofrece descarte. El cronómetro de entrenamiento excluye pausas.
- **Plan → Gimnasio** permite guardar la ubicación actual y un radio de 100, 150 o 250 m. El cierre por salida puede desactivarse, preguntar o cerrar automáticamente. Solo se comprueba la ubicación mientras existe una sesión abierta y la web está en primer plano. Se exige una lectura fiable dentro del radio y confirmaciones de salida durante al menos dos minutos. Si no hay series se pregunta en vez de descartar automáticamente.
- El recordatorio local, activado por defecto, avisa a las dos horas desde el inicio de una sesión que sigue abierta. Si la página ha estado suspendida, aparece al volver. Se puede finalizar o posponer 30 minutos. Safari no proporciona a esta implementación notificaciones programadas ni geolocalización fiable en segundo plano. La modalidad nativa o web push con servidor sigue pendiente.

### Progreso

Se decidió convertirlo en un área de analítica, evitando repetir la tabla de entrenamientos de Hoy. La versión actual ofrece comparación mensual con dos meses seleccionables y comparación anual con el mismo periodo del año anterior o años completos al navegar hacia atrás.

- Sesiones registradas, series de trabajo y adherencia al plan.
- Adherencia: sesiones obligatorias completas respecto a las previstas hasta el final del periodo. Las opcionales quedan fuera del numerador y denominador.
- Trabajo por músculo: series efectivas atribuidas al músculo principal, en barras comparativas por periodo. Los músculos secundarios aún no se suman como series indirectas. Esta información mide trabajo registrado, no crecimiento muscular.
- Fuerza por ejercicio: mejor e1RM estimado del periodo, comparación con el anterior y porcentaje si hay referencias válidas.
- Sin historial previo se muestran guiones, evitando inventar resultados.
- Progreso muestra los objetivos superados de la sesión cerrada. La confirmación de una subida de peso se presenta al abrir el ejercicio en la siguiente sesión elegible.

## 8. Ghost, PR y progresión

### Ghost

El equipamiento se configura por ejercicio. La referencia habitual conserva el historial previo; cada alternativa tiene identidad propia, nombre e incremento opcional. Se selecciona antes de registrar series y se guarda en el snapshot de la sesión. Ghost, cargas y sugerencias usan el historial de la misma variante. La fuerza se compara por variante y las series por músculo se suman conjuntamente.

El Ghost actual usa la última sesión finalizada comparable. La equivalencia exige misma posición lógica e identidad de ejercicio, mismo número y orden de objetivos, tipo de serie, rango de reps y RIR. No exige el mismo peso. El ejercicio debe tener todas sus series registradas en la sesión de referencia.

La preparación conserva la referencia al iniciar una sesión. Si no hay antecedente comparable, permite entrenar sin una comparación ficticia.

Al completar el ejercicio se calcula Epley, `e1RM = kg × (1 + reps / 30)`. Se compara el máximo redondeado a décimas, excluyendo calentamiento. Si ambos máximos empatan y las cargas coinciden por posición, se comparan las reps totales. No se usan tiempos.

- Verde: Vas por delante, porcentaje positivo.
- Rojo suave: Ghost por delante, porcentaje negativo.
- Gris: Empate, 0 %.

Ejemplo verificado: 30 kg × 10/9/8 frente a 30 kg × 10/10/9 mantiene e1RM en 40 kg y gana por 29 frente a 27 reps, +7,4 %. Con 30 kg × 11 se alcanza 41 kg de e1RM.

Los récords que se muestran en el resumen actual corresponden a mejoras del e1RM frente al Ghost utilizado. Falta distinguir PR histórico de PR del ciclo, añadir selección del mejor Ghost del ciclo y completar el desempate por RIR. Los identificadores de máquinas, modalidades de carga y criterios de comparabilidad para ejercicios de peso corporal o asistencia necesitan desarrollo.

### Progresión

La estrategia se configura en el ciclo. Una misma rutina puede reutilizarse en ciclos con estrategias distintas.

- **Básica** conserva los objetivos base.
- **Doble progresión** evalúa las series de trabajo al concluir. Requiere el máximo del rango en todas las series, una misma carga registrada y, cuando hay objetivo RIR, que todas lo cumplan al menos. En ese caso propone carga anterior más incremento del ejercicio o, en su ausencia, el del ciclo. Una subida aparece como propuesta en la siguiente sesión equivalente del mismo ciclo y se aplica si el usuario la acepta antes de guardar series de ese ejercicio. Si la rechaza, mantiene la última carga registrada. No reescribe series guardadas.
- **Ondulante simplificada** alterna el rango y carga base con semanas pares que restan dos reps y suben el peso base mediante un porcentaje configurable. Cuando hay una sesión anterior del ciclo, se comprueba que haya cumplido el mínimo del rango y el RIR indicado antes de proponer una carga mayor en la siguiente sesión. La carga planificada o el porcentaje de la semana intensa determina el aumento. Se confirma antes de registrar series. Falta definir descarga y programación ondulante más completa.

Ejemplo de doble progresión: 3 × 6–10 RIR 2 a 30 kg. Con 10/10/9 se mantiene la carga. Con 10/10/10 y RIR 2 o superior en las tres, con incremento 2,5 kg propone 32,5 kg. Si el incremento de ese ejercicio es 5 kg, propone 35 kg. Alcanzar el máximo con RIR 1 no cumple la regla. El cumplimiento de la progresión y ganar al Ghost son conceptos distintos. La progresión básica muestra cumplimiento de objetivos de reps y RIR sin recomendar una subida. El aviso de objetivo superado aparece al terminar el ejercicio y en el cierre de sesión.

## 9. Persistencia y protección de datos

La mayor prioridad para seguir desarrollando es mantener los datos que el usuario va registrando. La aplicación se usa sin cuenta y actualmente no existe una copia remota.

Los campos persistidos reales son documentos JSON. El modelo TypeScript completo plantea identificadores por registro, pero el prototipo todavía utiliza arrays paralelos por posición en cada sesión. No asumir que todas las entidades SQL de los documentos iniciales existen.

| Clave local | Contenido |
|---|---|
| `gym-ghost:routines:v1` | Catálogo, rutinas y sus versiones, ciclos, sesiones conservadas, modificaciones por fecha e indicador de que se ha configurado planificación. |
| `gym-ghost:planned:v1:<cycleId>:<AAAA-MM-DD>` | Registro de una ocurrencia: inicio, pausa, tiempo excluido, fin, reps en `log`, kg/RIR en `actual`, notas, ejercicio activo, borradores, temporizador, resultado completo/parcial, plan y Ghost en `snapshot`, cargas aceptadas. |
| `gym-ghost:demo:v1` | Sesión del prototipo anterior, separada del plan real. |
| `gym-ghost:move-journal:v1` | Diario temporal de escrituras pendientes de un traslado; se puede completar al reconstruir la agenda. |
| `gym-ghost:gym:v1` | Nombre, coordenadas y radio del gimnasio, modalidad de cierre y preferencia del recordatorio. Solo en el dispositivo. |
| `gym-ghost:workout-guard:v1` | Estado mínimo del aviso por sesión, detección fiable de entrada y tiempo de posposición. No almacena rutas de ubicación. |

Reglas para futuros cambios:

- Conservar los ID y las claves existentes o escribir una migración probada con datos de versiones anteriores.
- No borrar, reseedear ni sustituir datos del usuario para comprobar una nueva pantalla.
- Las pruebas con fixtures se ejecutan en un contexto desechable y un origen de prueba ficticio, separado de gh-pages y la IP local.
- Las publicaciones permiten actualizar el código sin cambiar el origen de almacenamiento. Aun así, borrar datos del navegador, cambiar de dispositivo o sufrir una expulsión del almacenamiento puede causar pérdida de datos.
- La web publicada aún no tiene service worker ni arranque offline garantizado. El adaptador nativo local existe, pero falta la verificación en el iPhone. El temporizador no tiene avisos externos garantizados tras bloquear el teléfono o cerrar la pestaña.
- En la web, Plan ofrece copias de seguridad completas en JSON versionado, con validación, vista previa y confirmación de sustitución. La importación utiliza un diario temporal para recuperar el estado anterior si se interrumpe. El archivo incluye también los ajustes del gimnasio; se guarda localmente. Luego se implementará sincronización con Supabase, autenticación, aislamiento por usuario, cola de operaciones y manejo de conflictos.

No transportar datos personales, tokens, contraseñas o credenciales a este repositorio. La publicación estática no debe contener ningún registro personal del usuario.

## 10. Cómo retomar el desarrollo

Requisitos actuales: Git, Node.js 24 (versión del CI) y npm. Utilizar Node compatible con el SDK que figura en package.json.

```bash
git clone https://github.com/agomezala/ghost_gym.git
cd ghost_gym/apps/mobile
npm ci
npm run web
```

Para validar un cambio de aplicación:

```bash
npx --no-install tsc --noEmit
npx --no-install eslint --max-warnings 0 App.tsx Calendar.tsx Routines.tsx Cycles.tsx ExerciseVault.tsx MoveExercises.tsx ProgressOverview.tsx scheduledWorkouts.ts progressMetrics.ts src/domain
npx --no-install expo export --platform web --max-workers 2
```

El directorio generado `dist` no se versiona. Para probar en la red local es posible servir una exportación con un servidor HTTP local, enlazado a la IP adecuada y con el cortafuegos configurado de forma específica. Para pruebas de usuario se utiliza preferentemente la URL HTTPS publicada.

GitHub Pages usa GitHub Actions como fuente. El workflow instala dependencias, exporta la web con el prefijo del sitio `/ghost_gym`, sube el artefacto y lo despliega. `app.config.js` solo aplica el prefijo cuando se suministra `GYM_GHOST_WEB_BASE_URL`, preservando el entorno local. Al subir a main, confirmar el resultado del workflow y, cuando proceda, probar la dirección pública.

Consultar `apps/mobile/AGENTS.md` antes de modificar código de Expo. Para funciones específicas de plataformas o dependencias, comprobar la documentación de la versión realmente instalada.

La estrategia de trabajo ha sido commits descriptivos pequeños, comprobación de TypeScript y ESLint, exportación web, pruebas de interacción móvil con Chromium/Playwright en contexto temporal y publicación automática. Aún no hay una suite de regresión automatizada versionada.

## 11. Pendientes y orden recomendado

1. **Protección del historial.** Exportación/importación JSON disponible en la web. Integrar migraciones futuras y extender las copias a la aplicación nativa.
2. **Prueba real de entrenamiento.** Completar dos vueltas de PPL en iPhone, incluido cambio de día, traslado de pendientes, edición de reps/RIR/kg, descanso y confirmación de cierre. Revisar fricción antes de añadir funciones.
3. **Robustez del dominio.** Migrar arrays posicionales a IDs de objetivo/serie, asegurar múltiples intentos e historial de entrenamiento no previsto, fijar transacciones y simplificar el gran componente App. Añadir regresiones automáticas para traslados, edición, versiones, borrado de ciclos, históricas y cargas.
4. **Ghost y progresión completos.** Diferenciar último Ghost y mejor del ciclo, marcas históricas reales, RIR como desempate, carga asistida/corporal y comparación por equipamiento. Añadir objetivos por serie editables, más métodos de progresión y carga redondeada al incremento permitido.
5. **Móvil y escritorio sincronizados.** Diseñar e implementar Auth/PostgreSQL de Supabase, perfiles, sincronización y recuperación de conflictos. El usuario debe poder consultar los mismos datos desde el PC y entrenar sin cobertura desde el móvil.
6. **Instalación y offline.** Evaluar PWA con service worker y arranque sin red, y preparar compilación iOS de prueba con EAS cuando se disponga de la cuenta necesaria. Verificar avisos de descanso con la pantalla bloqueada y no depender de una red local.
7. **Analítica y expansión del producto.** Filtros por ciclo y periodo, PR históricos y por intervalo, tendencias, volumen directo/indirecto, RIR, duración, registro corporal, catálogos de gimnasios, alternativas y exportación CSV/Markdown. Dependerán de que el historial base sea fiable.

### Pruebas de aceptación útiles

- Crear ejercicio, asignarle incremento 5 kg, renombrarlo y comprobar su nombre en una rutina y en el historial sin perder series.
- Crear rutina, sustituir un ejercicio y actualizar próximas sesiones de un ciclo, conservando las sesiones ya iniciadas y las fechas anteriores.
- Crear un ciclo con días obligatorios y opcionales. Comprobar fecha final, colores/estados, gestos semanal y diario, y adherencia sin penalización por días opcionales omitidos.
- Iniciar con confirmación, cancelar y verificar que el cronómetro no arranca. Guardar una serie con RIR 0 y carga manual, corregirla, reanudar tras recarga y verificar que no modifica las otras.
- Completar una sesión parcial, trasladar un ejercicio pendiente a otra con series, y a un día de descanso. Comprobar que no hay duplicados ni se pierden notas o registros previos.
- Conservar series 10/9/8 a 30 kg, entrenar la próxima sesión con 10/10/9 y comprobar +7,4 % en reps. Alcanzar 10/10/10 con RIR suficiente y aceptar la subida. Verificar la carga sugerida de la siguiente sesión.
- Comparar dos años con sesiones reales, excluir calentamientos de las series de trabajo, mostrar guiones cuando no existe referencia y calcular adherencia solo sobre las obligatorias.
- Editar y eliminar un ciclo con historial. Deben conservarse las sesiones registradas y retirarse las previsiones pendientes correspondientes.

## 12. Documentación original

- [Brief original](brief-original.md), requisitos amplios del producto.
- [Modelo de datos](data-model.md), modelo conceptual y primer contrato de dominio.
- [Arquitectura](architecture.md), diseño inicial y arquitectura objetivo.
- [Ghost y récords](ghost-system.md) y [progresión](progression-system.md), criterios y ejemplos a desarrollar.
- [Motor de entrenamiento](workout-engine.md), flujo de sesión previsto.
- [Persistencia y sincronización](offline-sync.md), propuesta para la infraestructura local-first.
- [Visión de UX](product-vision.md), [requisitos](requirements.md) y [roadmap inicial](roadmap.md), antecedentes de planificación. Algunas vistas, estética y prioridades cambiaron en las iteraciones y están actualizadas en este traspaso.
