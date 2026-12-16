Quiero crear una aplicación de entrenamiento llamada provisionalmente **Gym Ghost**.

La idea central es una app de entrenamiento centrada en progresar contra tu propio historial. El concepto principal es “Ghost”: durante un entrenamiento comparas en tiempo real lo que estás haciendo hoy contra tu última sesión equivalente o contra tu mejor sesión del ciclo, como si compitieras contra un fantasma al estilo Mario Kart.

La aplicación debe ser **offline-first**, funcionar bien aunque no haya conexión en el gimnasio y sincronizar la información cuando vuelva Internet.

Quiero que empecemos como un proyecto serio y modular, priorizando primero arquitectura, modelo de datos, UX y un MVP funcional antes de añadir cosas avanzadas.

## Objetivo del producto

La app debe cubrir cuatro grandes áreas:

1. Configuración de metodología y rutina.
2. Ejecución de entrenamientos.
3. Progresión y Ghost Mode.
4. Ciclos y análisis del progreso.

La filosofía es:

> Una app de entrenamiento centrada en progresar contra tu propio historial, organizada en ciclos y diseñada para registrar el entrenamiento con la mínima fricción.

No quiero que sea una red social, ni una app nutricional, ni una app llena de gamificación tipo cofres, monedas o recompensas absurdas.

---

# 1. CONFIGURACIÓN DE METODOLOGÍA

El flujo inicial debe guiar al usuario paso a paso.

Primero se selecciona una metodología de entrenamiento.

Metodologías iniciales:

- PPL
- Upper / Lower
- Arnold Split
- Full Body
- Personalizada

La metodología define principalmente cómo se distribuyen los grupos musculares.

Por ejemplo:

PPL:
- Push
- Pull
- Legs

Después de seleccionar la metodología, el usuario debe configurar el ciclo.

Configuraciones:

- Número de días / frecuencia.
- Objetivo del ciclo.
- Método de progresión.
- Duración del ciclo.
- Rutina y ejercicios.
- Series.
- Rango de repeticiones.
- RIR objetivo.

Objetivos posibles:

- Hipertrofia
- Fuerza
- Fuerza + hipertrofia
- Definición / mantenimiento muscular
- Vuelta al entrenamiento

---

# 2. CONFIGURACIÓN DE PROGRESIÓN

La progresión debe ser configurable independientemente de la metodología.

Métodos iniciales:

## Doble progresión

Ejemplo:

3×6–10 @2 RIR

El usuario mantiene la carga hasta llegar al máximo del rango en todas las series.

Ejemplo:

Semana 1:
10 / 9 / 8

Semana 2:
10 / 10 / 8

Semana 3:
10 / 10 / 10

Cuando completa 10/10/10 manteniendo el RIR objetivo, la app recomienda aumentar la carga.

## Progresión lineal

Incremento progresivo de carga según reglas configurables.

## Ondulante

Ejemplo:

Semana 1:
10–12 reps

Semana 2:
8–10 reps

Semana 3:
6–8 reps

Semana 4:
Deload

## Top set + back-offs

Ejemplo:

1×5–8 @1 RIR

+

2×8–10 con reducción de carga.

## Manual

La app registra los datos pero el usuario decide los cambios.

IMPORTANTE:

La app puede sugerir progresiones, pero nunca modificar automáticamente la rutina sin confirmación del usuario.

---

# 3. DURACIÓN Y CICLOS

Toda planificación debe organizarse en ciclos.

Ejemplo:

PPL · Ciclo 3
Duración: 6 semanas

Duraciones rápidas:

- 4 semanas
- 6 semanas
- 8 semanas
- 12 semanas
- personalizada

Tipos:

- Duración fija.
- Duración flexible.

Cada ciclo debe guardar una “foto” o snapshot de la rutina y configuración que tenía en ese momento.

Si posteriormente se modifica una plantilla o metodología, el ciclo anterior NO debe cambiar.

Jerarquía conceptual:

Methodology
↓
Routine Template
↓
Training Cycle
↓
Week
↓
Workout Session
↓
Exercise
↓
Set

Los datos deben poder agregarse hacia arriba:

Set → Session → Week → Cycle → Methodology

---

# 4. SELECCIÓN DE EJERCICIOS

Después de elegir metodología y configuración, el usuario selecciona ejercicios.

Los ejercicios deben mostrarse separados por grupo muscular.

Ejemplo Push:

## Pecho

- Press inclinado barra
- Press inclinado mancuernas
- Press superior máquina
- Press plano barra
- Press plano mancuernas
- Press plano máquina
- Fondos enfocados a pecho
- Cruce de poleas
- Peck deck
- Aperturas

## Hombro

- Press militar
- Press hombro máquina
- Elevaciones laterales
- Elevaciones laterales en polea
- Pájaros
- Reverse fly

## Tríceps

- Extensión en polea
- Extensión overhead
- Press francés
- Fondos
- Press cerrado

Y lo mismo para:

- Espalda
- Bíceps
- Cuádriceps
- Isquios
- Glúteo
- Gemelo
- Core

---

# 5. MODELO DE EJERCICIO

Cada ejercicio debe tener metadatos estructurados.

Campos aproximados:

- id
- name
- primaryMuscles[]
- secondaryMuscles[]
- movementPattern
- equipment
- exerciseType
- unilateral
- notes
- alternatives[]
- gymAvailability[]
- tags[]

Ejemplos de tags:

- compound
- isolation
- machine
- dumbbell
- barbell
- cable
- unilateral
- stable
- chest-upper
- lateral-delt
- vertical-pull
- horizontal-push

Un ejercicio NO debe pertenecer únicamente a un músculo.

Ejemplo:

Press inclinado:

primary:
- pecho superior

secondary:
- tríceps
- deltoide anterior

Esto permitirá calcular series directas e indirectas por músculo.

---

# 6. GIMNASIOS Y EQUIPAMIENTO

El usuario debe poder crear distintos gimnasios.

Ejemplo:

## Gimnasio habitual

- máquinas
- poleas
- racks
- mancuernas pesadas

## Gimnasio trabajo

- 2 racks
- banco
- mancuernas hasta 27,5 kg
- sin máquinas
- sin poleas

La app debería saber qué ejercicios están disponibles en cada gimnasio.

Además puede existir equivalencia entre ejercicios.

Ejemplo:

Press superior máquina
↔ Press inclinado mancuerna
↔ Press inclinado barra

La app puede sugerir sustituciones si el ejercicio principal no está disponible.

No mezclar automáticamente cargas de máquinas distintas como si fueran equivalentes.

---

# 7. PANTALLA “HOY”

Esta debe ser la pantalla principal de uso diario.

Ejemplo:

Hoy · Push
Semana 3/6
Ciclo 2

Botón principal:

INICIAR ENTRENAMIENTO

Al iniciar:

- la sesión pasa a estado activo;
- se carga la rutina prevista;
- se carga el Ghost correspondiente;
- comienza el cronómetro general de la sesión;
- se habilita el registro de series.

---

# 8. GHOST MODE

Esta es la feature diferencial principal.

Ghost compara la sesión actual con:

1. Última sesión equivalente.
2. Mejor sesión del ciclo.

Por ejercicio se debe mostrar una comparación tipo:

GHOST
30 kg
10 / 9 / 8
e1RM 40,0 kg

VS

HOY
30 kg
10 / 10 / 9
e1RM 41,0 kg

Cuando el usuario supera al Ghost debe aparecer un indicador visual claro.

Ejemplo:

👻 GHOST SUPERADO

El Ghost NO debe comparar tiempos.

Solo rendimiento de entrenamiento:

- carga;
- repeticiones;
- RIR;
- e1RM.

La comparación debe priorizar:

1. Mejora de e1RM.
2. Mayor rendimiento con mismo peso.
3. Mejor RIR.
4. Más repeticiones.
5. Volumen como dato secundario.

No quiero usar volumen total como único criterio porque puede engañar.

---

# 9. GHOST DEL CICLO

Además del Ghost de la última sesión, debe existir:

Ghost del ciclo

Este representa la mejor marca / mejor sesión relevante del ciclo.

Ejemplo:

Ghost del ciclo:
Press inclinado
e1RM 41,0 kg

El usuario puede intentar superarlo durante el mismo ciclo.

En el futuro podría existir comparación:

Ciclo actual VS ciclo anterior.

---

# 10. REGISTRO DE SERIES

El registro debe ser extremadamente rápido.

Cada serie guarda:

- peso
- reps
- RIR
- notas opcionales
- timestamp opcional
- tipo de serie

Tipos posibles:

- warmup
- working set
- top set
- back-off
- drop set
- rest-pause
- myo reps

En V1 basta con:

- warmup
- working set
- top set
- back-off

---

# 11. QUICK LOG

Quiero reducir al mínimo los toques necesarios.

Funciones:

- copiar serie anterior;
- +1 rep;
- -1 rep;
- +2,5 kg;
- -2,5 kg;
- repetir peso;
- repetir RIR.

Cuando se guarda una serie, el formulario siguiente puede precargarse con la serie anterior.

---

# 12. NOTAS

Debe haber dos tipos.

## Notas rápidas

Opciones:

- Muy fácil
- Pesado
- Mala técnica
- Molestia
- Fallo
- Agarre
- Otro

Además debe existir un campo de texto libre.

Ejemplo:

“Última repetición salió torcida.”

## Notas permanentes del ejercicio

Ejemplo:

Press inclinado máquina:

- asiento posición 4
- agarre ligeramente más ancho
- no extender demasiado lumbar

Estas notas deben aparecer automáticamente cada vez que se use ese ejercicio.

---

# 13. PRs

Los PRs se calculan principalmente usando e1RM.

Guardar:

- mejor e1RM histórico;
- mejor e1RM del ciclo;
- mejor rendimiento por rep range.

Evitar considerar simplemente “más peso” como único PR.

Fórmula de e1RM inicialmente configurable, pero se puede empezar con Epley:

e1RM = peso × (1 + reps / 30)

---

# 14. TEMPORIZADOR DE DESCANSO

Después de guardar una serie:

- iniciar automáticamente temporizador de descanso.

Tiempo configurable por ejercicio.

Ejemplo:

Press:
150 segundos

Laterales:
90 segundos

Debe enviar notificación al teléfono cuando termine.

Idealmente la notificación también debe aparecer en reloj si el sistema operativo la reenvía.

Una app específica para Apple Watch NO es necesaria en V1.

Live Activity se deja para una fase futura.

---

# 15. SESSION START

Al pulsar:

INICIAR ENTRENAMIENTO

Guardar:

- startTime
- status = ACTIVE
- gym
- plannedWorkout
- cycle
- week

Mientras esté activa:

- registrar ejercicios;
- registrar series;
- Ghost activo;
- temporizador descanso;
- notas.

---

# 16. SESSION END

La sesión puede terminar:

- manualmente;
- por Geofinish.

Guardar:

- endTime
- duration
- completion status
- terminationReason

Ejemplo:

terminationReason:
MANUAL
GEOFENCE

---

# 17. GEOFENCE / GEOFINISH

Cada gimnasio puede guardar:

- nombre
- coordenadas
- radio
- autoFinishEnabled
- gracePeriod

Ejemplo:

Gimnasio trabajo
radio: 150 m
gracePeriod: 10 min

Si existe una sesión activa y el usuario sale del geofence durante el periodo configurado:

- la app puede finalizar la sesión automáticamente.

Modos:

1. Manual.
2. Asistido: preguntar al salir.
3. Automático.

Esto debe ser completamente opcional.

---

# 18. DASHBOARD DEL CICLO

Cada ciclo debe tener dashboard propio.

Métricas:

## Adherencia

sesiones realizadas / sesiones previstas

Ejemplo:

28 / 32
88 %

También por día:

Push 6/6
Pull 5/6
Legs 4/6

## Progresión

- ejercicios progresados;
- ejercicios estables;
- ejercicios regresando;
- tasa de progresión.

Ejemplo:

12 progresaron
3 estables
1 regresó

## e1RM

Gráficos por ejercicio.

Ejemplo:

Press inclinado:
40 kg → 44 kg

## PR

PRs conseguidos durante el ciclo.

## Volumen

Series efectivas por grupo muscular.

No centrarse únicamente en tonelaje.

Mostrar:

Pecho
Espalda
Hombro
Bíceps
Tríceps
Cuádriceps
Isquios
etc.

## RIR

RIR medio del ciclo.

Distribución:

0–1
2
3+

## Peso corporal

Inicio:
90 kg

Final:
87,8 kg

Cambio:
-2,2 kg

El peso corporal es contextual.

No se pretende sustituir una app de nutrición como YAZIO.

## Duración

Duración media de sesiones.

Opcionalmente duración por tipo de sesión.

## Notas / molestias

Número de sesiones con:

- energía baja;
- molestias;
- fatiga;
- mala técnica.

---

# 19. COMPARACIÓN DE CICLOS

Poder comparar:

Ciclo 2 VS Ciclo 3

Ejemplo:

Adherencia:
72 % → 91 %

PRs:
3 → 7

e1RM press:
+2 % → +8 %

RIR medio:
1,4 → 2,1

Peso:
-2,1 kg → -0,8 kg

Objetivo:

poder aprender qué metodología, volumen y progresión funcionan mejor para el usuario.

---

# 20. DASHBOARD POR METODOLOGÍA

Ejemplo:

PPL

- 6 ciclos realizados
- 31 semanas
- 82 % adherencia media
- evolución media de e1RM
- volumen promedio
- peso corporal durante esos ciclos

Esto permitirá comparar en el futuro:

PPL vs Upper/Lower

---

# 21. ESTADOS DE EJERCICIO

Cada ejercicio podría tener estado calculado:

- progresando
- estable
- estancado
- regresando

Ejemplo:

si no hay mejora relevante en e1RM o reps durante X sesiones comparables:

ESTANCADO

La app puede sugerir:

- mantener;
- reducir carga;
- cambiar rep range;
- cambiar ejercicio;
- hacer deload.

Pero nunca aplicar el cambio automáticamente.

---

# 22. FATIGA Y READINESS

Antes o después del entrenamiento, de forma opcional:

Energía:
1–5

Recuperación:
1–5

Motivación:
1–5

Molestias:
ninguna / ligera / moderada / alta

Esto permitirá contextualizar rendimiento.

No debe bloquear el entrenamiento.

---

# 23. HISTORIAL

Vista calendario:

Push
Pull
Legs
Arms
etc.

Al pulsar una fecha:

ver sesión completa.

También:

historial por ejercicio.

Ejemplo:

Press inclinado:

14 dic
30 kg
10/10/9

7 dic
30 kg
10/9/8

30 nov
27,5 kg
10/10/10

---

# 24. OFFLINE FIRST

REQUISITO IMPORTANTE.

La app debe poder funcionar sin conexión.

Debe permitir offline:

- abrir rutina;
- iniciar sesión;
- registrar series;
- escribir notas;
- terminar sesión;
- consultar historial reciente.

Los datos deben guardarse primero localmente.

Después:

LOCAL DB
→ sync engine
→ server

Cuando vuelve Internet:

sincronizar automáticamente.

Pensar desde el principio en resolución de conflictos.

Cada entidad debería tener como mínimo:

- id
- createdAt
- updatedAt
- version
- deviceId
- deletedAt opcional

---

# 25. SINCRONIZACIÓN

Debe funcionar en:

- móvil
- escritorio / web

Más adelante quizá reloj.

No necesito colaboración multiusuario.

El caso principal es:

un único usuario con varios dispositivos.

Preferir una arquitectura sencilla y robusta.

---

# 26. EXPORTACIÓN

El usuario debe ser dueño de los datos.

Añadir en fases posteriores:

- CSV
- JSON
- Markdown

Especialmente Markdown para poder exportar ciclos o entrenamientos a Obsidian.

---

# 27. COSAS QUE NO QUIERO EN V1

No implementar inicialmente:

- red social;
- marketplace;
- nutrición;
- recetas;
- IA generadora de rutinas;
- Apple Watch app completa;
- Live Activities;
- vídeos;
- comunidad;
- rankings;
- cofres;
- monedas;
- gamificación agresiva.

---

# 28. UX

Quiero una interfaz moderna, oscura y limpia.

Concepto visual:

- dark mode;
- cyan / teal / violet como accent;
- tarjetas redondeadas;
- muy poco ruido visual;
- diseño usable con una mano;
- botones grandes durante entrenamiento.

La pantalla de entrenamiento debe ser mucho más minimalista que la pantalla de configuración.

El usuario debe poder registrar una serie con muy pocos toques.

---

# 29. FLUJO PRINCIPAL DE LA APP

El onboarding/configurador:

1. Elegir metodología.
2. Configurar ciclo.
3. Elegir progresión.
4. Elegir duración.
5. Elegir objetivo.
6. Elegir días.
7. Elegir ejercicios por grupo muscular.
8. Configurar series/reps/RIR.
9. Revisar rutina.
10. Crear ciclo.

Después:

HOME

Mostrar:

- ciclo actual;
- semana actual;
- próxima sesión;
- botón INICIAR ENTRENAMIENTO.

Durante entrenamiento:

1. Iniciar.
2. Ver Ghost.
3. Registrar series.
4. Ver si se supera Ghost.
5. Temporizador automático.
6. Notas.
7. Siguiente ejercicio.
8. Finalizar.

Después:

- resumen de sesión;
- PRs;
- Ghost superado;
- progreso del ciclo.

---

# 30. MODELO DE DATOS INICIAL

Quiero que propongas y refines estas entidades:

User
Gym
Equipment
Exercise
ExerciseAlternative
Methodology
ProgressionMethod
RoutineTemplate
RoutineDay
RoutineExercise
TrainingCycle
CycleWeek
PlannedWorkout
WorkoutSession
SessionExercise
SetEntry
ExerciseNote
SessionNote
BodyWeightEntry
PRRecord
GhostSnapshot
SyncMetadata

No es obligatorio mantener estos nombres si propones una estructura mejor.

---

# 31. ARQUITECTURA

Antes de empezar a desarrollar features:

1. Propón stack tecnológico.
2. Define arquitectura.
3. Define modelo de datos.
4. Define estrategia offline-first.
5. Define estrategia de sincronización.
6. Define navegación.
7. Define MVP.
8. Divide el trabajo en fases.

Preferencia personal:

- me interesa una arquitectura web moderna;
- debería poder utilizarse bien desde móvil;
- valorar PWA;
- no quiero bloquear la posibilidad de tener app nativa más adelante;
- quiero código mantenible y con tipos fuertes.

No empieces implementando cientos de componentes sin antes cerrar arquitectura y modelo.

---

# 32. MVP QUE QUIERO CONSTRUIR

El MVP debería incluir:

## Configuración
- crear metodología;
- configurar progresión;
- duración del ciclo;
- crear días;
- seleccionar ejercicios por músculo;
- series/reps/RIR.

## Entrenamiento
- iniciar sesión;
- registrar sets;
- Quick Log;
- copiar serie anterior;
- Ghost;
- indicador Ghost superado;
- temporizador descanso;
- notas rápidas y texto;
- finalizar sesión.

## Ciclos
- crear ciclo;
- semanas;
- sesiones;
- Dashboard básico.

## Métricas
- e1RM;
- PR por e1RM;
- adherencia;
- progresión por ejercicio.

## Infraestructura
- offline-first;
- sincronización.

Geofinish puede entrar en MVP si no complica excesivamente la arquitectura; si no, prepararlo para fase siguiente.

---

# 33. IDENTIDAD DEL PRODUCTO

Nombre provisional:

Gym Ghost

Concepto:

“Tu entrenamiento, con un rival: tú del pasado.”

La app debe transmitir visualmente:

Planifica
→ Personaliza
→ Entrena
→ Supera tu Ghost
→ Analiza tu progreso

El Ghost no debe ser infantil.

Debe sentirse como una herramienta seria de progresión con una identidad visual propia.

---

# PRIMERA TAREA

No empieces todavía por implementar toda la aplicación.

Primero quiero que hagas lo siguiente:

1. Analiza todos estos requisitos.
2. Identifica posibles contradicciones o puntos ambiguos.
3. Propón una arquitectura técnica.
4. Propón el modelo de datos.
5. Diseña los flujos principales.
6. Define claramente el MVP.
7. Propón una estructura de carpetas del proyecto.
8. Crea un roadmap por fases.
9. Define qué partes deberían implementarse primero.
10. Documenta las decisiones en archivos Markdown dentro del repositorio.

Quiero que el proyecto empiece con documentación clara, por ejemplo:

/docs
  product-vision.md
  requirements.md
  architecture.md
  data-model.md
  workout-engine.md
  ghost-system.md
  progression-system.md
  offline-sync.md
  roadmap.md

Después de cerrar esa base, podemos empezar a construir.

Prioriza simplicidad, robustez y extensibilidad sobre añadir muchas features rápidamente.