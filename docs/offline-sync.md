# Persistencia y sincronización

## Preparar el dispositivo

La primera carga requiere red para descargar interfaz, rutas, fuentes y catálogo. El service worker almacena recursos versionados. IndexedDB conserva todos los entrenamientos descargados, borradores y cambios pendientes. Mostrar «Disponible sin conexión» solo tras verificar ambos almacenes. Solicitar almacenamiento persistente cuando sea posible. Borrar los datos del navegador antes de sincronizar puede destruir cambios locales.

Permitir uso local sin cuenta. Para sincronizar, vincular explícitamente el perfil a una cuenta. Si ya hay datos remotos, mostrar ambos inventarios antes de importar. Separar bases por perfil y no descartar pendientes al cerrar sesión.

## Protocolo

1. En una transacción local escribir el cambio y una operación con opId, entidad, id, baseVersion, contenido y dependencias. Confirmar en pantalla al terminar la transacción. Si falla por espacio, conservar el formulario y ofrecer reintento.
2. Al abrir, recuperar foco o conexión y tras cada escritura, un único proceso por perfil envía lotes ordenados a POST /sync/push. Reintentar con espera exponencial y variación aleatoria. Si caduca la autenticación, mantener la cola hasta renovar acceso.
3. El servidor obtiene el usuario de la sesión autenticada. En una transacción verifica propiedad y versión, aplica la operación, incrementa versión y registra cambio y respuesta por usuario y opId. Un reenvío devuelve la respuesta anterior. Serializar la asignación del cursor por usuario para respetar el orden de confirmación.
4. Retirar solo operaciones confirmadas. Encadenar ediciones locales pendientes de la misma fila a la versión confirmada de su predecesora, sin pisar el valor local más reciente.
5. GET /sync/pull?after=cursor devuelve páginas de cambios y borrados. Aplicar página y cursor en una misma transacción. En el MVP conservar borrados lógicos y registro de cambios. Un dispositivo nuevo comienza desde cero.

## Conflictos

- Series con ids distintos se conservan. Si coinciden posiciones, ordenar provisionalmente por hora e id y permitir revisar.
- Si dos dispositivos modifican la misma fila o uno la elimina, conservar ambas versiones, bloquear sus operaciones dependientes y ofrecer elegir o combinar. Enviar la resolución contra la última versión remota. Evitar decidir por el reloj del teléfono.
- Dos sesiones para la misma previsión requieren elegir el intento válido. Hasta resolver, contar como máximo una realización y excluir los intentos en conflicto de Ghost y PR. Conservar el otro intento en historial.
- Si llega una serie tras el cierre remoto, conservarla para revisión y recalcular al aceptarla.

Mostrar estado local, pendientes, última sincronización y conflictos en Ajustes. Comprobar pérdida de respuesta tras confirmar, caída entre páginas, edición contra borrado, dos dispositivos sin red y aislamiento entre cuentas.
