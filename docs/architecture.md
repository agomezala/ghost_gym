# Arquitectura elegida

React Native con Expo y TypeScript para iPhone. Expo Router cuando haya navegación. EAS para compilaciones iOS en la nube y Supabase para autenticación y PostgreSQL. SQLite local para el MVP. Consulta web en PC posterior. La demo usa solo memoria.

Separar las reglas de los adaptadores. Conservar ids propios, migraciones SQL y una interfaz para la sincronización para facilitar futuros cambios de proveedor. El protocolo de offline-sync.md es una propuesta para implementar con funciones transaccionales y políticas por usuario. El siguiente esquema de carpetas es una propuesta anterior pendiente de adaptar.

## Estructura futura

~~~text
apps/
  web/src/
    routes/
    features/{setup,today,workout,history,cycle,settings}/
    adapters/{indexeddb,notifications,service-worker}/
  api/src/{auth,sync,postgres}/
  api/migrations/
packages/
  domain/src/{planning,workout,ghost,progression,metrics}/
  application/src/{commands,queries,ports}/
  contracts/src/
  sync/src/
tests/e2e/
docs/
~~~

El dominio solo recibe datos, sin React, reloj del sistema ni almacenamiento. La capa de aplicación define interfaces de reloj, identificadores, persistencia y avisos. Los adaptadores las implementan. Una futura aplicación nativa puede compartir reglas y contratos y sustituir interfaz, almacenamiento y notificaciones. Evaluar ese coste tras probar el descanso en segundo plano.

Registrar cambios de esquema con migraciones y probar actualizaciones con sesiones activas. Mantener un contrato de sincronización versionado durante el despliegue. Evitar actualizar el cliente a mitad de una sesión.
